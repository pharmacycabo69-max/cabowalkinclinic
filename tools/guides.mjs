// V32: builds the Medical Travel Guide drafts into _drafts/guides/<slug>/index.html.draft (never deployed, see .vercelignore).
// The page shell (header, footer, clinic entity, assets) is the live /medical-concierge-cabo/ page, so the design is the approved one.
// There is no "publish" option on purpose. To publish a reviewed guide: fill REVIEW, get the owner's approval, move the file
// to /guides/<slug>/index.html, remove the draft banner and the noindex, then run chrome.mjs, sitemap.mjs and test.mjs.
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
export const REVIEW = {};

const e = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;
const CSS = '<style>.gd-t{width:100%;border-collapse:collapse;background:#fff;font-size:15px}.gd-t th,.gd-t td{border:1px solid #e8e2d6;padding:10px;text-align:left;vertical-align:top}.gd-t th{color:var(--navy)}.gd{max-width:760px}.gd h2{margin-top:34px}.gd li{margin:6px 0}.gd-draft{background:#7a1f1f;color:#fff;padding:12px 0;font-weight:700}@media(max-width:480px){.gd-t{font-size:13.5px}.gd-t th,.gd-t td{padding:7px}}</style>';

export function render(g, shell) {
  const url = `${SITE}/guides/${g.slug}/`, r = REVIEW[g.slug];
  const article = { '@context': 'https://schema.org', '@type': 'Article', headline: g.h1, description: g.desc, inLanguage: 'en', mainEntityOfPage: url, author: { '@id': SITE + '/#clinic' }, publisher: { '@id': SITE + '/#clinic' } };
  if (r) article.reviewedBy = { '@type': 'Person', name: r.name, identifier: r.cedula };
  const lds = [
    ld({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['Home', '/'], [g.h1, `/guides/${g.slug}/`]].map(([name, u], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + u })) }),
    ld(article),
    ld({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: g.faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }),
  ];
  const main = `<main id="main">
<div class="gd-draft"><div class="wrap">DRAFT, not published. Medical review: pending.</div></div>
<section class="hero"><div class="wrap grid"><div>
<h1>${e(g.h1)}</h1>
<p class="lead">${e(g.lead)}</p>
<p class="meta">By Cabo Walk-In Clinic &middot; ${r ? `Medically reviewed by ${e(r.name)}, c&eacute;dula ${e(r.cedula)}, on ${r.date}` : 'Medical review: pending'}</p>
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
</main>`;
  let h = shell.replace(/<main id="main"[\s\S]*<\/main>/, () => main)
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${e(g.title)}</title>`)
    .replace(/(<meta (?:name="(?:twitter:)?description"|property="og:description") content=")[^"]*/g, (_, a) => a + e(g.desc))
    .replace(/(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*/g, (_, a) => a + e(g.title))
    .replace(/<meta name="robots"[^>]*>/, () => '<meta name="robots" content="noindex, nofollow"/>')
    .replace(/<link rel="alternate"[^>]*>\n?/g, '')
    .split(SITE + '/medical-concierge-cabo/').join(url)
    .replace(/<script type="application\/ld\+json">\{"@context":\s*"https:\/\/schema\.org",\s*"@type":\s*"(?:BreadcrumbList|FAQPage)"[\s\S]*?<\/script>\n?/g, '');
  return h.replace('</head>', () => lds.join('\n') + '\n' + CSS + '\n</head>');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const shell = readFileSync(join(root, 'medical-concierge-cabo/index.html'), 'utf8');
  for (const g of guides(P)) {
    const d = join(root, '_drafts/guides', g.slug);
    mkdirSync(d, { recursive: true });
    writeFileSync(join(d, 'index.html.draft'), render(g, shell));
    console.log('draft', g.slug, g.title.length, g.desc.length);
  }
}
export { P as GUIDE_PRICES };
