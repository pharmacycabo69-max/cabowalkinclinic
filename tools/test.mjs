// Automated checks for the V4/V6 rules. No network, no real payments: Stripe, Resend, CRM, QuickTurno and UltraMsg are
// mocked, and the register uses the in-memory backend. These are SIMULATED integrations: they prove our code paths,
// not that the external services are configured (see docs/V6_TEST_RESULTS.md).
// usage: node tools/test.mjs
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import crypto from 'node:crypto';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const require = createRequire(join(root, 'api', 'x.js'));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };

// ---------- live pages ----------
const vercel = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
const redirected = new Set(vercel.redirects.filter(r => !r.has).map(r => r.source.replace(/\/?$/, '/')));
const walk = (dir, rel = '') => readdirSync(dir, { withFileTypes: true }).flatMap(e => {
  if (!e.isDirectory() || /^(\.|node_modules|tools|docs|_drafts|assets|api|images|wp-)/.test(e.name)) return [];
  const r = rel + '/' + e.name;
  return [...(existsSync(join(dir, e.name, 'index.html')) ? [r + '/'] : []), ...walk(join(dir, e.name), r)];
});
const pages = ['/', ...walk(root)].filter(p => !redirected.has(p)).map(p => ({ p, h: readFileSync(join(root, p, 'index.html'), 'utf8') }));
const live = pages.filter(x => !/noindex/.test(x.h) || x.p === '/thanks/');
const text = h => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
const main = h => (h.match(/<main[\s\S]*<\/main>/) || [''])[0];
ok(live.length >= 40, 'expected >=40 live pages, got ' + live.length);

// ---------- 1. master catalog: one source for checkout, request API and wizard ----------
const CAT = require('./_catalog.json');
const S = CAT.services;
const wiz = readFileSync(join(root, 'assets/book/book.v20.js'), 'utf8');
const SVm = wiz.match(/\/\*SV\*\/var SV = (\[[\s\S]*?\]);\/\*SV-END\*\//);
const SV = SVm ? JSON.parse(SVm[1]) : [];
ok(SV.length === Object.keys(S).length, 'wizard catalog generated from api/_catalog.json (run node tools/catalog.mjs)');
for (const [k, v] of Object.entries(S)) {
  const w = SV.find(x => x.k === k);
  ok(w && w.p === v.price && w.pay === v.payment && w.n.es === v.es && w.n.en === v.en, `wizard entry for ${k} matches the master catalog`);
}
ok(S['home-doctor'].price === 189 && S['clinic-consult'].price === 99 && S['video-consult'].price === 59 && S['iv-nad'].price === 279 && S['iv-hydration'].price === 159, 'V6 master prices: 189 / 99 / 59 / NAD+ 279 / IV 159');
ok(S['video-consult'].payment === 'request', 'V6: video consultations are not charged with Stripe');
ok(S['clinic-consult'].payment === 'deposit' && CAT.depositShare === 1, 'owner 2026-12-07: online clinic bookings paid in full at booking (walk-in still pays at the clinic)');
ok(['lab', 'xray', 'nursing'].every(k => S[k].price === null && S[k].payment === 'quote'), 'V6: lab, X-ray and nursing are quote-based');
ok(S['iv-group'].price === 119 && S['iv-group'].payment === 'group' && CAT.groupIv.minEligible === 6 && CAT.groupIv.pricePerPerson === 119 && !CAT.groupIv.eligible.includes('iv-nad') && CAT.groupIv.eligible.includes('iv-total-wellness'), 'V12 group policy: $119 per person, 6+ eligible, NAD+ excluded, Total Wellness included');
ok(S['iv-total-wellness'].public !== false && S['iv-total-wellness'].price === 189, 'V12: Total Wellness IV public at $189');
ok(!/cost|margin|costo|margen/i.test(JSON.stringify(S)), 'catalog holds no internal costs or margins (public repo)');
ok(!existsSync(join(root, 'api/_prices.json')), 'old price file removed (single source)');
for (const { p, h } of live) {
  ok(!/\$199\b/.test(text(h)), `${p}: no $199 house-call price`);
  ok(!/\$80\b|\$149\b|\$129\b/.test(text(main(h))), `${p}: no outdated prices ($80/$149/$129)`);
  const mt = text(main(h));
  ok([...mt.matchAll(/\$119\b/g)].every(m => /person|persona|group|grupo/i.test(mt.slice(Math.max(0, m.index - 160), m.index + 160))), `${p}: $119 appears only as the group per-person price`);
}

// ---------- 1a. V13 one CSS bundle, phone layout guards ----------
{
  const bundles = new Set();
  for (const p of ['', 'book', 'es', 'es/reservar', 'iv-therapy', 'home-doctor', 'group-iv-therapy-los-cabos']) {
    const h = readFileSync(join(root, p, 'index.html'), 'utf8');
    const m = h.match(/\/assets\/shared\/cwc\.[0-9a-f]{10}\.css/g) || [];
    ok(m.length === 1, `/${p}: exactly one CSS bundle`); m.forEach((x) => bundles.add(x));
  }
  ok(bundles.size === 1, 'CSS: every page uses the same bundle (node tools/chrome.mjs)');
  const css = readFileSync(join(root, [...bundles][0].slice(1)), 'utf8');
  ok(css.includes('header.top .brand{flex:0 1 auto;min-width:0;overflow:hidden}') && css.includes('.bk-grid>*,.split2>*{min-width:0}'), 'CSS: header and one-column grids cannot widen the page on phones');
  ok(existsSync(join(root, 'assets/shared/cwc.1e850204ef.css')), 'CSS: previous bundle kept for cached pages');
}

// ---------- 1a2. V13 Google rating = public Maps listing; FAQ structured data = visible FAQs ----------
{
  const RATING = '4.8'; // public Google Maps listing, checked 2026-12-15. V2: no fixed review count anywhere (it goes stale), the rating links to Maps
  for (const { p, h } of pages) {
    for (const m of h.matchAll(/<b>(\d\.\d)(?: &#9733;)?(?: Google)?<\/b>/g)) ok(m[1] === RATING, `${p}: Google rating ${m[1]} matches the public listing (${RATING})`);
    ok(!/\b\d{2,3} (?:Google reviews|reviews on Google|reviews from patients|rese(?:ñ|&ntilde;)as)/i.test(h), `${p}: no fixed review count (V2)`);
    const ld = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => { try { return JSON.parse(m[1]); } catch { return null; } });
    ok(!ld.includes(null), `${p}: JSON-LD parses`);
    ok(!/aggregateRating|ratingValue/.test(h), `${p}: no self-published rating markup`);
    const faq = ld.find((j) => j && j['@type'] === 'FAQPage');
    if (faq) {
      const vis = [...h.matchAll(/<details class="faq">([\s\S]*?)<\/summary>/g)].length;
      ok(faq.mainEntity.length === vis, `${p}: FAQPage has the ${vis} visible questions`);
    }
  }
  const hd = readFileSync(join(root, 'home-doctor/index.html'), 'utf8');
  ok(hd.includes('<title>Home &amp; Hotel Doctor in Cabo San Lucas | House Calls in English</title>') && /<h1[^>]*>Home &amp; Hotel Doctor <em>in Cabo San Lucas<\/em><\/h1>/.test(hd), '/home-doctor/: V16 title, V18 H1');
  ok(/Need a home doctor or a doctor at your hotel in Cabo San Lucas\?/.test(hd) && /data-book="home-doctor">(<svg[\s\S]*?<\/svg>)?Book a doctor visit &middot; \$189/.test(hd) && !/arrival window|main symptoms|We handle access/.test(hd), '/home-doctor/: V19 first block (hotel, price, Book a doctor visit), no arrival window');
  ok(/aria-labelledby="hl-t"/.test(hd) && /Call 911 or go to a hospital instead/.test(hd) && (hd.match(/href="\/(english-speaking-doctor-cabo-san-lucas|english-speaking-doctor-san-jose-del-cabo|after-hours-weekend-doctor-cabo|doctor-near-cabo-san-lucas-cruise-port)\/"/g) || []).length >= 4, '/home-doctor/: limits (hospital) and home-doctor cluster links');
  ok(hd.includes('$189') && !/immediate arrival(?! )|guaranteed|any hour/i.test(hd.replaceAll('we do not promise immediate arrival', '')), '/home-doctor/: $189, no immediate/guaranteed promises');
}

// ---------- 1a3. V13 IV pages: owner title, worked group examples, audiences, no invented durations ----------
{
  const iv = readFileSync(join(root, 'iv-therapy/index.html'), 'utf8');
  ok(iv.includes('<title>IV Therapy &amp; IV Drips in Cabo San Lucas | Prices &amp; Hotel Visits</title>') && /<h1[^>]*>Mobile IV Therapy <em>in Cabo San Lucas<\/em><\/h1>/.test(iv), '/iv-therapy/: V23 title, V21 H1');
  { const first = iv.slice(iv.indexOf('<main'), iv.indexOf('</section>', iv.indexOf('<main')));
    ok(/Tourist Corridor or San José del Cabo/.test(first) && /href="#iv-menu">Explore IV drips/.test(first) && /href="\/group-iv-therapy-los-cabos\/">Groups of 6\+/.test(first) && first.length < 3400, '/iv-therapy/: V21 short first block: coverage, price, catalog button, groups as a secondary link'); }
  ok(/Can I book mobile IV therapy for a group staying at a villa\?/.test(iv) && /NAD\+ keeps its \$279 price and does not count toward the 6/.test(iv) && /50% deposit is requested only after we confirm/.test(iv), '/iv-therapy/: group villa FAQ matches the group policy (6+, $119, NAD+ excluded, 50% deposit after confirmation)');
  ok(/aria-labelledby="ivw-t"/.test(iv) && /aria-labelledby="ivs-t"/.test(iv) && /aria-labelledby="ivg-t"/.test(iv) && ['/group-iv-therapy-los-cabos/', '/hangover-iv-drip-cabo-san-lucas/', '/iv-therapy-san-jose-del-cabo/', '/jet-lag-post-flight-iv-los-cabos/'].every((u) => iv.includes(`href="${u}"`)), '/iv-therapy/: areas, individual vs group, safety sections and IV cluster links');
  ok(!/You book online with a 50% deposit/.test(readFileSync(join(root, 'video-doctor-consultation/index.html'), 'utf8')), '/video-doctor-consultation/: never says a deposit is paid online (video visits are never charged with Stripe)');
  for (const p of ['iv-therapy', 'group-iv-therapy-los-cabos', 'es/sueros-iv-cabo', 'es/sueros-iv-para-grupos-cabo', 'hangover-iv-drip-cabo-san-lucas'])
    ok(!/\d+(&ndash;|–|-)\d+ min|\d+ minutes|\d+ minutos/.test(readFileSync(join(root, p, 'index.html'), 'utf8')), `/${p}/: no drip duration published (not confirmed by the medical team)`);
  for (const [p, n] of [['group-iv-therapy-los-cabos', 'per person'], ['es/sueros-iv-para-grupos-cabo', 'por persona']]) {
    const h = readFileSync(join(root, p, 'index.html'), 'utf8');
    const pp = CAT.groupIv.pricePerPerson;
    for (const k of [6, 10, 15, 20]) ok(h.includes(`${k} × $${pp} ${n}</dt><dd>$${(k * pp).toLocaleString('en-US')} `), `/${p}/: example ${k} × $${pp} = $${(k * pp).toLocaleString('en-US')}`);
    ok(pp !== 119 || (h.includes('$714') && h.includes('$1,190') && h.includes('$1,785') && h.includes('$2,380')), `/${p}/: owner examples 714 / 1,190 / 1,785 / 2,380`);
    ok(/aria-labelledby="au-t"/.test(h) && (h.match(/<div class="w"><h3>/g) || []).length === 7, `/${p}/: 7 group audiences inside the page`);
    ok(/not needed by everyone|no es necesario para todos/.test(h) && /consent|consentimiento/.test(h), `/${p}/: optional, individual assessment and consent`);
  }
}

// ---------- 1b. V12 IV widget data = master catalog ----------
{
  const js = readFileSync(join(root, 'assets/iv/iv.v7.js'), 'utf8');
  const m = js.match(/\/\*IVDATA\*\/var IV = (\{[\s\S]*?\});\/\*IVDATA-END\*\//);
  const IVD = m ? JSON.parse(m[1]) : { drips: {}, group: {} };
  ok(Object.keys(IVD.drips).length >= 8, 'IV widget: data generated (node tools/iv.mjs)');
  for (const [k, d] of Object.entries(IVD.drips)) ok(S[k] && d.p === S[k].price && d.n.en === S[k].en && d.n.es === S[k].es, `IV widget: ${k} price and name match the catalog`);
  ok(IVD.group.pp === CAT.groupIv.pricePerPerson && IVD.group.min === CAT.groupIv.minEligible && JSON.stringify(IVD.group.eligible) === JSON.stringify(CAT.groupIv.eligible), 'IV widget: group rule matches the catalog');
  ok(!/gtag\([^)]*items|cwcTrack\([^)]*(items|drip|k\b)/.test(js), 'IV widget: drip choices never passed to analytics');
  for (const p of ['iv-therapy', 'group-iv-therapy-los-cabos', 'es/sueros-iv-cabo', 'es/sueros-iv-para-grupos-cabo']) {
    const h = readFileSync(join(root, p, 'index.html'), 'utf8');
    ok(h.includes('/assets/iv/iv.v8.js') && h.includes('/assets/iv/iv.v5.css'), `/${p}/: IV widget assets loaded`);
    ok(!/images\/iv\/(?!photo\/)/.test(h) && !/beauty-glow/.test(h + js), `/${p}/: no AI pictures of drips or people`);
  }
}

// ---------- 2. claims ----------
for (const { p, h } of live) {
  const t = text(main(h)).replace(/(online requests( received)?|solicitudes en l(?:í|&iacute;)nea) 24\/7/gi, '');
  const bad = t.match(/24\/7(?! emergency)|round-the-clock|around the clock|within (the|an) hour|in \d+ minutes|immediate (response|availability)|COFEPRIS[- ](certified|licensed|approved)|certified by COFEPRIS|\bBotox\b|guaranteed results|we bill your insurance directly|no deductible/i);
  ok(!bad, `${p}: forbidden claim "${bad && bad[0]}"`);
}

// ---------- 3. Dra. Rosibel visibility (V6 §8: responsable sanitaria on the team page) ----------
for (const { p, h } of live) {
  const t = text(h);
  if (/Guadalajara/.test(t)) ok(p === '/about/', `${p}: Rosibel university only on the team page`);
  const withoutLegal = h.replace(/<p class="cwc-legal"[\s\S]*?<\/p>/g, '');
  if (/7408277/.test(text(withoutLegal))) ok(p === '/about/', `${p}: Rosibel cedula only in legal footer and the team page`);
  ok(!/responsable sanitari[ao][^.<]{0,80}(PharmacyDoctors|Cabo Pharmacy|CVU|RMC|CMC)/i.test(t), `${p}: sanitary role never attributed to another establishment`);
}

// ---------- 4. aesthetic medicine retired from this brand (V6 §3) and V6 §9 radiology limits ----------
ok(!existsSync(join(root, 'aesthetic-medicine-cabo', 'index.html')), 'aesthetics page removed');
ok(!existsSync(join(root, 'images', 'aesthetics')), 'aesthetics images removed');
ok((vercel.rewrites || []).some(r => r.source === '/aesthetic-medicine-cabo/' && r.destination === '/api/gone'), 'aesthetics URL answers 410 Gone (no redirect to an unrelated page)');
ok(!vercel.redirects.some(r => /aesthetic/.test(r.source + r.destination)), 'no redirect into or out of aesthetics');
ok(!/aesthetic-medicine-cabo/.test(readFileSync(join(root, 'sitemap.xml'), 'utf8')), 'aesthetics URL out of the sitemap');
ok(!/aesthetic|estética|botox|filler|relleno/i.test(wiz), 'booking wizard and bot have no aesthetics');
for (const { p, h } of pages) ok(!/aesthetic-medicine-cabo|\bBotox\b|dermal filler|lip filler|aumento de labios|toxina botul/i.test(h), `${p}: no aesthetics links or treatments`);
ok(!/T(?:&eacute;|é)cnico Radi(?:&oacute;|ó)logo/.test(pages.map(x => x.h).join('')), 'unverified radiology title not published (V6 §9)');
for (const { p, h } of live) ok(!/(\bCT\b|\bMRI\b|ultrasound|tomograf|resonancia|ultrasonido)[^.<]{0,60}(Quote|Cotizaci)/i.test(text(main(h))), `${p}: no CT / MRI / ultrasound offer until confirmed`);
for (const { p, h } of live) ok(!/X-ray at our|portable unit at your|our X-ray room|in-house X-ray|rayos X en nuestra cl/i.test(h), `${p}: no own radiology facility or unconfirmed portable X-ray claim (incl. schema)`);

// ---------- 4b. V12.1 claims, policy and copy ----------
for (const { p, h } of live) {
  const t = text(main(h));
  ok(!/\b(CT|MRI)\b|ultrasound|tomograf|resonancia|ultrasonido|ecograf/i.test(t) || /do not offer CT, MRI or ultrasound|no ofrecemos/i.test(t), `${p}: CT / MRI / ultrasound only mentioned as not offered`);
  ok(!/partner hospital|hospital aliado|hospital asociado/i.test(h), `${p}: no unsigned hospital partnership`);
  ok(!/free (in-home )?assessment|assessment is free|valoraci[oó]n gratuita|evaluaci[oó]n gratuita/i.test(h), `${p}: no free assessment promise`);
  ok(!/<meta (name|property)="[a-z:]*" content="[^"]*"[a-z:]+" content=/.test(h), `${p}: meta tags not corrupted by $1 back-references`);
}
ok(vercel.redirects.some(r => r.source === '/x-ray-imaging-cabo/' && r.destination === '/radiology-x-ray-cabo-san-lucas/'), 'CT/MRI page redirects to the X-ray page');
{
  const vid = readFileSync(join(root, 'video-doctor-consultation/index.html'), 'utf8');
  ok(!/pay the 50% deposit/i.test(text(main(vid))) && /Nothing is charged online/.test(vid), 'video page: never asks for an online deposit');
  const en = readFileSync(join(root, 'refund-policy/index.html'), 'utf8'), es = readFileSync(join(root, 'es/politica-de-reembolso/index.html'), 'utf8');
  ok(/venue denies access/.test(en) && /refund what was paid for the service not provided/.test(en), 'refund policy EN: venue access rule');
  ok(/niega el acceso/.test(es) && /devolvemos lo pagado por el servicio no prestado/.test(es) && /<html lang="es"/.test(es), 'refund policy ES: venue access rule, lang es');
  ok(/on the day of the service, before each IV/.test(en) && /el día del servicio, antes de cada suero/.test(es), 'refund policy: assessment timing');
  ok(/No charges, penalties or surcharges are ever added automatically/.test(en) && /Nunca se agregan cargos, penalizaciones ni recargos automáticos/.test(es), 'refund policy: no automatic penalties');
  ok(/hreflang="es" href="https:\/\/www\.cabowalkinclinic\.com\/es\/politica-de-reembolso\/"/.test(en), 'refund policy: hreflang pair');
  ok(/politica-de-reembolso/.test(readFileSync(join(root, 'sitemap.xml'), 'utf8')), 'refund policy ES in sitemap');
  const iv2 = readFileSync(join(root, 'assets/iv/iv.v7.js'), 'utf8');
  ok(/Request availability/.test(iv2) && /Solicitar disponibilidad/.test(iv2), 'IV widget: request label for request-mode drips');
  ok(/on the day of the service, before their IV/.test(iv2) && !/each participant has an individual medical assessment, availability/.test(iv2), 'IV widget: consent follows the real order (deposit after confirmation, assessment on the day)');
  ok(/data-pick/.test(iv2) && /X\.howReq/.test(iv2), 'IV widget: comparator has a booking action and how-to-book row');
  ok(/sessionStorage/.test(iv2) && /data-fe=/.test(iv2) && /data-mini/.test(iv2), 'IV widget: draft kept, field errors, summary next to the action');
  ok(/payDep: 'Pay and book'/.test(wiz) && /send: 'Request availability'/.test(wiz) && /send: 'Solicitar disponibilidad'/.test(wiz), 'wizard: full price shown before paying and request label');
  const ivp = readFileSync(join(root, 'iv-therapy/index.html'), 'utf8');
  ok(/href="#iv-menu"/.test(ivp) && ivp.indexOf('id="iv-menu"') < ivp.indexOf('id="wh-t"'), '/iv-therapy/: the catalog is the first section after the hero');
}

// ---------- 5. tracking + tags ----------
const track = readFileSync(join(root, 'assets/shared/track.v6.js'), 'utf8');
ok(/link_url:h\.split\('\?'\)\[0\]/.test(track), 'track.v4 strips WhatsApp ?text= from analytics');
ok(/delete extra\.service/.test(track) && /ev\('booking_start',\{\}\)/.test(track), 'track.v4 never sends the service (study/treatment) to analytics or ads');
ok(/'organic\/google'/.test(track) && /'ai\/'\+rh/.test(track) && /new URL\(document\.referrer\)\.hostname/.test(track) && /!Object\.keys\(got\)\.length&&!old\.t/.test(track) && !/document\.referrer\.slice|ref:document\.referrer/.test(track), 'track.v5 keeps only the referrer class (organic / ai / referral host), never the full referrer URL, and never overrides UTMs');
ok(existsSync(join(root, 'assets/shared/track.v4.js')), 'track.v4 kept for cached pages');
ok(/var e = \{\}; if \(extra && extra\.value\)/.test(wiz) && !/bot_answer_' \+/.test(wiz), 'wizard and bot send no service or topic to analytics');
for (const { p, h } of live) {
  ok(/AW-16881895258/.test(h), `${p}: Google Ads tag present`);
  ok(/\/assets\/shared\/track.v6.js/.test(h), `${p}: conversion tracking script present`);
  ok(!/track\.v[23]\.js|book\.v([89]|1[0-6])\.js|site\.v[2-4]\.js/.test(h), `${p}: no stale asset versions`);
  if (/data-book/.test(h)) ok(/\/assets\/book\/book.v20.js/.test(h), `${p}: booking wizard v20 loaded`);
  ok(!/\b5 PM\b|5:00 PM|09:00-17:00|9:00 a 17:00/.test(h), `${p}: hours are 9:00-23:00 (owner 2026-11-29)`);
  const sb = (h.match(/<div class="stickybar">[\s\S]*?<\/div>/) || [''])[0];
  if (sb) ok(/tel:\+526242261023/.test(sb) && /<button class="sb-ic sb-clara" type="button" data-clara aria-label="Clara, [^"]+">/.test(sb) && /wa\.me/.test(sb) && !/maps\.app\.goo\.gl/.test(sb) && /\/assets\/book\/book\.v20\.js/.test(h), `${p}: V28 mobile bar has call, Clara (booking script loaded) and WhatsApp`);
}
ok(!/gclid|gbraid|wbraid/.test(readFileSync(join(root, 'api/checkout.js'), 'utf8').replace(/\/\/.*$/gm, '')), 'no ad click identifiers sent to Stripe');

// ---------- 6. hreflang pairs reciprocal ----------
for (const { p, h } of live) {
  const alts = [...h.matchAll(/<link rel="alternate" hreflang="(en|es)" href="https:\/\/www\.cabowalkinclinic\.com([^"]+)">/g)].map(m => [m[1], m[2]]);
  for (const [, u] of alts) {
    const other = live.find(y => y.p === u);
    ok(other && other.h.includes(`hreflang="${p.startsWith('/es/') ? 'es' : 'en'}" href="https://www.cabowalkinclinic.com${p}"`), `${p}: hreflang reciprocal with ${u}`);
  }
}
ok(live.some(x => x.p === '/es/reservar/') && /<html lang="es"/.test(live.find(x => x.p === '/es/reservar/').h), 'Spanish booking page exists');
ok(/okStatus: 'Estado: recibida, pendiente de confirmación/.test(wiz) && /failT: 'No pudimos registrar/.test(wiz), 'wizard confirmations and errors translated to Spanish');

// ---------- 7. one H1, canonical, title ----------
for (const { p, h } of live.filter(x => !/noindex/.test(x.h))) {
  ok((h.match(/<h1[\s>]/g) || []).length === 1, `${p}: exactly one H1`);
  ok(new RegExp(`<link rel="canonical" href="https://www\\.cabowalkinclinic\\.com${p.replace(/[/.]/g, '\\$&')}"`).test(h), `${p}: self canonical`);
  for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) { let good = true; try { JSON.parse(m[1]); } catch { good = false; } ok(good, `${p}: JSON-LD parses`); }
}

// ============ server: mocks ============
const mkRes = () => { const r = { code: 200, headers: {}, loc: '', body: '' }; r.status = c => (r.code = c, r); r.send = b => (r.body = b, r); r.json = b => (r.body = b, r); r.end = b => (r.body = b, r); r.setHeader = (k, v) => (r.headers[k] = v); r.redirect = (c, l) => (r.code = c, r.loc = l, r); return r; };
let calls = [];
let failHosts = new Set(), throwHosts = new Set();
globalThis.fetch = async (url, opt = {}) => {
  const u = String(url); const host = new URL(u).host;
  const body = opt.body == null ? '' : String(opt.body);
  calls.push({ url: u, host, headers: opt.headers || {}, body, form: /stripe/.test(host) ? new URLSearchParams(body) : null });
  if (throwHosts.has(host)) { const e = new Error('timeout'); e.name = 'TimeoutError'; throw e; }
  if (failHosts.has(host)) return { ok: false, status: 500, json: async () => ({ error: { type: 'api_error' } }), text: async () => '' };
  if (/stripe/.test(host)) return { ok: true, status: 200, json: async () => ({ url: 'https://checkout.stripe.test/session' }) };
  if (/resend/.test(host) && /\/emails\/[^/]+$/.test(u) && !opt.method) return { ok: true, status: 200, json: async () => ({ id: 'x', last_event: 'delivered' }), text: async () => '' };
  return { ok: true, status: 200, json: async () => ({ id: 'x' }), text: async () => '' };
};
const resetEnv = () => {
  for (const k of ['STRIPE_SECRET_KEY', 'RESEND_API_KEY', 'NOTIFY_EMAIL', 'KV_REST_API_URL', 'KV_REST_API_TOKEN', 'REQUEST_ENCRYPTION_KEY', 'CWC_MEMORY_STORE', 'TURNO_WEBHOOK_URL', 'WEB_PAYMENT_SECRET', 'TURNO_ORG_SLUG', 'AGENDA_MODE', 'ULTRAMSG_INSTANCE', 'ULTRAMSG_TOKEN', 'NOTIFY_WHATSAPP', 'REQUEST_WEBHOOK_URL', 'STRIPE_WEBHOOK_SECRET', 'CRON_SECRET', 'PAYMENT_FULL_APPROVED', 'VERCEL']) delete process.env[k];
  globalThis.__cwcMem = new Map(); calls = []; failHosts = new Set(); throwHosts = new Set();
};
const withStore = () => { process.env.CWC_MEMORY_STORE = '1'; process.env.REQUEST_ENCRYPTION_KEY = 'test-only-key-0123456789abcdef0123456789'; };
const silence = console.error; console.error = () => {};
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mazatlan' }).format(new Date());
const plus = (n) => { const d = new Date(today + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const stripeCall = () => calls.find(c => /stripe/.test(c.host)) || { headers: {}, form: new URLSearchParams() };

// ---------- 8. checkout (Stripe mocked) ----------
resetEnv();
const checkout = require('./checkout.js');
let r = mkRes(); await checkout({ method: 'GET', body: {} }, r); ok(r.code === 405, 'checkout: GET -> 405');
r = mkRes(); await checkout({ method: 'POST', body: { option: 'nope' } }, r); ok(r.code === 400, 'checkout: unknown option -> 400');
r = mkRes(); await checkout({ method: 'POST', body: { option: 'clinic-consult' } }, r); ok(r.code === 303 && /wa\.me/.test(r.loc), 'checkout: no secret -> WhatsApp fallback');
process.env.STRIPE_SECRET_KEY = 'sk_test_mock_only';
// V2 annex B: a visit at the patient's place is never charged without the sealed register (request instead); clinic visits unchanged
calls = []; r = mkRes(); await checkout({ method: 'POST', body: { option: 'home-doctor', name: 'N', phone: '1', location: 'Hotel X room 9', date: plus(3), time: '10:00' } }, r);
ok(r.code === 303 && /\/book\/\?service=home-doctor&confirm=1$/.test(r.loc) && !calls.some((c) => /stripe/.test(c.host)), 'V2 annex B: register down -> house call becomes a request a person coordinates (no charge without a record)');
calls = []; r = mkRes(); await checkout({ method: 'POST', body: { option: 'clinic-consult', name: 'N', phone: '1', date: plus(3), time: '10:00' } }, r);
ok(r.code === 303 && calls.some((c) => /stripe/.test(c.host)) && !/custom_fields|metadata%5Blocation|metadata\[location/.test(calls.find((c) => /stripe/.test(c.host)).body), 'V2 annex B: clinic visit without a place still pays by card as before (no location, no custom field)');
withStore();
for (const k of ['video-consult', 'lab', 'xray', 'iv-group', 'insurance-check']) {
  calls = []; r = mkRes(); await checkout({ method: 'POST', body: { option: k } }, r);
  ok(r.code === 303 && r.loc.endsWith('/book/?service=' + k) && !calls.some(c => /stripe/.test(c.host)), `checkout: ${k} is never charged online (request flow)`);
}
calls = []; r = mkRes(); await checkout({ method: 'POST', body: { option: 'home-doctor', name: 'Test Person', phone: '+1 555 0100', location: 'Hotel test', notes: 'fever and vomiting', gclid: 'G-123', price: '1', amount: '1', date: plus(3), time: '10:00' } }, r);
let st = stripeCall(); let b = st.form;
ok(r.code === 303 && r.loc === 'https://checkout.stripe.test/session', 'checkout: redirects to Stripe session');
ok(b.get('line_items[0][price_data][unit_amount]') === '18900', 'checkout: house call paid in full, $189 = 18900 cents (client price ignored)');
ok(b.get('line_items[0][price_data][currency]') === 'usd', 'checkout: currency fixed to USD on the server');
ok(/^CWC-[2-9A-Z]{4}-[2-9A-Z]{4}$/.test(b.get('client_reference_id') || '') && b.get('metadata[folio]') === b.get('client_reference_id'), 'checkout: opaque folio in client_reference_id and metadata');
ok(/^cwc-[0-9a-f]{40}$/.test(st.headers['Idempotency-Key'] || ''), 'checkout: Stripe idempotency key sent');
ok(+b.get('expires_at') > Date.now() / 1000 + 30 * 60, 'checkout: session expires (>= 30 min, Stripe minimum)');
ok(b.get('payment_intent_data[metadata][total_usd]') === '189', 'checkout: total 189 in metadata');
ok(![...b.keys()].some(k => /notes|gclid|gbraid|wbraid|utm/.test(k)) && ![...b.values()].some(v => /fever|vomit|G-123/.test(v)), 'checkout: notes and ad identifiers never sent to Stripe');
ok(![...b.keys()].some(k => /customer_name|customer_phone/.test(k)) && ![...b.values()].some(v => /Test Person|555 0100/.test(v)), 'checkout: customer name and phone never sent to Stripe (owner 2026-12-07)');
ok(!b.has('phone_number_collection[enabled]'), 'checkout: phone given in the wizard -> Stripe does not ask again');
const k1 = st.headers['Idempotency-Key'];
{ const S0 = require('./_lib/store.js'); await S0.saveRecord(S0.getStore(), { ref: 'CWC-2345-6789', service: 'home-doctor', status: 'received', createdAt: S0.nowIso(), updatedAt: S0.nowIso() }); } // the folio /api/request created first
const same = { option: 'home-doctor', ref: 'CWC-2345-6789', name: 'Test Person', phone: '+1 555 0100', location: 'Hotel test', date: plus(3), time: '10:00' };
calls = []; r = mkRes(); await checkout({ method: 'POST', body: { ...same } }, r);
const kA = stripeCall().headers['Idempotency-Key'];
calls = []; r = mkRes(); await checkout({ method: 'POST', body: { ...same } }, r);
ok(stripeCall().headers['Idempotency-Key'] === kA, 'checkout: double submit with the same folio reuses the same Stripe session');
ok(k1 !== kA, 'checkout: different folio, different session');
calls = []; r = mkRes(); await checkout({ method: 'POST', body: { option: 'clinic-consult' } }, r);
ok(stripeCall().form.get('line_items[0][price_data][unit_amount]') === '9900', 'checkout: clinic visit paid in full, 9900 cents');
// tip (owner 2026-12-06): optional, 0/10/15/20 % of the service price or a custom amount, separate line, server-computed
ok(!stripeCall().form.has('line_items[1][price_data][unit_amount]'), 'checkout: no tip sent -> no tip line');
calls = []; r = mkRes(); await checkout({ method: 'POST', body: { option: 'home-doctor', location: 'x', tip: '15' } }, r);
{ const f = stripeCall().form;
  ok(f.get('line_items[0][price_data][unit_amount]') === '18900' && f.get('line_items[1][price_data][unit_amount]') === '2835', 'checkout: 15% tip of $189 = 2835 cents, service charged in full');
  ok(f.get('metadata[tip_usd]') === '28.35' && /Tip for the care team/.test(f.get('line_items[1][price_data][product_data][name]')), 'checkout: tip labelled and in metadata'); }
calls = []; r = mkRes(); await checkout({ method: 'POST', body: { option: 'home-doctor', location: 'x', tip: '0' } }, r);
ok(!stripeCall().form.has('line_items[1][price_data][unit_amount]'), 'checkout: tip 0 -> no tip line');
calls = []; r = mkRes(); await checkout({ method: 'POST', body: { option: 'home-doctor', location: 'x', tip: '50' } }, r);
ok(!stripeCall().form.has('line_items[1][price_data][unit_amount]'), 'checkout: tip percent outside 0/10/15/20 is ignored');
calls = []; r = mkRes(); await checkout({ method: 'POST', body: { option: 'home-doctor', location: 'x', tip_usd: '25' } }, r);
ok(stripeCall().form.get('line_items[1][price_data][unit_amount]') === '2500', 'checkout: custom tip $25');
calls = []; r = mkRes(); await checkout({ method: 'POST', body: { option: 'home-doctor', location: 'x', tip_usd: '9999' } }, r);
ok(stripeCall().form.get('line_items[1][price_data][unit_amount]') === '18900', 'checkout: custom tip capped at the service price');
ok(/tip: '15'/.test(wiz) && /data-tip/.test(wiz), 'wizard: tip step with 15% pre-selected');
calls = []; r = mkRes(); await checkout({ method: 'POST', body: { option: 'iv-nad', location: 'x' } }, r);
ok(stripeCall().form.get('line_items[0][price_data][unit_amount]') === '27900', 'checkout: NAD+ paid in full at booking (owner 2026-12-07)');
ok(/Pay now by card/.test(wiz) && !/50%/.test(wiz.match(/fineDep:[^\n]*/)[0]), 'wizard v15: full payment copy, no 50% deposit text');
failHosts.add('api.stripe.com');
r = mkRes(); await checkout({ method: 'POST', body: { option: 'home-doctor', location: 'x' } }, r); ok(r.code === 303 && /wa\.me/.test(r.loc), 'checkout: Stripe error -> WhatsApp fallback, no crash');
failHosts = new Set();
const realFetch = globalThis.fetch; globalThis.fetch = async () => { throw new Error('network'); };
r = mkRes(); await checkout({ method: 'POST', body: { option: 'home-doctor', location: 'x' } }, r); ok(r.code === 303 && /wa\.me/.test(r.loc), 'checkout: network failure -> WhatsApp fallback');
globalThis.fetch = realFetch;
withStore(); calls = [];
r = mkRes(); await checkout({ method: 'POST', body: { option: 'home-doctor', location: 'x' } }, r);
const folio = stripeCall().form.get('client_reference_id');
const { getStore, loadRecord } = require('./_lib/store.js');
ok(((await loadRecord(getStore(), folio)) || {}).status === 'payment_pending', 'checkout: payment-pending folio recorded in the register');

// ---------- 9. request API (register + notifications, mocked) ----------
resetEnv();
const request = require('./request.js');
const reqBody = (o = {}) => ({ service: 'home-doctor', name: 'Ana Test', phone: '+1 555 0101', email: 'ana@example.test', location: 'Hotel Test 101', date: plus(2), time: '10:00', notes: 'Gate code 1234', lang: 'en', ...o });
const post = async (body, ip = '1.1.1.1') => { const res = mkRes(); await request({ method: 'POST', headers: { 'x-forwarded-for': ip }, body }, res); return res; };
r = await post(reqBody());
ok(r.code === 503 && r.body.ok === false, 'request: no register and no channel -> 503, never claims it was received');
process.env.RESEND_API_KEY = 're_test'; process.env.NOTIFY_EMAIL = 'team@example.test';
r = await post(reqBody());
ok(r.code === 200 && r.body.ok && r.body.saved === false && r.body.delivered === true, 'request: email only -> received (delivered, not stored)');
withStore();
process.env.ULTRAMSG_INSTANCE = 'i'; process.env.ULTRAMSG_TOKEN = 't'; process.env.NOTIFY_WHATSAPP = '5210000000000';
calls = [];
r = await post(reqBody({ price: 1, amount: 1 }), '2.2.2.2');
const ref1 = r.body.ref;
ok(r.code === 200 && r.body.ok && r.body.saved && r.body.delivered && /^CWC-/.test(ref1 || '') && r.body.status === 'received_pending_confirmation', 'request: stored, delivered, folio and status returned');
const teamMail = calls.find(c => /resend/.test(c.host) && (JSON.parse(c.body).to || []).includes('team@example.test'));
ok(teamMail && teamMail.body.includes(ref1) && teamMail.headers['idempotency-key'] === `req-${ref1}`, 'request: team email carries the folio and an idempotency key');
const clientMail = calls.find(c => /resend/.test(c.host) && (JSON.parse(c.body).to || []).includes('ana@example.test'));
ok(clientMail && /pending confirmation/.test(clientMail.body) && !/Gate code/.test(clientMail.body), 'request: client receipt says pending confirmation, without notes');
const wa = calls.find(c => /ultramsg/.test(c.host));
const waText = wa ? new URLSearchParams(wa.body).get('body') : '';
ok(wa && waText.includes(ref1) && !/Gate code|Ana Test|555/.test(waText), 'request: internal WhatsApp has folio only (no name, phone or notes)');
const rec1 = await loadRecord(getStore(), ref1);
ok(rec1 && rec1.status === 'received' && rec1.sealed && !JSON.stringify(rec1).includes('Ana Test') && !JSON.stringify(rec1).includes('Gate code'), 'request: contact data sealed (encrypted) in the register');
ok(!calls.some(c => /google|doubleclick|facebook/.test(c.host)), 'request: nothing sent to ad platforms');
r = await post(reqBody({ price: 1 }), '2.2.2.2');
ok(r.body.ok && r.body.duplicate && r.body.ref === ref1, 'request: duplicate within 15 min returns the same folio');
r = await post(reqBody({ service: 'home-doctor', location: '' }), '3.3.3.3'); ok(r.code === 400 && r.body.errors && r.body.errors.location, 'request: house call without location -> 400');
r = await post(reqBody({ service: 'test-pago' }), '3.3.3.3'); ok(r.code === 400, 'request: internal test product rejected');
r = await post(reqBody({ service: '../etc' }), '3.3.3.3'); ok(r.code === 400, 'request: unknown service rejected');
r = await post(reqBody({ date: '2020-01-01' }), '3.3.3.3'); ok(r.code === 400 && r.body.errors && r.body.errors.date, 'request: past date rejected');
r = await post(reqBody({ phone: '12' }), '3.3.3.3'); ok(r.code === 400, 'request: invalid phone rejected');
r = await post(reqBody({ website: 'spam' }), '3.3.3.3'); ok(r.code === 400, 'request: honeypot rejected');
calls = []; r = await post(reqBody({ service: 'lab', location: '', name: '<b>Lab</b> User', phone: '+52 624 000 0001' }), '4.4.4.4');
ok(r.body.ok && !calls.some(c => /resend/.test(c.host) && /<b>/.test(c.body)), 'request: HTML stripped from fields');
calls = []; r = await post(reqBody({ service: 'xray', location: '', phone: '+52 624 000 0002', lang: 'es' }), '4.4.4.4');
ok(r.body.ok && /Hola%2C%20envi%C3%A9%20la%20solicitud/.test(r.body.whatsapp || ''), 'request: Spanish folio message for WhatsApp');
r = await post(reqBody({ service: 'partner', company: '', phone: '+52 624 000 0003' }), '4.4.4.4'); ok(r.code === 400 && r.body.errors && r.body.errors.company, 'request: partnership needs a company');
r = await post(reqBody({ service: 'partner', company: 'Hotel Test', location: '', phone: '+52 624 000 0004' }), '4.4.4.4'); ok(r.body.ok, 'request: hotel/concierge partnership request accepted');
let last; for (let i = 0; i < 9; i++) last = await post(reqBody({ phone: '+1 555 01' + (10 + i) }), '9.9.9.9');
ok(last.code === 429, 'request: rate limited after 8 per hour per IP');
calls = []; r = await post(reqBody({ service: 'home-doctor', intent: 'pay', phone: '+1 555 0199' }), '5.5.5.5');
ok(r.body.ok && r.body.status === 'payment_pending' && !calls.some(c => /ultramsg/.test(c.host)) && calls.some(c => /resend/.test(c.host) && /Card payment started/.test(c.body) && /full price being paid online by card, nothing to collect/.test(c.body) && !/50% deposit/.test(c.body)), 'request: pay intent records payment_pending and tells the team');
calls = []; r = await post(reqBody({ service: 'video-consult', intent: 'pay', location: '', phone: '+1 555 0198' }), '5.5.5.5');
ok(r.body.status === 'received_pending_confirmation', 'request: pay intent ignored for services that are not charged online');
failHosts = new Set(['api.resend.com', 'api.ultramsg.com', 'crm.example.test']); process.env.REQUEST_WEBHOOK_URL = 'https://crm.example.test/hook';
r = await post(reqBody({ phone: '+1 555 0177' }), '6.6.6.6');
ok(r.body.ok && r.body.saved && !r.body.delivered, 'request: all channels down -> still stored (honest: saved, not delivered)');
const queued = await getStore().kv.range('idx:notify-retry', 10);
ok(queued.includes(r.body.ref), 'request: undelivered notice queued for retry');
failHosts = new Set(); delete process.env.REQUEST_WEBHOOK_URL;

// ---------- 10. daily reconcile (cron) ----------
const reconcile = require('./reconcile.js');
r = mkRes(); await reconcile({ headers: {} }, r); ok(r.code === 401, 'reconcile: requires CRON_SECRET');
process.env.CRON_SECRET = 'cron-test';
calls = []; r = mkRes(); await reconcile({ headers: { authorization: 'Bearer cron-test' } }, r);
ok(r.code === 200 && r.body.retried >= 1 && calls.some(c => /resend/.test(c.host) && /\(retry\)/.test(c.body)), 'reconcile: failed notices re-sent from the persistent queue');
ok(r.body.digestSent === true && calls.some(c => /daily summary/.test(c.body)) && !calls.some(c => /daily summary/.test(c.body) && /Ana Test|555/.test(c.body)), 'reconcile: daily summary sent every day, folios and counts only');
ok(r.body.kpi && r.body.kpi.month && typeof r.body.kpi.month.requests === 'number', 'reconcile: KPIs returned');
ok(calls.some(c => /resend/.test(c.host) && /daily summary/.test(c.body) && /Team email delivery, last 7 days \(provider events\): delivered \d/.test(c.body)), 'reconcile: team email delivery read from provider events (not only API acceptance)');
ok(calls.some(c => /resend/.test(c.host) && /\/emails\/x$/.test(c.url) && !c.body), 'reconcile: delivery check is a read-only GET');
{
  const { kpis, kpiText } = require('./_lib/kpi.js');
  const now = Date.parse('2026-12-01T20:00:00Z'), iso = h => new Date(now - h * 3600e3).toISOString();
  const recs = [
    { rec: { ref: 'A', service: 'home-doctor', status: 'paid', createdAt: iso(5), pay: { cents: 9450, paidAt: iso(4) } } },
    { rec: { ref: 'B', service: 'iv-group', status: 'paid', createdAt: iso(50), quote: { totalC: 119000, depositC: 59500 }, src: { utm_source: 'hotel-x' }, pay: { cents: 59500, paidAt: iso(30) } } },
    { rec: { ref: 'C', service: 'clinic-consult', status: 'received', createdAt: iso(2) } },
    { rec: { ref: 'D', service: 'iv-group', status: 'received', createdAt: iso(3), quote: { totalC: 71400 }, src: { utm_source: 'v12-test' } } },
    { rec: { ref: 'E', service: 'clinic-consult', status: 'received', createdAt: iso(1) }, name: 'PRUEBA V12 - NO ATENDER' },
    { rec: { ref: 'F', service: 'test-pago', status: 'paid', createdAt: iso(1), pay: { cents: 100, paidAt: iso(1) } } },
    { rec: { ref: 'G', service: 'home-doctor', status: 'refunded', createdAt: iso(400), refundedCents: 9450 } },
    { rec: { ref: 'H', service: 'clinic-consult', status: 'received', createdAt: iso(24 * 40) } },
  ];
  const d = kpis(recs, now, 1), m = kpis(recs, now, 30);
  ok(d.requests === 2 && d.tests === 3 && d.paid === 1 && d.collectedC === 9450 && d.bookedC === 18900 && d.balanceC === 9450, 'kpi: day counts real folios only, deposit vs booked value, no double counting');
  ok(m.requests === 4 && m.paid === 2 && m.collectedC === 68950 && m.bookedC === 137900 && m.group.n === 1 && m.group.c === 59500 && m.individual.n === 1, 'kpi: 30 days, group deposit vs total quote, individual vs group');
  ok(m.unconverted === 1 && m.refunds === 1 && m.refundedC === 9450 && m.bySource['hotel-x'] === 1 && !('v12-test' in m.bySource), 'kpi: unconverted, refunds, sources (tests excluded)');
  ok(!/PRUEBA|NO ATENDER/.test(kpiText(m)) && kpiText(m).includes('booked value $1379.00'), 'kpi: text has amounts and no names');
  ok(m.paidBySource['hotel-x'] === 1 && m.paidBySource['direct'] === 1 && kpiText(m).includes('hotel-x 1/1 (100%)') && kpiText(m).includes('direct 1/3 (33%)'), 'kpi: conversion by source = requests with a Stripe-confirmed payment');
  { // V12.2 weekly / monthly comparison: windows do not overlap
    const { compareText } = require('./_lib/kpi.js');
    const ago = (d) => new Date(now - d * 86400e3).toISOString();
    const cr = [{ rec: { ref: 'A', service: 'clinic-consult', status: 'received', createdAt: ago(1) } }, { rec: { ref: 'B', service: 'clinic-consult', status: 'received', createdAt: ago(2) } }, { rec: { ref: 'C', service: 'home-doctor', status: 'paid', createdAt: ago(9), pay: { cents: 9450, paidAt: ago(9) } } }];
    const w = compareText(cr, now, 7);
    ok(w.includes('Requests 2 (previous 1, +1)') && w.includes('Collected $0.00 (previous $94.50, -$94.50)'), 'kpi: weekly comparison counts each folio in its own week');
    ok(kpis(cr, now - 7 * 86400e3, 7).requests === 1, 'kpi: a past window excludes newer folios');
  }
}

// ---------- 11. Stripe webhook ----------
resetEnv(); withStore();
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test'; process.env.RESEND_API_KEY = 're_test'; process.env.NOTIFY_EMAIL = 'team@example.test';
process.env.TURNO_WEBHOOK_URL = 'https://turno.example.test/hook'; process.env.WEB_PAYMENT_SECRET = 'wps'; process.env.TURNO_ORG_SLUG = 'clinic-test-org';
const webhook = require('./stripe-webhook.js');
const sign = (raw, secret = 'whsec_test') => { const t = Math.floor(Date.now() / 1000); return `t=${t},v1=${crypto.createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex')}`; };
const hook = async (evt, sig) => { const raw = JSON.stringify(evt); const res = mkRes(); await webhook({ method: 'POST', headers: { 'stripe-signature': sig || sign(raw) }, body: Buffer.from(raw) }, res); return res; };
const session = (o = {}) => ({ id: 'cs_test_1', object: 'checkout.session', payment_status: 'paid', amount_total: 9450, currency: 'usd', payment_intent: 'pi_test_1', client_reference_id: 'CWC-ABCD-EFGH', customer_details: { email: 'p@example.test' }, metadata: { option: 'home-doctor', folio: 'CWC-ABCD-EFGH', service_name: 'Doctor house call', service_total_usd: '189' }, ...o });
const mails = () => calls.filter(c => /resend/.test(c.host));
{ // name and phone live only in the sealed register; the webhook reads them by folio
  const S = require('./_lib/store.js'); const st0 = S.getStore();
  await S.saveRecord(st0, { ref: 'CWC-ABCD-EFGH', service: 'home-doctor', status: 'payment_pending', createdAt: S.nowIso(), updatedAt: S.nowIso(), sealed: S.seal(st0, { name: 'Pat Sealed', phone: '+1 555 0177' }), history: [] });
}
r = await hook({ id: 'evt_bad', type: 'checkout.session.completed', data: { object: session() } }, 't=1,v1=00'); ok(r.code === 400, 'webhook: invalid signature rejected');
r = await hook({ id: 'evt_old', type: 'checkout.session.completed', data: { object: session() } }, sign('{}', 'other')); ok(r.code === 400, 'webhook: signature from another secret rejected');
calls = []; r = await hook({ id: 'evt_1', type: 'checkout.session.completed', data: { object: session() } });
ok(r.code === 200 && calls.filter(c => /turno/.test(c.host)).length === 1 && mails().length === 1, 'webhook: paid booking -> one QuickTurno entry and one email');
ok(mails()[0] && /\[CWC-ABCD-EFGH\]/.test(mails()[0].body), 'webhook: email subject carries the folio');
ok(mails()[0] && /Pat Sealed/.test(mails()[0].body) && /555 0177/.test(mails()[0].body), 'webhook: team email gets name and phone from the sealed register, not from Stripe');
ok(calls.filter(c => /turno/.test(c.host)).some(c => /Pat Sealed/.test(c.body)), 'webhook: QuickTurno gets name and phone from the sealed register');
ok(mails()[0] && /DEPOSIT PAID/.test(mails()[0].body) && /Balance due after/.test(mails()[0].body), 'webhook: a partial payment is still labelled as a deposit with a balance');
{ // V15: individual services are paid in full since 2026-12-07; the team must not be told to collect a balance
  calls = []; const full = session({ id: 'cs_test_full', payment_intent: 'pi_test_full', amount_total: 18900 + 2835, client_reference_id: 'CWC-FULL-0001', metadata: { option: 'home-doctor', folio: 'CWC-FULL-0001', service_name: 'Doctor house call', service_total_usd: '189', tip_usd: '28.35' } });
  r = await hook({ id: 'evt_full', type: 'checkout.session.completed', data: { object: full } });
  const b = mails()[0] ? mails()[0].body : '';
  ok(r.code === 200 && /PAID IN FULL/.test(b) && /Nothing to collect at the service/.test(b) && !/Balance due/.test(b) && !/DEPOSIT PAID/.test(b), 'webhook: full payment -> "Paid in full", nothing to collect, no balance');
}
calls = []; r = await hook({ id: 'evt_1', type: 'checkout.session.completed', data: { object: session() } });
ok(r.body === 'duplicate' && calls.length === 0, 'webhook: duplicate event -> no second notice');
failHosts = new Set(['api.resend.com']); calls = [];
r = await hook({ id: 'evt_2', type: 'checkout.session.completed', data: { object: session({ id: 'cs_test_2', payment_intent: 'pi_test_2', client_reference_id: 'CWC-ABCD-EFGJ', metadata: { option: 'home-doctor', folio: 'CWC-ABCD-EFGJ', service_name: 'Doctor house call', service_total_usd: '189' } }) } });
ok(r.code === 500, 'webhook: email failure -> 500 so Stripe retries');
failHosts = new Set(); calls = [];
r = await hook({ id: 'evt_2', type: 'checkout.session.completed', data: { object: session({ id: 'cs_test_2', payment_intent: 'pi_test_2', client_reference_id: 'CWC-ABCD-EFGJ', metadata: { option: 'home-doctor', folio: 'CWC-ABCD-EFGJ', service_name: 'Doctor house call', service_total_usd: '189' } }) } });
ok(r.code === 200 && calls.filter(c => /turno/.test(c.host)).length === 0 && mails().length === 1, 'webhook: retry sends only the failed channel (no duplicate QuickTurno entry)');
{ // V12.1: a second payment for an already-paid folio is kept apart and reported, never forwarded as a new booking
  calls = []; r = await hook({ id: 'evt_dup', type: 'checkout.session.completed', data: { object: session({ id: 'cs_test_9', payment_intent: 'pi_test_9' }) } });
  const recD = await getStore().kv.get('req:CWC-ABCD-EFGH').then(x => x && JSON.parse(x));
  ok(r.code === 200 && calls.filter(c => /turno/.test(c.host)).length === 0 && mails().some(c => /SECOND PAYMENT/.test(c.body)), 'webhook: second payment for a paid folio -> alert, no new QuickTurno booking');
  ok(!recD || (recD.pay.sessionId === 'cs_test_1' && recD.extraPayments && recD.extraPayments[0].sessionId === 'cs_test_9'), 'webhook: first payment kept, duplicate stored apart');
}
calls = []; r = await hook({ id: 'evt_3', type: 'checkout.session.completed', data: { object: session({ id: 'cs_other', metadata: {} }) } });
ok(/not a clinic booking/.test(r.body) && calls.length === 0, 'webhook: payments of other services on the account are ignored');
calls = []; r = await hook({ id: 'evt_4', type: 'checkout.session.completed', data: { object: session({ id: 'cs_nofolio', client_reference_id: null, payment_intent: 'pi_nf', metadata: { option: 'home-doctor', service_name: 'Doctor house call' } }) } });
ok(r.code === 200 && mails()[0] && /NO FOLIO/.test(mails()[0].body), 'webhook: payment without an associated request is flagged');
calls = []; r = await hook({ id: 'evt_5', type: 'checkout.session.expired', data: { object: session({ payment_status: 'unpaid', client_reference_id: 'CWC-ABCD-UNPD', metadata: { option: 'home-doctor', folio: 'CWC-ABCD-UNPD', service_name: 'Doctor house call', service_total_usd: '189' } }) } }); // V2: an unpaid folio (a paid one is never regressed)
ok(r.code === 200 && mails()[0] && /Checkout not completed/.test(mails()[0].body), 'webhook: abandoned checkout -> team alert to call the patient');
calls = []; r = await hook({ id: 'evt_6', type: 'checkout.session.async_payment_failed', data: { object: session({ client_reference_id: 'CWC-ABCD-UNPD', metadata: { option: 'home-doctor', folio: 'CWC-ABCD-UNPD', service_name: 'Doctor house call', service_total_usd: '189' } }) } });
ok(mails()[0] && /Payment FAILED/.test(mails()[0].body), 'webhook: failed payment -> team alert');
calls = []; r = await hook({ id: 'evt_7', type: 'charge.refunded', data: { object: { object: 'charge', payment_intent: 'pi_test_1', amount_refunded: 9450, currency: 'usd', description: 'Deposit — Doctor house call (total $189 USD) — CWC-ABCD-EFGH' } } });
ok(mails()[0] && /Refund issued/.test(mails()[0].body), 'webhook: refund -> team notice');
ok(((await loadRecord(getStore(), 'CWC-ABCD-EFGH')) || {}).status === 'refunded', 'webhook: refund recorded in the register');
calls = []; r = await hook({ id: 'evt_8', type: 'charge.dispute.created', data: { object: { object: 'dispute', payment_intent: 'pi_test_1', amount: 9450, reason: 'fraudulent' } } });
ok(mails()[0] && /DISPUTE/.test(mails()[0].body), 'webhook: dispute -> urgent team notice (found by payment intent)');
calls = []; r = await hook({ id: 'evt_9', type: 'charge.refunded', data: { object: { object: 'charge', payment_intent: 'pi_unrelated', amount_refunded: 100, description: 'Other business' } } });
ok(/not a clinic payment/.test(r.body) && calls.length === 0, 'webhook: refunds of other businesses ignored');

// ---------- 11b. V12 group IV (pricing, request, team deposit link; Stripe mocked) ----------
{
  resetEnv();
  const G = require('./_lib/group.js');
  let q = G.quote({ 'iv-hydration': 10 });
  ok(q.group && q.totalC === 119000 && q.depositC === 59500 && q.balanceC === 59500, 'group: 10 x $119 = $1,190, deposit $595, balance $595');
  ok(q.savingsC === 10 * 15900 - 119000, 'group: savings computed against the catalog individual price');
  q = G.quote({ 'iv-glow': 3, 'iv-total-wellness': 3 });
  ok(q.group && q.totalC === 6 * 11900, 'group: mixed eligible drips incl. Total Wellness, 6 people -> $119 each');
  q = G.quote({ 'iv-hydration': 5, 'iv-nad': 2 });
  ok(!q.group && q.totalC === 5 * 15900 + 2 * 27900, 'group: NAD+ does not count toward the minimum of 6 (5 eligible -> individual prices)');
  q = G.quote({ 'iv-hydration': 6, 'iv-nad': 2 });
  ok(q.group && q.totalC === 6 * 11900 + 2 * 27900 && q.people === 8, 'group: NAD+ keeps its own $279 price inside a group');
  ok(G.parseItems({ 'iv-hydration': 2.5 }).error && G.parseItems({ 'clinic-consult': 6 }).error && G.parseItems({ 'iv-hydration': -1 }).error, 'group: fractional, negative or non-IV items rejected');
  ok(G.parseItems('iv-glow:6,iv-nad:1').items['iv-glow'] === 6, 'group: compact items string accepted');
  ok(!G.quote({ 'iv-hydration': 41 }).valid, 'group: more than maxPeople rejected');
  // V12.1 owner cases
  q = G.quote({ 'iv-hydration': 5 });
  ok(!q.group && q.totalC === 5 * 15900, 'group V12.1: five eligible -> no discount');
  q = G.quote({ 'iv-hydration': 6 });
  ok(q.group && q.totalC === 71400 && q.depositC === 35700 && q.balanceC === 35700, 'group V12.1: six eligible -> $714, deposit $357, balance $357');
  q = G.quote({ 'iv-hydration': 2, 'iv-immune': 2, 'iv-total-wellness': 2 });
  ok(q.group && q.totalC === 71400, 'group V12.1: mixing eligible drips keeps the rule');
  q = G.quote({ 'iv-hydration': 6, 'iv-nad': 1 });
  ok(q.group && q.totalC === 99300 && q.depositC === 49650 && q.balanceC === 49650, 'group V12.1: six eligible + one NAD+ -> $993, deposit $496.50, balance $496.50');
  q = G.quote({ 'iv-hydration': 5, 'iv-nad': 1 });
  ok(!q.group && q.totalC === 5 * 15900 + 27900, 'group V12.1: five eligible + one NAD+ -> no discount (NAD+ never counts toward 6)');

  const request = require('./request.js');
  const gpost = async (body, ip) => { const res = mkRes(); await request({ method: 'POST', headers: { 'x-forwarded-for': ip }, body }, res); return res; };
  const gb = (o = {}) => ({ service: 'iv-group', name: 'Group Test', phone: '+1 555 0199', email: 'g@example.test', location: 'Villa Test', setting: 'villa', date: plus(5), time: '11:00', items: { 'iv-hydration': 4, 'iv-glow': 6 }, lang: 'en', price: 1, ...o });
  process.env.RESEND_API_KEY = 're_test'; process.env.NOTIFY_EMAIL = 'team@example.test'; withStore();
  r = await gpost(gb({ items: { 'iv-hydration': 5 } }), '9.9.9.1');
  ok(r.code === 400 && r.body.errors.items === 'min_group', 'group request: fewer than 6 eligible -> min_group error');
  r = await gpost(gb({ setting: 'beach' }), '9.9.9.2');
  ok(r.code === 400 && r.body.errors.setting, 'group request: unknown setting rejected');
  r = await gpost(gb({ date: '' }), '9.9.9.3');
  ok(r.code === 400 && r.body.errors.date === 'required', 'group request: date required');
  r = await gpost(gb({ setting: 'clinic', location: '', phone: '+1 555 0144' }), '9.9.9.4');
  ok(r.code === 200, 'group request: clinic setting needs no location');
  calls = [];
  r = await gpost(gb(), '9.9.9.5');
  const gref = r.body.ref;
  ok(r.code === 200 && r.body.saved && r.body.quote.totalC === 10 * 11900 && r.body.quote.depositC === 59500, 'group request: stored, server-priced quote returned (client price ignored)');
  const team = calls.find(c => /resend/.test(c.host) && /team@example/.test(c.body));
  const teamTxt = team ? JSON.parse(team.body).text : '';
  const link = (teamTxt.match(/https:\/\/\S+\/api\/group-deposit\?ref=\S+/) || [])[0];
  ok(!!link && /GROUP IV QUOTE/.test(teamTxt), 'group request: team email carries the quote and a signed confirmation link');
  const client = calls.find(c => /resend/.test(c.host) && JSON.parse(c.body).to[0] === 'g@example.test');
  ok(client && /Nothing has been charged/.test(JSON.parse(client.body).text) && !/group-deposit/.test(client.body), 'group request: client email says nothing charged and has no team link');
  const grec = await loadRecord(getStore(), gref);
  ok(grec.quote.totalC === 119000 && !JSON.stringify(grec).includes('iv-glow') && !JSON.stringify(grec).includes('Villa Test'), 'group request: drips and contact sealed; only amounts in clear');
  { // V12.1 team folio page: signed link in the team email, attention state separate from payment status
    const fl = (teamTxt.match(/https:\/\/\S+\/api\/folio\?ref=\S+/) || [])[0];
    ok(!!fl && /Amount: group quote above/.test(teamTxt), 'team email: internal folio link and amount line');
    const folio = require('./folio.js');
    const staff = require('./staff.js');
    const S = require('./_lib/staff.js');
    const call2 = (h) => async (method, params, cookie) => { const res = mkRes(); await h(method === 'GET' ? { method, query: params, headers: { cookie: cookie || '' } } : { method, body: params, headers: { cookie: cookie || '' } }, res); return res; };
    const fcall = call2(folio), scall = call2(staff);
    const fsig = fl ? new URL(fl).searchParams.get('sig') : '';
    const fpath = '/api/folio?ref=' + gref + '&sig=' + fsig;
    // V12.2 P0: knowing the folio link is not enough
    r = await fcall('GET', { ref: gref, sig: G.sign(getStore(), gref) });
    ok(r.code === 404, 'folio page: the group-deposit signature does not open the folio page');
    r = await fcall('GET', { ref: gref, sig: fsig });
    ok(r.code === 401 && /Team sign-in required/.test(r.body) && !r.body.includes('Group Test') && !r.body.replaceAll(fsig, '').replaceAll(gref, '').includes('1190') && r.headers['X-Robots-Tag'] === 'noindex, nofollow', 'folio page: a valid signed link without a staff session shows only the sign-in page (no patient data)');
    r = await fcall('POST', { ref: gref, sig: fsig, action: 'state', state: 'confirmed' });
    ok(r.code === 401 && !(await loadRecord(getStore(), gref)).attention, 'folio page: POST without a session changes nothing');
    ok(S.safeNext('https://evil.test/') === '/api/staff' && S.safeNext('//evil.test') === '/api/staff' && S.safeNext(fpath) === fpath, 'staff sign-in: only internal team pages are valid destinations (no open redirect)');
    // sign-in by email link
    calls = [];
    r = await scall('POST', { action: 'login', email: 'stranger@example.test', next: fpath });
    const sameAnswer = r.body;
    ok(r.code === 200 && /If this address is authorized/.test(r.body) && !calls.some(c => /resend/.test(c.host)), 'staff sign-in: unknown address gets the same answer and no email');
    calls = [];
    r = await scall('POST', { action: 'login', email: 'Team@Example.test', next: fpath });
    const lmail = calls.find(c => /resend/.test(c.host));
    const ltxt = lmail ? JSON.parse(lmail.body) : {};
    const tok = ((ltxt.text || '').match(/\/api\/staff\?t=([A-Za-z0-9_-]+)/) || [])[1];
    ok(r.body === sameAnswer && lmail && ltxt.to.length === 1 && ltxt.to[0] === 'team@example.test' && !!tok, 'staff sign-in: authorized address gets one email with a one-time link, same on-screen answer');
    r = await scall('GET', { t: tok });
    ok(r.code === 200 && /Sign in on this device/.test(r.body) && !r.headers['Set-Cookie'], 'staff sign-in: opening the link only shows a button (mail scanners cannot use the token)');
    r = await scall('POST', { action: 'redeem', t: tok });
    const ck = String(r.headers['Set-Cookie'] || '');
    ok(r.code === 303 && r.headers.Location === fpath && /^__Host-cwc_staff=[A-Za-z0-9_-]{40,}; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=43200$/.test(ck), 'staff sign-in: token gives a __Host-, HttpOnly, Secure, SameSite=Lax 12 h session and returns to the folio');
    const cookie = ck.split(';')[0];
    r = await scall('POST', { action: 'redeem', t: tok });
    ok(r.code === 200 && /already used/.test(r.body) && !r.headers['Set-Cookie'], 'staff sign-in: the link works only once');
    ok(await getStore().kv.get('staff:sess:' + cookie.split('=')[1]) == null && await getStore().kv.get('staff:sess:' + require('crypto').createHash('sha256').update(cookie.split('=')[1]).digest('hex')), 'staff sign-in: session ids are stored only as hashes');
    // signed in
    r = await fcall('GET', { ref: gref, sig: fsig }, cookie);
    ok(r.code === 200 && r.body.includes('No response yet') && r.body.includes('$1190.00') && r.body.includes('No one responsible') && /frame-ancestors 'none'/.test(r.headers['Content-Security-Policy']) && r.headers['Cache-Control'] === 'no-store', 'folio page: signed-in staff see status, booked value, responsible; no-store, CSP');
    const csrf = (r.body.match(/name="csrf" value="([0-9a-f]{40})"/) || [])[1];
    r = await fcall('POST', { ref: gref, sig: fsig, action: 'state', state: 'confirmed', csrf: 'f'.repeat(40) }, cookie);
    ok(!!csrf && r.code === 403 && !(await loadRecord(getStore(), gref)).attention, 'folio page: a wrong CSRF token changes nothing');
    r = await fcall('POST', { ref: gref, sig: fsig, action: 'assign', assignee: 'outsider@example.test', csrf }, cookie);
    ok(r.code === 400 && !(await loadRecord(getStore(), gref)).assignee, 'folio page: only authorized team members can be responsible');
    r = await fcall('POST', { ref: gref, sig: fsig, action: 'assign', assignee: 'team@example.test', csrf }, cookie);
    let fr = await loadRecord(getStore(), gref);
    ok(r.code === 200 && fr.assignee === 'team@example.test' && !fr.attention, 'folio page: responsible saved; assigning is not counted as a response');
    r = await fcall('POST', { ref: gref, sig: fsig, action: 'contact', channel: 'whatsapp', outcome: 'reached', csrf }, cookie);
    fr = await loadRecord(getStore(), gref);
    ok(r.code === 200 && fr.contacts.length === 1 && fr.attention.state === 'contacted' && fr.attention.firstAt && fr.attention.by === 'team@example.test', 'folio page: contact logged (channel + result), first response time recorded, signed-in address as author');
    r = await fcall('POST', { ref: gref, sig: fsig, action: 'contact', channel: 'fax', outcome: 'reached', csrf }, cookie);
    ok(r.code === 400, 'folio page: contact channel limited to the list (no free text)');
    r = await fcall('POST', { ref: gref, sig: fsig, action: 'state', state: 'confirmed', csrf, by: 'SOMEONE ELSE' }, cookie);
    fr = await loadRecord(getStore(), gref);
    ok(r.code === 200 && fr.attention.state === 'confirmed' && fr.attention.by === 'team@example.test' && fr.status === 'received' && fr.attentionLog.length === 3 && fr.attentionLog.every(e => e.by === 'team@example.test'), 'folio page: state saved by the session user (form "by" ignored), payment status untouched, every change logged');
    r = await fcall('POST', { ref: gref, sig: fsig, action: 'contact', channel: 'phone', outcome: 'no_answer', csrf }, cookie);
    fr = await loadRecord(getStore(), gref);
    ok(fr.attention.state === 'confirmed' && fr.contacts.length === 2, 'folio page: a later contact never downgrades the state');
    r = await fcall('POST', { ref: gref, sig: fsig, action: 'state', state: 'paid', csrf }, cookie);
    ok(r.code === 400, 'folio page: only team attention states accepted');
    // team inbox
    r = await scall('GET', { view: 'all' }, cookie);
    ok(r.code === 200 && r.body.includes(gref) && /Team inbox/.test(r.body) && /Sign out/.test(r.body), 'team inbox: signed-in staff see the folios');
    r = await scall('GET', {});
    ok(r.code === 200 && !r.body.includes(gref) && /Email me a sign-in link/.test(r.body), 'team inbox: no session -> sign-in form only');
    // access ends when the address leaves the team list, and on sign-out
    process.env.STAFF_EMAILS = 'other@example.test';
    r = await fcall('GET', { ref: gref, sig: fsig }, cookie);
    ok(r.code === 401, 'staff session: removing an address from the team list ends its access');
    delete process.env.STAFF_EMAILS;
    r = await scall('POST', { action: 'logout', csrf: 'bad' }, cookie);
    ok(r.code === 403, 'staff sign-out: needs the CSRF token');
    r = await scall('POST', { action: 'logout', csrf }, cookie);
    ok(/Max-Age=0/.test(r.headers['Set-Cookie']) && (await fcall('GET', { ref: gref, sig: fsig }, cookie)).code === 401, 'staff sign-out: session deleted on the server');
    calls = [];
    for (let i = 0; i < 6; i++) await scall('POST', { action: 'login', email: 'team@example.test' });
    ok(calls.filter(c => /resend/.test(c.host)).length === 4, 'staff sign-in: at most 5 links per address per hour');
    fr = await loadRecord(getStore(), gref);
    ok(fr.notifyEvidence && /accepted by provider/.test(fr.notifyEvidence.email) && fr.notifyEvidence.whatsapp, 'request: channel evidence stored on the folio');
  }

  const dep = require('./group-deposit.js');
  const sig = link ? new URL(link).searchParams.get('sig') : '';
  const SS = require('./_lib/staff.js');
  const gsess = await SS.createSession(getStore(), 'team@example.test');
  const gck = gsess.cookie.split(';')[0];
  const gcsrf = (await SS.getSession({ headers: { cookie: gck } }, getStore())).csrf;
  const callAs = async (cookie, method, params) => { const res = mkRes(); await dep(method === 'GET' ? { method, query: params, headers: { cookie } } : { method, body: { csrf: gcsrf, ...params }, headers: { cookie } }, res); return res; };
  const call = (method, params) => callAs(gck, method, params);
  r = await call('GET', { ref: gref, sig: 'x'.repeat(32) });
  ok(r.code === 404, 'group deposit: bad signature -> 404');
  calls = [];
  r = await callAs('', 'GET', { ref: gref, sig });
  ok(r.code === 401 && /Team sign-in required/.test(r.body) && !r.body.includes('Group Test'), 'group deposit: valid link without a staff session -> sign-in page, no client data');
  r = await callAs('', 'POST', { ref: gref, sig, access: '1', staff: '1', supplies: '1', capacity: '1' });
  ok(r.code === 401 && !calls.some(c => /stripe/.test(c.host)), 'group deposit: no session -> no Stripe call');
  r = await call('POST', { ref: gref, sig, access: '1', staff: '1', supplies: '1', capacity: '1', csrf: 'f'.repeat(40) });
  ok(r.code === 403 && !calls.some(c => /stripe/.test(c.host)), 'group deposit: wrong CSRF token -> no Stripe call');
  calls = [];
  r = await call('GET', { ref: gref, sig });
  ok(r.code === 200 && /Create deposit link/.test(r.body) && !calls.some(c => /stripe/.test(c.host)), 'group deposit: GET shows checklist, no Stripe call');
  ok(r.headers['X-Robots-Tag'] === 'noindex, nofollow', 'group deposit: page is noindex');
  process.env.STRIPE_SECRET_KEY = 'sk_test_mock_only';
  calls = [];
  r = await call('POST', { ref: gref, sig, access: '1', staff: '1', supplies: '1' });
  ok(r.code === 400 && !calls.some(c => /stripe/.test(c.host)), 'group deposit: all four confirmations required before any charge');
  calls = [];
  r = await call('POST', { ref: gref, sig, access: '1', staff: '1', supplies: '1', capacity: '1', amount: '1' });
  const sf = (calls.find(c => /stripe/.test(c.host)) || {}).form || new URLSearchParams();
  ok(r.code === 200 && sf.get('line_items[0][price_data][unit_amount]') === '59500' && sf.get('metadata[service_total_usd]') === '1190', 'group deposit: Stripe session for 50% ($595) of the server total');
  ok(sf.get('metadata[option]') === 'iv-group' && sf.get('client_reference_id') === gref, 'group deposit: folio and option in metadata (webhook compatible)');
  ok(![...sf.values()].some(v => /glow|hydration|Total Wellness/i.test(v)), 'group deposit: no drip names sent to Stripe');
  ok(((await loadRecord(getStore(), gref)) || {}).status === 'deposit_link_sent' && (await loadRecord(getStore(), gref)).confirmedBy === 'team@example.test', 'group deposit: folio marked deposit_link_sent, confirming staff recorded');
  calls = [];
  r = await call('POST', { ref: gref, sig, access: '1', staff: '1', supplies: '1', capacity: '1' });
  ok(!calls.some(c => /stripe/.test(c.host)) && /Deposit link ready/.test(r.body), 'group deposit: second confirmation reuses the live link (no duplicate session)');
  { // V12.1: a link about to expire is cancelled at Stripe before a new one is created
    const st = getStore(); const rr = await loadRecord(st, gref);
    rr.depositLink.sessionId = 'cs_prev_1'; rr.depositLink.expiresAt = Math.floor(Date.now() / 1000) + 60;
    await st.kv.set('req:' + gref, JSON.stringify(rr), 3600);
    calls = [];
    r = await call('POST', { ref: gref, sig, access: '1', staff: '1', supplies: '1', capacity: '1' });
    const sc = calls.filter(c => /stripe/.test(c.host)).map(c => c.url);
    ok(r.code === 200 && (sc[0] || '').endsWith('cs_prev_1/expire') && (sc[1] || '').endsWith('/v1/checkout/sessions'), 'group deposit: previous open link expired at Stripe before creating the new one');
    const lr = await loadRecord(st, gref);
    ok(lr.depositLink.previous === 'cs_prev_1' && lr.depositLink.totalC === 119000, 'group deposit: new link records the previous session and the quote total');
    const ce = calls.find(c => /resend/.test(c.host) && JSON.parse(c.body).to[0] === 'g@example.test');
    ok(ce && JSON.parse(ce.body).text.includes('deposit today $595') && JSON.parse(ce.body).text.includes('balance $595'), 'group deposit: client email shows total, deposit and balance before paying');
  }
  const { setStatus } = require('./_lib/store.js');
  await setStatus(getStore(), gref, 'paid');
  calls = [];
  r = await call('POST', { ref: gref, sig, access: '1', staff: '1', supplies: '1', capacity: '1' });
  ok(/already paid/.test(r.body) && !calls.some(c => /stripe/.test(c.host)), 'group deposit: paid folio never charged again');
  process.env.GROUP_DEPOSIT = 'off';
  r = await gpost(gb({ phone: '+1 555 0177' }), '9.9.9.6');
  const ref2 = r.body.ref; calls = [];
  r = await call('POST', { ref: ref2, sig: G.sign(getStore(), ref2), access: '1', staff: '1', supplies: '1', capacity: '1' });
  ok(/paused/.test(r.body) && !calls.some(c => /stripe/.test(c.host)), 'group deposit: GROUP_DEPOSIT=off kill switch');
  delete process.env.GROUP_DEPOSIT;
  const gco = require('./checkout.js'); calls = []; r = mkRes();
  await gco({ method: 'POST', body: { option: 'iv-group' } }, r);
  ok(!calls.some(c => /stripe/.test(c.host)), 'group: public checkout never charges a group directly');
}

// ---------- 13. crawling: sitemap generated from the pages, robots.txt ----------
{
  const sm = await import(new URL('./sitemap.mjs', import.meta.url));
  const cur = readFileSync(join(root, 'sitemap.xml'), 'utf8').replace(/\r\n/g, '\n');
  ok(cur === sm.build().xml, 'sitemap.xml is up to date with the pages (run node tools/sitemap.mjs)');
  const locs = [...cur.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].replace(sm.ORIGIN, ''));
  ok(new Set(locs).size === locs.length, 'sitemap: no duplicate URLs');
  for (const p of ['/', '/es/', '/iv-therapy/', '/home-doctor/', '/group-iv-therapy-los-cabos/', '/hangover-iv-drip-cabo-san-lucas/', '/iv-therapy-san-jose-del-cabo/', '/english-speaking-doctor-cabo-san-lucas/', '/walk-in-clinic-doctor-cabo-san-lucas/', '/video-doctor-consultation/', '/es/sueros-iv-cabo/', '/es/sueros-iv-para-grupos-cabo/', '/es/medico-a-domicilio-cabo-san-lucas/'])
    ok(locs.includes(p), `sitemap lists ${p}`);
  ok(!locs.some(p => p.startsWith('/api/') || p === '/thanks/' || /\?/.test(p)), 'sitemap: no API, confirmation or query URLs');
  for (const x of sm.classify().filter(x => x.listed)) {
    ok(!redirected.has(x.p) && !/noindex/.test(x.h) && x.h.includes(`<link rel="canonical" href="${sm.ORIGIN}${x.p}"`), `${x.p}: listed page is indexable with a self canonical`);
  }
  ok(/noindex/.test(readFileSync(join(root, 'thanks/index.html'), 'utf8')), '/thanks/ stays noindex');
  const robots = readFileSync(join(root, 'robots.txt'), 'utf8');
  ok(/^Sitemap: https:\/\/www\.cabowalkinclinic\.com\/sitemap\.xml$/m.test(robots), 'robots.txt points to the sitemap');
  ok(/^Disallow: \/api\/$/m.test(robots) && !/^Disallow: \/\s*$/m.test(robots) && !/^Disallow: \/(assets|images|es)\b/m.test(robots), 'robots.txt blocks only /api/ (pages, CSS, JS and images stay crawlable)');
}

// ---------- 14. IndexNow: only new, changed or removed URLs; public key at the root (V14) ----------
{
  const inx = require('./indexnow.js');
  ok(/^[0-9a-f]{32}$/.test(inx.KEY) && existsSync(join(root, inx.KEY + '.txt')) && readFileSync(join(root, inx.KEY + '.txt'), 'utf8').trim() === inx.KEY, 'indexnow: key file at the site root holds the key');
  ok(vercel.crons.some(c => c.path === '/api/indexnow' && /^\d+ \d+ \* \* \*$/.test(c.schedule)), 'indexnow: daily cron configured');
  ok(vercel.crons.some(c => c.path === '/api/reconcile' && c.schedule === '0 15 * * *'), 'reconcile cron unchanged');
  const realFetch2 = globalThis.fetch;
  let sitemapXml = '', posts = [], answer = 200;
  const mk = list => '<urlset>' + list.map(([u, d]) => `<url><loc>https://www.cabowalkinclinic.com${u}</loc><lastmod>${d}</lastmod></url>`).join('') + '</urlset>';
  const base = Array.from({ length: 12 }, (_, i) => [`/page-${i}/`, '2026-12-01']);
  globalThis.fetch = async (url, opt = {}) => {
    const u = String(url);
    if (u.endsWith('/sitemap.xml')) return { ok: true, status: 200, text: async () => sitemapXml };
    if (/api\.indexnow\.org/.test(u)) { posts.push(JSON.parse(opt.body)); return { ok: answer < 300, status: answer, text: async () => '' }; }
    throw new Error('unexpected fetch ' + u);
  };
  resetEnv(); withStore();
  r = mkRes(); await inx({ headers: {}, url: '/api/indexnow' }, r);
  ok(r.code === 401, 'indexnow: requires CRON_SECRET');
  process.env.CRON_SECRET = 'cron-test';
  const run = async (q = '') => { const x = mkRes(); await inx({ headers: { authorization: 'Bearer cron-test' }, url: '/api/indexnow' + q }, x); return x; };
  sitemapXml = mk([...base, ['/api/request/', '2026-12-01'], ['/book/?service=lab', '2026-12-01']]);
  posts = []; r = await run();
  ok(r.code === 200 && posts.length === 1 && posts[0].urlList.length === 12 && r.body.first === true, 'indexnow: first run sends the current sitemap once as the baseline');
  ok(posts[0].key === inx.KEY && posts[0].keyLocation === `https://www.cabowalkinclinic.com/${inx.KEY}.txt` && posts[0].host === 'www.cabowalkinclinic.com', 'indexnow: key, key location and host sent');
  ok(!posts[0].urlList.some(u => /\/api\/|\?/.test(u)), 'indexnow: never sends /api/ or query URLs');
  posts = []; r = await run();
  ok(r.code === 200 && posts.length === 0 && r.body.toSend === 0, 'indexnow: unchanged sitemap sends nothing (no daily resubmission)');
  const changed = base.slice(1).map(([u, d]) => [u, u === '/page-3/' ? '2026-12-04' : d]).concat([['/page-new/', '2026-12-04']]);
  sitemapXml = mk(changed);
  posts = []; r = await run('?dry=1');
  ok(posts.length === 0 && r.body.dry === true && r.body.toSend === 3, 'indexnow: dry run reports the diff without sending');
  answer = 403; posts = []; r = await run();
  ok(posts.length === 1 && r.body.accepted === false, 'indexnow: a refused submission is reported');
  answer = 200; posts = []; r = await run();
  const sent = posts[0] ? posts[0].urlList.map(u => u.replace('https://www.cabowalkinclinic.com', '')).sort() : [];
  ok(JSON.stringify(sent) === JSON.stringify(['/page-0/', '/page-3/', '/page-new/']), 'indexnow: sends only the added, changed and removed URLs, and retries what was refused');
  posts = []; r = await run();
  ok(posts.length === 0, 'indexnow: state saved after an accepted submission');
  sitemapXml = mk(base.slice(0, 3));
  posts = []; r = await run();
  ok(r.code === 502 && posts.length === 0, 'indexnow: a broken or tiny sitemap sends and forgets nothing');
  process.env.INDEXNOW = 'off'; posts = []; r = await run();
  ok(posts.length === 0 && /off/.test(r.body.skipped || ''), 'indexnow: INDEXNOW=off kill switch');
  delete process.env.INDEXNOW;
  const logs = await globalThis.__cwcMem.get('indexnow:log');
  ok(logs && logs.v.length >= 3 && logs.v.every(e => !/@|\+52|\bphone\b/.test(e)), 'indexnow: every run logged (counts and HTTP status only)');
  globalThis.fetch = realFetch2; resetEnv();
}

// ---------- 15. V14 commercial and privacy guards ----------
for (const { p, h } of live) {
  const t = text(main(h));
  const bad = t.match(/(?<!guarantee\s+access\s+to\s+)\bany\s+hotel\b|\bevery hotel\b|all hotels in|deliver (it|them|your \w+) to your hotel|our (ground )?ambulances?\b|we dispatch (a |the )?ground ambulance|arrival window, even at|triage instantly|Online bookings take a 50%|Reserve with a 50% deposit|50% deposit online|booked online take a 50%|held with a 50% card deposit|pay deposit\b|apartarse con un anticipo|o paga el anticipo/i);
  ok(!bad, `${p}: V14 forbidden wording "${bad && bad[0]}"`);
  ok(/gtag\('set',\{page_location:cwcU\(location\.href\),page_referrer:cwcU\(document\.referrer\)\}\);gtag\('config','AW-16881895258'\)/.test(h) && !/gtag\('config','AW-16881895258'\);[\s\S]*gtag\('set',\{page_location/.test(h), `${p}: Ads tag gets a sanitized page URL (no folio, service or other query values)`);
}
{
  const cw = (live.find(x => x.p === '/').h.match(/function cwcU[\s\S]*?\}catch\(e\)\{return ''\}\}/) || [''])[0];
  const cwcU = new Function(cw + '; return cwcU;')();
  ok(cwcU('https://www.cabowalkinclinic.com/thanks/?ref=CWC-ABC123&gclid=G1') === 'https://www.cabowalkinclinic.com/thanks/?gclid=G1', 'gtag URL filter drops the folio and keeps the click id');
  ok(cwcU('https://www.cabowalkinclinic.com/book/?service=lab&utm_source=x') === 'https://www.cabowalkinclinic.com/book/?utm_source=x', 'gtag URL filter drops the service');
}
for (const { p, h } of live) for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) ok(!/&[a-z]+;/.test(m[1]), `${p}: JSON-LD has no HTML entities (script text is not decoded)`);
{ const goneSet = new Set((vercel.rewrites || []).filter(r => r.destination === '/api/gone').map(r => r.source)); for (const p of ['/generic-vs-brand-medication-mexico/', '/antibiotics-rules-mexico-travelers/', '/common-otc-medicines-mexico-vs-us-names/', '/can-you-buy-medicine-without-prescription-mexico/', '/tourist-pharmacy-cabo-san-lucas/']) ok(goneSet.has(p), p + ': medication page cited by Copilot answers 410'); }
ok(/noindex/.test(readFileSync(join(root, 'category/travel-health-guide/index.html'), 'utf8')), 'travel health guide hub stays noindex until reviewed guides are published');

// ---------- 16. V15 San José del Cabo (owner 2026-12-07: homes and condos, same priority as Cabo San Lucas) ----------
for (const [p, svc, home] of [
  ['/english-speaking-doctor-san-jose-del-cabo/', 'home-doctor', /home, condo, hotel or villa/],
  ['/iv-therapy-san-jose-del-cabo/', 'iv-hydration', /home, condo, hotel or villa/],
  ['/es/medico-a-domicilio-san-jose-del-cabo/', 'home-doctor', /casa, condominio, hotel o villa/],
  ['/es/sueros-iv-san-jose-del-cabo/', 'iv-hydration', /casa, condominio, hotel o villa/],
]) {
  const h = readFileSync(join(root, p, 'index.html'), 'utf8');
  const first = h.slice(h.indexOf('<main'), h.indexOf('</section>', h.indexOf('<main')));
  ok(home.test(first.replace(/<[^>]+>/g, '')), `${p}: homes and condos named in the first screen`);
  ok(new RegExp(`data-book="${svc}"`).test(first), `${p}: first-screen button preselects ${svc}`);
  ok(/Cabo San Lucas/.test(first.replace(/<[^>]+>/g, '').replace(/&eacute;/g, 'é')), `${p}: says the clinic is in Cabo San Lucas near the booking option`);
  ok(!/<title>[^<]*\|\s*<\/title>/.test(h) && !/\\u00e2\\u0080/.test(h), `${p}: no dangling "|" in the title, no mojibake in JSON-LD`);
  ok(!/arrival window|ventana de llegada|we deliver|delivered to your|fend off|re-energize/i.test(h), `${p}: no arrival windows, delivery wording or outcome claims`);
}
ok(!/ventana de llegada/.test(readFileSync(join(root, 'es/medico-a-domicilio-cabo-san-lucas/index.html'), 'utf8')), '/es/medico-a-domicilio-cabo-san-lucas/: no arrival window');
ok(/href="\/es\/sueros-iv-san-jose-del-cabo\/"/.test(readFileSync(join(root, 'es/sueros-iv-cabo/index.html'), 'utf8')) && /href="\/es\/medico-a-domicilio-san-jose-del-cabo\/"/.test(readFileSync(join(root, 'es/medico-a-domicilio-cabo-san-lucas/index.html'), 'utf8')), 'ES main service pages link to their San José pages');

// ---------- 16b. V17 (2026-12-08): clean titles, JSON-LD text, descriptive links, Service schema ----------
{
  const locs = [...readFileSync(join(root, 'sitemap.xml'), 'utf8').matchAll(/<loc>https:\/\/www\.cabowalkinclinic\.com([^<]+)<\/loc>/g)].map(m => m[1]);
  for (const p of locs) {
    const h = readFileSync(join(root, p, 'index.html'), 'utf8');
    const title = (h.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
    ok(!/\|\s*$/.test(title) && !/same.day/i.test(title), `${p}: title not cut off and without "same day"`);
    ok(!/\\u00e2\\u0080|\\u00c3\\u00[89ab]/.test(h), `${p}: no mojibake in JSON-LD`);
    ok(!/>(Full )?IV menu →<|>Request a doctor →<|>IV therapy menu</.test(h), `${p}: links to service pages say where they go`);
    if (!p.startsWith('/es/')) ok(!/arrival window|Same-Day Relief|re-energize|we can also dispatch/i.test(h), `${p}: no arrival windows or outcome claims`);
    ok(!/9\s?am\s?(–|-|to|&ndash;)\s?5\s?pm|5\s?pm daily/i.test(h), `${p}: no old 9am-5pm clinic hours (clinic 9:00-23:00)`);
  }
  const svc = (p) => { const m = readFileSync(join(root, p, 'index.html'), 'utf8').match(/<script type="application\/ld\+json">(\{"@context":"https:\/\/schema.org","@type":"Service"[^<]*)<\/script>/); return m && JSON.parse(m[1]); };
  const S = CAT.services || CAT;
  for (const p of ['home-doctor', 'english-speaking-doctor-san-jose-del-cabo']) {
    const s = svc(p);
    ok(s && s.offers.price === String(S['home-doctor'].price) && s.url.endsWith(`/${p}/`), `/${p}/: Service schema with the catalog house-call price`);
  }
  const ivs = svc('iv-therapy-san-jose-del-cabo'), iv = svc('iv-therapy');
  ok(ivs && iv && JSON.stringify(ivs.offers) === JSON.stringify(iv.offers), '/iv-therapy-san-jose-del-cabo/: Service schema offers equal /iv-therapy/');
  const jl = readFileSync(join(root, 'jet-lag-post-flight-iv-los-cabos/index.html'), 'utf8');
  const jm = jl.slice(jl.indexOf('<main'), jl.indexOf('</main>'));
  ok(!/price1"><b>\$159/.test(jm) && /price1"><b>\$169/.test(jm) && S['iv-postflight'].price === 169 && /data-book="iv-postflight"/.test(jl), '/jet-lag-post-flight-iv-los-cabos/: one price, the catalog IV Post-Flight Reset $169');
  const hg = readFileSync(join(root, 'hangover-iv-drip-cabo-san-lucas/index.html'), 'utf8');
  ok(!/anti-nausea|30-to-60|we&#8217;ll be there|regularly treat|feel human/i.test(hg) && /data-book="iv-recovery"/.test(hg) && /does not count toward the 6/.test(hg), '/hangover-iv-drip-cabo-san-lucas/: no ingredients, durations or promises; group rule stated');
}

// ---------- 16c. V18 (2026-12-10): house calls and IV, EN/ES: first block, payment wording, group visibility, Spanish booking links ----------
{
  const rd = (p) => readFileSync(join(root, p, 'index.html'), 'utf8');
  const block1 = (h) => { const m = h.slice(h.indexOf('<main')); return m.slice(0, m.indexOf('</section>')); };
  for (const [p, book] of [['home-doctor', '/book/?service=home-doctor'], ['es/medico-a-domicilio-cabo-san-lucas', '/es/reservar/?service=home-doctor']]) {
    const h = rd(p), b = block1(h);
    ok(/class="docc"[\s\S]*Dr\. Kevin[\s\S]*(availability|disponibilidad)[\s\S]*<a href="/.test(b) && /price1"><b>\$189</.test(b) && b.includes('href="' + book + '"') && /San Jos(&eacute;|é) del Cabo/.test(b) && /wa\.me/.test(b), '/' + p + '/: first block: the doctor (photo, credentials link, by availability), $189, coverage, book and WhatsApp');
    ok(b.indexOf('class="docc"') < b.indexOf('class="ctas') && b.indexOf('price1') < b.indexOf('class="ctas'), '/' + p + '/: doctor and price come before the buttons');
    ok(/(24 hours before|24 horas o más)/.test(b) && !/50%|deposit|anticipo\b/i.test(b), '/' + p + '/: refund rule in the first block, no deposit');
    const order = ['id="pr-t"', 'id="st-t"', 'id="medicos"', 'class="cmp3"', 'class="faq"'].map((x) => h.indexOf(x));
    ok(order.every((x, i) => x > 0 && (!i || x > order[i - 1])), '/' + p + '/: order: included, how it works, team, compare, questions');
    for (const [k, pr] of [['home-doctor', 189], ['clinic-consult', 99], ['video-consult', 59]]) ok(new RegExp('class="cmp3"[\\s\\S]*service=' + k + '" data-book="' + k + '">[^<]*\\$' + pr).test(h) && S[k].price === pr, '/' + p + '/: compare card ' + k + ' $' + pr + ' opens its own flow');
  }
  for (const [p, grp] of [['iv-therapy', '/group-iv-therapy-los-cabos/'], ['es/sueros-iv-cabo', '/es/sueros-iv-para-grupos-cabo/']]) {
    const h = rd(p), b = block1(h), es = p.startsWith('es/');
    ok(/price1"><b><small>(From|Desde)<\/small> \$159</.test(b) && b.includes('href="#iv-menu"') && b.includes('href="' + grp + '"') && !/50%/.test(b), '/' + p + '/: first block: lowest real price, catalog and group buttons; no 50%');
    const drips = Object.keys(S).filter((k) => /^iv-/.test(k) && k !== 'iv-group');
    for (const k of drips) ok(new RegExp('data-drip="' + k + '"[\\s\\S]{0,900}<b>\\$' + S[k].price + '</b>[\\s\\S]{0,900}href="' + (es ? '/es/reservar/' : '/book/') + '\\?service=' + k + '" data-book="' + k + '"[^>]*>[^<]*\\$' + S[k].price + '</a>').test(h), '/' + p + '/: card ' + k + ' $' + S[k].price + ' with its own booking button, in plain HTML');
    ok(!/class="ivc-static"|other drips|otros sueros \$/.test(h), '/' + p + '/: no "other drips" price');
    ok(/aria-labelledby="wh-t"/.test(h) && /class="choose"/.test(h) && /wa\.me/.test(h), '/' + p + '/: clinic / hotel / yacht / group table with what we confirm and how to book');
  }
  for (const p of ['group-iv-therapy-los-cabos', 'es/sueros-iv-para-grupos-cabo']) ok(/id="group-calc"[\s\S]*data-gcn>6<[\s\S]*data-gct>\$714<[\s\S]*data-gcd>\$357<[\s\S]*data-gcb>\$357</.test(block1(rd(p))), '/' + p + '/: people counter starts at 6 = $714 total, $357 deposit, $357 balance');
  for (const p of ['group-iv-therapy-los-cabos', 'es/sueros-iv-para-grupos-cabo']) ok(/class="grp-rules">[^<]*50%[^<]*(refund|reembolsamos)[^<]*NAD\+/.test(rd(p)), '/' + p + '/: deposit, access-denied refund and NAD+ rule at the top');
  const w = readFileSync(join(root, 'assets/iv/iv.v7.js'), 'utf8');
  for (const [p, g] of [['', '/group-iv-therapy-los-cabos/'], ['es', '/es/sueros-iv-para-grupos-cabo/']]) ok(rd(p).includes('href="' + g + '"'), '/' + p + '/: links to the group IV page');
  // V20: one detail page per IV, with the catalog's own price, name and booking key
  {
    const { FICHAS, NEEDS } = await import('./drips.data.mjs'), { DRIPS } = await import('./iv.data.mjs'), cat = rd('iv-therapy'), keys = Object.keys(DRIPS), titles = new Set();
    ok(keys.every((k) => FICHAS[k]) && Object.keys(FICHAS).length === keys.length, 'V20: every IV has one detail page, and no detail page without an IV');
    for (const k of keys) {
      const f = FICHAS[k], h = rd(f.url.slice(1, -1)), m = h.slice(h.indexOf('<main'), h.indexOf('</main>')), p = S[k].price;
      ok(block1(h).includes('price1"><b>$' + p + '<') && block1(h).includes('href="/book/?service=' + k + '" data-book="' + k + '"') && /or at our clinic/.test(block1(h)) && block1(h).includes('/images/iv/photo/'), f.url + ': first block has the catalog price and books ' + k);
      const ld = (h.match(/\{"@context":"https:\/\/schema.org","@type":"Service"[^<]*/) || [''])[0];
      ok(ld && JSON.parse(ld).offers.price === String(p) && JSON.parse(ld).name === S[k].en, f.url + ': Service schema equals the catalog');
      ok(h.includes('<link rel="canonical" href="https://www.cabowalkinclinic.com' + f.url + '">') && !vercel.redirects.some((r) => !r.has && r.source === f.url), f.url + ': own canonical, not redirected');
      ok(new RegExp('data-drip="' + k + '"[\\s\\S]{0,1300}class="ivk-v" href="' + f.url + '"').test(cat), '/iv-therapy/: card ' + k + ' links to ' + f.url);
      ok(!/prevents? (a |the )?(cold|flu|infection)|boosts? your|glowing skin|detox|absorption|\bzinc\b|vitamin C\b|biotin|\d+\s*(–|-|to)\s*\d+ min/i.test(m), f.url + ': no unapproved ingredients, durations or health claims');
      titles.add(f.title);
    }
    ok(titles.size === keys.length, 'V20: every detail page has its own title');
    ok(NEEDS.every(([n]) => cat.includes('data-need="' + n + '"')) && ['All IVs', 'After a flight', 'After a night out', 'After sports', 'Wellness'].every((x) => cat.includes('>' + x + '</a>')) && !/data-need="glutathione"/.test(cat), '/iv-therapy/: traveller filters; no glutathione filter');
    for (const [p, q] of [['iv-therapy', cat], ['es/sueros-iv-cabo', rd('es/sueros-iv-cabo')]]) { const a = q.indexOf('id="glutathione"'), g = q.slice(a, q.indexOf('</div>', a)); ok(a > 0 && /wa\.me/.test(g) && !/data-book|iv-glow/.test(g), '/' + p + '/: glutathione is a question, never a way into the Glow checkout'); }
    for (const k of keys) { const h = rd(FICHAS[k].url.slice(1, -1)), b = h.slice(h.indexOf('<main')), at = ['id="h1"', 'class="price1"', 'id="wi-t"', 'id="vi-t"', 'id="bk-t"', 'data-placebar', 'id="fq-t"', 'id="nx-t"'].map((x) => b.indexOf(x)); ok(at.every((x, i) => x > 0 && (!i || x > at[i - 1])), FICHAS[k].url + ': order: name, price, what is in it, what is included, book, questions, related'); ok(FICHAS[k].faq.length >= 2 && FICHAS[k].faq.length <= 3 && cat.includes('<h3><a href="' + FICHAS[k].url + '">' + S[k].en + '</a>'), FICHAS[k].url + ': 2-3 own questions; the name in the catalog links here'); }
    for (const k of keys) for (const w of [480, 960]) ok(existsSync(join(root, 'images/iv/photo', DRIPS[k].photo + '-' + w + '.webp')), 'photo: ' + DRIPS[k].photo + '-' + w);
    const glu = keys.filter((k) => DRIPS[k].glutathione === true);
    ok(glu.length ? true : !/Contains glutathione|Contiene glutatión/.test(cat + rd('es/sueros-iv-cabo') + rd('iv-therapy/glow')), 'V20: no page says "Contains glutathione" until the medical team confirms a formula');
  }
  // V19: one clinic entity, one booking bar, refund and confirmation wording
  for (const { p, h } of live) {
    ok(!/"telephone":\s*"\+5216242261023"/.test(h) && !/"streetAddress":\s*"Francisco I\. Madero, Centro"/.test(h), p + ': structured data has the visible phone and address');
    ok(!/og-cabo\.jpg/.test(h), p + ': share image without old prices');
    ok(/\/assets\/shared\/site\.v6\.js/.test(h), p + ': shared script v6 (menu panel, booking bar)');
  }
  ok(/is not confirmed yet/.test(rd('thanks')) && /todavía no está confirmada/.test(rd('thanks')) && /Payment received/.test(rd('thanks')), '/thanks/: payment received is not a confirmed visit (EN/ES)');
  ok(/at least 24 hours before/.test(rd('refund-policy')) && /24 horas o más/.test(rd('es/politica-de-reembolso')), 'refund policy: 24-hour rule EN/ES');
  ok(/at least 24 hours before/.test(wiz) && /not a confirmed visit yet/.test(wiz) && /data-place/.test(wiz) && /cwcb-sel/.test(wiz), 'wizard: 24-hour refund, payment is not confirmation, place for IV, selected service visible');
  ok(!/howDep: '[^']*50%/.test(w) && /howDep: 'Paid in full/.test(w) && /howDep: 'Pago completo/.test(w), 'IV widget: the compare table says individual drips are paid in full');
  ok(!/confirmed by the team first|confirms it with you before booking/.test(rd('iv-therapy')), '/iv-therapy/: Total Wellness and NAD+ payment wording matches checkout (paid when booked)');
  ok(!/[Dd]eposit (was )?received/.test(rd('thanks')), '/thanks/: title and description say payment, not deposit');
  ok(!/pay at the clinic\), house call/.test(rd('book')) && !/\(pago en la clínica\)/.test(rd('es/reservar')), '/book/ and /es/reservar/: description matches pay-when-you-book');
  for (const { p, h } of live) if (p.startsWith('/es/')) ok(!/<a [^>]*href="\/book\/[^"]*"[^>]*data-book/.test(h), p + ': Spanish booking buttons go to /es/reservar/');
  ok(/\$99/.test(block1(rd(''))) && /maps\/dir\/\?api=1&amp;destination=Cabo\+Walk-In\+Clinic&amp;destination_place_id=/.test(block1(rd(''))) && /Francisco I\. Madero/.test(block1(rd(''))), '/: first block: $99, address, directions to the listing');
  for (const p of ['home-doctor', 'iv-therapy']) ok(block1(rd('')).includes('href="/' + p + '/"'), '/: first block links to /' + p + '/');
  // V22: the home opens on five ways to get care; prices come from the catalog the checkout reads
  { const S = JSON.parse(readFileSync(join(root, 'api/_catalog.json'), 'utf8')).services;
    const ivMin = Math.min(...Object.keys(S).filter(k => k.startsWith('iv-') && k !== 'iv-group' && S[k].payment === 'deposit').map(k => S[k].price));
    for (const [pg, bk, ivp] of [['', '/book/', 'iv-therapy'], ['es', '/es/reservar/', 'es/sueros-iv-cabo']]) {
      const b = block1(rd(pg)), n = '/' + pg, HB = /class="hs hsb"/.test(b), cls = HB ? 'hsb-o' : 'hs-card', link = k => { const i = b.indexOf('<a class="' + cls + '" href="' + bk + '?service=' + k + '" data-book="' + k + '">'); return i < 0 ? '' : b.slice(i, b.indexOf('</a>', i)); };
      for (const k of ['home-doctor', 'clinic-consult']) ok(link(k).includes(HB ? '<span class="hsb-p">$' + S[k].price + '</span>' : '<small class="hs-cp">$' + S[k].price + ' USD</small>') && link(k).lastIndexOf('<a ') === 0, n + ': ' + k + ' card books that service at the catalog price, with no link inside it');
      ok(b.includes(HB ? '<a class="hsb-o" href="/' + ivp + '/#iv-menu" data-book="@iv">' : '<a class="hs-card hs-card--iv" href="/' + ivp + '/#iv-menu" data-book="@iv">') && b.includes(HB ? '</i>$' + ivMin + '</span>' : ' $' + ivMin + ' USD</small>') && rd(ivp).includes('id="iv-menu"'), n + ': IV card opens the drip catalog in the booking modal (page link without JS), from $' + ivMin);
      for (const k of ['xray', 'lab']) ok(b.includes('href="' + bk + '?service=' + k + '" data-book="' + k + '"') && S[k].payment === 'quote', n + ': ' + k + ' is a quote, with the study already chosen');
      ok(b.includes('href="' + (pg ? '/es/videoconsulta-medica/' : '/video-doctor-consultation/') + '"') && (HB ? /<a href="\/(es\/reservar|book)\/\?service=video-consult" data-book="video-consult"><b>[^<]+<\/b><span>\$\d+<\/span>/.test(b) && b.includes('<span>$' + S['video-consult'].price + '</span>') : /<a class="hs-card hs-card--video" href="\/(es\/reservar|book)\/\?service=video-consult" data-book="video-consult">/.test(b) && b.includes('$' + S['video-consult'].price + ' USD')) && S['video-consult'].payment === 'request', n + ': V28 video card opens the request flow (never charged online) at the catalog price; its page stays linked');
      // V27: the hero photo is the real Dr. Kevin (named, cédula); the IV card picture is labelled; no claims the owner has not confirmed
      ok(/<figure class="hsb?-doc"><img [^>]*dr-kevin-cutout-(3|6)00\.webp[^>]*alt="Dr\. Kevin Gonz&aacute;lez Adame[^"]*"[\s\S]*?C&eacute;dula 14796516/.test(b), n + ': hero photo is Dr. Kevin, named, with his cédula');
      if (HB) ok(!/card-hotel-visit|card-video|hs-il/.test(b) && /class="hsb-more"[\s\S]*service=xray[\s\S]*service=lab[\s\S]*(insurance-billing-cabo|seguros-medicos-internacionales-cabo)/.test(b), n + ': V2 B: no illustrations of people on the first screen; video, X-ray, lab and insurance one tap away');
      else ok(/hs-card--iv"[^>]*><span class="hs-ph"><img [^>]*><i class="hs-il"[^>]*>(Illustration|Ilustraci&oacute;n)<\/i>/.test(b), n + ': IV card picture carries the Illustration label');
      if (HB) ok(/(Paying does not confirm the time|Pagar no confirma la hora)/.test(b) && /(Walk in 9 AM|Llega sin cita)/.test(b), n + ': V2 B: walk-in differs from online booking; a payment is not a confirmed time');
      ok(!/same-day|mismo d[ií]a|fast response|60.{1,9}90|insurance accepted|aceptamos seguros|500\+|4\.9\b|immediate|inmediat/i.test(b.replace(/<[^>]+>/g, ' ')), n + ': first block makes no arrival-time, same-day, insurance-accepted or invented-rating claims');
      ok(/(Subject to verification|Sujeto a verificaci&oacute;n)/.test(b) && new RegExp('class="hs-bar"[\\s\\S]*href="tel:\\+526242261023"[\\s\\S]*wa\\.me/5216242261023[\\s\\S]*href="' + bk + '" data-book=""').test(b), n + ': insurance subject to verification; phone bar has call, WhatsApp and booking');
    } }
  // V25: branded IV illustrations are labelled; a price in an IV page title equals the catalog price
  { const { FICHAS } = await import('./drips.data.mjs'); const cat = JSON.parse(readFileSync(join(root, 'api/_catalog.json'), 'utf8')).services;
    for (const [k, f] of Object.entries(FICHAS)) { const m = f.title.match(/\$(\d+)/); ok(!m || +m[1] === cat[k].price, f.url + ': title price equals the catalog (' + (m ? m[1] : '-') + ')'); }
    for (const p of ['iv-therapy', 'es/sueros-iv-cabo', 'iv-therapy/nad-plus']) { const h = rd(p); const n = (h.match(/images\/iv\/photo\/brand\//g) || []).length; ok(n > 0 && !/<figure[^>]*>(?:(?!<\/figure>)[\s\S])*photo\/brand\/(?:(?!<\/figure>)[\s\S])*<\/figure>/.test(h.replace(/<figure[^>]*>(?:(?!<\/figure>)[\s\S])*?<figcaption>(Illustration|Ilustraci[oó]n)<\/figcaption><\/figure>/g, '')), '/' + p + '/: every branded IV picture carries the Illustration label'); } }
  // V24: urgent care without ER comparisons, 911 first on the emergency page, no prescription renewals, concierge page linked
  for (const { p, h } of live) ok(!/(faster|cheaper)[^<.]{0,40}(than )?(the|an?|a foreign) (ER|emergency room|ship)|Call us first; we triage|calling us first is usually|Renovaci[oó]n de recetas|beats the ER/i.test(h), p + ': no ER comparisons, "call us first" or prescription renewals');
  ok(/call 911 or go to the nearest hospital first\. Do not wait for us\./.test(rd('emergency-care-cabo')), '/emergency-care-cabo/: 911 first');
  ok(/<title>Urgent Care in Cabo San Lucas \|/.test(rd('urgent-care-near-me-cabo-san-lucas')) && /class="foot|<footer/.test(rd('')) && rd('').includes('href="/medical-concierge-cabo/"') && rd('home-doctor').includes('Concierge doctor guide'), 'urgent care title; concierge page linked from footer and hotel doctor');
  // V23: reviews (real, 5 stars on the public listing), blue IV row, descriptions
  for (const [p, lang] of [['', 'en'], ['es', 'es'], ['home-doctor', 'en'], ['es/medico-a-domicilio-cabo-san-lucas', 'es']]) { const h = rd(p), i = h.indexOf('id="reviews"'), b = h.slice(i, h.indexOf('</section>', i));
    ok(i > 0 && (b.match(/<li><figure>/g) || []).length >= 4 && b.includes(lang === 'es' ? 'Leer reseñas en Google' : 'Read reviews on Google') && /data-rv="-1"[^>]*aria-label=/.test(b) && /tabindex="0"/.test(b) && existsSync(join(root, 'assets/shared/reviews.v1.js')), '/' + p + '/: reviews: list, link to Google, accessible controls'); }
  for (const { p, h } of live) ok(!/Christina V\.|Lorenzo V\.|Google review &middot; (January|February|March|April|May|June|July|August|September|October|November|December)/.test(h), p + ': only reviews checked on the public listing, without dates');
  ok(/class="hs hsb"/.test(rd('')) ? /data-book="@iv"><span class="hsb-i">[\s\S]*?<b>IV therapy<\/b>/.test(block1(rd(''))) && /data-book="@iv"><span class="hsb-i">[\s\S]*?<b>Sueros IV<\/b>/.test(block1(rd('es'))) : /Explore IV Menu/.test(block1(rd(''))) && /Ver sueros IV/.test(block1(rd('es'))), 'home: IV card says what it opens');
  ok(/<title>Cabo Walk-In Clinic \| Doctors &amp; IV Therapy in Cabo San Lucas<\/title>/.test(rd('')) && /<h1 id="h1">Medical Care <span>in Los Cabos<\/span><\/h1>/.test(rd('')) && /<h1 id="h1">Atenci&oacute;n m&eacute;dica <span>en Los Cabos<\/span><\/h1>/.test(rd('es')), 'home: V27 title and H1 (owner prompt)');
  for (const [p, ids] of [['', ['services', 'team', 'why', 'iv-list', 'hotel-care', 'insurance', 'reviews', 'location']], ['es', ['precios', 'equipo', 'why', 'iv-list', 'hotel-care', 'seguros', 'reviews', 'location']]]) { const h = rd(p), at = ids.map(i => h.indexOf('id="' + i + '"')); ok(at.every((x, i) => x > 0 && (!i || x > at[i - 1])), '/' + p + ': V27 section order ' + ids.join(' > ')); }
  for (const p of ['medico-a-domicilio-cabo-san-lucas', 'sueros-iv-cabo']) ok(block1(rd('es')).includes('href="/es/' + p + '/"'), '/es/: first block links to /es/' + p + '/');
}

// ---------- V28 (owner V6): measurement, Maps by intent, Clara, directory, quote-first zones, group math ----------
{
  const rd = (p) => readFileSync(join(root, p, 'index.html'), 'utf8');
  const wz = readFileSync(join(root, 'assets/book/book.v20.js'), 'utf8');
  const fb = wz.match(/\/\*FIND\*\/([\s\S]*?)\/\*\/FIND\*\//);
  ok(!!fb, 'V28: wizard carries the FIND block');
  const { findDest, fold } = new Function(fb[1] + '\nreturn { findDest, fold };')();
  const DIR = JSON.parse(readFileSync(join(root, 'api/_destinations.json'), 'utf8'));
  ok(DIR.hotels.length === 124 && DIR.zones.length === 14 && DIR.hotels.filter((h) => +h.id.slice(4) > 100).every((h) => !h.req && !h.active), 'V28/V2: directory has the 100 V6 candidates + 24 imported (not searchable in production) and 14 zones');
  ok(DIR.hotels.every((h) => h.active === false), 'V28: no hotel is marked access-verified until the owner confirms it in writing');
  ok(DIR.hotels.every((h) => typeof h.req === 'boolean' && typeof h.pr === 'number'), 'V28.1: every place says whether guests can request it and its search priority');
  ok(DIR.zones.filter((z) => z.q).map((z) => z.a).sort().join('|') === 'Costa Palmas · La Ribera|Los Cerritos · El Pescadero', 'V28: only Costa Palmas / La Ribera and Los Cerritos / El Pescadero zones are quote-first');
  const ZNjs = JSON.parse(wz.match(/\/\*ZN\*\/var ZN = (\[[\s\S]*?\]);\/\*\/ZN\*\//)[1]);
  ok(JSON.stringify(ZNjs) === JSON.stringify(DIR.zones), 'V28: zones embedded in the wizard equal api/_destinations.json (node tools/destinations.mjs)');
  ok(!/"n":/.test(wz.match(/\/\*ZN\*\/[\s\S]*?\/\*\/ZN\*\//)[0]), 'V28: the public script embeds zones only, never hotel candidates');
  // every candidate and zone is found first by its own name, in English and Spanish spelling (accents optional)
  let bad = [];
  for (const h of DIR.hotels) for (const q of [h.n, fold(h.n), h.n.toUpperCase()]) { const r = findDest(q, DIR.zones, DIR.hotels); if (!r[0] || r[0].d !== h) bad.push(q); }
  for (const z of DIR.zones) for (const q of [z.a, fold(z.a)]) { const r = findDest(q, DIR.zones, DIR.hotels); if (!r[0] || r[0].d !== z) bad.push(q); }
  ok(!bad.length, 'V28: all 100 candidates and 14 zones are found first by their own name (EN/ES, accents optional)' + (bad.length ? ': ' + bad.slice(0, 5).join(', ') : ''));
  const first = (q) => (findDest(q, DIR.zones, DIR.hotels)[0] || { d: {} }).d;
  const all = (q) => findDest(q, DIR.zones, DIR.hotels).map((x) => x.d.n || x.d.a);
  ok(first('nobu').n === 'Nobu Hotel Los Cabos' && !all('nobu').some((n) => /Ros/.test(n)), 'V28: "nobu" picks Nobu Hotel Los Cabos, never Pueblo Bonito Rosé');
  ok(first('rose').n === 'Pueblo Bonito Rosé' && first('Rosé').n === 'Pueblo Bonito Rosé', 'V28: "rose" and "Rosé" find Pueblo Bonito Rosé');
  ok(first('hard rock').n === 'Hard Rock Hotel Los Cabos' && first('medano').a === 'Médano' && first('cerritos').q === 1 && first('la ribera').q === 1 && first('san jose').a === 'San José del Cabo', 'V28: aliases and zones (Hard Rock, Médano, Cerritos, La Ribera, San José)');
  const fs4 = findDest('four seasons', DIR.zones, DIR.hotels).map((x) => x.d.a);
  ok(fs4.includes('Corredor · Cabo del Sol') && fs4.includes('Costa Palmas · La Ribera'), 'V28: "four seasons" lists Cabo del Sol and Costa Palmas separately, each with its area');
  ok(findDest('a', DIR.zones, DIR.hotels).length === 0 && findDest('zzzz', DIR.zones, DIR.hotels).length === 0, 'V28: 1 letter or no match gives no suggestions (manual entry stays available)');
  // the API: zones always; candidates never in production
  const dest = require('./destinations.js');
  const env0 = process.env.VERCEL_ENV;
  process.env.VERCEL_ENV = 'production'; let rr = mkRes(); dest({ method: 'GET' }, rr); const jp = JSON.parse(rr.body);
  process.env.VERCEL_ENV = 'preview'; rr = mkRes(); dest({ method: 'GET' }, rr); const jv = JSON.parse(rr.body);
  if (env0 === undefined) delete process.env.VERCEL_ENV; else process.env.VERCEL_ENV = env0;
  ok(jp.hotels.length === DIR.hotels.filter((h) => h.req || h.active).length && jp.hotels.every((h) => (h.v === 1) === (DIR.hotels.find((x) => x.id === h.id).active === true) && (h.v === 1 || h.p === 1)) && jp.zones.length === 14 && jp.hotels.length === 100 && jv.hotels.length === DIR.hotels.length, 'V28.1: production lists requestable hotels marked "access confirmed after" and only owner-verified ones as verified');
  // Clara and the wizard
  ok(/function clOpen/.test(wz) && /href="tel:911"/.test(wz) && /data-clx/.test(wz) && /aria-modal="true"/.test(wz) && /if \(open\) return; \/\* the booking modal is open/.test(wz), 'V28: Clara is one modal overlay with close, call, WhatsApp and 911 always visible');
  ok(!/symptom|s[ií]ntoma/i.test((wz.match(/var CL = \{[\s\S]*?\}\[L\];/) || [''])[0].replace(/never suggests a service from symptoms/g, '')), 'V28: Clara asks no symptom questions');
  ok(/track\('clara_open'\)/.test(wz) && !/track\('clara_[a-z]+', /.test(wz) && !/localStorage|sessionStorage/.test(wz.slice(wz.indexOf('/* ---------- Clara'))), 'V28: Clara sends only clara_open (no place or service) to analytics');
  ok(/DRAFT = \{ k: ws\.k, date: ws\.date, time: ws\.time, dest: ws\.dest, destId: ws\.destId, area: ws\.area, quote: ws\.quote, place: ws\.place \};/.test(wz) && (wz.match(/sessionStorage\.setItem\('cwc_draft'/g) || []).length === 1, 'V28.1: the resume draft (this tab only) holds service, date, time and place, never name, phone, room or notes');
  // V28.1 navigation panel
  { const oldSvc = { en: ['/walk-in-clinic-doctor-cabo-san-lucas/', '/video-doctor-consultation/', '/home-doctor/', '/iv-therapy/', '/group-iv-therapy-los-cabos/', '/lab-tests/', '/radiology-x-ray-cabo-san-lucas/', '/nurse-care/', '/insurance-billing-cabo/', '/about/#team', '/contact/#location'], es: ['/es/clinica-medica-cabo-san-lucas/', '/es/videoconsulta-medica/', '/es/medico-a-domicilio-cabo-san-lucas/', '/es/sueros-iv-cabo/', '/es/sueros-iv-para-grupos-cabo/', '/lab-tests/', '/radiology-x-ray-cabo-san-lucas/', '/es/seguros-medicos-internacionales-cabo/', '/es/contacto/', '/es/#equipo', '/es/contacto/#ubicacion'] };
    const C = JSON.parse(readFileSync(join(root, 'api/_catalog.json'), 'utf8')).services; let miss = [];
    for (const { p, h } of live) { const es = /^\/es\//.test(p) || /<html lang="es"/.test(h), hd = (h.match(/<header class="top">[\s\S]*?<\/header>/) || [''])[0];
      const okp = /<div class="mm" id="mm" role="region"/.test(hd) && /<button class="nav-toggle" type="button" aria-label="[^"]+" aria-expanded="false" aria-controls="mm">/.test(hd) && /<button class="mm-btn" type="button" aria-expanded="false" aria-controls="mm">/.test(hd)
        && ['home-doctor', 'clinic-consult', 'video-consult'].every((k) => new RegExp('<a class="mm-card" href="[^"]+" data-book="' + k + '">[\\s\\S]*?<small>\\$' + C[k].price + ' USD</small>').test(hd)) && /data-book="@iv"/.test(hd)
        && /<a class="mm-find" href="[^"]+#find" data-clara="hotel">/.test(hd) && /<button class="mm-clara" type="button" data-clara>/.test(hd) && /<a class="mm-book" href="[^"]+" data-book="">/.test(hd) && /data-open-status/.test(hd);
      if (!okp) miss.push(p); for (const u of oldSvc[es ? 'es' : 'en']) if (!hd.includes('href="' + u + '"')) miss.push(p + ' ' + u); }
    ok(!miss.length, 'V28.1: every page has the menu panel (4 bookable services at catalog prices, hotel finder, Clara, Book Now, open status) and keeps every previous menu link' + (miss.length ? ': ' + miss.slice(0, 4).join(', ') : ''));
    const linked = new Set(); for (const { h } of live) for (const m of h.matchAll(/href="(\/[^"#?]*)/g)) linked.add(m[1]);
    const orphan = live.map(({ p }) => p).filter((p) => p !== '/thanks/' && !linked.has(p)); ok(!orphan.length, 'V28.1: every live page is linked from some page (' + orphan.join(', ') + ')');
    const enMenu = (rd('').match(/<div class="mm" id="mm"[\s\S]*?<\/header>/) || [''])[0]; const notInMenu = live.map(({ p }) => p).filter((p) => !/^\/es\//.test(p) && !['/thanks/', '/privacy-policy/', '/terms-of-service/', '/medical-disclaimer/', '/book/', '/'].includes(p) && !enMenu.includes('href="' + p + '"') && !enMenu.includes('href="' + p + '#'));
    ok(!notInMenu.length, 'V28.1: the English menu reaches every English service and guide page (' + notInMenu.join(', ') + ')'); }
  ok(/var qOnly = !!\(S\.quote && o\.m\), cardOk = !qOnly/.test(wz) && /if \(qOnly\) \{\n\s+b = '<button class="cwcb-bt cwcb-p" type="button" data-req'/.test(wz), 'V28: a quote-first place sends a request, never a card payment');
  ok(/QUOTE FIRST \(travel, price, time, access\)/.test(wz), 'V28: the team sees QUOTE FIRST in the location of a quote-first request');
  // pages: Clara entry points, hotel finder inside /home-doctor/ only, no per-hotel pages
  for (const [p, href] of [['', '/home-doctor/#find'], ['es', '/es/medico-a-domicilio-cabo-san-lucas/#find']]) { const h = rd(p);
    ok(h.includes(`<a class="hs-find" href="${href}" data-clara="hotel">`) && /<button class="hs-bar-c" type="button" data-clara aria-label="Clara, [^"]+">/.test(h), (p ? '/es/' : '/') + ': "Find my hotel or villa" and Clara in the home bar'); }
  for (const p of ['home-doctor', 'es/medico-a-domicilio-cabo-san-lucas']) { const h = rd(p);
    ok(/<section class="sec cl-sec" id="find"[\s\S]*?<form class="cl-find" role="search" data-clara-find>[\s\S]*?<input id="hd-q"(?![^>]*\sname=)[^>]*>/.test(h), '/' + p + '/: hotel finder inside the page (input without a name: nothing reaches the URL)'); }
  ok(!existsSync(join(root, 'hotels')) && !existsSync(join(root, 'hotel')) && !live.some(({ p }) => /\/(hotel|hotels|hoteles)\//.test(p)), 'V28: no per-hotel pages');
  const home = rd('');
  if (/class="hs hsb"/.test(home)) ok((home.match(/class="hsb-o"/g) || []).length === 3 && (home.match(/<li><a [^>]*data-book="(video-consult|xray|lab)"/g) || []).length === 3 && /\.hsb-o\{[^}]*min-height:64px/.test(home) && /\.hsb-more a\{[^}]*min-height:48px/.test(home), 'V2 B: home first screen has 3 main options and 4 secondary ones, touch targets 64/48 px');
  else ok((home.match(/class="hs-card[ "]/g) || []).length === 4 && /hs-cards\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(home), 'V28: home shows 4 service cards in a 2×2 grid on phones');
  if (!/class="hs hsb"/.test(home)) ok(/class="hs-card hs-card--video"[^>]*><span class="hs-ph"><img src="\/images\/home\/card-video-414\.webp"[^>]*><i class="hs-il"[^>]*>Illustration<\/i>/.test(home) && /<img src="\/images\/home\/card-hotel-visit-414\.webp"[^>]*><i class="hs-il"[^>]*>Illustration<\/i>/.test(home), 'V28.1: illustrative photos with people (hotel visit, video) carry the Illustration label');
  // /thanks/ verified by the server; track v6 QA switch; success_url carries the session id
  const th = rd('thanks'), tk = readFileSync(join(root, 'assets/shared/track.v6.js'), 'utf8');
  ok(/\/api\/pay-status\?ref=/.test(th) && ['checking', 'paid', 'pending', 'none'].every((s) => th.includes('data-st="' + s + '"')) && /cwc_paid_refs/.test(th), '/thanks/: shows "paid" only after /api/pay-status confirms it, once per folio');
  ok(/cwc_qa=1/.test(tk) && /location\.hostname!=='www\.cabowalkinclinic\.com'/.test(tk) && !/thanks/.test(tk.replace(/\/\*[\s\S]*?\*\//g, '')), 'track.v6: QA mode off production, no route-based booking_paid');
  for (const f of ['api/checkout.js', 'api/group-deposit.js']) ok(/&sid=\{CHECKOUT_SESSION_ID\}/.test(readFileSync(join(root, f), 'utf8')), f + ': success_url carries the Stripe session id for /thanks/');
  // Maps links by intent; one phone in JSON-LD
  for (const { p, h } of live) {
    ok(!/<a [^>]*href="https:\/\/maps\.app\.goo\.gl/.test(h), p + ': no Maps short link (directions / listing / review by intent)');
    ok(!/"telephone":\s*"\+5216242261023"/.test(h), p + ': JSON-LD phone is +526242261023');
  }
  // V5 group math (server quote)
  const GQ = require('./_lib/group.js');
  const q1 = GQ.quote({ 'iv-hydration': 5, 'iv-nad': 1 }), q2 = GQ.quote({ 'iv-hydration': 6 }), q3 = GQ.quote({ 'iv-hydration': 6, 'iv-nad': 1 }), q4 = GQ.quote({ 'iv-hydration': 40 });
  ok(!q1.group && q1.totalC === 107400, 'V5 math: 5 Hydration + 1 NAD+ = $1,074 (no group price)');
  ok(q2.group && q2.totalC === 71400 && q2.depositC === 35700, 'V5 math: 6 eligible = $714, deposit $357');
  ok(q3.group && q3.totalC === 99300 && q3.depositC === 49650, 'V5 math: 6 eligible + NAD+ = $993, deposit $496.50');
  ok(q4.valid && q4.totalC === 476000 && q4.depositC === 238000, 'V5 math: 40 people = $4,760, deposit $2,380');
  ok(GQ.parseItems({ 'iv-hydration': 41 }).error && !GQ.quote({ 'iv-hydration': 30, 'iv-glow': 11 }).valid && GQ.parseItems({ 'iv-hydration': -1 }).error, 'V5 math: 41 people and negative quantities are rejected');
}

// ---------- V2 (owner package V2, 2026-12-15): Care Coordination, stay context, portal, console, B2B, flags ----------
// Ids T01–T46 refer to 06-Pruebas.csv of the package (private). Integrations are simulated: never "verified".
{
  const FL = require('./_lib/flags.js');
  const CA = require('./_lib/care.js');
  const DIR = JSON.parse(readFileSync(join(root, 'api/_destinations.json'), 'utf8'));
  const wz = readFileSync(join(root, 'assets/book/book.v20.js'), 'utf8');
  // flags: off in production, on in preview, env override
  resetEnv(); process.env.VERCEL_ENV = 'production';
  ok(FL.NAMES.every((n) => FL.flag(n) === false), 'V2 flags: every new module is OFF in production by default');
  process.env.VERCEL_ENV = 'preview';
  ok(FL.flag('PORTAL') && FL.flag('CONSOLE') && !FL.flag('NO_TIP') && !FL.flag('CONFIRM_FIRST'), 'V2 flags: portal/console on in preview; payment variants stay off until approved');
  process.env.FLAG_PORTAL = 'off'; ok(!FL.flag('PORTAL'), 'V2 flags: FLAG_<NAME>=off forces a module off'); delete process.env.FLAG_PORTAL; delete process.env.VERCEL_ENV;
  ok(/var STAY_ON = !PRODHOST;/.test(wz), 'V2: stay bar is off on the production host (flag) and on in preview');

  // T41 + quote-first zones re-checked on the server; payment variants behind flags
  resetEnv(); process.env.STRIPE_SECRET_KEY = 'sk_test_mock_only'; withStore();
  const co = require('./checkout.js');
  const qz = DIR.zones.find((z) => z.q), qh = DIR.hotels.find((h) => h.q || (DIR.zones.find((z) => z.a === h.a) || {}).q);
  const okH = DIR.hotels.find((h) => h.id === 'cwc-056');
  const base = { name: 'Test', phone: '+1 555 0100', date: plus(3), time: '10:00', location: 'x' };
  calls = []; r = mkRes(); await co({ method: 'POST', body: { option: 'home-doctor', dest_area: qz.a, ...base } }, r);
  ok(r.code === 303 && /\/book\/\?service=home-doctor&confirm=1$/.test(r.loc) && !calls.some((c) => /stripe/.test(c.host)), 'V2 T41: quote-first zone is never charged online (server check)');
  if (qh) { calls = []; r = mkRes(); await co({ method: 'POST', body: { option: 'iv-hydration', dest_id: qh.id, ...base } }, r); ok(r.code === 303 && /confirm=1/.test(r.loc) && !calls.some((c) => /stripe/.test(c.host)), 'V2 T41: quote-first property id is re-checked on the server'); }
  calls = []; r = mkRes(); await co({ method: 'POST', body: { option: 'home-doctor', dest_out: '1', ...base } }, r);
  ok(r.code === 303 && /confirm=1/.test(r.loc) && !calls.some((c) => /stripe/.test(c.host)), 'V2: "somewhere else" (outside the known areas) gets a quote, never an automatic charge');
  calls = []; r = mkRes(); await co({ method: 'POST', body: { option: 'home-doctor', dest_area: 'Todos Santos', ...base } }, r);
  ok(r.code === 303 && /confirm=1/.test(r.loc) && !calls.some((c) => /stripe/.test(c.host)), 'V2: an area the server does not know never gets an automatic price');
  calls = []; r = mkRes(); await co({ method: 'POST', body: { option: 'home-doctor', dest_area: 'Médano', ...base } }, r);
  ok(r.code === 303 && calls.some((c) => /stripe/.test(c.host)), 'V2: a known, non-quote area keeps the normal card payment (unchanged)');
  { const DS = require('./destinations.js'); let rr = mkRes(); process.env.VERCEL_ENV = 'production'; DS({ method: 'GET' }, rr); const sp = JSON.parse(rr.body).stay; process.env.VERCEL_ENV = 'preview'; rr = mkRes(); DS({ method: 'GET' }, rr); const sv = JSON.parse(rr.body).stay; process.env.FLAG_STAY = 'on'; process.env.VERCEL_ENV = 'production'; rr = mkRes(); DS({ method: 'GET' }, rr); const so = JSON.parse(rr.body).stay; delete process.env.FLAG_STAY; delete process.env.VERCEL_ENV;
    ok(sp === false && sv === true && so === true, 'V2: hotel stay module switch by environment: off in production, on in preview, FLAG_STAY=on turns it on without a new asset'); }
  { const w20 = readFileSync(join(root, 'assets/book/book.v20.js'), 'utf8');
    ok(/var STAY_ON = !PRODHOST;/.test(w20) && /if \(PRODHOST\) \{[^}]*d\.stay === true/.test(w20) && /S\.step === 2 \? \(needPlace\(\) \? sP\(\) : s2\(\)\)/.test(w20) && /function needPlace\(\) \{ var o = svc\(S\.k\); return STAY_ON &&/.test(w20), 'V2: the "where are you staying?" step comes before the time, only for mobile services with the stay module on');
    ok(/data-chplace[^\n]*S\.whereOk = false[^\n]*S\.step = 2/.test(w20) && /dest_out: S\.areaOut/.test(w20) && /W\.room/.test(w20) && !/room[^\n]{0,40}(location\.search|history\.|cwcTrack|gtag)/.test(w20), 'V2: changing the place resets the price and zone check; the room is a private field (never in URL or analytics)'); }
  calls = []; r = mkRes(); await co({ method: 'POST', body: { option: 'home-doctor', dest_id: okH.id, dest_area: 'Costa Palmas · La Ribera', ...base } }, r);
  ok(r.code === 303 && /stripe/.test(r.loc), 'V2 T41: the property id wins over a tampered area (Grand Velas -> card checkout)');
  calls = []; r = mkRes(); await co({ method: 'POST', body: { option: 'home-doctor', dest_id: 'cwc-999', ...base } }, r);
  ok(r.code === 303 && /stripe/.test(r.loc), 'V2 T24: unknown place id falls back to team review as before (no crash)');
  process.env.FLAG_CONFIRM_FIRST = 'on';
  calls = []; r = mkRes(); await co({ method: 'POST', body: { option: 'iv-hydration', ...base } }, r); const cf1 = r.loc;
  calls = []; r = mkRes(); await co({ method: 'POST', body: { option: 'clinic-consult', ...base } }, r);
  ok(/confirm=1/.test(cf1) && /stripe/.test(r.loc), 'V2 variant CONFIRM_FIRST: mobile services confirm before any charge; clinic unchanged');
  delete process.env.FLAG_CONFIRM_FIRST; process.env.FLAG_NO_TIP = 'on';
  calls = []; r = mkRes(); await co({ method: 'POST', body: { option: 'home-doctor', tip: '20', ...base } }, r);
  ok(!/Tip for the care team/.test(stripeCall().body) && stripeCall().form.get('line_items[0][price_data][unit_amount]') === '18900', 'V2 variant NO_TIP: no tip line, service price unchanged');
  delete process.env.FLAG_NO_TIP;
  withStore(); calls = []; r = mkRes(); await co({ method: 'POST', body: { option: 'home-doctor', tip: '15', ...base, location: 'Room 1204 Grand Velas' } }, r);
  ok(/stripe/.test(r.loc) && !/1204/.test(stripeCall().body) && !/custom_fields/.test(stripeCall().body), 'V2 T43: with the register on, the place and room stay sealed and never reach Stripe');

  // T03, T05, T04: payment is not confirmation; duplicate events count once; access denied -> one refund + alternatives
  const c1 = CA.newCase({ patientId: 'p1', service: 'home-doctor', mobile: true });
  CA.recordPayment(c1, { ref: 'pi_1', cents: 18900 });
  ok(c1.appt.state === 'requested' && CA.nextStep(c1).key !== 'confirmed', 'V2 T03: a payment never shows the visit as confirmed');
  ok(CA.recordPayment(c1, { ref: 'pi_1', cents: 18900 }).dup && c1.money.paidC === 18900, 'V2 T05: a repeated payment event is counted once');
  CA.accessDenied(c1, 'rec'); CA.accessDenied(c1, 'rec');
  ok(c1.money.refunds.length === 1 && c1.money.refunds[0].cents === 18900 && c1.appt.state === 'cancelled' && c1.alternatives.join() === 'clinic-consult,video-consult', 'V2 T04: hotel denies access -> clinic/video offered, one refund of what was not provided');
  // T12–T14, T44: insurance never promised; hospital authorization does not cover the clinic; partial is explicit
  const c2 = CA.newCase({ patientId: 'p2', service: 'home-doctor', mobile: true }); c2.insurance = { state: 'pending' };
  ok(/No direct billing is confirmed/.test(CA.insuranceLabel(c2, 'en')) && /No hay pago directo confirmado/.test(CA.insuranceLabel(c2, 'es')), 'V2 T12: pending coverage never promises direct billing');
  c2.insurance = { state: 'authorized_full', scope: { provider: 'hospital' } };
  ok(!CA.clinicCovered(c2).covered && CA.patientShare(c2, 18900).patientC === 18900, 'V2 T13: an authorization for the hospital does not cover the clinic');
  c2.insurance = { state: 'authorized_partial', scope: { provider: 'clinic' }, authorizedC: 10000 }; CA.recordPayment(c2, { ref: 'pi_2', cents: 8900 });
  const ps = CA.patientShare(c2, 18900);
  ok(ps.insurerC === 10000 && ps.patientC === 8900 && ps.dueC === 0, 'V2 T14/T44: partial authorization -> insurer $100, patient $89, already paid, nothing due (no double charge)');
  // T15, T35, T36: referral proposal, choice, escalation without losing the case
  const c3 = CA.newCase({ patientId: 'p3', service: 'clinic-consult' }); c3.owner = 'ana'; c3.backup = 'luis';
  CA.proposeHospital(c3, { provider: 'Synthetic Hospital', reason: 'Imaging', pending: ['Insurer approval'], responseDueAt: new Date(Date.now() - 1000).toISOString() }, 'dr');
  ok(c3.hospital.state === 'proposed' && c3.hospital.billing && c3.hospital.pending.length === 1, 'V2 T35: proposal carries facility, reason, who bills and pending items');
  CA.patientChoice(c3, 'accept');
  const esc3 = CA.escalate(c3);
  ok(esc3 && esc3.to === 'luis' && esc3.keepOwner === 'ana' && c3.owner === 'ana' && /medical director/.test(c3.nextAction), 'V2 T15: no hospital answer -> backup and medical director, owner kept');
  const c4 = CA.newCase({ patientId: 'p4', service: 'clinic-consult' }); CA.proposeHospital(c4, { provider: 'X', reason: 'y' }, 'dr'); CA.patientChoice(c4, 'other', 'My own hospital');
  ok(c4.hospital.state === 'patient_chose_other' && /Help with the facility the patient chose/.test(c4.nextAction), 'V2 T36: patient chooses another facility -> we help with it');
  // T20: unreleased documents never reach the patient; corrections supersede
  const d1 = CA.addDoc(c4, { kind: 'note', title: 'A', body: 'x' });
  ok(CA.visibleDocs(c4).length === 0, 'V2 T20: a document in review is invisible to the patient');
  CA.releaseDoc(c4, d1.id, 'dr'); const d2 = CA.correctDoc(c4, d1.id, 'fixed', 'dr');
  ok(CA.visibleDocs(c4).length === 1 && CA.visibleDocs(c4)[0].id === d2.id && d2.version === 2 && c4.docs.find((d) => d.id === d1.id).status === 'superseded', 'V2 T20: a correction supersedes the old version (history kept)');
  // T46: shift handoff
  const cs = [CA.newCase({ patientId: 'a' }), CA.newCase({ patientId: 'b' })]; cs.forEach((c) => (c.owner = 'night'));
  const sh = CA.startHandoff(cs, 'night', 'day');
  ok(sh.pending.length === 2, 'V2 T46: handoff lists every open case of the outgoing owner');
  CA.acceptHandoff(sh, cs[0].id, cs);
  ok(sh.pending.length === 1 && cs[0].owner === 'day' && cs[1].owner === 'night', 'V2 T46: each case changes owner only when the next owner accepts it');
  cs[1].dueAt = new Date(Date.now() - 60e3).toISOString();
  ok(CA.overdue(cs[1]) && CA.column(cs[0]) !== 'unowned', 'V2 T46: an overdue case is flagged');

  // portal + console end to end on the memory store (synthetic). CARE_SIM shows the code on screen instead of sending it.
  resetEnv(); withStore(); process.env.CARE_SIM = '1';
  process.env.STAFF_EMAILS = 'coord@example.test,rec@example.test,doc@example.test,nobody@example.test';
  process.env.STAFF_ROLES = 'coord@example.test:coordination,rec@example.test:reception,doc@example.test:doctor';
  const care = require('./care.js'); const SS = require('./_lib/staff.js');
  const st0 = getStore(), repo = CA.repo(st0);
  const sessFor = async (email) => { const s = await SS.createSession(st0, email); const ck = s.cookie.split(';')[0]; return { ck, csrf: (await SS.getSession({ headers: { cookie: ck } }, st0)).csrf }; };
  const call = async (q, method = 'GET', body = {}, cookie = '') => { const res = mkRes(); await care({ method, query: q, body, headers: { cookie } }, res); res.loc = res.headers.Location || res.loc; return res; };
  const coord = await sessFor('coord@example.test'), rec = await sessFor('rec@example.test'), nob = await sessFor('nobody@example.test');
  r = await call({ m: 'console' }, 'POST', { action: 'seed', csrf: coord.csrf }, coord.ck);
  const seeded = (await repo.cases());
  ok(r.code === 303 && seeded.length === 3, 'V2 console: synthetic demo cases load (preview/local only)');
  r = await call({ m: 'console' }, 'GET', {}, nob.ck);
  ok(r.code === 403 && /denied by default/.test(r.body), 'V2 T19: staff without a role get no console (deny by default)');
  r = await call({ m: 'console' }, 'GET', {}, '');
  ok(r.code === 303 && /\/api\/staff/.test(r.loc), 'V2 console: needs a staff session');
  const A = seeded.find((c) => c.folio === 'CWC-SYN-1'), Bc = seeded.find((c) => c.folio === 'CWC-SYN-2'), Cc = seeded.find((c) => c.folio === 'CWC-SYN-3');
  r = await call({ m: 'console' }, 'GET', {}, coord.ck);
  ok(/Care board/.test(r.body) && /No owner · 1/.test(r.body) && /OVERDUE/.test(r.body) && !/SYNTHETIC Alex/.test(r.body), 'V2 console: board by next action; overdue and unowned flagged; no names on the board');
  // documents: reception sees logistics only
  await call({ m: 'console' }, 'POST', { action: 'doc', c: A.id, title: 'Receipt', body: 'synthetic', csrf: coord.csrf }, coord.ck);
  r = await call({ m: 'console', c: A.id }, 'GET', {}, rec.ck);
  ok(r.code === 200 && !/Receipt/.test(r.body) && !/SYNTHETIC Alex/.test(r.body) && !/Propose referral/.test(r.body), 'V2 T19: reception sees logistics only: no documents, no name, no referrals');
  r = await call({ m: 'console' }, 'POST', { action: 'release', c: A.id, d: (await repo.getCase(A.id)).docs[0].id, csrf: rec.csrf }, rec.ck);
  ok(r.code === 403, 'V2 T19: only a doctor releases documents');
  // invitations: one-time, email code, own records only
  const invite = async (c, email, role = 'holder') => { const x = await call({ m: 'console' }, 'POST', { action: 'invite', c: c.id, email, role, csrf: coord.csrf }, coord.ck); return (x.body.match(/m=portal&amp;i=([\w-]+)/) || [])[1]; };
  const signIn = async (tok, email) => {
    const s1 = await call({ m: 'portal' }, 'POST', { action: 'start', i: tok, email });
    const code = (s1.body.match(/code <b>(\d{6})<\/b>/) || [])[1];
    const s2 = await call({ m: 'portal' }, 'POST', { action: 'verify', i: tok, code: code || '000000' });
    return { code, ck: ((s2.headers['Set-Cookie'] || '').split(';')[0]), res: s2 };
  };
  const tokA = await invite(A, 'alex@example.test');
  ok(!!tokA && !calls.some((c) => /resend/.test(c.host)), 'V2 portal: invitation link created and NOT sent (no approved patient channel)');
  const wrong = await signIn(tokA, 'someone@example.test');
  ok(!wrong.code && !wrong.ck, 'V2 portal: a different email gets no code (same answer, no enumeration)');
  const pa = await signIn(tokA, 'alex@example.test');
  ok(pa.code && /^__Host-cwc_pt=/.test(pa.ck) && pa.res.code === 303, 'V2 portal: invitation + one-time code -> private session');
  const again = await signIn(tokA, 'alex@example.test');
  ok(!again.code && !again.ck, 'V2 T18: an invitation works once');
  r = await call({ m: 'portal' }, 'GET', {}, pa.ck);
  ok(r.code === 200 && /Doctor house call/.test(r.body) && !/IV/.test(r.body.replace(/<[^>]+>/g, '').replace(/private|IVA/g, '')), 'V2 T17: the patient sees only their own visit');
  r = await call({ m: 'portal', c: Bc.id }, 'GET', {}, pa.ck);
  ok(r.code === 404, 'V2 T17: another patient\'s case answers 404 (no reading or enumeration)');
  r = await call({ m: 'portal', c: A.id, d: (await repo.getCase(A.id)).docs[0].id }, 'GET', {}, pa.ck);
  ok(r.code === 404, 'V2 T20: an unreleased document is not reachable by id');
  r = await call({ m: 'portal', c: A.id }, 'GET', {}, pa.ck);
  ok(/Emergency\? Call <a href="tel:911">911<\/a>/.test(r.body) && /We’re confirming access with your hotel/.test(r.body), 'V2 T16: 911 first on every private page; next step from facts only');
  ok(!/data-book|\/book\/|\/es\/reservar\//.test(r.body), 'V2 T45: the private area offers documents and contact, never a new clinical booking');
  ok(/default-src 'none'/.test(r.headers['Content-Security-Policy']) && !/gtag|googletagmanager|fbq|track\.v/.test(r.body) && r.headers['Cache-Control'] === 'no-store', 'V2 T22: private pages carry no pixels, tags or caching');
  ok((await repo.auditLog(50)).some((a) => a.action === 'view_case' && a.result === 'denied'), 'V2 portal: denied access attempts land in the append-only audit');
  // T21: a representative sees nothing until representation is verified
  const tokR = await invite(Cc, 'guardian@example.test', 'representative');
  const pr = await signIn(tokR, 'guardian@example.test');
  r = await call({ m: 'portal' }, 'GET', {}, pr.ck);
  ok(/must validate your role first/.test(r.body) && !/Walk-in clinic visit/.test(r.body), 'V2 T21: representative without validation sees no visit');
  const permR = (await repo.perms()).find((p) => p.role === 'representative');
  await call({ m: 'console' }, 'POST', { action: 'verify_rep', c: Cc.id, p: permR.id, csrf: coord.csrf }, coord.ck);
  r = await call({ m: 'portal' }, 'GET', {}, pr.ck);
  ok(/Walk-in clinic visit/.test(r.body), 'V2 T21: after the team validates representation the visit appears');
  // T35/T36 from the portal: the patient chooses
  r = await call({ m: 'portal', c: Cc.id }, 'GET', {}, pr.ck);
  ok(/Synthetic Hospital/.test(r.body) && /Who bills/.test(r.body) && /I agree to this referral/.test(r.body) && /I prefer another facility/.test(r.body), 'V2 T35: facility, billing, pending and choice shown before agreeing');
  const csrfP = (r.body.match(/name="csrf" value="([^"]+)"/) || [])[1];
  r = await call({ m: 'portal' }, 'POST', { action: 'choose', c: Cc.id, choice: 'other', other: 'My hospital', csrf: csrfP }, pr.ck);
  ok(r.code === 303 && (await repo.getCase(Cc.id)).hospital.state === 'patient_chose_other', 'V2 T36: the patient can pick another facility');
  ok(/insurer \$50|Insurer \(verified, clinic only\)/.test((await call({ m: 'portal', c: Cc.id }, 'GET', {}, pr.ck)).body), 'V2 T44: the portal separates the insurer share, the patient share and the balance');
  r = await call({ m: 'portal' }, 'POST', { action: 'followup', c: Cc.id, csrf: csrfP }, pr.ck);
  ok(r.code === 303 && CA.todo(await repo.getCase(Cc.id)) === 'Patient asked for follow-up: call back' && !calls.some((c) => /resend|ultramsg|wa\.me/.test(c.host)), 'V2 portal: "Request a follow-up" becomes the team\'s next action; nothing is sent');
  r = await call({ m: 'portal' }, 'POST', { action: 'pay_pref', c: Cc.id, pref: 'verify', csrf: csrfP }, pr.ck);
  ok((await repo.getCase(Cc.id)).payPref === 'verify', 'V2 portal: "How would you like to pay?" is recorded without asking for policy documents');
  // T18: revoking access ends open sessions
  const permA = (await repo.perms()).find((p) => p.patientId === A.patientId);
  await call({ m: 'console' }, 'POST', { action: 'revoke', c: A.id, p: permA.id, csrf: coord.csrf }, coord.ck);
  r = await call({ m: 'portal' }, 'GET', {}, pa.ck);
  ok(/open the private invitation link/.test(r.body) && !/Doctor house call/.test(r.body), 'V2 T18: revoked access -> the open session stops working');
  // V2 demo with two fictitious holders: Blair (case B) and Alex's replacement invite are independent; corrected
  // document; logout; each sees only their own visit
  {
    const docS = await sessFor('doc@example.test');
    const tokB = await invite(Bc, 'blair@example.test');
    const pb = await signIn(tokB, 'blair@example.test');
    ok(pb.code && /^__Host-cwc_pt=/.test(pb.ck), 'V2 demo holder 2: invitation + one-time code -> own session');
    r = await call({ m: 'portal' }, 'GET', {}, pb.ck);
    ok(/IV/.test(r.body) && !/Doctor house call/.test(r.body), 'V2 demo holder 2: Blair sees only the IV visit');
    r = await call({ m: 'portal', c: A.id }, 'GET', {}, pb.ck);
    ok(r.code === 404, 'V2 demo holder 2: Alex\'s visit answers 404 for Blair');
    const Bnow = await repo.getCase(Bc.id), d1 = CA.addDoc(Bnow, { kind: 'receipt', title: 'Receipt B', body: 'SYNTHETIC v1 amount 159' }); await repo.saveCase(Bnow);
    await call({ m: 'console' }, 'POST', { action: 'release', c: Bc.id, d: d1.id, csrf: docS.csrf }, docS.ck);
    r = await call({ m: 'console' }, 'POST', { action: 'correct', c: Bc.id, d: d1.id, body: 'SYNTHETIC v2 corrected', csrf: coord.csrf }, coord.ck);
    ok((await repo.getCase(Bc.id)).docs.filter((d) => d.title === 'Receipt B').length === 1, 'V2 corrected document: coordination cannot correct a released document (doctor only)');
    await call({ m: 'console' }, 'POST', { action: 'correct', c: Bc.id, d: d1.id, body: 'SYNTHETIC v2 corrected', csrf: docS.csrf }, docS.ck);
    const bd = (await repo.getCase(Bc.id)).docs.filter((d) => d.title === 'Receipt B'), v2 = bd.find((d) => d.version === 2);
    r = await call({ m: 'portal', c: Bc.id }, 'GET', {}, pb.ck);
    ok(bd.length === 2 && bd.find((d) => d.version === 1).status === 'superseded' && v2 && v2.status === 'released' && /Receipt B<\/a> · v2/.test(r.body) && !/· v1/.test(r.body), 'V2 corrected document: the patient sees only v2; v1 is superseded, kept for the record');
    r = await call({ m: 'portal', c: Bc.id, d: d1.id }, 'GET', {}, pb.ck);
    ok(r.code === 404, 'V2 corrected document: the old version is no longer reachable by id');
    const csrfB = ((await call({ m: 'portal', c: Bc.id }, 'GET', {}, pb.ck)).body.match(/name="csrf" value="([^"]+)"/) || [])[1];
    r = await call({ m: 'portal' }, 'POST', { action: 'logout', csrf: csrfB }, pb.ck);
    ok(/Signed out/.test(r.body) && /Max-Age=0/.test(String(r.headers['Set-Cookie'] || '')), 'V2 demo holder 2: logout clears the cookie');
    r = await call({ m: 'portal' }, 'GET', {}, pb.ck);
    ok(!/IV/.test(r.body.replace(/<[^>]+>/g, '').replace(/private|IVA/g, '')) && /open the private invitation link/.test(r.body), 'V2 demo holder 2: after logout the old cookie opens nothing');
    ok((await repo.auditLog(200)).some((a) => /doc_corrected/.test(a.action || '')), 'V2 corrected document: the correction is in the audit log');
  }
  // T32: another brand's record is invisible even to staff
  const other = CA.newCase({ patientId: 'zz', service: 'home-doctor' }); other.org = 'otherbrand'; await repo.saveCase(other);
  r = await call({ m: 'console', c: other.id }, 'GET', {}, coord.ck);
  ok(r.code === 404, 'V2 T32: records of another brand are not reachable from this console');
  // T23: same phone, different people -> separate records (no merge by phone)
  await repo.savePatient({ id: 'pat_x1', name: 'Kid', synthetic: true }); await repo.savePatient({ id: 'pat_x2', name: 'Parent', synthetic: true });
  ok((await repo.patient('pat_x1')).name === 'Kid' && (await repo.patient('pat_x2')).name === 'Parent', 'V2 T23: records are per person; nothing merges by phone');
  // T46 through the console
  r = await call({ m: 'console' }, 'POST', { action: 'handoff', from: 'coord', to: 'next', csrf: coord.csrf }, coord.ck);
  r = await call({ m: 'console', v: 'shift' }, 'GET', {}, coord.ck);
  ok(/pending/.test(r.body) && /Accept/.test(r.body), 'V2 T46: the handoff page lists pending cases to accept');
  // dashboard aggregates only
  r = await call({ m: 'console', v: 'dash' }, 'GET', {}, coord.ck);
  ok(/Executive dashboard/.test(r.body) && !/SYNTHETIC|CWC-SYN/.test(r.body), 'V2 dashboard: aggregates without names or folios');
  ok(/Weekly panel by channel/.test(r.body) && /Spend · CAC · margin<\/dt><dd>N\/D/.test(r.body) && /First response p50/.test(r.body), 'V2 dashboard: weekly panel by channel from the register; spend and CAC N/D without data');
  ok((await call({ m: 'console', v: 'dash' }, 'GET', {}, rec.ck)).code === 403, 'V2 dashboard: reception has no access to aggregates');
  // T25 partner QR: opaque, revocable, extra parameters dropped
  process.env.FLAG_PARTNER_QR = 'on';
  await call({ m: 'console' }, 'POST', { action: 'qr', place: 'cwc-056', label: 'front desk', csrf: coord.csrf }, coord.ck);
  const qtok = (await st0.kv.range('qr:list', 1))[0];
  r = await call({ m: 'r', t: qtok, utm_source: 'evil', ref: 'x' });
  ok(r.code === 302 && r.loc === '/home-doctor/#stay=cwc-056', 'V2 T25: valid QR -> property suggestion only, other parameters dropped');
  r = await call({ m: 'r', t: 'not-a-real-token' });
  ok(r.code === 302 && r.loc === '/home-doctor/', 'V2 T25: invalid QR -> generic page, no attribution');
  await call({ m: 'console' }, 'POST', { action: 'qr_revoke', t: qtok, csrf: coord.csrf }, coord.ck);
  r = await call({ m: 't' === 'x' ? '' : 'r', t: qtok });
  ok(r.loc === '/home-doctor/', 'V2 T25: revoked QR -> generic page');
  delete process.env.FLAG_PARTNER_QR;
  // T34: direct question about the hospital
  delete process.env.CARE_HOSPITAL_NAME;
  r = await call({ m: 'answer' });
  ok(r.body && !r.body.named && /Care Coordination/.test(r.body.text) && /911/.test(r.body.text), 'V2 T34: without the owner-approved name Clara gives the generic truthful answer');
  process.env.CARE_HOSPITAL_NAME = 'Example Hospital';
  r = await call({ m: 'answer', lang: 'es' });
  ok(r.body.named && /Coordinamos directamente con Example Hospital/.test(r.body.text) && /puedes elegir otro centro/.test(r.body.text), 'V2 T34: with the flag on, the named answer needs no contact or booking');
  process.env.VERCEL_ENV = 'production'; r = await call({ m: 'answer' }); delete process.env.VERCEL_ENV;
  ok(!r.body.named, 'V2 T34: in production the name stays off until the owner approves (flag CARE_ANSWER)');
  delete process.env.CARE_HOSPITAL_NAME;
  process.env.VERCEL_ENV = 'production'; r = await call({ m: 'portal', demo: 'access' }); delete process.env.VERCEL_ENV;
  ok(r.code === 404, 'V2: portal and demo answer 404 in production while the flag is off');
  r = await call({ m: 'portal', demo: 'hospital', lang: 'es' });
  ok(/DEMO/.test(r.body) && /Quién factura/.test(r.body) && /Acepto esta derivación/.test(r.body), 'V2: stateless demo portal (synthetic) for phone review, EN/ES');
  r = await call({ m: 'console', demo: '1', v: 'dash' });
  ok(r.code === 200 && /DEMO · synthetic data, read-only/.test(r.body) && /Weekly panel by channel/.test(r.body) && /m=console&amp;demo=1/.test(r.body), 'V2: read-only console demo (synthetic) for phone review outside production');
  r = await call({ m: 'console', demo: '1' }, 'POST', { action: 'seed' });
  ok(/actions are disabled/.test(r.body), 'V2: the console demo is read-only');
  process.env.VERCEL_ENV = 'production'; r = await call({ m: 'console', demo: '1' }); delete process.env.VERCEL_ENV;
  ok(r.code === 404, 'V2: the console demo does not exist in production');
  // T28: partner form -> one CRM task with owner and reminder
  const B2 = require('./_lib/b2b.js');
  const t1 = await B2.b2bUpsert(st0, { ref: 'R1', company: 'Hotel Ejemplo Cabo', email: 'a@hotelejemplo.test' });
  const t2 = await B2.b2bUpsert(st0, { ref: 'R2', company: 'HOTEL EJEMPLO  CABO!', email: 'b@hotelejemplo.test' });
  ok(!t1.dup && t2.dup && t2.task.touches === 2 && t2.task.refs.length === 2 && (await B2.b2bList(st0)).length === 1 && !!t1.task.dueAt, 'V2 T28: duplicate partner forms -> one task with a reminder');
  r = await call({ m: 'console', v: 'b2b' }, 'GET', {}, coord.ck);
  ok(/Hotel Ejemplo Cabo/.test(r.body) && /2 form\(s\)/.test(r.body), 'V2 T28: the task shows in the partner pipeline');
  delete process.env.CARE_SIM; delete process.env.STAFF_EMAILS; delete process.env.STAFF_ROLES;

  // T33: the hospital brand is never published (pages, assets, api, tools, metadata)
  const pubHits = [];
  const walk = (d) => { for (const f of readdirSync(join(root, d), { withFileTypes: true })) { const p = d ? d + '/' + f.name : f.name; if (f.isDirectory()) { if (!/^(\.git|\.private|node_modules|_drafts|docs)$/.test(f.name)) walk(p); } else if (/\.(html|js|mjs|cjs|json|css|xml|txt|md)$/.test(f.name) && !/\?/.test(f.name) && p !== 'tools/test.mjs') { try { if (/hospiten/i.test(readFileSync(join(root, p), 'utf8'))) pubHits.push(p); } catch {} } } };
  walk('');
  ok(pubHits.length === 0, `V2 T33: no hospital brand anywhere in the public repo (${pubHits.slice(0, 3).join(', ')})`);
  // T37, T38 directory search
  const fb = wz.match(/\/\*FIND\*\/([\s\S]*?)\/\*\/FIND\*\//);
  const { findDest } = new Function(fb[1] + '\nreturn { findDest, fold };')();
  const fd = (q) => findDest(q, DIR.zones, DIR.hotels);
  ok((fd('pueblo bonito rose')[0] || { d: {} }).d.n === 'Pueblo Bonito Rosé' && !fd('pueblo bonito rose').slice(0, 1).some((x) => /Sunset/.test(x.d.n || '')), 'V2 T37: "Pueblo Bonito Rose" resolves to Rosé, not Sunset Beach');
  const riu = fd('riu');
  ok(riu.filter((x) => !x.z && /^Riu /.test(x.d.n)).length === 3 && !(riu[0] || {}).z, 'V2 T38: "RIU" lists the three RIU properties first so the guest picks one');
  ok(fd('grand velas').slice(0, 2).some((x) => x.d.id === 'cwc-056') && fd('grand velas los cabos')[0].d.id === 'cwc-056' && fd('hyatt ziva')[0].d.id === 'cwc-075', 'V2 T39/T40: Grand Velas Los Cabos and Hyatt Ziva are found as their own properties');
  // V2 directory: a free entry (private home, condo, a street) never matches a hotel by accident; the guest then picks a
  // zone (card only where the zone has a fixed price) or "Somewhere else", which is always a quote
  ok(['Casa Tortuga calle Morelos 12', 'villa privada en el tezal', 'condo cerca de costco'].every((q) => fd(q).length === 0), 'V2 directory: free entries match no hotel (no wrong property, no wrong price)');
  ok(/data-wzone="x"><b>' \+ W\.other/.test(wz) && /z\.q \? '<span>' \+ T2\.byQuote/.test(wz) && /dest_out: S\.areaOut \? '1' : ''/.test(wz), 'V2 directory: free entry -> zone chooser with quote-only zones marked, "Somewhere else" sends dest_out (server quotes)');
  ok(DIR.hotels.length >= 100 && DIR.hotels.every((h) => h.active === false || h.verifiedAt) && new Set(DIR.hotels.map((h) => h.id)).size === DIR.hotels.length, `V2 directory: ${DIR.hotels.length} properties, unique ids, none marked active without verification`);
  // stay context: tab only, TTL, no room, no analytics, cleared after payment, QR stripped
  ok(/sessionStorage\.setItem\(STAY_K, JSON\.stringify\(\{ id: d\.id \|\| '', n: d\.n \|\| '', a: d\.a \|\| '', q: d\.q \? 1 : 0, src: src \|\| 'search', ts: Date\.now\(\) \}\)\)/.test(wz), 'V2 T43: the stay keeps only the place id, name and area (no room, name, phone or health)');
  ok(/STAY_TTL = 6 \* 3600 \* 1000/.test(wz) && /sessionStorage\.removeItem\(STAY_K\); sessionStorage\.removeItem\('cwc_draft'\)/.test(wz), 'V2 T42: the stay expires (6 h, this tab) and is cleared after a paid booking');
  ok(/history\.replaceState\(null, '', location\.pathname \+ location\.search\)/.test(wz) && /#stay=\(\[a-z0-9-\]\{3,40\}\)/.test(wz), 'V2 T25/T43: the QR fragment is read once and removed from the address bar');
  ok(!/cwcTrack\([^)]*stay/i.test(wz) && !/track\([^)]*(dest|stay|place)/.test(wz), 'V2 T43: the stay never goes to analytics');
  ok(/'Your stay', at: 'Staying at '/.test(wz) && /change: 'Change hotel'/.test(wz) && /Independent medical provider\. We\\u2019ll confirm access and timing with you\./.test(wz), 'V2: stay copy as specified (Your stay · X, Staying at X?, Change hotel, subtext)');
  ok(/doctor: 'Request a doctor here', iv: 'Explore IV options', quote: 'Request a quote', ins: 'Check my insurance'/.test(wz), 'V2: action first by page intent');
  ok(/doctors and nurses visit you in San Jos/.test(wz) && !/clinic in San Jos/i.test(wz), 'V2 T40: no invented San José location');
  ok(/noRes: 'We do not share results or diagnoses by chat/.test(wz), 'V2 T31: Clara never handles results or diagnoses by chat');
  ok(/e911: 'Emergency: call 911 first\. No form, booking or payment needed\.'/.test(wz), 'V2 T16: Clara care view puts 911 first with no barrier');
  // T33 + care section copy on the public pages
  const mc = readFileSync(join(root, 'medical-concierge-cabo/index.html'), 'utf8'), esIns = readFileSync(join(root, 'es/seguros-medicos-internacionales-cabo/index.html'), 'utf8');
  ok(/id="hospital"/.test(mc) && /Need a specialist or hospital care\?/.test(mc) && /Talk to our care team/.test(mc) && /911/.test(mc.slice(mc.indexOf('id="hospital"'), mc.indexOf('id="hospital"') + 4000)), 'V2: Care Coordination block on /medical-concierge-cabo/ with 911 first');
  ok(/id="coordinacion"/.test(esIns) && /Hablar con el equipo/.test(esIns), 'V2: Coordinación médica block on the ES insurance page');
  // T02 / T01: walk-in clinic never needs online payment; FAQ and server agree
  const bk = readFileSync(join(root, 'book/index.html'), 'utf8'), bkes = readFileSync(join(root, 'es/reservar/index.html'), 'utf8');
  ok(/Walk in without a reservation and pay at the clinic/.test(bk) && /paid in full by card/.test(bk) && /refund 100%/.test(bk) && /Video visits, lab tests, X-rays and group IV are requested without an online charge/.test(bk), 'V2 T01/T02: booking FAQ matches the server rules (EN)');
  ok(/sin reserva/i.test(bkes) && /reembolsamos el 100/i.test(bkes), 'V2 T01: booking FAQ matches the server rules (ES)');
}

// ---------- V2 production guards: no simulator can run on Vercel (code comparison + behaviour) ----------
{
  const src = (p) => readFileSync(join(root, p), 'utf8');
  ok(/if \(v && !process\.env\.VERCEL && \/\^http:\\\/\\\/\(127\\\.0\\\.0\\\.1\|localhost\):\\d\+\$\/\.test\(v\)\) return v;/.test(src('api/_lib/notify.js')), 'V2 guard (code): Stripe/Resend API overrides only off Vercel and only to localhost');
  ok(/process\.env\.CWC_MEMORY_STORE === "1" && !process\.env\.VERCEL/.test(src('api/_lib/store.js')), 'V2 guard (code): the memory register never runs on Vercel');
  ok(/const LOCAL = !process\.env\.VERCEL;/.test(src('api/care.js')) && /const SIM = LOCAL && !PROD && process\.env\.CARE_SIM === "1";/.test(src('api/care.js')) && /case "pay_sim": if \(PROD \|\| !LOCAL\) break;/.test(src('api/care.js')) && /case "seed": if \(PROD \|\| !LOCAL\) break;/.test(src('api/care.js')), 'V2 guard (code): on-screen codes, synthetic seed and simulated payments only on a local machine');
  ok(!/__stripe|cs_test_sim|server\.cjs/.test(['api/checkout.js', 'api/stripe-webhook.js', 'api/care.js', 'api/request.js', 'api/group-deposit.js'].map(src).join('')), 'V2 guard (code): no simulator route inside the deployed API');
  // behaviour with every simulator switch turned on, as if on Vercel production
  resetEnv();
  Object.assign(process.env, { VERCEL: '1', VERCEL_ENV: 'production', CWC_MEMORY_STORE: '1', REQUEST_ENCRYPTION_KEY: 'test-only-key-0123456789abcdef0123456789', CARE_SIM: '1', STRIPE_API_BASE: 'http://localhost:9', RESEND_API_BASE: 'http://localhost:9', STRIPE_SECRET_KEY: 'sk_test_mock_only' });
  const N = require('./_lib/notify.js'), STq = require('./_lib/store.js');
  ok(N.apiBase('STRIPE_API_BASE', 'https://api.stripe.com') === 'https://api.stripe.com' && STq.getStore() === null, 'V2 guard (run): on Vercel the Stripe override and the memory register are ignored');
  calls = []; r = mkRes(); await require('./checkout.js')({ method: 'POST', body: { option: 'clinic-consult', name: 'G', phone: '1', date: plus(3), time: '10:00', tip: '15' } }, r);
  ok(calls.some((c) => c.host === 'api.stripe.com') && !calls.some((c) => /localhost/.test(c.host)), 'V2 guard (run): checkout talks to api.stripe.com, never to a simulator');
  const careP = require('./care.js'); const cr = async (q) => { const x = mkRes(); await careP({ method: 'GET', query: q, headers: {} }, x); return x; };
  ok((await cr({ m: 'portal', demo: 'access' })).code === 404 && (await cr({ m: 'console' })).code === 404 && !(await cr({ m: 'answer' })).body.named, 'V2 guard (run): portal, demo and console are closed in production; no hospital name');
  resetEnv(); delete process.env.VERCEL_ENV;
}

// ---------- V2 T07: availability and capacity engine (development; never used by public booking) ----------
{
  resetEnv(); withStore();
  const CAP = require('./_lib/capacity.js'); const { getStore: gs } = require('./_lib/store.js');
  let clock = Date.parse('2026-12-20T15:00:00Z');
  const E = CAP.engine(gs(), { now: () => clock });
  const D = '2026-12-21'; // a Monday
  let h1 = await E.hold(D, '10:00', 'home-doctor', { zone: 'Médano' });
  let h2 = await E.hold(D, '10:00', 'home-doctor', { zone: 'Médano' });
  let h3 = await E.hold(D, '10:00', 'home-doctor', { zone: 'Médano' });
  ok(h1.ok && h2.ok && h1.booking.staff[0] !== h2.booking.staff[0] && !h3.ok && /no doctor free/.test(h3.why), 'V2 T07: two doctors -> two house calls at 10:00, the third is refused (no overbooking)');
  const ivAt10 = await E.hold(D, '10:00', 'iv-hydration', { place: 'clinic' });
  ok(ivAt10.ok && /^rn/.test(ivAt10.booking.staff[0]), 'V2 T07: doctors busy does not block the clinic: an IV with a nurse at 10:00 still fits');
  ok(!(await E.hold(D, '10:00', 'clinic-consult', { place: 'clinic' })).ok, 'V2 T07: a clinic consult needs a free doctor');
  ok(h1.booking.a === 9 * 60 + 45 && h1.booking.b === 10 * 60 + 45 + 15 && !(await E.availability(D, 'clinic-consult', { place: 'clinic' })).includes('10:30'), 'V2 T07: travel out and back is blocked around a house call (09:45–11:00 with 15 min each way)');
  ok((await E.availability(D, 'clinic-consult', { place: 'clinic' })).includes('11:00'), 'V2 T07: the doctor is free again after travel back');
  // holds expire; confirmed bookings stay
  await E.confirm(D, h1.booking.id);
  clock += (CAP.HOLD_MIN + 1) * 60e3;
  const after = await E.hold(D, '10:00', 'home-doctor', { zone: 'Médano' });
  ok(after.ok && after.booking.staff[0] === h2.booking.staff[0], 'V2 T07: an expired hold frees its doctor; the confirmed one stays booked');
  // concurrency: 3 simultaneous holds for 2 free doctors at 15:00 -> exactly 2 win
  const race = await Promise.all([1, 2, 3].map(() => E.hold(D, '15:00', 'home-doctor', { zone: 'San José del Cabo' })));
  ok(race.filter((x) => x.ok).length === 2, 'V2 T07: simultaneous requests for the last places cannot both win (per-day lock)');
  // group IV: nurses by group size
  const g = await E.hold(D, '18:00', 'iv-group', { people: 10, zone: 'Médano' });
  ok(!g.ok && /no nurse free/.test(g.why), 'V2 T07: a group of 10 needs 3 nurses; with 2 it is refused');
  const cfg = await E.config(); const cfg2 = JSON.parse(JSON.stringify(cfg)); cfg2.staff.push({ id: 'rn3', role: 'nurse', label: 'Nurse 3' });
  ok((await E.setConfig(cfg2, 'admin')).ok && (await E.hold(D, '18:00', 'iv-group', { people: 10, zone: 'Médano' })).ok, 'V2 T07: after the admin adds a nurse, the group fits');
  // configurable hours, validation
  const cfg3 = JSON.parse(JSON.stringify(cfg2)); cfg3.hours.dr1 = { 1: [['09:00', '15:00']] };
  await E.setConfig(cfg3, 'admin');
  const late = await E.hold(D, '17:00', 'clinic-consult', { place: 'clinic' });
  ok(late.ok && late.booking.staff[0] === 'dr2', 'V2 T07: per-person hours are respected (Doctor 1 leaves at 15:00)');
  ok(!(await E.setConfig({ staff: [{ id: 'X Y', role: 'chef' }], hours: { '*': { 1: [['10:00', '09:00']] } }, services: {}, step: 1 }, 'admin')).ok, 'V2 T07: invalid settings are rejected');
  ok((await E.availability('2026-12-22', 'home-doctor', { zone: 'Médano' }))[0] === '09:15', 'V2 T07: first house call leaves room for travel inside working hours');
  // console: admin only edits; capacity off in production; public booking untouched
  process.env.STAFF_EMAILS = 'adm@example.test,coord@example.test'; process.env.STAFF_ROLES = 'adm@example.test:admin,coord@example.test:coordination';
  const SS = require('./_lib/staff.js'); const careC = require('./care.js'); const st1 = gs();
  const sx = async (em) => { const s = await SS.createSession(st1, em); const ck = s.cookie.split(';')[0]; return { ck, csrf: (await SS.getSession({ headers: { cookie: ck } }, st1)).csrf }; };
  const co2 = await sx('coord@example.test');
  r = mkRes(); await careC({ method: 'POST', query: { m: 'console' }, body: { action: 'cap_cfg', cfg: JSON.stringify(cfg2), csrf: co2.csrf }, headers: { cookie: co2.ck } }, r);
  ok(r.code === 403, 'V2 T07: only an administrator changes capacity settings');
  r = mkRes(); await careC({ method: 'GET', query: { m: 'console', v: 'cap', date: D, s: 'home-doctor' }, body: {}, headers: { cookie: co2.ck } }, r);
  ok(r.code === 200 && /Free start times/.test(r.body) && /Not connected to public booking/.test(r.body), 'V2 T07: capacity view in the console (development)');
  process.env.VERCEL_ENV = 'production'; ok(!require('./_lib/flags.js').flag('CAPACITY'), 'V2 T07: capacity is off in production'); delete process.env.VERCEL_ENV;
  ok(!/_lib\/capacity|cap:day/.test(readFileSync(join(root, 'assets/book/book.v20.js'), 'utf8') + readFileSync(join(root, 'api/checkout.js'), 'utf8') + readFileSync(join(root, 'api/request.js'), 'utf8')), 'V2 T07: public booking keeps preferred times confirmed by the team');
  delete process.env.STAFF_EMAILS; delete process.env.STAFF_ROLES;
}

// ---------- V2 T05/T06: payment failures, late events and retries never double charge or regress a paid folio ----------
{
  resetEnv(); withStore();
  Object.assign(process.env, { STRIPE_WEBHOOK_SECRET: 'whsec_test', RESEND_API_KEY: 're_test', NOTIFY_EMAIL: 'team@example.test' });
  const S6 = require('./_lib/store.js'); const st6 = S6.getStore();
  await S6.saveRecord(st6, { ref: 'CWC-TSIX-AAAA', service: 'home-doctor', status: 'payment_pending', createdAt: S6.nowIso(), updatedAt: S6.nowIso() });
  const ss = (o) => session({ id: 'cs_t6_new', payment_intent: 'pi_t6', client_reference_id: 'CWC-TSIX-AAAA', amount_total: 18900, metadata: { option: 'home-doctor', folio: 'CWC-TSIX-AAAA', service_name: 'Doctor house call', service_total_usd: '189' }, ...o });
  r = await hook({ id: 'evt_t6_unpaid', type: 'checkout.session.completed', data: { object: ss({ payment_status: 'unpaid' }) } });
  ok((await S6.loadRecord(st6, 'CWC-TSIX-AAAA')).status === 'payment_pending', 'V2 T06: a completed session that is not paid yet credits nothing (the browser return never credits a payment)');
  r = await hook({ id: 'evt_t6_paid', type: 'checkout.session.completed', data: { object: ss() } });
  ok((await S6.loadRecord(st6, 'CWC-TSIX-AAAA')).status === 'paid', 'V2 T06: the paid event marks the folio paid');
  calls = []; r = await hook({ id: 'evt_t6_late', type: 'checkout.session.expired', data: { object: ss({ id: 'cs_t6_old', payment_status: 'unpaid' }) } });
  const after = await S6.loadRecord(st6, 'CWC-TSIX-AAAA');
  ok(after.status === 'paid' && !calls.some((c) => /resend/.test(c.host) && /not completed|FAILED/i.test(c.body)), 'V2 T05/T06: a late "expired" event of an older payment link never turns a paid folio back to unpaid nor alerts the team');
  calls = []; r = await hook({ id: 'evt_t6_late2', type: 'checkout.session.async_payment_failed', data: { object: ss({ id: 'cs_t6_old2' }) } });
  ok((await S6.loadRecord(st6, 'CWC-TSIX-AAAA')).status === 'paid', 'V2 T05: an out-of-order failure of another session does not regress the paid folio');
  calls = []; r = await hook({ id: 'evt_t6_paid', type: 'checkout.session.completed', data: { object: ss() } });
  ok(r.body === 'duplicate' && calls.length === 0, 'V2 T05: the same paid event twice is counted once');
}

// ---------- V2 T29: the agenda provider is down ----------
{
  resetEnv(); withStore();
  Object.assign(process.env, { STRIPE_WEBHOOK_SECRET: 'whsec_test', RESEND_API_KEY: 're_test', NOTIFY_EMAIL: 'team@example.test', TURNO_WEBHOOK_URL: 'https://turno.example.test/hook', WEB_PAYMENT_SECRET: 'wps', TURNO_ORG_SLUG: 'clinic-test-org' });
  const S9 = require('./_lib/store.js'); const st9 = S9.getStore();
  await S9.saveRecord(st9, { ref: 'CWC-TNNE-AAAA', service: 'home-doctor', status: 'payment_pending', createdAt: S9.nowIso(), updatedAt: S9.nowIso() });
  failHosts = new Set(['turno.example.test']); calls = [];
  r = await hook({ id: 'evt_t29', type: 'checkout.session.completed', data: { object: session({ id: 'cs_t29', payment_intent: 'pi_t29', client_reference_id: 'CWC-TNNE-AAAA', metadata: { option: 'home-doctor', folio: 'CWC-TNNE-AAAA', service_name: 'Doctor house call', service_total_usd: '189' } }) } });
  const m9 = calls.filter((c) => /resend/.test(c.host));
  ok(r.code === 200 && m9.length === 1 && /AGENDA PENDING/.test(m9[0].body) && /No appointment exists yet/.test(m9[0].body), 'V2 T29: agenda down -> the team email says the booking waits for a person (no false appointment)');
  const rec9 = await S9.loadRecord(st9, 'CWC-TNNE-AAAA');
  ok(rec9.agendaPending === true && rec9.status === 'paid', 'V2 T29: the folio is marked "agenda pending"; the payment stays recorded');
  failHosts = new Set();
}

// ---------- V2 T32: brand isolation on a shared Upstash (every key namespaced; other brands' keys, sessions and links rejected) ----------
{
  resetEnv();
  const R = new Map(); const keys = [];
  const redis = (cmd) => { const [op, k, ...a] = cmd; keys.push(k); const now = Date.now(); const live = (x) => x && (!x.exp || x.exp > now) ? x : null;
    switch (op) {
      case 'GET': return (live(R.get(k)) || {}).v ?? null;
      case 'SET': { if (a.includes('NX') && live(R.get(k))) return null; const ex = a.indexOf('EX'); R.set(k, { v: a[0], exp: ex >= 0 ? now + a[ex + 1] * 1000 : 0 }); return 'OK'; }
      case 'INCR': { const x = live(R.get(k)); const n = (x ? +x.v : 0) + 1; R.set(k, { v: String(n), exp: x ? x.exp : 0 }); return n; }
      case 'EXPIRE': { const x = R.get(k); if (x) x.exp = now + a[0] * 1000; return 1; }
      case 'LPUSH': { const x = R.get(k) || { v: [], exp: 0 }; x.v.unshift(a[0]); R.set(k, x); return x.v.length; }
      case 'LTRIM': { const x = R.get(k); if (x) x.v = x.v.slice(+a[0], +a[1] + 1); return 'OK'; }
      case 'LRANGE': { const x = R.get(k); return x ? x.v.slice(+a[0], +a[1] + 1) : []; }
      case 'GETDEL': { const x = live(R.get(k)); R.delete(k); return x ? x.v : null; }
      case 'DEL': R.delete(k); return 1;
    } return null; };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, opt = {}) => { if (String(url).startsWith('https://kv.example.test')) return { ok: true, status: 200, json: async () => ({ result: redis(JSON.parse(opt.body)) }) }; return realFetch(url, opt); };
  Object.assign(process.env, { KV_REST_API_URL: 'https://kv.example.test', KV_REST_API_TOKEN: 't', REQUEST_ENCRYPTION_KEY: 'brand-cwc-key-0123456789abcdef0123456789', VERCEL_ENV: 'production', STRIPE_SECRET_KEY: 'sk_test_mock_only', STAFF_EMAILS: 'team@example.test' });
  // another brand on the same Upstash wrote its own keys (its own prefix)
  R.set('cvu:staff:sess:abc', { v: JSON.stringify({ email: 'team@example.test' }), exp: 0 }); R.set('cvu:req:CWC-OTHR-AAAA', { v: '{}', exp: 0 });
  const STb = require('./_lib/store.js'), SSb = require('./_lib/staff.js'), Fb = require('./_lib/folio.js'), CAb = require('./_lib/care.js');
  const stb = STb.getStore();
  r = mkRes(); await require('./checkout.js')({ method: 'POST', body: { option: 'home-doctor', name: 'Iso', phone: '1', location: 'L', date: plus(3), time: '10:00' } }, r);
  const sb = await SSb.createSession(stb, 'team@example.test'); await CAb.repo(stb).saveCase(CAb.newCase({ patientId: 'p', service: 'home-doctor' }));
  ok(keys.length > 5 && keys.every((k) => /^cwc:/.test(k) && !/^cwc:preview:/.test(k)), `V2 T32: every key this site writes or reads is namespaced "cwc:" (${keys.length} commands)`);
  ok(await STb.loadRecord(stb, 'CWC-OTHR-AAAA') === null, 'V2 T32: another brand\'s folio on the same database is invisible here');
  ok(await SSb.getSession({ headers: { cookie: '__Host-cwc_staff=abc' } }, stb) === null, 'V2 T32: a staff session of another brand is not valid here (even for the same person)');
  const otherSig = crypto.createHmac('sha256', crypto.createHash('sha256').update('another-brand-key-0123456789abcdef0123').digest()).update('fol|CWC-OTHR-AAAA').digest('hex').slice(0, 32);
  ok(!Fb.verifyFolioSig(stb, 'CWC-OTHR-AAAA', otherSig), 'V2 T32: a signed team link from another brand (other key) is rejected');
  ok(/; Path=\/; HttpOnly; Secure; SameSite=Lax/.test(sb.cookie) && /^__Host-/.test(sb.cookie), 'V2 T32: staff cookie is __Host- (bound to this domain, never sent to another brand)');
  process.env.VERCEL_ENV = 'preview'; keys.length = 0; delete require.cache[require.resolve('./_lib/store.js')];
  const STp = require('./_lib/store.js'); await STp.loadRecord(STp.getStore(), 'CWC-AAAA-BBBB');
  ok(keys.every((k) => /^cwc:preview:/.test(k)), 'V2 T32: preview uses its own namespace (never production data)');
  delete require.cache[require.resolve('./_lib/store.js')]; require('./_lib/store.js');
  globalThis.fetch = realFetch; resetEnv(); delete process.env.VERCEL_ENV; delete process.env.STAFF_EMAILS;
}

// ---------- V2 annex B: manual agenda route and provider failures (simulated, nothing leaves this machine) ----------
{
  const run = async (env, opts = {}) => {
    resetEnv(); if (!opts.noStore) withStore();
    Object.assign(process.env, { STRIPE_WEBHOOK_SECRET: 'whsec_test', RESEND_API_KEY: 're_test', NOTIFY_EMAIL: 'team@example.test' }, env);
    const SB = require('./_lib/store.js'), stb = SB.getStore(), ref = opts.ref || 'CWC-AGND-AAAA';
    if (stb) await SB.saveRecord(stb, { ref, service: 'home-doctor', status: 'payment_pending', createdAt: SB.nowIso(), updatedAt: SB.nowIso() });
    if (opts.fail) failHosts = new Set([opts.fail]); if (opts.thr) throwHosts = new Set([opts.thr]);
    calls = []; const ev = (id) => ({ id, type: 'checkout.session.completed', data: { object: session({ id: 'cs_ag_' + ref, payment_intent: 'pi_ag_' + ref, client_reference_id: ref, metadata: { option: 'home-doctor', folio: ref, service_name: 'Doctor house call', service_total_usd: '189' } }) } });
    const r1 = await hook(ev('evt_ag1_' + ref)); const c1 = calls.slice();
    let c2 = []; if (opts.replay) { calls = []; if (stb) await stb.kv.del('evt:evt_ag1_' + ref).catch(() => {}); await hook(ev('evt_ag2_' + ref)); c2 = calls.slice(); }
    const rec = stb ? await SB.loadRecord(stb, ref) : null, idx = stb ? await stb.kv.range('idx:agenda', 50) : [];
    return { r1, c1, c2, rec, idx, turno: (c) => c.filter((x) => /turno/.test(x.host)), mail: (c) => c.filter((x) => /resend/.test(x.host) && x.body.includes('"subject"')) };
  };
  const T = { TURNO_WEBHOOK_URL: 'https://turno.example.test/hook', WEB_PAYMENT_SECRET: 'wps', TURNO_ORG_SLUG: 'clinic-test-org' };
  let o = await run({ ...T, AGENDA_MODE: 'manual' });
  ok(o.r1.code === 200 && !o.turno(o.c1).length && o.mail(o.c1).length === 1 && /AGENDA PENDING \(manual agenda/.test(o.mail(o.c1)[0].body) && o.rec.status === 'paid' && o.rec.agenda.state === 'manual' && o.idx.filter((x) => x === 'CWC-AGND-AAAA').length === 1, 'V2 annex B: manual mode -> no QuickTurno, payment stays paid, one agenda task, team email says no appointment exists yet');
  o = await run({ TURNO_WEBHOOK_URL: T.TURNO_WEBHOOK_URL, TURNO_ORG_SLUG: 'x' });
  ok(!o.turno(o.c1).length && /provider URL without secret/.test(o.mail(o.c1)[0].body), 'V2 annex B: URL without secret -> manual agenda, nothing sent');
  o = await run({ TURNO_WEBHOOK_URL: T.TURNO_WEBHOOK_URL, WEB_PAYMENT_SECRET: 'wps' });
  ok(!o.turno(o.c1).length && /destination organisation not validated/.test(o.mail(o.c1)[0].body) && !/cabo-pharmacy/.test(readFileSync(join(root, 'api/stripe-webhook.js'), 'utf8')), 'V2 annex B: no organisation named -> manual; no default organisation exists in the code any more');
  o = await run(T, { fail: 'turno.example.test' });
  ok(o.turno(o.c1).length === 1 && /AGENDA NOT RECORDED/.test(o.mail(o.c1)[0].body) && o.rec.agenda.state === 'failed', 'V2 annex B: provider error -> "add it by hand" task');
  o = await run(T, { thr: 'turno.example.test', replay: true, ref: 'CWC-AGND-BBBB' });
  ok(o.turno(o.c1).length === 1 && /CHECK QuickTurno before adding/.test(o.mail(o.c1)[0].body) && o.rec.agenda.state === 'uncertain' && o.turno(o.c2).length === 0, 'V2 annex B: late or no answer -> "uncertain", never re-sent on a retry (no double registration)');
  o = await run(T, { replay: true, ref: 'CWC-AGND-CCCC' });
  ok(o.turno(o.c1).length === 1 && o.turno(o.c2).length === 0 && o.mail(o.c2).length === 0 && !o.rec.agendaPending, 'V2 annex B: provider OK + repeated webhook -> one agenda entry, one email, no task');
  o = await run({ AGENDA_MODE: 'manual' }, { noStore: true });
  ok(o.r1.code === 200 && o.mail(o.c1).length === 1 && /only record of this booking/.test(o.mail(o.c1)[0].body), 'V2 annex B: register down -> the team email still arrives and says it is the only record');
  o = await run({ AGENDA_MODE: 'manual', ULTRAMSG_INSTANCE: 'i', ULTRAMSG_TOKEN: 't', NOTIFY_WHATSAPP: '5215550000000' }, { fail: 'api.ultramsg.com', ref: 'CWC-AGND-DDDD' });
  ok(o.r1.code === 200 && o.mail(o.c1).length === 1 && o.rec.agenda.state === 'manual', 'V2 annex B: alternate channel (WhatsApp) down -> email and the agenda task still happen');
  // the folio page closes the task once a person booked it
  { process.env.STAFF_EMAILS = 'team@example.test'; const SB = require('./_lib/store.js'), stb = SB.getStore(), SS = require('./_lib/staff.js'), FO = require('./_lib/folio.js');
    const ss = await SS.createSession(stb, 'team@example.test'), ck = ss.cookie.split(';')[0], sig = new URL(FO.folioUrl(stb, 'CWC-AGND-DDDD')).searchParams.get('sig');
    let rr = mkRes(); await require('./folio.js')({ method: 'GET', query: { ref: 'CWC-AGND-DDDD', sig }, headers: { cookie: ck } }, rr);
    const csrf = (rr.body.match(/name="csrf" value="([^"]+)"/) || [])[1];
    ok(/Manual agenda: add it and confirm the time/.test(rr.body) && /value="agenda"/.test(rr.body), 'V2 annex B: folio page shows the pending agenda task with a "Booked in the agenda" button');
    rr = mkRes(); await require('./folio.js')({ method: 'POST', body: `ref=CWC-AGND-DDDD&sig=${sig}&csrf=${csrf}&action=agenda`, headers: { cookie: ck, 'content-type': 'application/x-www-form-urlencoded' } }, rr);
    const rc = await SB.loadRecord(stb, 'CWC-AGND-DDDD');
    ok(rc.agendaPending === false && rc.agenda.state === 'done' && rc.status === 'paid' && /Booked by/.test(rr.body), 'V2 annex B: a person closes the task; payment status untouched; nothing charged or messaged');
    delete process.env.STAFF_EMAILS; }
  resetEnv();
}

// ---------- V2 funnel by channel and week (synthetic records) ----------
{
  const K = require('./_lib/kpi.js'), now = Date.parse('2026-12-15T18:00:00Z'), at = (d) => new Date(now - d * 86400e3).toISOString();
  const R = (o) => ({ rec: { createdAt: at(1), status: 'payment_pending', src: { utm_source: 'organic/google' }, ...o }, name: o.nm || 'Synthetic' });
  const recs = [
    R({ service: 'home-doctor', status: 'paid', pay: { cents: 18900, tipC: 2835, netCurrency: 'mxn', feeC: 900 }, attention: { state: 'completed' } }),
    R({ service: 'iv-hydration', status: 'paid', pay: { cents: 15900 }, attention: { state: 'confirmed' } }),
    R({ service: 'iv-hydration' }),
    R({ service: 'lab', status: 'received' }), R({ service: 'insurance-check', status: 'received' }), R({ service: 'iv-group', status: 'received', quote: { totalC: 71400 } }),
    R({ service: 'video-consult', status: 'received', src: { utm_source: 'gbp_book' } }),
    R({ service: 'home-doctor', status: 'paid', pay: { cents: 18900 }, nm: 'PRUEBA no atender' }),
    R({ service: 'home-doctor', createdAt: at(40) }),
  ];
  const F = K.funnel(recs, now, 4), g = F.find((r) => r.channel === 'organic/google'), b = F.find((r) => r.channel === 'gbp_book');
  ok(F.length === 2 && g.attempt === 3 && g.paid === 2 && g.paidC === 34800 && g.confirmed === 2 && g.done === 1, 'V2 funnel: attempts, Stripe-paid (USD service money, tip and MXN net excluded), confirmed and done counted once per folio');
  ok(g.quote === 2 && g.insurance === 1 && g.request === 0 && b.request === 1 && b.attempt === 0, 'V2 funnel: quotes (lab, group) and insurance checks apart; video request is not a payment attempt');
  ok(K.ratio(g.paid, g.attempt) === '67 %' && K.ratio(1, 0) === 'N/D' && K.weekOf(now) === '2026-12-14', 'V2 funnel: ratios show N/D without a base; weeks start on Monday');
  const cs = readFileSync(join(root, 'api/care.js'), 'utf8');
  ok(/"N\/D", "N\/D", "N\/D", r\.attempt/.test(cs) && /never estimated/.test(cs) && !/gtag|fbq|googletagmanager|track\.v\d/.test(cs), 'V2 funnel: visits/start/summary/contact clicks shown as N/D (not stored server-side); no pixel or tag in the console or portal');
}

// ---------- V2 staff MFA (authenticator code; test only, flag STAFF_MFA off by default and in production) ----------
{
  const TO = require('./_lib/totp.js');
  // RFC 6238 test vector (SHA-1, secret "12345678901234567890", T = 59 s -> 94287082, last 6 digits)
  const sec = TO.b32encode(Buffer.from('12345678901234567890'));
  ok(TO.codeAt(sec, TO.stepOf(59000)) === '287082' && TO.verify(sec, '287082', 59000) === 1 && TO.verify(sec, '287083', 59000) === -1, 'V2 MFA: TOTP matches the RFC 6238 test vector');
  const { flag: fl0 } = require('./_lib/flags.js');
  const pe = process.env.VERCEL_ENV; process.env.VERCEL_ENV = 'production'; process.env.FLAG_STAFF_MFA = '';
  ok(fl0('STAFF_MFA') === false, 'V2 MFA: off in production unless the owner turns it on'); process.env.VERCEL_ENV = pe || ''; if (!pe) delete process.env.VERCEL_ENV;
  resetEnv(); withStore(); Object.assign(process.env, { STAFF_EMAILS: 'team@example.test', FLAG_STAFF_MFA: 'on' });
  const staff = require('./staff.js'), S = require('./_lib/staff.js'), st = getStore();
  const sc = async (body) => { const res = mkRes(); await staff({ method: 'POST', body, headers: { cookie: '' } }, res); return res; };
  const tok = await S.createLoginToken(st, 'team@example.test', '/api/staff');
  let r = await sc({ action: 'redeem', t: tok });
  const p = (r.body.match(/name="p" value="([^"]+)"/) || [])[1], key = ((r.body.match(/<code>([A-Z2-7 ]+)<\/code>/) || [])[1] || '').replace(/ /g, '');
  ok(r.code === 200 && !r.headers['Set-Cookie'] && !!p && key.length === 32 && /First sign-in with two-step verification/.test(r.body) && !/SIMULATED/.test(r.body), 'V2 MFA: the email link alone gives no session; first time shows the key once (no simulated code outside local CARE_SIM)');
  r = await sc({ action: 'mfa', p, code: '000000' === TO.codeAt(key, TO.stepOf()) ? '111111' : '000000' });
  ok(r.code === 200 && /Wrong code/.test(r.body) && !r.headers['Set-Cookie'] && !(await st.kv.get('staff:mfa:' + require('crypto').createHash('sha256').update('team@example.test').digest('hex'))), 'V2 MFA: a wrong code gives no session and enrols nothing');
  r = await sc({ action: 'mfa', p, code: TO.codeAt(key, TO.stepOf()) });
  ok(r.code === 303 && /^__Host-cwc_staff=/.test(String(r.headers['Set-Cookie'] || '')), 'V2 MFA: the right code opens the session and enrols the key (sealed)');
  const saved = await st.kv.get('staff:mfa:' + require('crypto').createHash('sha256').update('team@example.test').digest('hex'));
  ok(!!saved && !saved.includes(key), 'V2 MFA: the key is stored sealed, never in clear');
  const tok2 = await S.createLoginToken(st, 'team@example.test', '/api/staff');
  r = await sc({ action: 'redeem', t: tok2 });
  const p2 = (r.body.match(/name="p" value="([^"]+)"/) || [])[1];
  ok(!/<code>/.test(r.body) && /Type the 6-digit code/.test(r.body), 'V2 MFA: once enrolled the key is never shown again');
  r = await sc({ action: 'mfa', p: p2, code: TO.codeAt(key, TO.stepOf()) });
  ok(r.code === 200 && /already used/.test(r.body) && !r.headers['Set-Cookie'], 'V2 MFA: the same code cannot be used twice');
  for (let i = 0; i < 4; i++) r = await sc({ action: 'mfa', p: p2, code: '12345' + i === TO.codeAt(key, TO.stepOf()) ? '999999' : '12345' + i });
  ok(/Too many wrong codes/.test(r.body), 'V2 MFA: 5 wrong codes end the attempt');
  r = await sc({ action: 'mfa', p: p2, code: TO.codeAt(key, TO.stepOf() + 1) });
  ok(/Sign-in expired/.test(r.body) && !r.headers['Set-Cookie'], 'V2 MFA: after the lockout even a valid code needs a new email link');
  delete process.env.STAFF_EMAILS; delete process.env.FLAG_STAFF_MFA; resetEnv();
}

// ---------- 12. 410 page ----------
const gone = require('./gone.js'); r = mkRes(); gone({}, r);
ok(r.statusCode === 410 && /no longer offered/.test(r.body), 'gone: answers 410 with a helpful page');

console.error = silence;
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
