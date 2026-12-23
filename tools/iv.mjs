// V12 IV catalog + group pages. Single source: api/_catalog.json (prices, names, group rule) + tools/iv.data.mjs (copy).
// usage: node tools/iv.mjs   (run after any catalog or copy change; tests check the widget data matches the catalog)
//  1. writes the widget data into assets/iv/iv.v7.js (IVDATA markers)
//  2. builds /iv-therapy/ and /es/sueros-iv-cabo/ from one template (V19: same order in both languages)
//  4. builds one English detail page per IV (V20; copy in tools/drips.data.mjs)
//  3. builds /group-iv-therapy-los-cabos/, /es/sueros-iv-cabo/ and /es/sueros-iv-para-grupos-cabo/ from the site shells
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DRIPS, UI } from './iv.data.mjs';
import { FICHAS, NEEDS } from './drips.data.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const rd = (p) => readFileSync(join(root, p), 'utf8');
const wr = (p, s) => { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), s); };
const CAT = JSON.parse(rd('api/_catalog.json'));
const S = CAT.services, G = CAT.groupIv;
const SITE = 'https://www.cabowalkinclinic.com';
const KEYS = Object.keys(DRIPS);
const ASSET_CSS = '/assets/iv/iv.v5.css', ASSET_JS = '/assets/iv/iv.v8.js';
const e = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const usd = (n) => '$' + Number(n).toLocaleString('en-US', Number.isInteger(+n) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ---------- 1. widget data ----------
const data = {
  wa: CAT.business.whatsapp,
  group: { pp: G.pricePerPerson, min: G.minEligible, max: G.maxPeople, share: G.depositShare, settings: G.settings, eligible: G.eligible },
  drips: Object.fromEntries(KEYS.map((k) => [k, { p: S[k].price, pay: S[k].payment, n: { en: S[k].en, es: S[k].es }, cat: DRIPS[k].cat, img: DRIPS[k].img, w: DRIPS[k].w, h: DRIPS[k].h, en: DRIPS[k].en, es: DRIPS[k].es }])),
  needs: Object.fromEntries(NEEDS.map(([k, , , d]) => [k, d])),
  ui: UI,
};
for (const k of KEYS) if (!S[k] || S[k].group !== 'iv') throw new Error('not an IV service: ' + k);
{
  const f = ASSET_JS.slice(1), src = rd(f);
  const out = src.replace(/\/\*IVDATA\*\/[\s\S]*?\/\*IVDATA-END\*\//, `/*IVDATA*/var IV = ${JSON.stringify(data)};/*IVDATA-END*/`);
  if (out === src && !src.includes(JSON.stringify(data))) throw new Error('IVDATA markers not found');
  wr(f, out);
}

// ---------- shared fragments ----------
const L = {
  en: { url: '/iv-therapy/', grp: '/group-iv-therapy-los-cabos/', from: 'per person', tax: 'USD, tax included', illus: 'Illustration' },
  es: { url: '/es/sueros-iv-cabo/', grp: '/es/sueros-iv-para-grupos-cabo/', from: 'por persona', tax: 'USD, impuestos incluidos', illus: 'Ilustración' },
};
// The catalog: complete, crawlable HTML (name, description, price, places, booking link). The widget only adds filters and
// the comparator, so nothing depends on JavaScript or on the pictures. Booking links use the checkout's own service keys.
const PLACE = {
  en: ['Clinic, hotel, villa or home', 'Yacht: ask us first'],
  es: ['Clínica, hotel, villa o casa', 'Yate: pregúntanos antes'],
};
const bookUrl = (lang, k) => `${lang === 'es' ? '/es/reservar/' : '/book/'}?service=${k}`;
// V20: ingredient filter. Only formulas the medical team confirmed (iv.data.mjs glutathione: true) may say "Contains glutathione".
const GLU = KEYS.filter((k) => DRIPS[k].glutathione === true);
const askGlu = { en: 'Hi! I would like to ask about glutathione.', es: 'Hola, quiero preguntar por glutatión.' };
const waLink = (t) => `https://wa.me/${CAT.business.whatsapp}?text=${encodeURIComponent(t)}`;
const gluBox = (lang) => GLU.length ? '' : lang === 'es'
  ? `<div class="ivn-g" id="glutathione"><h3>¿Buscas glutatión?</h3><p>Hoy no lo vendemos como suero ni como complemento, y ningún suero de esta página tiene confirmado que lo contenga. Escríbenos y el equipo médico te dice si es posible.</p><a href="${e(waLink(askGlu.es))}" target="_blank" rel="noopener">Preguntar por glutatión</a></div>`
  : `<div class="ivn-g" id="glutathione"><h3>Looking for glutathione?</h3><p>We do not sell it as a drip or as an add-on today, and no drip on this page is confirmed to contain it. Message us and our medical team will tell you whether it is possible.</p><a href="${e(waLink(askGlu.en))}" target="_blank" rel="noopener">Ask about glutathione</a></div>`;
const placeBar = (lang) => `<div class="ivn-p" role="group" aria-label="${lang === 'es' ? '¿Dónde lo quieres?' : 'Where would you like it?'}" data-placebar hidden><button type="button" data-place="stay" aria-pressed="true">${lang === 'es' ? 'En mi hotel o villa' : 'At my hotel or villa'}</button><button type="button" data-place="clinic" aria-pressed="false">${lang === 'es' ? 'En la clínica' : 'At your clinic'}</button></div>`;
const needBar = (lang) => { const es = lang === 'es';
  return `<div class="ivn"><p class="sr" id="ivn-t">${es ? 'Filtrar sueros' : 'Filter IV drips'}</p><div class="ivn-b" role="group" aria-labelledby="ivn-t"><a href="#iv-catalog" data-need="all" aria-current="true">${es ? 'Todos' : 'All IVs'}</a>` +
    NEEDS.map(([k, en, sp, d]) => `<a href="#drip-${d[0].replace('iv-', '')}" data-need="${k}">${e(es ? sp : en)}</a>`).join('') + `</div>${placeBar(lang)}<p class="ivn-s sr" role="status" data-needstatus></p></div>`; };
const sick = (lang) => lang === 'es' ? '<p class="ivk-n">¿Te sientes enfermo, con fiebre o del estómago? Mejor <a href="/es/medico-a-domicilio-cabo-san-lucas/">un médico en tu hotel</a>.</p>' : '<p class="ivk-n">Feeling sick, with a fever or a stomach illness? See a doctor first: <a href="/home-doctor/">a doctor can come to your hotel</a>.</p>';
// V25: branded illustrations (square), always labelled. V21: the first one on a detail page is the largest paint, so it loads first.
const illus = (lang) => `<figcaption>${UI[lang].illus}</figcaption>`;
// V21: real ambience photos. The first one on a detail page is the largest paint, so it loads first.
const photo = (k, lang, o = {}) => { const d = DRIPS[k]; return `<img src="/images/iv/photo/${d.photo}-${o.eager ? 960 : 480}.webp" srcset="/images/iv/photo/${d.photo}-480.webp 480w, /images/iv/photo/${d.photo}-960.webp 960w" sizes="${o.sizes || '(max-width:600px) 46vw, (max-width:1100px) 31vw, 280px'}" alt="${o.alt === false ? '' : e(d[lang].alt)}" width="${d.w}" height="${d.h}" ${o.eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`; };
function staticList(lang) {
  const es = lang === 'es';
  return '<ul class="ivk">' + KEYS.map((k) => {
    const d = DRIPS[k], t = d[lang], name = e(S[k][lang]);
    const url = es ? '' : FICHAS[k].url, pic = photo(k, lang);
    return `<li class="ivk-c" id="drip-${k.replace('iv-', '')}" data-drip="${k}" data-cat="${d.cat}"><figure>${es ? pic : `<a href="${url}" tabindex="-1" aria-hidden="true">${photo(k, lang, { alt: false })}</a>`}${illus(lang)}</figure>` +
      `<div class="ivk-b"><div class="ivk-t"><h3>${es ? name : `<a href="${url}">${name}</a>`}</h3><span class="ivk-p"><b>${usd(S[k].price)}</b><small>USD</small></span></div>` +
      `<p class="ivk-d">${e(t.desc)}</p>${d.glutathione === true ? `<span class="ivk-tag">${es ? 'Contiene glutatión' : 'Contains glutathione'}</span>` : ''}<p class="ivk-w" data-w>${PLACE[lang][0]}</p>` +
      `<a class="btn btn--navy" href="${bookUrl(lang, k)}" data-book="${k}">${es ? 'Reservar' : 'Book'} ${e(es ? FICHAS[k].shortEs : FICHAS[k].short)} · ${usd(S[k].price)}</a>` +
      (es ? `<div class="ivk-x"><details class="ivk-m"><summary>Ver detalles<span class="sr">: ${name}</span></summary><p>Qué contiene: ${e(t.comp.charAt(0).toLowerCase() + t.comp.slice(1)).replace(/^nAD/, 'NAD')}. El médico confirma la fórmula en la valoración.</p><p>${usd(S[k].price)} USD con impuestos, en tu hotel, villa o casa o en la clínica. Se paga completo con tarjeta al reservar, con propina opcional. ${G.eligible.includes(k) ? `En grupos de ${G.minEligible} o más: ${usd(G.pricePerPerson)} por persona.` : 'En grupos conserva su precio y no cuenta para el mínimo.'}</p></details></div>` : `<div class="ivk-x"><a class="ivk-v" href="${url}">View details<span class="sr">: ${name}</span></a></div>`) + `</div></li>`;
  }).join('') + '</ul>';
}
// short price list for the group page (no booking buttons: the group has its own quote form)
const shortList = (lang) => '<div class="board">' + KEYS.map((k) => `<div class="row"><span class="n">${lang === 'en' && FICHAS[k] ? `<a href="${FICHAS[k].url}">${e(S[k].en)}</a>` : e(S[k][lang])}<small>${G.eligible.includes(k) ? `${e(UI[lang].groupPrice)} ${usd(G.pricePerPerson)} (${G.minEligible}+)` : e(UI[lang].groupOff)}</small></span><span class="dots"></span><span class="v">${usd(S[k].price)}</span></div>`).join('') + '</div>';
const promo = (lang) => lang === 'es'
  ? `<div class="ivx-promo"><p><b>${usd(G.pricePerPerson)} por persona</b><br>Grupos de ${G.minEligible} o más con sueros elegibles (sin NAD+). En clínica, hotel, villa o yate.</p><a class="btn" href="${L.es.grp}">Calcular precio de grupo</a></div>`
  : `<div class="ivx-promo"><p><b>${usd(G.pricePerPerson)} per person</b><br>Groups of ${G.minEligible} or more choosing eligible drips (NAD+ excluded). Clinic, hotel, villa or yacht.</p><a class="btn" href="${L.en.grp}">Group price calculator</a></div>`;

function serviceLd(lang, url) {
  return {
    '@context': 'https://schema.org', '@type': 'Service', name: lang === 'es' ? 'Sueros IV en Los Cabos' : 'IV therapy in Los Cabos', serviceType: 'IV therapy',
    url: SITE + url, inLanguage: lang, provider: { '@id': SITE + '/#clinic' }, areaServed: 'Los Cabos, Baja California Sur, Mexico',
    offers: KEYS.map((k) => ({ '@type': 'Offer', name: S[k][lang], price: String(S[k].price), priceCurrency: 'USD' })).concat([{ '@type': 'Offer', name: lang === 'es' ? `Sueros para grupos (${G.minEligible}+), por persona` : `Group IV (${G.minEligible}+), per person`, price: String(G.pricePerPerson), priceCurrency: 'USD' }]),
  };
}
const ldTag = (o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;
const faqLd = (lang, qa) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', ...(lang === 'es' ? { inLanguage: 'es' } : {}), mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const faqHtml = (qa) => qa.map(([q, a]) => `<details class="faq"><summary>${e(q)}</summary><p>${e(a)}</p></details>`).join('');
const crumbs = (lang, name, url) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: lang === 'es' ? 'Inicio' : 'Home', item: SITE + (lang === 'es' ? '/es/' : '/') }, { '@type': 'ListItem', position: 2, name, item: SITE + url }] });
const hreflang = (en, es) => `<link rel="alternate" hreflang="en" href="${SITE}${en}">\n<link rel="alternate" hreflang="es" href="${SITE}${es}">\n<link rel="alternate" hreflang="x-default" href="${SITE}${en}">`;

// String.replace with a function: page text contains "$1…" prices that must never be read as back-references.
const sub = (h, re, f) => h.replace(re, typeof f === 'function' ? f : () => f);
function withAssets(h) {
  h = h.replace(/\/assets\/iv\/iv\.v\d+\.css/g, () => ASSET_CSS).replace(/\/assets\/iv\/iv\.v\d+\.js/g, () => ASSET_JS);
  if (!h.includes(ASSET_CSS)) h = sub(h, /<link rel="stylesheet" href="\/assets\/shared\/cwc\.[^"]+\.css">/, (m) => `${m}\n<link rel="stylesheet" href="${ASSET_CSS}">`);
  if (!h.includes(ASSET_JS)) h = sub(h, '</body>', `<script src="${ASSET_JS}" defer></script>\n</body>`);
  return h;
}
function setHead(h, { title, desc, url, en, es, ld }) {
  h = sub(h, /<title>[^<]*<\/title>/, `<title>${e(title)}</title>`);
  h = sub(h, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${e(desc)}">`);
  h = sub(h, /<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${SITE}${url}">`);
  h = sub(h, /<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${e(title)}">`);
  h = sub(h, /<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${e(desc)}">`);
  h = sub(h, /<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${SITE}${url}">`);
  h = sub(h, /<meta name="robots" content="[^"]*"\/?>/, '<meta name="robots" content="index, follow, max-snippet:-1, max-video-preview:-1, max-image-preview:large"/>');
  h = h.replace(/<link rel="alternate" hreflang="[^"]*" href="[^"]*">\n?/g, '');
  h = sub(h, /<link rel="canonical" href="[^"]*">/, (m) => es ? `${m}\n${hreflang(en, es)}` : m);
  // keep the clinic entity, replace page-level structured data
  h = h.replace(/<script type="application\/ld\+json">(?![^<]*MedicalClinic)[^<]*<\/script>\n?/g, '');
  h = sub(h, '</head>', ld.map(ldTag).join('\n') + '\n</head>');
  return h;
}
function build(shellPath, out, head, main, sticky, mainClass) {
  let h = rd(shellPath);
  h = setHead(h, head);
  h = sub(h, /(<main id="main"[^>]*>)[\s\S]*<\/main>/, (m, a) => `${a}\n${main}\n</main>`);
  if (sticky) h = sub(h, /<div class="stickybar"><a class="btn btn--call" href="[^"]*"( data-book="[^"]*")?>[^<]*<\/a>/, `<div class="stickybar"><a class="btn btn--call" href="${sticky.href}"${sticky.book ? ` data-book="${sticky.book}"` : ''}>${sticky.label}</a>`);
  h = h.replace(/<link rel="preload" as="image" href="\/images\/dr-kevin[^>]*>/g, '');
  if (mainClass) h = sub(h, /<main id="main" class="[^"]*"/, `<main id="main" class="${mainClass}"`);
  wr(out, withAssets(h));
}

// ---------- 2. /iv-therapy/ and /es/sueros-iv-cabo/ ----------
const IC = {
  cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2h2v2h6V2h2v2h3a1 1 0 011 1v15a1 1 0 01-1 1H4a1 1 0 01-1-1V5a1 1 0 011-1h3V2zm12 8H5v9h14v-9z"/></svg>',
};
const tiers = (lang) => { // every price in the catalog, grouped: "$159 …, $169 …" (never "other drips")
  const by = new Map(); for (const k of KEYS) { const p = S[k].price; by.set(p, [...(by.get(p) || []), k]); }
  const short = { en: { 'iv-hydration': 'Hydration', 'iv-recovery': 'Recovery', 'iv-immune': 'Immune', 'iv-postflight': 'Post-Flight', 'iv-glow': 'Glow', 'iv-athletic': 'Athletic Recovery', 'iv-total-wellness': 'Total Wellness', 'iv-nad': 'NAD+' },
    es: { 'iv-hydration': 'Hidratación', 'iv-recovery': 'Recuperación', 'iv-immune': 'Inmune', 'iv-postflight': 'Post-vuelo', 'iv-glow': 'Glow', 'iv-athletic': 'Deportiva', 'iv-total-wellness': 'Total Wellness', 'iv-nad': 'NAD+' } }[lang];
  return [...by].sort((a, b) => a[0] - b[0]).map(([p, ks]) => `${ks.map((k) => short[k]).join(', ').replace(/, ([^,]*)$/, (m, x) => `${lang === 'es' ? ' y' : ' and'} ${x}`)} ${usd(p)}`).join('; ');
};
const FROM = Math.min(...KEYS.map((k) => S[k].price));
const CAT_FAQ = {
  en: [
    ['How much is IV therapy in Cabo San Lucas?', `In US dollars, tax included: ${tiers('en')}. Groups of ${G.minEligible} or more pay ${usd(G.pricePerPerson)} per person for eligible drips (NAD+ excluded).`],
    ['Is an IV drip the same as IV therapy?', 'Yes. People also call it an IV, a drip or IV hydration: fluids given through a vein, here by our medical team after a screening. Each drip below lists only what the clinic has confirmed it contains.'],
    ['Where can I get IV hydration near me in Cabo?', 'At our clinic on Francisco I. Madero in downtown Cabo San Lucas, open 9 AM to 11 PM, or at your hotel, villa, condo or home in Cabo San Lucas, the Tourist Corridor and San José del Cabo. The visit time is confirmed with you after you book.'],
    ['Does the price change if you come to my hotel?', 'No. The online price is the same at our clinic and at your hotel, villa, condo or home. If you are on a yacht, ask us on WhatsApp before you book.'],
    ['Can I get IV therapy at my hotel or villa?', 'Yes. Mobile IV therapy: a nurse comes to your hotel, villa, condo or home in Cabo San Lucas, the Tourist Corridor and San José del Cabo after a medical screening. Access is coordinated with the property and cannot be guaranteed.'],
    ['When is my IV confirmed?', 'When our team tells you so by WhatsApp or phone, after checking the nurse’s schedule and access to your hotel. The payment receipt alone is not a confirmed visit.'],
    ['Can I cancel or get a refund?', 'Yes. We refund 100% if you cancel at least 24 hours before, if your hotel denies access and we cannot provide the service, or if we cannot attend you.'],
    ['Is IV therapy safe for everyone?', 'No. A screening comes first; some health conditions mean IV fluids are not appropriate, and you may be referred to a doctor.'],
    ['Do I need to ask the front desk before booking?', 'No. Book first and tell us your hotel and room number; we coordinate the nurse’s access with the front desk or security. Some resorts do not admit outside providers.'],
    ['Can I book mobile IV therapy for a group staying at a villa?', `Yes. Groups of ${G.minEligible} or more people choosing eligible drips pay ${usd(G.pricePerPerson)} USD per person, tax included, at a villa, hotel, yacht or our clinic. NAD+ keeps its ${usd(S['iv-nad'].price)} price and does not count toward the ${G.minEligible}. The quote is free; the 50% deposit is requested only after we confirm access, staff, supplies and capacity.`],
    ['Do you offer NAD+ IV therapy in Cabo?', `Yes. NAD+ is ${usd(S['iv-nad'].price)} USD, tax included, and is given only after a medical screening.`],
    ['Does IV therapy cure a hangover or illness?', 'IV fluids rehydrate; they are not a cure. If you are very unwell, see a doctor.'],
  ],
  es: [
    ['¿Cuánto cuesta un suero IV en Cabo?', `En dólares, con impuestos incluidos: ${tiers('es')}. Grupos de ${G.minEligible} o más: ${usd(G.pricePerPerson)} por persona con sueros elegibles (sin NAD+).`],
    ['¿Dónde me ponen un suero cerca de mí en Cabo?', 'En nuestra clínica de la calle Francisco I. Madero, en el centro de Cabo San Lucas, de 9 AM a 11 PM, o en tu hotel, villa, condominio o casa en Cabo San Lucas, el Corredor Turístico y San José del Cabo. La hora se confirma contigo después de reservar.'],
    ['¿Cambia el precio si van a mi hotel?', 'No. El precio en línea es el mismo en la clínica y en tu hotel, villa, condominio o casa. Si estás en un yate, pregúntanos por WhatsApp antes de reservar.'],
    ['¿Hacen sueroterapia a domicilio en hoteles y villas?', 'Sí. Una enfermera va a hoteles, villas, condominios y casas en Cabo San Lucas, el Corredor Turístico y San José del Cabo, tras una valoración. Algunos hoteles piden autorización previa o no admiten proveedores externos, y no podemos garantizar el acceso.'],
    ['¿Cuándo queda confirmado mi suero?', 'Cuando nuestro equipo te lo dice por WhatsApp o teléfono, después de revisar la agenda de enfermería y el acceso a tu hotel. El recibo de pago no es una visita confirmada.'],
    ['¿Puedo cancelar o pedir reembolso?', 'Sí. Te reembolsamos el 100% si cancelas con 24 horas o más de anticipación, si tu hotel niega el acceso y no podemos dar el servicio, o si no podemos atenderte.'],
    ['¿El suero es seguro para todos?', 'No. Primero hay una valoración; algunas condiciones de salud hacen que el suero no sea adecuado y te podemos referir con un médico.'],
    ['¿Cuánto cuesta para un grupo?', `${usd(G.pricePerPerson)} USD por persona, impuestos incluidos, para ${G.minEligible} o más personas con sueros elegibles, en clínica, hotel, villa o yate. NAD+ conserva su precio de ${usd(S['iv-nad'].price)} y no cuenta para el mínimo. El anticipo del 50% se pide solo después de confirmar.`],
    ['¿El suero cura la resaca o una enfermedad?', 'No. Los sueros rehidratan; no son una cura. Si te sientes muy mal, consulta a un médico.'],
  ],
};
const PT = {
  en: {
    h1: 'Mobile IV Therapy <em>in Cabo San Lucas</em>',
    lead: 'A nurse comes to your hotel, villa or home in Cabo San Lucas, the Tourist Corridor or San José del Cabo. Or come to our downtown clinic.',
    from: 'From', fromT: 'USD, tax included', b1: 'Explore IV drips', b2: `Groups of ${G.minEligible}+`,
    note: 'Paid by card when you book; we then confirm the nurse and the time. Full refund if you cancel at least 24 hours before, or if your hotel does not let us in.',
    mT: `Choose from ${KEYS.length} IV drips`, mSub: 'Same price at our clinic and where you are staying. A medical screening, supervised by a physician, always comes first.',
    inc: 'Every price includes the medical screening, the nurse and physician supervision. A doctor visit or medicines beyond the drip, if you need them, are quoted first.',
    screen: 'Your choice is a preference. The medical team confirms the formula and whether an IV is right for you at the screening.',
    areas: `<section class="sec alt" aria-labelledby="ivw-t"><div class="wrap"><span class="eyebrow">Mobile IV therapy in Los Cabos</span><h2 id="ivw-t">Where we give IV therapy</h2><p class="sub">Our clinic is in downtown Cabo San Lucas. Visits along the Tourist Corridor and in San Jos&eacute; del Cabo take longer to reach, so we confirm a realistic time when you book.</p><div class="incl"><div><b>Cabo San Lucas</b><ul><li>Our <a href="/">walk-in clinic in downtown Cabo San Lucas</a></li><li>Hotels and condos downtown, at the Marina and on M&eacute;dano Beach</li><li>Villas in Pedregal and Quivira</li><li>Yachts at the marina, where the marina allows access</li></ul></div><div><b>Tourist Corridor and San Jos&eacute; del Cabo</b><ul><li>Corridor resorts and villas</li><li><a href="/iv-therapy-san-jose-del-cabo/">IV therapy in San Jos&eacute; del Cabo</a></li><li>We coordinate access with the hotel, villa or marina; access cannot be guaranteed</li></ul></div></div></div></section>`,
    where: `<section class="sec" aria-labelledby="wh-t"><div class="wrap"><span class="eyebrow">Clinic or mobile</span><h2 id="wh-t">Where would you like your IV?</h2><p class="sub">What we need to confirm depends on the place.</p><table class="choose"><thead><tr><th scope="col">Place</th><th scope="col">What we confirm</th><th scope="col">How to book</th></tr></thead><tbody><tr><th scope="row">Our clinic, downtown Cabo San Lucas</th><td>A nurse and a room. Open 9 AM &ndash; 11 PM daily, with no hotel access to arrange.</td><td><a href="#iv-menu">Choose your IV drip</a> and pick &ldquo;At your clinic&rdquo;.</td></tr><tr><th scope="row">Your hotel, villa, condo or home</th><td>The nurse&rsquo;s schedule, the distance to you and access. Some hotels need prior authorization or do not admit outside providers.</td><td><a href="#iv-menu">Choose your IV drip</a> and tell us your hotel and room number, or your address.</td></tr><tr><th scope="row">A yacht</th><td>Marina access and the captain&rsquo;s permission. If you are away from the dock, the boat transfer has to be agreed first.</td><td><a href="https://wa.me/5216242261023?text=Hi!%20I%20would%20like%20an%20IV%20on%20a%20yacht.%20Our%20marina%20is%3A%20" target="_blank" rel="noopener">Ask us on WhatsApp</a> before you pay.</td></tr><tr><th scope="row">A group of ${G.minEligible} or more</th><td>Access, staff, supplies and capacity. The 50% deposit is requested only after that.</td><td><a href="${L.en.grp}">Request a group IV quote</a>, ${usd(G.pricePerPerson)} per person (NAD+ excluded).</td></tr><tr><th scope="row">After hours, 11 PM &ndash; 9 AM</th><td>A doctor has to confirm the visit. By appointment only.</td><td>Send your request online or on WhatsApp.</td></tr></tbody></table></div></section>`,
    steps: ['How it works', 'Three steps, no surprises', [['Choose and book', 'Pick your IV, the place and a preferred time, and pay by card.'], ['We confirm', 'The nurse, the time and access to your hotel, by WhatsApp or phone.'], ['Screening, then your IV', 'A nurse checks your history and vital signs first. We check on you afterwards.']]],
    safety: `<section class="sec alt" aria-labelledby="ivs-t"><div class="wrap"><span class="eyebrow">Medical screening &amp; safety</span><h2 id="ivs-t">Who should not get an IV without a doctor</h2><p class="sub">Before any IV, a nurse reviews your health history and checks your vital signs, under the supervision of a physician. IV therapy is not right for everyone, and the answer may be no: then we recommend a <a href="/walk-in-clinic-doctor-cabo-san-lucas/">clinic visit</a> or a <a href="/home-doctor/">doctor at your hotel</a> instead.</p><div class="incl"><div><b>Tell us before your IV if you</b><ul><li>Are pregnant or breastfeeding</li><li>Have heart, kidney or liver disease, or high blood pressure</li><li>Have diabetes or take regular medication</li><li>Have allergies, or have reacted to an IV before</li><li>Cannot keep fluids down, or feel faint or very weak</li></ul></div><div><b>Call 911 or go to a hospital, not an IV service, for</b><ul><li>Chest pain or trouble breathing</li><li>Fainting, seizures or confusion</li><li>Severe abdominal pain, or blood in vomit or stool</li><li>Signs of a severe allergic reaction</li></ul></div></div></div></section>`,
    team: ['Supervised by a physician', 'Licensed, bilingual and named', 'Nurses give the IV; a physician supervises. You can check the c&eacute;dula in Mexico&rsquo;s <a href="https://www.cedulaprofesional.sep.gob.mx/" target="_blank" rel="noopener">public registry</a>.', 'M&eacute;dico Cirujano y Partero &middot; Instituto Polit&eacute;cnico Nacional', 'English &amp; Spanish', 'C&eacute;dula 14796516'],
    group: `<section class="sec" aria-labelledby="ivg-t"><div class="wrap"><span class="eyebrow">Groups and related care</span><h2 id="ivg-t">IV therapy for your group</h2><p class="sub">${G.minEligible} or more people choosing eligible drips pay ${usd(G.pricePerPerson)} per person, any mix. NAD+ keeps its own price and does not count toward the ${G.minEligible}. The quote is free. <a href="${L.en.grp}">Group IV therapy in Los Cabos</a></p><p class="sub">Each drip has its own page: ${KEYS.map((k) => `<a href="${FICHAS[k].url}">${e(FICHAS[k].h1)}</a>`).join(' &middot; ')} &middot; <a href="/home-doctor/">hotel doctor in Cabo San Lucas</a></p></div></section>`,
    faq: 'Frequently asked questions', em: 'Chest pain, trouble breathing or stroke signs are emergencies: <strong>call 911</strong>. We are not an emergency room.',
    fin: ['Mobile IV at your hotel in Cabo', 'Screening first, then your IV at your hotel, villa or our clinic.'],
    sticky: `Explore IV drips · from ${usd(FROM)}`,
    head: { title: 'IV Therapy & IV Drips in Cabo San Lucas | Prices & Hotel Visits', desc: `Book an IV drip in Cabo San Lucas online: hydration, hangover recovery, NAD+ and more from ${usd(FROM)} USD, tax included, at our clinic or your hotel, villa or home.`, crumb: 'Mobile IV therapy' },
  },
  es: {
    h1: 'Sueroterapia a domicilio <em>en Cabo San Lucas</em>',
    lead: 'Una enfermera va a tu hotel, villa o casa en Cabo San Lucas, el Corredor Turístico o San José del Cabo. O ven a nuestra clínica del centro.',
    from: 'Desde', fromT: 'USD, impuestos incluidos', b1: 'Ver los sueros', b2: `Grupos de ${G.minEligible}+`,
    note: 'Se paga con tarjeta al reservar y te confirmamos la enfermera y la hora. Reembolso completo si cancelas con 24 horas o más, o si tu hotel no nos deja entrar.',
    mT: `Elige entre ${KEYS.length} sueros`, mSub: 'Mismo precio en la clínica y donde te hospedas. Primero hay una valoración, siempre con supervisión médica.',
    inc: 'Cada precio incluye la valoración, la enfermera y la supervisión médica. La consulta médica o los medicamentos adicionales, si los necesitas, se cotizan antes.',
    screen: 'Tu elección es una preferencia. El equipo médico confirma la fórmula y si el suero es adecuado para ti en la valoración.',
    areas: '',
    where: `<section class="sec" aria-labelledby="wh-t"><div class="wrap"><span class="eyebrow">En clínica o a domicilio</span><h2 id="wh-t">¿Dónde quieres tu suero?</h2><p class="sub">Lo que necesitamos confirmar depende del lugar. Vamos a Cabo San Lucas, el Corredor Turístico y <a href="/es/sueros-iv-san-jose-del-cabo/">San José del Cabo</a>.</p><table class="choose"><thead><tr><th scope="col">Lugar</th><th scope="col">Qué confirmamos</th><th scope="col">Cómo reservar</th></tr></thead><tbody><tr><th scope="row">Nuestra clínica, centro de Cabo San Lucas</th><td>Enfermera y espacio. Abierta de 9 AM a 11 PM todos los días, sin tramitar acceso a ningún hotel.</td><td><a href="#iv-menu">Elige tu suero</a> y marca «En la clínica».</td></tr><tr><th scope="row">Tu hotel, villa, condominio o casa</th><td>El horario de la enfermera, la distancia y el acceso. Algunos hoteles piden autorización previa o no admiten proveedores externos.</td><td><a href="#iv-menu">Elige tu suero</a> y dinos tu hotel y habitación, o tu dirección.</td></tr><tr><th scope="row">Un yate</th><td>El acceso a la marina y el permiso del capitán. Si están fuera del muelle, primero hay que acordar el traslado en lancha.</td><td><a href="https://wa.me/5216242261023?text=Hola%2C%20quiero%20un%20suero%20IV%20en%20un%20yate.%20La%20marina%20es%3A%20" target="_blank" rel="noopener">Pregúntanos por WhatsApp</a> antes de pagar.</td></tr><tr><th scope="row">Un grupo de ${G.minEligible} o más</th><td>Acceso, personal, materiales y capacidad. El anticipo del 50% se pide solo después de eso.</td><td><a href="${L.es.grp}">Cotiza el suero para tu grupo</a>, ${usd(G.pricePerPerson)} por persona (sin NAD+).</td></tr><tr><th scope="row">Fuera de horario, 11 PM – 9 AM</th><td>Un médico debe confirmar la visita. Solo con cita.</td><td>Envía tu solicitud en línea o por WhatsApp.</td></tr></tbody></table></div></section>`,
    steps: ['Cómo funciona', 'Tres pasos, sin sorpresas', [['Elige y reserva', 'Escoge tu suero, el lugar y la hora preferida, y paga con tarjeta.'], ['Confirmamos', 'La enfermera, la hora y el acceso a tu hotel, por WhatsApp o teléfono.'], ['Valoración y suero', 'Primero revisamos tu historial y signos vitales. Después te damos seguimiento.']]],
    safety: '',
    team: ['Con supervisión médica', 'Médicos con cédula, con nombre y apellido', 'La enfermera aplica el suero y un médico supervisa. Puedes verificar la cédula en el <a href="https://www.cedulaprofesional.sep.gob.mx/" target="_blank" rel="noopener">Registro Nacional de Profesionistas</a>.', 'Médico Cirujano y Partero · Instituto Politécnico Nacional', 'Español e inglés', 'Cédula 14796516'],
    group: `<section class="sec alt" aria-labelledby="ivg-t"><div class="wrap"><span class="eyebrow">Grupos y otros servicios</span><h2 id="ivg-t">Sueros para tu grupo</h2><p class="sub">${G.minEligible} o más personas con sueros elegibles pagan ${usd(G.pricePerPerson)} por persona, en cualquier combinación. NAD+ conserva su precio y no cuenta para el mínimo. La cotización es gratis. <a href="${L.es.grp}">Sueros IV para grupos en Los Cabos</a></p><p class="sub">También: <a href="/es/medico-a-domicilio-cabo-san-lucas/">médico a domicilio en Cabo San Lucas</a> · <a href="/es/">clínica sin cita en Cabo San Lucas</a> · <a href="/es/sueros-iv-san-jose-del-cabo/">sueroterapia en San José del Cabo</a></p></div></section>`,
    faq: 'Preguntas frecuentes', em: 'Dolor de pecho, dificultad para respirar o signos de derrame son emergencias: <strong>llama al 911</strong>. No somos sala de urgencias.',
    fin: ['Tu suero, donde estés', 'Primero la valoración, después tu suero en el hotel, la villa o la clínica.'],
    sticky: `Sueros · desde ${usd(FROM)}`,
    head: { title: 'Sueroterapia a domicilio en Los Cabos | Sueros desde $159', desc: `Compara ${KEYS.length} sueros IV y sus precios, desde ${usd(FROM)} USD con impuestos. En nuestra clínica del centro de Cabo San Lucas o en tu casa, hotel o villa en Los Cabos.`, crumb: 'Sueros IV' },
  },
};
const catMain = (lang) => { const t = PT[lang];
  const ctas = `<a class="btn btn--navy" href="#iv-menu">${t.b1}</a><a class="btn btn--line" href="${L[lang].grp}">${t.b2}</a>`;
  return `<section class="h4 hero-doc hero-svc hero-cat" aria-labelledby="h1"><div class="wrap"><div><h1 id="h1">${t.h1}</h1><p class="lead">${t.lead}</p>` +
    `<p class="price1"><b><small>${t.from}</small> ${usd(FROM)}</b> <span>${t.fromT}</span></p><div class="ctas ctas2"><a class="btn btn--navy" href="#iv-menu">${t.b1}</a><a class="ivc-grp" href="${L[lang].grp}">${t.b2} <span>${usd(G.pricePerPerson)} ${L[lang].from}</span></a></div></div>` +
    `<figure class="lp-img">${photo('iv-total-wellness', lang, { sizes: '(max-width:900px) 1px, 460px' })}${illus(lang)}</figure></div></section>\n` +
    `<section class="sec alt" aria-labelledby="pr-t" id="iv-menu"><div class="wrap"><h2 id="pr-t">${t.mT}</h2><p class="sub">${t.mSub}</p>${needBar(lang)}<div id="iv-catalog" class="ivc">${staticList(lang)}</div><p class="ivk-n">${t.note}</p><p class="ivk-n">${t.inc} ${t.screen}</p>${sick(lang)}${gluBox(lang)}${promo(lang)}<p class="ivc-note">${lang === 'es' ? 'Las fotos son de ambiente: no muestran nuestra clínica ni a nuestro equipo.' : 'Photos are for atmosphere; they do not show our clinic or team.'}</p></div></section>\n` +
    `${t.where}\n<section class="sec alt" aria-labelledby="st-t"><div class="wrap"><span class="eyebrow">${t.steps[0]}</span><h2 id="st-t">${t.steps[1]}</h2><ol class="steps4">${t.steps[2].map(([b, s]) => `<li><b>${b}</b><span>${s}</span></li>`).join('')}</ol></div></section>\n` +
    `<section class="sec" aria-labelledby="tm-t"><div class="wrap"><span class="eyebrow">${t.team[0]}</span><h2 id="tm-t">${t.team[1]}</h2><p class="sub">${t.team[2]}</p><div class="docs"><div class="dcard"><img src="/images/dr-kevin-adame-portrait.jpg" alt="Dr. Kevin Gonz&aacute;lez Adame" width="600" height="800" loading="lazy"><div class="b"><h3>Dr. Kevin Gonz&aacute;lez Adame</h3><span class="role">${t.team[3]}</span><span class="meta">${t.team[4]}</span><span class="lic">${t.team[5]}</span></div></div></div></div></section>\n` +
    `${t.safety}${t.safety ? '\n' : ''}${lang === 'en' ? t.group + '\n' + t.areas : t.group}\n` +
    `<section class="sec" aria-labelledby="fq-t"><div class="wrap"><h2 id="fq-t">${t.faq}</h2>${faqHtml(CAT_FAQ[lang])}<p class="note">${t.em}</p></div></section>\n` +
    `<section class="sec"><div class="wrap"><div class="final4"><div><h2>${t.fin[0]}</h2><p>${t.fin[1]}</p></div><div class="ctas">${ctas}</div></div></div></section>`; };
for (const lang of ['en', 'es']) {
  const t = PT[lang].head, url = L[lang].url;
  build(lang === 'en' ? 'iv-therapy/index.html' : 'es/clinica-medica-cabo-san-lucas/index.html', url.slice(1) + 'index.html',
    { title: t.title, desc: t.desc, url, en: L.en.url, es: L.es.url, ld: [crumbs(lang, t.crumb, url), faqLd(lang, CAT_FAQ[lang]), serviceLd(lang, url)] },
    catMain(lang), { href: '#iv-menu', label: PT[lang].sticky }, 'home4 lp');
}

// ---------- 3a. EN group page ----------
const ex = { n: 10 }; ex.total = ex.n * G.pricePerPerson; ex.dep = ex.total * G.depositShare;
const GRP_EN_FAQ = [
  ['How much is group IV therapy in Cabo?', `$${G.pricePerPerson} USD per person, tax included, when ${G.minEligible} or more people choose eligible drips. For example, ${ex.n} people cost ${usd(ex.total)}: a ${usd(ex.dep)} deposit and a ${usd(ex.total - ex.dep)} balance.`],
  ['Can each person choose a different drip?', 'Yes. Any mix of eligible drips counts toward the minimum, including Total Wellness. NAD+ keeps its own price ($279) and does not count toward the minimum.'],
  ['When do we pay the deposit?', 'Only after we confirm venue access, medical staff, supplies and capacity. Then we send a secure link for the 50% deposit. The balance follows the conditions confirmed for your booking.'],
  ['Can you come to our hotel, villa or yacht?', 'Yes, where the venue allows it. We cannot guarantee access to any hotel or marina. If the venue denies access and we cannot provide the service, the amount paid for the service not provided is refunded.'],
  ['Does everyone get an IV?', 'No IV is guaranteed. On the day of the service, each participant has an individual medical assessment before their IV, and the physician may decide an IV is not appropriate for someone. How that changes your quote is reviewed with you in writing; nothing is charged automatically.'],
  ['Are there travel fees or extra charges?', 'No travel fee is added. If an extraordinary cost applies (for example, boat transfer to a yacht offshore), we tell you and you accept it before paying. Group pricing is not combined with other discounts.'],
];
const condEn = [
  [`${G.minEligible}+ people`, `${G.minEligible} or more participants choosing eligible drips. Mix drips freely.`],
  ['NAD+ separate', 'NAD+ keeps its $279 price and does not count toward the minimum.'],
  ['Deposit after confirmation', '50% deposit by secure link, only after we confirm access, staff, supplies and capacity.'],
  ['Venue access', 'Not guaranteed. If access is denied and we cannot provide the service, the amount paid for it is refunded.'],
  ['Medical assessment', 'On the day of the service, each participant is assessed individually before their IV. The physician may decide an IV is not appropriate for someone.'],
  ['Yachts', 'If your yacht is away from the dock, we quote the boat transfer first. You accept it before any payment.'],
];
const condHtml = (c) => '<ul class="ivx-cond">' + c.map(([b, t]) => `<li><b>${e(b)}</b>${e(t)}</li>`).join('') + '</ul>';
// V13: worked examples (participating drips only), computed from the catalog
const EXAMPLES = [G.minEligible, 10, 15, 20];
const exHtml = (lang) => { const es = lang === 'es';
  return `<div class="ivx-ex"><dl>${EXAMPLES.map((n) => `<dt>${n} × ${usd(G.pricePerPerson)} ${es ? 'por persona' : 'per person'}</dt><dd>${usd(n * G.pricePerPerson)} <small>${es ? 'anticipo' : 'deposit'} ${usd(n * G.pricePerPerson * G.depositShare)}</small></dd>`).join('')}</dl>` +
    `<p class="ivc-note">${es ? `Solo participantes con sueros elegibles; cada NAD+ se suma aparte a $${CAT.services['iv-nad'].price}. Anticipo del 50% solo después de confirmar. ${L.es.tax}.` : `Participants on eligible drips only; each NAD+ is added at $${CAT.services['iv-nad'].price}. 50% deposit only after we confirm. ${L.en.tax}.`}</p></div>`; };
// V13: who books group IV (sections inside the page, no new URLs). Optional for everyone; individual assessment and consent.
const AUD = {
  en: [['Bachelorette &amp; bachelor weekends', 'One session for the group at your villa, hotel or our clinic, planned around your schedule.'],
    ['Weddings', 'For the wedding party or guests on the days around the event. We agree the time and place with you or your planner.'],
    ['Private villas', 'We set up in a shared space. The villa or its manager must allow access for our team.'],
    ['Yachts', 'At the marina, where the marina and captain allow it. Any boat transfer cost is explained and accepted before payment.'],
    ['Corporate retreats', 'For teams at a resort or venue. Taking part is each person&rsquo;s own choice, never a company requirement.'],
    ['Hotel guests', 'In a room or a space the hotel approves. We coordinate with the front desk, but cannot guarantee access to any hotel.'],
    ['Golf &amp; fishing groups', 'Before or after a day on the course or the water, at your hotel, villa or our clinic.']],
  es: [['Despedidas de soltera y soltero', 'Una sesión para el grupo en tu villa, hotel o nuestra clínica, según su agenda.'],
    ['Bodas', 'Para los novios, el cortejo o los invitados en los días del evento. Acordamos lugar y horario contigo o con tu wedding planner.'],
    ['Villas privadas', 'Nos instalamos en un área común. La villa o su administrador debe permitir el acceso del equipo.'],
    ['Yates', 'En la marina, cuando la marina y el capitán lo permiten. Cualquier costo de traslado en lancha se explica y acepta antes de pagar.'],
    ['Retiros corporativos', 'Para equipos en un resort o recinto. Participar es decisión de cada persona, nunca un requisito de la empresa.'],
    ['Huéspedes de hotel', 'En una habitación o un espacio que el hotel autorice. Coordinamos con recepción, pero no garantizamos el acceso a ningún hotel.'],
    ['Grupos de golf y pesca', 'Antes o después de un día en el campo o en el mar, en tu hotel, villa o nuestra clínica.']],
};
const audHtml = (lang) => { const es = lang === 'es';
  return `<section class="sec" aria-labelledby="au-t"><div class="wrap"><span class="eyebrow">${es ? 'Para quién' : 'Who books'}</span><h2 id="au-t">${es ? 'Grupos que nos piden sueros IV en Los Cabos' : 'Groups who book IV therapy with us in Los Cabos'}</h2>` +
    `<p class="sub">${es ? 'Un suero IV es opcional y no es necesario para todos. Cada participante tiene una valoración médica individual y da su consentimiento antes de su suero.' : 'An IV drip is optional and not needed by everyone. Each participant has an individual medical assessment and gives consent before their IV.'}</p>` +
    `<div class="why4g">${AUD[lang].map(([t, p]) => `<div class="w"><h3>${t}</h3><p>${p}</p></div>`).join('')}</div></div></section>`; };
// V19: people counter in the first screen. Static HTML shows the minimum group; the widget updates it and feeds the form below.
const calcHtml = (lang) => { const es = lang === 'es', n = G.minEligible, t = n * G.pricePerPerson;
  return `<div class="gcalc" id="group-calc"><div class="gc-row"><span id="gc-l">${es ? '¿Cuántas personas?' : 'How many people?'}</span><span class="ivc-pp"><button type="button" data-gc="-1" aria-label="${e(UI[lang].minus)}">&minus;</button><output aria-labelledby="gc-l" aria-live="polite" data-gcn>${n}</output><button type="button" data-gc="1" aria-label="${e(UI[lang].plus)}">+</button></span></div>` +
    `<dl><div><dt>${es ? 'Total del grupo' : 'Group total'}</dt><dd data-gct>${usd(t)}</dd></div><div><dt>${es ? 'Anticipo 50%' : '50% deposit'}</dt><dd data-gcd>${usd(t * G.depositShare)}</dd></div><div><dt>${es ? 'Saldo' : 'Balance'}</dt><dd data-gcb>${usd(t - t * G.depositShare)}</dd></div></dl><p><b>${es ? 'Hoy no pagas nada.' : 'You pay nothing to ask.'}</b> ${es ? 'El anticipo se paga cuando confirmamos; el saldo, después.' : 'The deposit is due once we confirm; the balance comes later.'}</p>` +
    `<p>${es ? `${usd(G.pricePerPerson)} USD por persona con impuestos. Combina sueros elegibles; cada NAD+ se cobra aparte a ${usd(S['iv-nad'].price)}.` : `${usd(G.pricePerPerson)} USD per person, tax included. Mix any eligible drips; each NAD+ is ${usd(S['iv-nad'].price)} and priced separately.`}</p></div>`; };
const grpMain = (lang, faq, cond) => {
  const es = lang === 'es';
  return `<section class="sec" aria-labelledby="h1"><div class="wrap"><span class="eyebrow">${es ? 'Sueros IV para grupos · Los Cabos' : 'Group IV therapy · Los Cabos'}</span>` +
    `<h1 id="h1">${es ? `Sueros IV para grupos en Cabo: ${usd(G.pricePerPerson)} por persona` : `Group IV therapy in Cabo: ${usd(G.pricePerPerson)} per person`}</h1>` +
    `<p class="lead">${es ? `Para bodas, despedidas de soltera, retiros y viajes en familia de ${G.minEligible} o más personas. En nuestra clínica, tu hotel, una villa privada o un yate en Los Cabos. Cada quien elige su suero; NAD+ conserva su precio.` : `For weddings, bachelorette weekends, retreats and family trips of ${G.minEligible} or more. At our clinic, your hotel, a private villa or a yacht in Los Cabos. Everyone picks their own drip; NAD+ keeps its own price.`}</p>` +
    `<p class="grp-rules">${es ? `Sin cobro al solicitar. Anticipo del 50% solo después de confirmar acceso, personal y materiales. Si cancelas con 24 horas o más, o el lugar niega el acceso y no podemos dar el servicio, te reembolsamos el 100%. NAD+ no entra en el precio de grupo.` : `Nothing is charged when you ask. A 50% deposit is due only after we confirm access, staff and supplies. If you cancel at least 24 hours before, or the venue denies access and we cannot provide the service, we refund 100%. NAD+ is not part of the group price.`}</p>${calcHtml(lang)}<div class="ctas"><a class="btn btn--navy" href="#group-builder">${es ? 'Pedir cotización de grupo' : 'Get my group quote'}</a> <a class="btn btn--wa" href="https://wa.me/${CAT.business.whatsapp}?text=${encodeURIComponent(es ? 'Hola, quiero información de sueros IV para un grupo.' : 'Hi! I would like information about group IV therapy.')}" target="_blank" rel="noopener">WhatsApp</a></div><p class="ivc-note">${es ? `¿Son menos de ${G.minEligible}? Un suero individual cuesta desde $159; Total Wellness, $189. <a href="${L.es.url}">Sueroterapia a domicilio</a>.` : `Fewer than ${G.minEligible}? A single drip is from $159; Total Wellness is $189. <a href="${L.en.url}">Mobile IV therapy</a>.`}</p></div></section>` +
    `<section class="sec alt" aria-labelledby="gb-t" id="group-builder"><div class="wrap"><span class="eyebrow">${es ? 'Cotización en línea' : 'Online quote'}</span><h2 id="gb-t">${es ? 'Arma la cotización de tu grupo' : 'Build your group quote'}</h2>` +
    `<p class="sub">${es ? 'Elige lugar, fecha y sueros. Ves el total, el ahorro y el anticipo al momento. No se cobra nada al enviar.' : 'Choose the place, date and drips. You see the total, savings and deposit instantly. Nothing is charged when you send it.'}</p>` +
    `<div id="iv-group"><noscript><p>${es ? 'Activa JavaScript o escríbenos por' : 'Enable JavaScript or message us on'} <a href="https://wa.me/${CAT.business.whatsapp}">WhatsApp</a>.</p></noscript></div></div></section>` +
    `<section class="sec" aria-labelledby="ex-t"><div class="wrap"><span class="eyebrow">${es ? 'Ejemplos' : 'Examples'}</span><h2 id="ex-t">${es ? 'Cuánto cuesta según tu grupo' : 'What it costs for your group'}</h2>${exHtml(lang)}</div></section>` +
    audHtml(lang).replace('<section class="sec"', () => '<section class="sec alt"') +
    `<section class="sec" aria-labelledby="cd-t"><div class="wrap"><span class="eyebrow">${es ? 'Condiciones' : 'Conditions'}</span><h2 id="cd-t">${es ? 'Condiciones claras antes de pagar' : 'Clear conditions before you pay'}</h2>${condHtml(cond)}<p class="ivc-note">${es ? 'Precios en USD, impuestos incluidos. El precio de grupo no se combina con otros descuentos.' : 'Prices in USD, tax included. Group pricing is not combined with other discounts.'} <a href="${es ? '/es/politica-de-reembolso/' : '/refund-policy/'}">${es ? 'Política de reembolso' : 'Refund policy'}</a>.</p></div></section>` +
    `<section class="sec alt" aria-labelledby="st-t"><div class="wrap"><span class="eyebrow">${es ? 'Cómo funciona' : 'How it works'}</span><h2 id="st-t">${es ? 'Cinco pasos' : 'Five steps'}</h2><ol class="steps4">` +
    (es ? ['Envías la solicitud|Recibes un folio al momento.', 'Confirmamos|Acceso al lugar, personal, materiales y capacidad.', 'Anticipo|Te enviamos un enlace seguro para el 50%.', 'Valoración|El día del servicio, antes de cada suero.', 'Sesión|En el lugar y horario confirmados.']
        : ['Send the request|You get a folio right away.', 'We confirm|Venue access, staff, supplies and capacity.', 'Deposit|We send a secure link for the 50%.', 'Assessment|On the day of the service, before each IV.', 'Session|At the confirmed place and time.']).map((x) => { const [b, s] = x.split('|'); return `<li><b>${b}</b><span>${s}</span></li>`; }).join('') +
    `</ol></div></section>` +
    `<section class="sec" aria-labelledby="mn-t"><div class="wrap"><span class="eyebrow">${es ? 'Menú' : 'Menu'}</span><h2 id="mn-t">${es ? 'Sueros disponibles' : 'Available drips'}</h2><p class="sub"><a href="${L[lang].url}">${es ? 'Ver el catálogo completo con detalles y comparador' : 'See the full catalog with details and compare'}</a></p>${shortList(lang)}</div></section>` +
    `<section class="sec alt"><div class="wrap"><h2>${es ? 'Preguntas frecuentes' : 'Frequently asked questions'}</h2>${faqHtml(faq)}<p class="note">${es ? 'Dolor de pecho, dificultad para respirar o signos de derrame son emergencias: <strong>llama al 911</strong>.' : 'Chest pain, trouble breathing or stroke signs are emergencies: <strong>call 911</strong>.'}</p></div></section>`;
};
build('iv-therapy/index.html', 'group-iv-therapy-los-cabos/index.html',
  { title: `Group IV Therapy in Los Cabos | $${G.pricePerPerson} per Person (6+)`, desc: `Group IV drips in Cabo for weddings, bachelorettes, retreats and yachts: $${G.pricePerPerson} USD per person for 6+, tax included. 50% deposit only after we confirm.`,
    url: L.en.grp, en: L.en.grp, es: L.es.grp, ld: [crumbs('en', 'Group IV therapy', L.en.grp), faqLd('en', GRP_EN_FAQ), serviceLd('en', L.en.grp)] },
  grpMain('en', GRP_EN_FAQ, condEn), { href: '#group-builder', label: `Group IV · $${G.pricePerPerson} pp` });

// ---------- 3b. ES group page ----------
const GRP_ES_FAQ = [
  ['¿Cuánto cuestan los sueros IV para grupos en Cabo?', `$${G.pricePerPerson} USD por persona, impuestos incluidos, cuando ${G.minEligible} o más personas eligen sueros elegibles. Por ejemplo, ${ex.n} personas: ${usd(ex.total)}, con anticipo de ${usd(ex.dep)} y saldo de ${usd(ex.total - ex.dep)}.`],
  ['¿Cada persona puede elegir un suero distinto?', 'Sí. Cualquier combinación de sueros elegibles cuenta para el mínimo, incluido Total Wellness. NAD+ conserva su precio ($279) y no cuenta para el mínimo.'],
  ['¿Cuándo se paga el anticipo?', 'Solo después de confirmar acceso al lugar, personal médico, materiales y capacidad. Entonces enviamos un enlace seguro para el anticipo del 50%. El saldo sigue las condiciones confirmadas de la reserva.'],
  ['¿Pueden ir a nuestro hotel, villa o yate?', 'Sí, cuando el lugar lo permite. No garantizamos el acceso a ningún hotel o marina. Si el lugar niega el acceso y no podemos prestar el servicio, se reembolsa lo pagado por el servicio no prestado.'],
  ['¿Todos reciben suero?', 'No se garantiza un suero para cada persona. El día del servicio, cada participante recibe una valoración médica individual antes de su suero, y el médico puede decidir que un suero no es adecuado para alguien. Cómo cambia tu cotización se revisa contigo por escrito; nunca se cobra nada automáticamente.'],
  ['¿Hay cargos por traslado o extras?', 'No se agrega cargo por traslado. Si existe un costo extraordinario (por ejemplo, traslado en lancha a un yate), te lo informamos y lo aceptas antes de pagar. El precio de grupo no se combina con otros descuentos.'],
];
const condEs = [
  [`${G.minEligible}+ personas`, `${G.minEligible} o más participantes con sueros elegibles. Combina libremente.`],
  ['NAD+ aparte', 'NAD+ conserva su precio de $279 y no cuenta para el mínimo.'],
  ['Anticipo tras confirmar', 'Anticipo del 50% con enlace seguro, solo después de confirmar acceso, personal, materiales y capacidad.'],
  ['Acceso al lugar', 'No garantizado. Si niegan el acceso y no podemos prestar el servicio, se reembolsa lo pagado por él.'],
  ['Valoración médica', 'El día del servicio, cada participante se valora de forma individual antes de su suero. El médico puede decidir que un suero no es adecuado para alguien.'],
  ['Yates', 'Si tu yate está fuera del muelle, primero cotizamos el traslado en lancha. Lo aceptas antes de cualquier pago.'],
];
build('es/clinica-medica-cabo-san-lucas/index.html', 'es/sueros-iv-para-grupos-cabo/index.html',
  { title: `Sueros IV para grupos en Los Cabos | $${G.pricePerPerson} por persona`, desc: `Sueros IV para bodas, despedidas, retiros y yates en Cabo: $${G.pricePerPerson} USD por persona para grupos de 6+, impuestos incluidos. Anticipo del 50% solo tras confirmar.`,
    url: L.es.grp, en: L.en.grp, es: L.es.grp, ld: [crumbs('es', 'Sueros IV para grupos', L.es.grp), faqLd('es', GRP_ES_FAQ), serviceLd('es', L.es.grp)] },
  grpMain('es', GRP_ES_FAQ, condEs), { href: '#group-builder', label: `Grupo · $${G.pricePerPerson} c/u` });

// ---------- 4. one English detail page per IV (V21: name, photo, price and place / why / what is in it / what is included / book / questions / links) ----------
const DET_LD = (k, f) => [
  { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['Home', '/'], ['Mobile IV therapy', L.en.url], [S[k].en, f.url]].map(([name, u], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + u })) },
  { '@context': 'https://schema.org', '@type': 'Service', name: S[k].en, serviceType: 'IV therapy', description: DRIPS[k].en.desc, image: SITE + DRIPS[k].img, url: SITE + f.url, provider: { '@id': SITE + '/#clinic' }, areaServed: ['Cabo San Lucas', 'Los Cabos Tourist Corridor', 'San José del Cabo'], offers: { '@type': 'Offer', price: String(S[k].price), priceCurrency: 'USD', url: SITE + f.url } },
];
const detMain = (k) => { const f = FICHAS[k], p = usd(S[k].price), el = G.eligible.includes(k), n = e(S[k].en), [ak, at] = f.alt;
  const book = `<a class="btn btn--navy" href="${bookUrl('en', k)}" data-book="${k}">Book ${e(f.short)} · ${p}</a>`, ask = (t) => `<a class="btn btn--line" href="${e(waLink(`Hi! I have a question about ${f.wa}: `))}" target="_blank" rel="noopener">${t}</a>`;
  return `<section class="h4 hero-doc hero-svc ivf" aria-labelledby="h1"><div class="wrap"><figure class="lp-img">${photo(k, 'en', { eager: true, sizes: '(max-width:900px) 92vw, 460px' })}${illus('en')}</figure><div><a class="ivf-back" href="/iv-therapy/#iv-menu">&larr; All IV drips</a><span class="eyebrow">${n}</span><h1 id="h1">${e(f.h1)}</h1><p class="price1"><b>${p}</b> <span>USD, tax included. At your hotel, villa or home, or at our clinic.</span></p><p class="lead">${e(f.why)}</p><div class="ctas ctas2">${book}${ask('Ask a question')}</div></div></div></section>
<section class="sec alt" aria-labelledby="wi-t"><div class="wrap"><h2 id="wi-t">What&rsquo;s in this IV?</h2><ul class="ivf-ing">${f.ing.map((x) => `<li>${e(x)}</li>`).join('')}</ul><p class="sub">${e(f.not)}</p><p class="note">${k === 'iv-total-wellness' ? 'If one ingredient matters to you, ask us before you pay.' : 'We list only what we have confirmed. The physician confirms the exact formula with you at the screening. If one ingredient matters to you, ask us before you pay.'}</p></div></section>
<section class="sec" aria-labelledby="vi-t"><div class="wrap"><h2 id="vi-t">What&rsquo;s included in your visit?</h2><div class="incl"><div><b>Included in the ${p}</b><ul><li>A medical screening: a nurse reviews your health history and checks your vital signs</li><li>The nurse who gives the IV</li><li>Supervision by a physician</li><li>Taxes</li></ul></div><div><b>Not included</b><ul><li>A doctor&rsquo;s consultation: <a href="/home-doctor/">${usd(S['home-doctor'].price)} at your hotel</a> or <a href="/walk-in-clinic-doctor-cabo-san-lucas/">${usd(S['clinic-consult'].price)} at our clinic</a></li><li>Medicines beyond the drip, which we quote first</li><li>A tip, which is optional</li></ul></div></div><p class="note">Tell us first if you are pregnant or breastfeeding, have heart, kidney or liver disease, high blood pressure or diabetes, take regular medication, or have allergies. If an IV is not right for you, we tell you. Chest pain, trouble breathing, fainting or confusion: call 911.</p></div></section>
<section class="sec alt" aria-labelledby="bk-t" id="book"><div class="wrap ivb"><h2 id="bk-t">Book your ${e(f.short)}</h2>${placeBar('en')}<p class="price1"><b>${p}</b> <span>USD, tax included, at your hotel, villa or home, or at our clinic.</span></p><div class="ctas ctas2">${book}${ask('Ask on WhatsApp')}</div><ol class="steps4"><li><b>${k === 'iv-postflight' ? 'Choose your arrival date' : 'Choose a date and time'}</b><span>In Los Cabos time. Tell us your hotel and room, or your address, and pay ${p} by card.</span></li><li><b>We arrange access</b><span>We check the nurse&rsquo;s schedule and speak with your hotel or villa. Some hotels need prior authorization or do not admit outside providers.</span></li><li><b>We confirm the time</b><span>By WhatsApp or phone. Your visit is confirmed only then; the payment receipt alone is not a confirmation.</span></li></ol><p class="note">Full refund if you cancel at least 24 hours before, if your hotel denies access and we cannot see you, or if we cannot attend you. We visit Cabo San Lucas, the Tourist Corridor and <a href="/iv-therapy-san-jose-del-cabo/">San José del Cabo</a>. Our clinic is downtown, open 9 AM &ndash; 11 PM daily. ${el ? `<a href="${L.en.grp}?items=${k}:${G.minEligible}#group-builder">Groups of ${G.minEligible}+</a> pay ${usd(G.pricePerPerson)} per person.` : `NAD+ keeps its ${p} price in <a href="${L.en.grp}">group bookings</a>.`} On a yacht? <a href="${e(waLink(`Hi! I would like a quote for ${f.wa} on a yacht: `))}" target="_blank" rel="noopener">Ask for a quote first</a>.</p></div></section>
<section class="sec" aria-labelledby="fq-t"><div class="wrap"><h2 id="fq-t">Questions about this drip</h2>${faqHtml(f.faq)}</div></section>
<section class="sec alt" aria-labelledby="nx-t"><div class="wrap"><h2 id="nx-t">Not the right one?</h2><ul class="ivf-next"><li><a href="${FICHAS[ak].url}">${e(S[ak].en)}</a> (${usd(S[ak].price)}) ${e(at)}.</li><li><a href="/iv-therapy/#iv-menu">All IV drips in Cabo San Lucas</a>, with prices.</li><li>Other drips: ${KEYS.filter((x) => x !== k && x !== ak).map((x) => `<a href="${FICHAS[x].url}">${e(FICHAS[x].short)}</a> ${usd(S[x].price)}`).join(' &middot; ')}.</li><li><a href="/home-doctor/">A doctor at your hotel</a> (${usd(S['home-doctor'].price)}), if you feel sick.</li><li><a href="/group-iv-therapy-los-cabos/">Group IV at your villa or hotel</a> ($${G.pricePerPerson} per person for 6 or more).</li></ul>${k === 'iv-postflight' ? '<p class="sub">Landing at SJD? See also <a href="/doctor-near-los-cabos-airport-sjd/">medical care near the airport</a>.</p>' : ''}</div></section>`; };
for (const k of KEYS) { const f = FICHAS[k]; if (!f) throw new Error('no detail page: ' + k);
  build('iv-therapy/index.html', f.url.slice(1) + 'index.html', { title: f.title, desc: f.desc, url: f.url, en: '', es: '', ld: [...DET_LD(k, f), faqLd('en', f.faq)] }, detMain(k), { href: bookUrl('en', k), book: k, label: `Book ${f.short} · ${usd(S[k].price)}` }, 'home4 lp');
}

console.log('iv: widget data + ' + (4 + KEYS.length) + ' pages written');
