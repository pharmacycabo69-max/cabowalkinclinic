// Builds sitemap.xml from the pages in the repo, so it never drifts from what is published.
//
// A page is listed only when ALL of these hold:
//   - it is a */index.html outside the excluded folders (tools, docs, _drafts, api, assets, wp-*, .private ...);
//   - its meta robots says index (no "noindex");
//   - its canonical points to itself;
//   - no vercel.json redirect or rewrite (308/410) takes its URL;
//   - it is not on EXCLUDE (confirmation, payment or team pages).
//
// lastmod changes only when the page's own content changes (title, meta description and <main> text),
// not when the shared header/footer or asset links are regenerated. The content fingerprints live in
// tools/sitemap.lock.json (excluded from deploy). Hreflang pairs are copied from each page's <link rel="alternate">.
//
// usage: node tools/sitemap.mjs            write sitemap.xml and the lock file
//        node tools/sitemap.mjs --check    exit 1 if sitemap.xml is out of date (used by tools/test.mjs)
//        node tools/sitemap.mjs --report   print every page with the reason it is listed or left out
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';

export const ORIGIN = 'https://www.cabowalkinclinic.com';
const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const LOCK = join(root, 'tools', 'sitemap.lock.json');

// Never listed, whatever their meta says: confirmations, payments, team pages.
export const EXCLUDE = new Set(['/thanks/']);
const SKIP_DIR = /^(\.|_|node_modules$|tools$|docs$|api$|assets$|images$|wp-)/;

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mazatlan' }).format(new Date());

const walk = (dir, rel = '') => readdirSync(dir, { withFileTypes: true }).flatMap(e => {
  if (!e.isDirectory() || SKIP_DIR.test(e.name) || e.name.includes('?')) return [];
  const r = rel + '/' + e.name;
  return [...(existsSync(join(dir, e.name, 'index.html')) ? [r + '/'] : []), ...walk(join(dir, e.name), r)];
});

export const fingerprint = h => {
  const title = (h.match(/<title>([\s\S]*?)<\/title>/i) || [, ''])[1];
  const desc = (h.match(/<meta\s+name="description"\s+content="([^"]*)"/i) || [, ''])[1];
  const main = (h.match(/<main[\s\S]*<\/main>/i) || [''])[0]
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/\s(?:src|srcset|href)="\/assets\/[^"]*"/g, '') // versioned asset names are not content
    .replace(/href="https:\/\/www\.google\.com\/maps\/(?:dir|search)\/\?api=1&amp;[^"]*ChIJJxfywoZLr4YR04qw_ptwW-A"/g, 'href="https://maps.app.goo.gl/6KLir6R7JC4PyAMd6"') // V28: same place, link chosen by intent (not content)
    .replace(/\s+/g, ' ').trim();
  return crypto.createHash('sha256').update(title + '\n' + desc + '\n' + main).digest('hex').slice(0, 16);
};

// Date of the commit that introduced the page's current content (walks back while the fingerprint is unchanged).
// Used only for pages without a lock entry; a page that is not committed yet gets today.
const contentDate = (file, fp) => {
  const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1e8 });
  let date = null;
  try {
    for (const line of git(['log', '--format=%H %cs', '--', file]).trim().split(/\r?\n/).filter(Boolean)) {
      const [sha, d] = line.split(' ');
      if (fingerprint(git(['show', sha + ':' + file])) !== fp) break;
      date = d;
    }
  } catch { /* no history */ }
  return date || today();
};

export function classify() {
  const vercel = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
  const norm = s => s.replace(/\/?$/, '/');
  const taken = new Set([...vercel.redirects, ...(vercel.rewrites || [])].filter(r => !r.has && !/[:(*]/.test(r.source)).map(r => norm(r.source)));
  const out = [];
  for (const p of ['/', ...walk(root)]) {
    const h = readFileSync(join(root, p, 'index.html'), 'utf8');
    const robots = (h.match(/<meta\s+name="robots"\s+content="([^"]*)"/i) || [, ''])[1];
    const canonical = (h.match(/<link\s+rel="canonical"\s+href="([^"]*)"/i) || [, ''])[1];
    const alts = [...h.matchAll(/<link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)"/gi)].map(m => ({ lang: m[1], href: m[2] }));
    let reason = '';
    if (taken.has(p)) reason = 'redirected or gone (vercel.json)';
    else if (EXCLUDE.has(p)) reason = 'private / confirmation page';
    else if (/noindex/i.test(robots)) reason = 'noindex';
    else if (canonical !== ORIGIN + p) reason = 'canonical points elsewhere: ' + (canonical || 'none');
    out.push({ p, h, alts, listed: !reason, reason, file: (p + 'index.html').slice(1) });
  }
  return out;
}

export function build({ write = false } = {}) {
  const lock = existsSync(LOCK) ? JSON.parse(readFileSync(LOCK, 'utf8')) : {};
  const pages = classify().filter(x => x.listed);
  const next = {};
  for (const x of pages) {
    const fp = fingerprint(x.h), prev = lock[x.p];
    const lastmod = !prev ? contentDate(x.file, fp) : prev.fp === fp ? prev.lastmod : today();
    next[x.p] = { fp, lastmod };
  }
  const order = p => (p === '/' ? '0' : p === '/es/' ? '1' : '2') + p;
  pages.sort((a, b) => order(a.p).localeCompare(order(b.p)));
  const listed = new Set(pages.map(x => x.p));
  const esc = s => s.replace(/&/g, '&amp;');
  const body = pages.map(x => {
    // hreflang only when every alternate is itself listed (Google ignores pairs pointing to non-indexable URLs)
    const alts = x.alts.filter(a => a.href.startsWith(ORIGIN));
    const okAlts = alts.length > 1 && alts.every(a => listed.has(a.href.replace(ORIGIN, '')));
    const links = okAlts ? alts.map(a => `\n    <xhtml:link rel="alternate" hreflang="${a.lang}" href="${esc(a.href)}"/>`).join('') : '';
    return `  <url>\n    <loc>${esc(ORIGIN + x.p)}</loc>\n    <lastmod>${next[x.p].lastmod}</lastmod>${links}\n  </url>`;
  }).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${body}\n</urlset>\n`;
  const lockText = JSON.stringify(Object.fromEntries(Object.keys(next).sort().map(k => [k, next[k]])), null, 1) + '\n';
  if (write) { writeFileSync(join(root, 'sitemap.xml'), xml); writeFileSync(LOCK, lockText); }
  return { xml, lockText, pages };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = process.argv[2];
  if (arg === '--report') {
    for (const x of classify()) console.log((x.listed ? 'LISTED  ' : 'skipped ') + x.p + (x.reason ? '  (' + x.reason + ')' : ''));
  } else if (arg === '--check') {
    const cur = readFileSync(join(root, 'sitemap.xml'), 'utf8').replace(/\r\n/g, '\n'); // Windows checkouts may hold CRLF
    const { xml } = build();
    if (cur !== xml) { console.log('sitemap.xml is out of date: run node tools/sitemap.mjs'); process.exit(1); }
    console.log('sitemap.xml up to date');
  } else {
    const { pages } = build({ write: true });
    console.log(`sitemap.xml: ${pages.length} URLs`);
  }
}
