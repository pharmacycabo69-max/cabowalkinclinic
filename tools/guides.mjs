// Builds the Medical Travel Guide. A guide with a REVIEW entry is published at /guides/<slug>/ and linked from LINKS; one
// without it is written to _drafts/guides/<slug>/index.html.draft (never deployed, see .vercelignore).
// The page shell (header, footer, clinic entity, assets) is the live /medical-concierge-cabo/ page, so the design is the approved one.
// Run it after home.mjs and before schema.mjs and chrome.mjs: the page generators drop the links that LINKS adds.
// usage: node tools/guides.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { guides, SOURCES, CHECKED } from './guides.data.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const SITE = 'https://www.cabowalkinclinic.com';
const CAT = JSON.parse(readFileSync(join(root, 'api/_catalog.json'), 'utf8')), S = CAT.services;
const P = { clinic: S['clinic-consult'].price, home: S['home-doctor'].price, video: S['video-consult'].price, iv: S['iv-hydration'].price, iv2: S['iv-postflight'].price, tw: S['iv-total-wellness'].price, nad: S['iv-nad'].price, pp: CAT.groupIv.pricePerPerson, min: CAT.groupIv.minEligible };
// slug: { name, cedula, date: 'YYYY-MM-DD' }, filled only when that physician has really reviewed the text.
// 2026-12-24: the owner confirmed that Dr. Kevin reviewed and approved the five guides.
const KEVIN = { name: 'Dr. Kevin González Adame', cedula: '14796516', date: '2026-12-24' };
export const REVIEW = Object.fromEntries(['what-to-do-if-you-get-sick-in-cabo', 'doctor-visit-cost-cabo', 'iv-hydration-cabo-hotel-or-clinic', 'medical-care-in-cabo-for-americans-and-canadians'].map((s) => [s, KEVIN]));
// 'urgent-care-vs-hospital-cabo' was retired on 2026-12-29 (owner): it redirects to urgentcare.mx/urgent-care-or-er/. Its text stays as a draft.
// page: guides listed at the end of its content
const [SICK, COST, IVH, USCA] = Object.keys(REVIEW);
export const LINKS = {
  '/urgent-care-near-me-cabo-san-lucas/': [SICK], '/emergency-care-cabo/': [SICK], '/walk-in-clinic-doctor-cabo-san-lucas/': [COST, SICK],
  '/home-doctor/': [COST, SICK], '/english-speaking-doctor-cabo-san-lucas/': [USCA, COST], '/tourist-medical-clinic-cabo-san-lucas/': [USCA, SICK],
  '/insurance-billing-cabo/': [USCA, COST], '/iv-therapy/': [IVH], '/medical-concierge-cabo/': [SICK, USCA, IVH],
};

const e = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const MONTH = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;
const CSS = '<style>.hero.gd-h,.hero.gd-h .grid{min-height:0!important}.hero.gd-h{padding:44px 0!important}.gd-t{width:100%;border-collapse:collapse;background:#fff;font-size:15px}.gd-t th,.gd-t td{border:1px solid #e8e2d6;padding:10px;text-align:left;vertical-align:top}.gd-t th{color:var(--navy)}.gd{max-width:760px}.gd h2{margin-top:34px}.gd li{margin:6px 0}.gd-draft{background:#7a1f1f;color:#fff;padding:12px 0;font-weight:700}@media(max-width:480px){.gd-t{font-size:13.5px}.gd-t th,.gd-t td{padding:7px}}</style>';

export function render(g, shell) {
  const url = `${SITE}/guides/${g.slug}/`, r = REVIEW[g.slug];
  const article = { '@context': 'https://schema.org', '@type': 'Article', headline: g.h1, description: g.desc, inLanguage: 'en', mainEntityOfPage: { '@type': 'WebPage', '@id': url }, author: { '@id': SITE + '/#clinic' }, publisher: { '@id': SITE + '/#clinic' } };
  if (r) { article.datePublished = r.date; Object.assign(article.mainEntityOfPage, { lastReviewed: r.date, reviewedBy: { '@type': 'Person', name: r.name, identifier: r.cedula } }); }
  const lds = [
    ld({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['Home', '/'], [g.h1, `/guides/${g.slug}/`]].map(([name, u], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + u })) }),
    ld(article),
    ld({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: g.faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }),
  ];
  const main = `<main id="main">
${r ? '' : '<div class="gd-draft"><div class="wrap">DRAFT, not published. Medical review: pending.</div></div>\n'}<section class="hero gd-h"><div class="wrap grid"><div>
<h1>${e(g.h1)}</h1>
<p class="lead">${e(g.lead)}</p>
<p class="meta">By Cabo Walk-In Clinic &middot; ${r ? `Medically reviewed by ${e(r.name)}, c&eacute;dula ${e(r.cedula)}, ${MONTH(r.date)}` : 'Medical review: pending'}</p>
</div></div></section>
<section class="sec"><div class="wrap"><div class="gd">
${g.sections.map(([h, b]) => `<h2>${e(h)}</h2>\n${b}`).join('\n')}
<h2>Frequently asked questions</h2>
${g.faqs.map(([q, a]) => `<details class="faq"><summary>${e(q)}</summary><p>${e(a)}</p></details>`).join('\n')}
<h2>Read next</h2>
<ul>${g.links.map(([t, u]) => `<li><a href="${u}">${e(t)}</a></li>`).join('')}</ul>
${g.sources.length ? `<h2>Sources</h2>\n<ul>${g.sources.map((k) => `<li><a href="${SOURCES[k][1]}" target="_blank" rel="noopener">${e(SOURCES[k][0])}</a>, read ${CHECKED}</li>`).join('')}</ul>` : ''}
<p class="note">General information. It does not replace a medical consultation. In an emergency, call 911.</p>
</div></div></section>
<section class="sec gd-cta"><div class="wrap"><h2>See a doctor in Cabo</h2><p>Walk in to the downtown clinic, 9 AM &ndash; 11 PM daily, or book a doctor at your hotel or home. USD, tax included.</p><div class="ctas"><a class="btn btn--call" href="/book/?service=clinic-consult" data-book="clinic-consult">Clinic visit &middot; $${P.clinic}</a><a class="btn2" href="/book/?service=home-doctor" data-book="home-doctor">Doctor at my hotel &middot; $${P.home}</a><a class="btn btn--wa" href="https://wa.me/5216243186477?text=Hi%2C%20I%20have%20a%20question%20for%20Cabo%20Walk-In%20Clinic." target="_blank" rel="noopener">WhatsApp</a><a class="btn2" href="tel:+526243186477">Call +52 624 318 6477</a></div></div></section>
</main>`;
  let h = shell.replace(/<main id="main"[\s\S]*<\/main>/, () => main)
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${e(g.title)}</title>`)
    .replace(/(<meta (?:name="(?:twitter:)?description"|property="og:description") content=")[^"]*/g, (_, a) => a + e(g.desc))
    .replace(/(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*/g, (_, a) => a + e(g.title))
    .replace(/<meta name="robots"[^>]*>/, () => r ? '<meta name="robots" content="index, follow, max-snippet:-1, max-video-preview:-1, max-image-preview:large"/>' : '<meta name="robots" content="noindex, nofollow"/>')
    .replace(/<link rel="alternate"[^>]*>\n?/g, '')
    .split(SITE + '/medical-concierge-cabo/').join(url)
    .replace(/<script type="application\/ld\+json">\{"@context":\s*"https:\/\/schema\.org",\s*"@type":\s*"(?:BreadcrumbList|FAQPage)"[\s\S]*?<\/script>\n?/g, '');
  return h.replace('</head>', () => lds.join('\n') + '\n' + CSS + '\n</head>');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const shell = readFileSync(join(root, 'medical-concierge-cabo/index.html'), 'utf8');
  for (const g of guides(P)) {
    const live = !!REVIEW[g.slug], d = join(root, live ? 'guides' : '_drafts/guides', g.slug);
    mkdirSync(d, { recursive: true });
    writeFileSync(join(d, live ? 'index.html' : 'index.html.draft'), render(g, shell));
    console.log(live ? 'published' : 'draft', g.slug, g.title.length, g.desc.length);
  }
  const H1 = Object.fromEntries(guides(P).map((g) => [g.slug, g.h1]));
  for (const [p, slugs] of Object.entries(LINKS)) {
    const f = join(root, p, 'index.html');
    const box = `<section class="sec gd-more"><div class="wrap"><h2>Guides for visitors</h2><ul>${slugs.map((s) => `<li><a href="/guides/${s}/">${e(H1[s])}</a></li>`).join('')}</ul></div></section>`;
    writeFileSync(f, readFileSync(f, 'utf8').replace(/<section class="sec gd-more">[\s\S]*?<\/section>\n?/, '').replace('</main>', () => box + '\n</main>'));
  }
}
export { P as GUIDE_PRICES };
