// SEO baseline and compare: takes a snapshot of every page (from the repo files or over HTTP) and reports what a
// change would lose before it is published (status, canonical, hreflang, noindex, sitemap, JSON-LD, internal links,
// calls to action inside <main>).
//
// usage:
//   node tools/seo-baseline.mjs snapshot --from=files --out=.private/seo/<name>.json [--check-links]
//   node tools/seo-baseline.mjs snapshot --from=http --base=http://localhost:5173 --out=... [--header="Name: value"]
//        [--no-local-paths] [--paths=/a/,/b/]   (pages = base sitemap.xml + the repo's */index.html pages)
//   node tools/seo-baseline.mjs compare <base.json> <new.json> [--out=report.md] [--ignore-x-robots]
//        exit 1 when there is any LOSS (blocking); CHANGE = review; NEW = pages that were not in the base
//   node tools/seo-baseline.mjs vs-csv <snapshot.json> <audit.csv> [--out=report.md] [--focus=/guides/,/lab-tests/]
//        compares a snapshot with an earlier static URL audit (CSV: URL, title, canonical, H1 count, noindex, tel,
//        WhatsApp, booking link, data-book in main, WhatsApp in main)
//
// Output goes under .private/ (git-excluded). Nothing here is sent anywhere except the HTTP base you pass.
// Files mode mirrors tools/sitemap.mjs: same page walk, vercel.json redirects/rewrites (no `has` rules) shadow a path.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ORIGIN = 'https://www.cabowalkinclinic.com';
const OWN_HOST = /^(www\.)?cabowalkinclinic\.com$/i;
const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const SKIP_DIR = /^(\.|_drafts$|docs$|tools$|node_modules$)/;
const UA = 'cwc-seo-baseline';
// GONE (410) pattern from tools/legacy-urls.mjs, read as text: importing that file runs its CLI with our argv.
const GONE = (() => {
  const m = readFileSync(join(root, 'tools', 'legacy-urls.mjs'), 'utf8').match(/export const GONE = \/(.+)\/([a-z]*);/);
  return m ? new RegExp(m[1], m[2]) : /$^/;
})();

// ---------- small HTML helpers (regex based; the pages are generated, well-formed HTML) ----------
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…', middot: '·', copy: '©', reg: '®', trade: '™', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', uuml: 'ü', iexcl: '¡', iquest: '¿', rarr: '→', larr: '←', times: '×', bull: '•', deg: '°' };
export const decode = s => String(s ?? '').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) =>
  e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : (NAMED[e] ?? m));
const attrs = tag => {
  const a = {};
  for (const m of tag.matchAll(/([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) a[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? '');
  return a;
};
const tagsOf = (h, name) => [...h.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map(m => attrs(m[0].slice(name.length + 1, -1)));
const text = s => decode(String(s).replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const mainOf = h => (h.match(/<main\b[\s\S]*<\/main>/i) || [''])[0];
const uniq = a => [...new Set(a)].sort();

// Internal link target: path with trailing slash for directory-like paths, or null for external / non-page links.
function resolveLink(href, pagePath, baseOrigin) {
  href = (href || '').trim();
  if (!href || /^(#|mailto:|tel:|sms:|javascript:|data:)/i.test(href)) return null;
  let u;
  try { u = new URL(href, ORIGIN + pagePath); } catch { return null; }
  const own = OWN_HOST.test(u.hostname) || (baseOrigin && u.origin === baseOrigin);
  if (!own || !/^https?:$/.test(u.protocol)) return null;
  let p = u.pathname;
  try { p = decodeURI(p); } catch { /* keep raw */ }
  const last = p.split('/').pop();
  const key = !p.endsWith('/') && !last.includes('.') ? p + '/' : p;
  return { key, path: p, query: u.search, http: u.protocol === 'http:' && OWN_HOST.test(u.hostname), apex: /^cabowalkinclinic\.com$/i.test(u.hostname) };
}

function jsonldTypes(v, out = []) {
  if (Array.isArray(v)) { v.forEach(x => jsonldTypes(x, out)); return out; }
  if (v && typeof v === 'object') {
    const t = v['@type'];
    if (t) (Array.isArray(t) ? t : [t]).forEach(x => out.push(String(x)));
    if (v['@graph']) jsonldTypes(v['@graph'], out);
  }
  return out;
}

// Everything the snapshot records about one HTML page (links are kept in memory only, for inbound counts).
export function extract(h, pagePath, baseOrigin) {
  const meta = tagsOf(h, 'meta');
  const linkTags = tagsOf(h, 'link');
  const rel = (l, r) => (l.rel || '').toLowerCase().split(/\s+/).includes(r);
  const hreflang = {};
  for (const l of linkTags) if (rel(l, 'alternate') && l.hreflang) hreflang[l.hreflang] = l.href || '';
  const blocks = [...h.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)].map(m => {
    try { return { valid: true, types: jsonldTypes(JSON.parse(m[1])) }; } catch (e) { return { valid: false, types: [], error: String(e.message).slice(0, 120) }; }
  });
  const main = mainOf(h);
  const cta = { dataBook: [], tel: [], whatsapp: [], book: [], form: [] };
  for (const f of tagsOf(main, 'form')) cta.form.push(f.id || f.action || f.class || 'form');
  for (const m of main.matchAll(/\sdata-book\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) cta.dataBook.push(decode(m[1] ?? m[2]) || '(all)');
  const links = [], mainLinks = [];
  const mStart = main ? h.indexOf(main) : -1, mEnd = mStart + main.length;
  for (const m of h.matchAll(/<a\b[^>]*>/gi)) {
    const a = attrs(m[0].slice(2, -1));
    if (a.href === undefined) continue;
    const inMain = mStart >= 0 && m.index >= mStart && m.index < mEnd;
    const r = resolveLink(a.href, pagePath, baseOrigin);
    links.push({ href: a.href, r, inMain });
    if (inMain) mainLinks.push(a.href);
  }
  for (const href of mainLinks) {
    if (/^tel:/i.test(href)) { cta.tel.push(href.replace(/[^\d+]/g, '').replace(/^tel/i, '')); continue; }
    const wa = href.match(/^https?:\/\/(?:wa\.me\/(\d+)|(?:api|web)\.whatsapp\.com\/send\/?\?(?:[^#]*&)?phone=(\d+))/i);
    if (wa) { cta.whatsapp.push(wa[1] || wa[2]); continue; }
    const r = resolveLink(href, pagePath, baseOrigin);
    if (r && /^\/(book|es\/reservar)\/$/.test(r.key)) {
      const svc = new URLSearchParams(r.query).get('service');
      cta.book.push(r.key + (svc !== null ? '?service=' + svc : ''));
    }
  }
  for (const k of Object.keys(cta)) cta[k] = uniq(cta[k]);
  const robotsTag = meta.find(m => (m.name || '').toLowerCase() === 'robots');
  return {
    lang: (tagsOf(h, 'html')[0] || {}).lang || '',
    title: text((h.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [, ''])[1]),
    description: (meta.find(m => (m.name || '').toLowerCase() === 'description') || {}).content ?? null,
    robots: robotsTag ? robotsTag.content || '' : null,
    canonical: (linkTags.find(l => rel(l, 'canonical')) || {}).href ?? null,
    hreflang,
    h1: [...h.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map(m => text(m[1])),
    hasMain: !!main,
    mainText: text(main).slice(0, 200),
    jsonld: blocks,
    jsonldTypes: uniq(blocks.flatMap(b => b.types)),
    jsonldInvalid: blocks.filter(b => !b.valid).length,
    cta,
    _links: links,
  };
}

// ---------- vercel.json rules ----------
// path-to-regexp subset used by Vercel sources: ":name", ":name*", ":name+", ":name(regex)", "(regex)".
export function sourceRegex(src) {
  let re = '', i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === ':' && /[A-Za-z_]/.test(src[i + 1] || '')) {
      let j = i + 1; while (j < src.length && /\w/.test(src[j])) j++;
      let body = '[^/]+';
      if (src[j] === '(') { let d = 0, k = j; for (; k < src.length; k++) { if (src[k] === '(') d++; else if (src[k] === ')' && --d === 0) break; } body = src.slice(j + 1, k); j = k + 1; }
      const mod = src[j];
      if (mod === '*' || mod === '?') { if (re.endsWith('/')) re = re.slice(0, -1) + `(?:/${mod === '*' ? '.*' : body})?`; else re += `(?:${mod === '*' ? '.*' : body})?`; j++; }
      else if (mod === '+') { re += '.+'; j++; }
      else re += `(?:${body})`;
      i = j; continue;
    }
    if (c === '(') { let d = 0, k = i; for (; k < src.length; k++) { if (src[k] === '(') d++; else if (src[k] === ')' && --d === 0) break; } re += src.slice(i, k + 1); i = k + 1; continue; }
    re += c.replace(/[.+?^${}|[\]\\*]/g, '\\$&'); i++;
  }
  return new RegExp('^' + re + '$');
}

function loadVercel() {
  const v = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
  const prep = (arr, kind) => (arr || []).filter(r => !r.has && !r.missing).map(r => ({ ...r, kind, re: sourceRegex(r.source), exact: !/[:(*]/.test(r.source) }));
  return { redirects: prep(v.redirects, 'redirect'), rewrites: prep(v.rewrites, 'rewrite'), headers: prep(v.headers, 'header') };
}
const toggle = p => p.endsWith('/') ? p.slice(0, -1) || '/' : p + '/';
// First rule that takes the path; exact sources also match with/without trailing slash (as tools/sitemap.mjs does).
const ruleFor = (rules, p) => rules.find(r => r.re.test(p)) || rules.find(r => r.exact && r.re.test(toggle(p)));
function shadowOf(V, p) {
  const r = ruleFor(V.redirects, p);
  if (r) return { kind: 'redirect', source: r.source, destination: r.destination, status: r.statusCode || (r.permanent === false ? 307 : 308) };
  const w = ruleFor(V.rewrites, p);
  if (w) return { kind: 'rewrite', source: w.source, destination: w.destination, status: w.destination === '/api/gone' ? 410 : 200 };
  return null;
}
const xRobotsFor = (V, p) => V.headers.filter(h => h.re.test(p)).flatMap(h => h.headers.filter(x => x.key.toLowerCase() === 'x-robots-tag').map(x => x.value)).join(', ') || null;

// ---------- sitemap ----------
function parseSitemap(xml) {
  const out = {};
  for (const m of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = decode((m[1].match(/<loc>([^<]*)<\/loc>/) || [, ''])[1].trim());
    if (!loc) continue;
    let p; try { p = new URL(loc).pathname; } catch { continue; }
    out[p] = { loc, lastmod: (m[1].match(/<lastmod>([^<]*)<\/lastmod>/) || [, null])[1],
      hreflang: Object.fromEntries([...m[1].matchAll(/<xhtml:link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)"/g)].map(x => [x[1], decode(x[2])])) };
  }
  return out;
}

const walk = (dir, rel = '') => readdirSync(dir, { withFileTypes: true }).flatMap(e => {
  if (!e.isDirectory() || SKIP_DIR.test(e.name) || e.name.includes('?')) return [];
  const r = rel + '/' + e.name;
  return [...(existsSync(join(dir, e.name, 'index.html')) ? [r + '/'] : []), ...walk(join(dir, e.name), r)];
});
const localPages = () => ['/', ...walk(root)];

// ---------- inbound links ----------
function addInbound(pages) {
  const inb = {}, inbMain = {};
  for (const [p, e] of Object.entries(pages)) {
    if (!e._links || e.status !== 200) continue; // a redirected or 410 page is never served: its links do not count
    const t = new Set(), tm = new Set();
    for (const l of e._links) if (l.r && l.r.key !== p) { t.add(l.r.key); if (l.inMain) tm.add(l.r.key); }
    t.forEach(k => { inb[k] = (inb[k] || 0) + 1; });
    tm.forEach(k => { inbMain[k] = (inbMain[k] || 0) + 1; });
    e.outLinks = t.size;
  }
  for (const [p, e] of Object.entries(pages)) { e.inbound = inb[p] || 0; e.inboundMain = inbMain[p] || 0; }
}

// ---------- dead links (files mode) ----------
function checkLinks(pages, V) {
  const dead = [], httpOwn = [], toRedirect = [], toGone = [], deadInShadowed = [];
  // a path is served when it is a 200 page, or a file / API route in the repo that no vercel.json rule takes
  const exists = p => {
    if (pages[p]) return pages[p].status === 200 && !pages[p].missing;
    if (shadowOf(V, p)) return false;
    const f = join(root, p);
    if (/^\/api\/[^/]+\/?$/.test(p) && existsSync(join(root, p.replace(/\/$/, '') + '.js'))) return true;
    try { const s = statSync(f); return s.isFile() || existsSync(join(f, 'index.html')); } catch { return false; }
  };
  for (const [from, e] of Object.entries(pages)) for (const l of e._links || []) {
    if (!l.r) continue;
    if (l.r.http && e.status === 200) httpOwn.push({ from, href: l.href });
    const p = l.r.path, k = l.r.key;
    if (exists(p) || exists(k)) continue;
    const sh = shadowOf(V, p) || shadowOf(V, k);
    if (sh && sh.status === 410) { toGone.push({ from, href: l.href, rule: sh.source }); continue; }
    if (sh) { toRedirect.push({ from, href: l.href, to: sh.destination, status: sh.status }); continue; }
    if (GONE.test(p)) { toGone.push({ from, href: l.href, rule: 'legacy-urls GONE regex (no vercel.json rewrite)' }); continue; }
    (e.status === 200 ? dead : deadInShadowed).push({ from, href: l.href, target: k });
  }
  const dedupe = a => [...new Map(a.map(x => [JSON.stringify(x), x])).values()];
  // dead/toRedirect/toGone: links on served pages; deadInShadowed: links on pages that vercel.json redirects (never served)
  const live = a => a.filter(x => pages[x.from]?.status === 200);
  return { dead: dedupe(dead), httpOwn: dedupe(httpOwn), toRedirect: dedupe(live(toRedirect)), toGone: dedupe(live(toGone)), deadInShadowed: dedupe(deadInShadowed) };
}

// ---------- snapshot ----------
function args(argv) {
  const o = { _: [], header: [] };
  for (const a of argv) {
    const m = a.match(/^--([^=]+)(?:=([\s\S]*))?$/);
    if (!m) o._.push(a); else if (m[1] === 'header') o.header.push(m[2]); else o[m[1]] = m[2] ?? true;
  }
  return o;
}
const gitHead = () => { try { return execFileSync('git', ['rev-parse', '--short=8', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(); } catch { return null; } };

function finish(pages, sitemap) {
  for (const [p, e] of Object.entries(pages)) {
    e.url = ORIGIN + p; e.path = p; e.inSitemap = !!sitemap[p]; e.lastmod = sitemap[p]?.lastmod ?? null;
  }
  addInbound(pages);
  const out = {};
  for (const p of Object.keys(pages).sort()) { const { _links, ...rest } = pages[p]; out[p] = rest; }
  return out;
}

function snapshotFiles(o) {
  const V = loadVercel();
  const sitemap = existsSync(join(root, 'sitemap.xml')) ? parseSitemap(readFileSync(join(root, 'sitemap.xml'), 'utf8')) : {};
  const pages = {};
  for (const p of localPages()) {
    const h = readFileSync(join(root, p, 'index.html'), 'utf8');
    const sh = shadowOf(V, p);
    pages[p] = { status: sh ? sh.status : 200, location: sh?.kind === 'redirect' ? sh.destination : null, shadowedBy: sh, xRobots: xRobotsFor(V, p), ...extract(h, p) };
  }
  for (const p of Object.keys(sitemap)) if (!pages[p]) pages[p] = { status: 404, missing: true, shadowedBy: shadowOf(V, p) };
  const lc = o['check-links'] ? checkLinks(pages, V) : null;
  const res = { meta: { tool: 'seo-baseline', mode: 'files', generatedAt: new Date().toISOString(), git: gitHead(), origin: ORIGIN }, pages: finish(pages, sitemap) };
  if (lc) res.linkCheck = lc;
  return res;
}

async function snapshotHttp(o) {
  const base = String(o.base || '').replace(/\/+$/, '');
  if (!/^https?:\/\//.test(base)) throw new Error('--base=<http(s) URL> is required for --from=http');
  const baseOrigin = new URL(base).origin;
  const headers = { 'user-agent': UA };
  for (const h of o.header) { const i = h.indexOf(':'); if (i > 0) headers[h.slice(0, i).trim()] = h.slice(i + 1).trim(); }
  const get = async (url) => {
    const r = await fetch(url, { redirect: 'manual', headers, signal: AbortSignal.timeout(15000) });
    const body = /text\/html|xml/i.test(r.headers.get('content-type') || '') || r.status === 200 ? await r.text() : (await r.arrayBuffer(), '');
    return { status: r.status, location: r.headers.get('location'), xRobots: r.headers.get('x-robots-tag'), type: r.headers.get('content-type'), body };
  };
  let sitemap = {};
  try { const s = await get(base + '/sitemap.xml'); if (s.status === 200) sitemap = parseSitemap(s.body); else console.error('sitemap.xml: HTTP ' + s.status); }
  catch (e) { console.error('sitemap.xml: ' + e.message); }
  const list = new Set(Object.keys(sitemap));
  if (o.paths) String(o.paths).split(',').map(s => s.trim()).filter(Boolean).forEach(p => list.add(p));
  if (!o['no-local-paths']) localPages().forEach(p => list.add(p));
  const paths = [...list].sort(), pages = {};
  let next = 0;
  const worker = async () => {
    while (next < paths.length) {
      const p = paths[next++];
      try {
        const r = await get(base + p);
        const e = { status: r.status, location: r.location, xRobots: r.xRobots, contentType: r.type };
        if (r.status >= 300 && r.status < 400) e.shadowedBy = { kind: 'redirect', destination: r.location, status: r.status };
        if (r.status === 200 && /html/i.test(r.type || '')) Object.assign(e, extract(r.body, p, baseOrigin));
        pages[p] = e;
      } catch (err) { pages[p] = { status: 0, error: String(err.message || err) }; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, Number(o.concurrency) || 6) }, worker));
  return { meta: { tool: 'seo-baseline', mode: 'http', generatedAt: new Date().toISOString(), base, git: gitHead(), origin: ORIGIN }, pages: finish(pages, sitemap) };
}

// ---------- compare ----------
const isNoindex = (e, ignoreX) => /noindex|\bnone\b/i.test(e.robots || '') || (!ignoreX && /noindex|\bnone\b/i.test(e.xRobots || ''));
const sameList = (a, b) => JSON.stringify(a || []) === JSON.stringify(b || []);
const q = s => s === null || s === undefined ? '(none)' : JSON.stringify(s);

export function compare(A, B, { ignoreX = false } = {}) {
  const loss = [], change = [], added = [];
  const L = (p, m) => loss.push([p, m]), C = (p, m) => change.push([p, m]);
  const paths = uniq([...Object.keys(A.pages), ...Object.keys(B.pages)]);
  for (const p of paths) {
    const a = A.pages[p], b = B.pages[p];
    if (!a) { added.push([p, `status ${b.status}${b.inSitemap ? ', en sitemap' : ''}${b.title ? ' — ' + b.title : ''}`]); continue; }
    if (!b) { (a.status === 200 ? L : C)(p, `URL desaparecida (antes status ${a.status}${a.inSitemap ? ', en sitemap' : ''})`); continue; }
    if (a.status === 200 && b.status !== 200) { L(p, `status 200 → ${b.status}${b.location ? ' → ' + b.location : ''}`); continue; }
    if (a.status !== b.status) C(p, `status ${a.status} → ${b.status}${b.location ? ' → ' + b.location : ''}`);
    if (a.status !== 200 || b.status !== 200) continue;
    if (a.inSitemap && !b.inSitemap) L(p, 'sale del sitemap');
    if (!a.inSitemap && b.inSitemap) C(p, 'entra al sitemap');
    if (!isNoindex(a, ignoreX) && isNoindex(b, ignoreX)) L(p, `pasa a noindex (robots ${q(b.robots)}, X-Robots-Tag ${q(b.xRobots)})`);
    if (isNoindex(a, ignoreX) && !isNoindex(b, ignoreX)) C(p, 'deja de ser noindex');
    if ((a.canonical ?? null) !== (b.canonical ?? null)) L(p, `canonical ${q(a.canonical)} → ${q(b.canonical)}`);
    for (const [lang, href] of Object.entries(a.hreflang || {})) {
      const nh = (b.hreflang || {})[lang];
      if (nh === undefined) L(p, `hreflang ${lang} perdido (${href})`);
      else if (nh !== href) L(p, `hreflang ${lang} cambia ${href} → ${nh}`);
    }
    for (const lang of Object.keys(b.hreflang || {})) if (!(lang in (a.hreflang || {}))) C(p, `hreflang ${lang} nuevo (${b.hreflang[lang]})`);
    if (a.lang !== b.lang) C(p, `lang ${q(a.lang)} → ${q(b.lang)}`);
    if (a.title !== b.title) C(p, `title ${q(a.title)} → ${q(b.title)}`);
    if ((a.description ?? null) !== (b.description ?? null)) C(p, `meta description ${q(a.description)} → ${q(b.description)}`);
    if (!sameList(a.h1, b.h1)) ((a.h1 || []).length && !(b.h1 || []).length ? L : C)(p, `H1 ${q(a.h1)} → ${q(b.h1)}`);
    const lostTypes = (a.jsonldTypes || []).filter(t => !(b.jsonldTypes || []).includes(t));
    if (lostTypes.length) L(p, `JSON-LD @type eliminado: ${lostTypes.join(', ')}`);
    if ((b.jsonldInvalid || 0) > (a.jsonldInvalid || 0)) L(p, `JSON-LD inválido: ${b.jsonld.filter(x => !x.valid).map(x => x.error).join(' | ')}`);
    const newTypes = (b.jsonldTypes || []).filter(t => !(a.jsonldTypes || []).includes(t));
    if (newTypes.length) C(p, `JSON-LD @type nuevo: ${newTypes.join(', ')}`);
    const ai = a.inbound || 0, bi = b.inbound || 0;
    if (ai > 0 && bi === 0) L(p, `enlaces internos entrantes ${ai} → 0`);
    else if (ai > 0 && bi < ai * 0.7) L(p, `enlaces internos entrantes ${ai} → ${bi} (−${Math.round((1 - bi / ai) * 100)} %)`);
    else if ((a.inboundMain || 0) > 0 && (b.inboundMain || 0) === 0) C(p, `enlaces entrantes desde <main> ${a.inboundMain} → 0`);
    for (const k of ['dataBook', 'tel', 'whatsapp', 'book', 'form']) {
      const x = a.cta?.[k] || [], y = b.cta?.[k] || [];
      const gone = x.filter(v => !y.includes(v)), plus = y.filter(v => !x.includes(v));
      if (x.length && !y.length) L(p, `CTA eliminado en <main>: ${k} (${x.join(', ')})`);
      else if (gone.length) C(p, `CTA ${k} quitado: ${gone.join(', ')}${plus.length ? '; nuevo: ' + plus.join(', ') : ''}`);
      else if (plus.length) C(p, `CTA ${k} nuevo: ${plus.join(', ')}`);
    }
  }
  return { loss, change, added };
}

function compareReport(A, B, r, files) {
  const by = list => { const m = new Map(); for (const [p, s] of list) m.set(p, [...(m.get(p) || []), s]); return m; };
  const sec = (title, list) => {
    if (!list.length) return `## ${title}\n\nNinguna.\n`;
    let s = `## ${title} (${list.length})\n\n`;
    for (const [p, msgs] of by(list)) s += `- \`${p}\`\n${msgs.map(m => `  - ${m}`).join('\n')}\n`;
    return s;
  };
  const cnt = S => Object.values(S.pages).filter(e => e.inSitemap).length;
  return `# Comparación SEO\n\n- Base: \`${files[0]}\` (${A.meta.mode}${A.meta.base ? ' ' + A.meta.base : ''}, git ${A.meta.git}, ${A.meta.generatedAt})\n- Nueva: \`${files[1]}\` (${B.meta.mode}${B.meta.base ? ' ' + B.meta.base : ''}, git ${B.meta.git}, ${B.meta.generatedAt})\n- URLs en sitemap: ${cnt(A)} → ${cnt(B)}; páginas: ${Object.keys(A.pages).length} → ${Object.keys(B.pages).length}\n- **PÉRDIDAS (bloqueantes): ${r.loss.length}** · Cambios a revisar: ${r.change.length} · Nuevas: ${r.added.length}\n\n${sec('PÉRDIDAS (LOSS, bloqueantes)', r.loss)}\n${sec('CAMBIOS (CHANGE, revisar)', r.change)}\n${sec('NUEVAS (NEW)', r.added)}`;
}

// ---------- vs-csv (earlier static audit) ----------
function parseCsv(s) {
  s = s.replace(/^\uFEFF/, '');
  const rows = []; let row = [], cur = '', inq = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inq) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else inq = false; } else cur += c; }
    else if (c === '"') inq = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}

function vsCsv(S, csvText, focus) {
  const [head, ...rows] = parseCsv(csvText);
  const recs = rows.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
  const col = i => head[i];
  const audit = new Map(recs.map(r => { let p; try { p = new URL(r[col(0)]).pathname; } catch { p = r[col(0)]; } return [p, r]; }));
  const sm = Object.values(S.pages).filter(e => e.inSitemap).map(e => e.path);
  const smSet = new Set(sm);
  const addedSince = sm.filter(p => !audit.has(p)).sort();
  const goneSince = [...audit.keys()].filter(p => !smSet.has(p)).sort();
  const en = sm.filter(p => !p.startsWith('/es/')).length;
  const outside = Object.values(S.pages).filter(e => !e.inSitemap);
  const ctaCell = e => !e || e.status !== 200 ? '—' : [
    e.cta.dataBook.length ? 'data-book: ' + e.cta.dataBook.join(' ') : '', e.cta.book.length ? 'reserva: ' + e.cta.book.length : '',
    e.cta.tel.length ? 'tel' : '', e.cta.whatsapp.length ? 'WhatsApp' : '', e.cta.form.length ? 'form: ' + e.cta.form.join(' ') : ''].filter(Boolean).join(' · ') || '**ninguno**';
  const commercial = e => e && (e.cta.dataBook.length || e.cta.book.length || e.cta.tel.length || e.cta.whatsapp.length || e.cta.form.length);
  const diffs = [];
  for (const [p, r] of audit) {
    const e = S.pages[p];
    if (!e || e.status !== 200) continue;
    const d = [];
    if (decode(r[col(1)]) !== e.title) d.push(`title: CSV ${q(decode(r[col(1)]))} → hoy ${q(e.title)}`);
    if (String(e.h1.length) !== String(r[col(3)]).trim()) d.push(`H1: CSV ${r[col(3)]} → hoy ${e.h1.length}`);
    const canonOk = e.canonical === ORIGIN + p ? 'Sí' : 'No';
    if (canonOk !== r[col(2)].trim()) d.push(`canonical propio: CSV ${r[col(2)]} → hoy ${canonOk}`);
    const noNoindex = isNoindex(e) ? 'No' : 'Sí';
    if (noNoindex !== r[col(4)].trim()) d.push(`sin noindex: CSV ${r[col(4)]} → hoy ${noNoindex}`);
    const csvBook = (r[col(8)] || '').trim(), nowBook = e.cta.dataBook.filter(v => v !== '(all)').join(' ') || '—'; // the audit counted concrete data-book values only
    if (csvBook.split(/\s+/).sort().join(' ') !== nowBook.split(/\s+/).sort().join(' ')) d.push(`data-book en main: CSV ${q(csvBook)} → hoy ${q(nowBook)}`);
    const nowWa = e.cta.whatsapp.length ? 'Sí' : 'No';
    if (nowWa !== (r[col(9)] || '').trim()) d.push(`WhatsApp en main: CSV ${r[col(9)]} → hoy ${nowWa}`);
    if (d.length) diffs.push([p, d]);
  }
  let s = `# Línea base SEO vs auditoría estática (CSV)\n\n- Snapshot: ${S.meta.mode}, git ${S.meta.git}, ${S.meta.generatedAt}\n- URLs en sitemap hoy: **${sm.length}** (EN ${en} · ES ${sm.length - en}); URLs en el CSV: ${audit.size}\n- Páginas \`*/index.html\` fuera del sitemap: ${outside.length} (${outside.filter(e => e.status === 200 && !isNoindex(e)).length} responden 200 sin noindex; ${outside.filter(e => e.status !== 200).length} tapadas por redirect/410 en vercel.json)\n\n`;
  s += `## URLs del sitemap añadidas desde la auditoría (${addedSince.length})\n\n${addedSince.map(p => `- \`${p}\` — ${S.pages[p].title}`).join('\n') || 'Ninguna.'}\n\n`;
  s += `## URLs del CSV que ya no están en el sitemap (${goneSince.length})\n\n${goneSince.map(p => { const e = S.pages[p]; return `- \`${p}\` — ${e ? `status ${e.status}${e.location ? ' → ' + e.location : ''}${isNoindex(e) ? ', noindex' : ''}` : 'sin página en el repo'}`; }).join('\n') || 'Ninguna.'}\n\n`;
  if (focus.length) {
    s += `## Páginas foco: CTA dentro de <main>\n\n| URL | CSV data-book en main | CSV WhatsApp en main | Hoy en <main> | Enlaces entrantes (total / desde main) |\n|---|---|---|---|---|\n`;
    for (const p of sm.filter(p => focus.some(f => p.startsWith(f)))) {
      const r = audit.get(p) || {}, e = S.pages[p];
      s += `| \`${p}\` | ${r[col(8)] ?? 'n/d'} | ${r[col(9)] ?? 'n/d'} | ${ctaCell(e)} | ${e.inbound} / ${e.inboundMain} |\n`;
    }
    s += '\n';
  }
  const noCta = sm.filter(p => !commercial(S.pages[p]));
  s += `## URLs del sitemap sin ningún CTA (data-book, reserva, tel, WhatsApp, formulario) en <main> (${noCta.length})\n\n${noCta.map(p => `- \`${p}\``).join('\n') || 'Ninguna.'}\n\n`;
  s += `## Diferencias con el CSV (${diffs.length} URLs)\n\n${diffs.map(([p, d]) => `- \`${p}\`\n${d.map(x => '  - ' + x).join('\n')}`).join('\n') || 'Ninguna.'}\n\n`;
  s += `## CTA en <main> por URL del sitemap\n\n| URL | data-book | reserva (/book/, /es/reservar/) | tel | WhatsApp | form | JSON-LD | entrantes |\n|---|---|---|---|---|---|---|---|\n`;
  for (const p of sm) { const e = S.pages[p]; s += `| \`${p}\` | ${e.cta.dataBook.join(' ') || '—'} | ${e.cta.book.join(' ') || '—'} | ${e.cta.tel.length || '—'} | ${e.cta.whatsapp.length || '—'} | ${e.cta.form.join(' ') || '—'} | ${e.jsonldTypes.join(', ') || '—'}${e.jsonldInvalid ? ' (inválido)' : ''} | ${e.inbound} |\n`; }
  if (S.linkCheck) {
    const L = S.linkCheck;
    s += `\n## Enlaces internos (--check-links)\n\n- Rotos (sin página, sin redirect, sin 410): **${L.dead.length}**\n- A http:// del propio dominio: **${L.httpOwn.length}**\n- A URLs que redirigen: ${L.toRedirect.length}\n- A URLs 410 / GONE: ${L.toGone.length}\n- Rotos en páginas que vercel.json redirige (no se sirven): ${L.deadInShadowed.length}\n\n`;
    if (L.dead.length) s += `### Rotos\n\n${L.dead.map(x => `- \`${x.from}\` → \`${x.href}\``).join('\n')}\n\n`;
    if (L.httpOwn.length) s += `### http:// propio\n\n${L.httpOwn.map(x => `- \`${x.from}\` → \`${x.href}\``).join('\n')}\n\n`;
    if (L.toGone.length) s += `### A 410 / GONE\n\n${L.toGone.map(x => `- \`${x.from}\` → \`${x.href}\` (${x.rule})`).join('\n')}\n\n`;
    if (L.deadInShadowed.length) s += `### Rotos en páginas redirigidas (no se sirven; solo importan si se reactivan)\n\n${L.deadInShadowed.map(x => `- \`${x.from}\` → \`${x.href}\``).join('\n')}\n\n`;
    if (L.toRedirect.length) s += `### A redirecciones\n\n${L.toRedirect.map(x => `- \`${x.from}\` → \`${x.href}\` (${x.status} → ${x.to})`).join('\n')}\n`;
  }
  return s;
}

// ---------- CLI ----------
const write = (file, data) => { mkdirSync(dirname(resolve(file)), { recursive: true }); writeFileSync(file, data); };

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const o = args(rest);
  if (cmd === 'snapshot') {
    const from = o.from || 'files';
    const S = from === 'http' ? await snapshotHttp(o) : from === 'files' ? snapshotFiles(o) : null;
    if (!S) throw new Error('--from must be files or http');
    if (o['check-links'] && from === 'http') console.error('--check-links works on --from=files only');
    const all = Object.values(S.pages), sm = all.filter(e => e.inSitemap);
    console.log(`${from}: ${all.length} pages, ${sm.length} in sitemap (EN ${sm.filter(e => !e.path.startsWith('/es/')).length} · ES ${sm.filter(e => e.path.startsWith('/es/')).length}), ${all.length - sm.length} outside sitemap`);
    const st = {}; all.forEach(e => { st[e.status] = (st[e.status] || 0) + 1; }); console.log('status: ' + JSON.stringify(st));
    if (S.linkCheck) { const L = S.linkCheck; console.log(`links on served pages: dead ${L.dead.length}, http:// own ${L.httpOwn.length}, to redirects ${L.toRedirect.length}, to 410/GONE ${L.toGone.length}; dead links on redirected (unserved) pages: ${L.deadInShadowed.length}`); L.dead.forEach(x => console.log(`  DEAD ${x.from} -> ${x.href}`)); L.httpOwn.forEach(x => console.log(`  HTTP ${x.from} -> ${x.href}`)); }
    if (o.out) { write(o.out, JSON.stringify(S, null, 1) + '\n'); console.log('wrote ' + o.out); }
    else console.log(JSON.stringify(S, null, 1));
  } else if (cmd === 'compare') {
    const [fa, fb] = o._;
    if (!fa || !fb) throw new Error('usage: compare <base.json> <new.json> [--out=report.md]');
    const A = JSON.parse(readFileSync(fa, 'utf8')), B = JSON.parse(readFileSync(fb, 'utf8'));
    const r = compare(A, B, { ignoreX: !!o['ignore-x-robots'] });
    const md = compareReport(A, B, r, [fa, fb]);
    if (o.out) { write(o.out, md); console.log('wrote ' + o.out); }
    console.log(`LOSS ${r.loss.length} · CHANGE ${r.change.length} · NEW ${r.added.length}`);
    r.loss.forEach(([p, m]) => console.log(`  LOSS ${p}: ${m}`));
    process.exitCode = r.loss.length ? 1 : 0;
  } else if (cmd === 'vs-csv') {
    const [fs, fc] = o._;
    if (!fs || !fc) throw new Error('usage: vs-csv <snapshot.json> <audit.csv> [--out=report.md] [--focus=/a/,/b/]');
    const md = vsCsv(JSON.parse(readFileSync(fs, 'utf8')), readFileSync(fc, 'utf8'), o.focus ? String(o.focus).split(',').filter(Boolean) : []);
    if (o.out) { write(o.out, md); console.log('wrote ' + o.out); } else console.log(md);
  } else {
    console.log('usage: node tools/seo-baseline.mjs snapshot|compare|vs-csv ... (see the header of this file)');
    process.exitCode = cmd ? 2 : 0;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(e => { console.error(e.message || e); process.exitCode = 2; });
