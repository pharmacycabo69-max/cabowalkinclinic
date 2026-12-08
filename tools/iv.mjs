// V12 IV catalog + group pages. Single source: api/_catalog.json (prices, names, group rule) + tools/iv.data.mjs (copy).
// usage: node tools/iv.mjs   (run after any catalog or copy change; tests check the widget data matches the catalog)
//  1. writes the widget data into assets/iv/iv.v4.js (IVDATA markers)
//  2. updates /iv-therapy/ in place (catalog section, group FAQ, hreflang, assets)
//  3. builds /group-iv-therapy-los-cabos/, /es/sueros-iv-cabo/ and /es/sueros-iv-para-grupos-cabo/ from the site shells
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DRIPS, UI } from './iv.data.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const rd = (p) => readFileSync(join(root, p), 'utf8');
const wr = (p, s) => { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), s); };
const CAT = JSON.parse(rd('api/_catalog.json'));
const S = CAT.services, G = CAT.groupIv;
const SITE = 'https://www.cabowalkinclinic.com';
const KEYS = Object.keys(DRIPS);
const ASSET_CSS = '/assets/iv/iv.v2.css', ASSET_JS = '/assets/iv/iv.v4.js';
const e = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const usd = (n) => '$' + Number(n).toLocaleString('en-US', Number.isInteger(+n) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ---------- 1. widget data ----------
const data = {
  wa: CAT.business.whatsapp,
  group: { pp: G.pricePerPerson, min: G.minEligible, max: G.maxPeople, share: G.depositShare, settings: G.settings, eligible: G.eligible },
  drips: Object.fromEntries(KEYS.map((k) => [k, { p: S[k].price, pay: S[k].payment, n: { en: S[k].en, es: S[k].es }, cat: DRIPS[k].cat, img: DRIPS[k].img, w: DRIPS[k].w, h: DRIPS[k].h, en: DRIPS[k].en, es: DRIPS[k].es }])),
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
// static, crawlable list (the widget replaces it when JavaScript runs)
function staticList(lang) {
  return '<ul class="ivc-grid ivc-static">' + KEYS.map((k) => {
    const d = DRIPS[k], t = d[lang], el = G.eligible.includes(k);
    return `<li class="ivc-card"><div class="ivc-b"><span class="ivc-cat">${e(UI[lang].cats[d.cat])}</span><h3>${e(S[k][lang])}</h3><span class="ivc-p"><b>${usd(S[k].price)}</b> <small>${L[lang].tax}</small></span>` +
      `<span class="ivc-tag${el ? '' : ' ivc-tag--off'}">${el ? `${e(UI[lang].groupPrice)} ${usd(G.pricePerPerson)} (6+)` : e(UI[lang].groupOff)}</span><p class="ivc-best">${e(t.best)}</p><p>${e(t.desc)}</p></div></li>`;
  }).join('') + '</ul>';
}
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
  h = sub(h, /<link rel="canonical" href="[^"]*">/, (m) => `${m}\n${hreflang(en, es)}`);
  // keep the clinic entity, replace page-level structured data
  h = h.replace(/<script type="application\/ld\+json">(?![^<]*MedicalClinic)[^<]*<\/script>\n?/g, '');
  h = sub(h, '</head>', ld.map(ldTag).join('\n') + '\n</head>');
  return h;
}
function build(shellPath, out, head, main, sticky) {
  let h = rd(shellPath);
  h = setHead(h, head);
  h = sub(h, /(<main id="main"[^>]*>)[\s\S]*<\/main>/, (m, a) => `${a}\n${main}\n</main>`);
  if (sticky) h = sub(h, /<div class="stickybar"><a class="btn btn--call" href="[^"]*"( data-book="[^"]*")?>[^<]*<\/a>/, `<div class="stickybar"><a class="btn btn--call" href="${sticky.href}">${sticky.label}</a>`);
  wr(out, withAssets(h));
}

// ---------- 2. /iv-therapy/ (in place, keeps its ranking content) ----------
const EN_FAQ_PRICE = ['How much is IV hydration?', `Hydration and recovery drips are $159 USD, other drips $169, Total Wellness $189, NAD+ $279, tax included. Groups of ${G.minEligible} or more pay $${G.pricePerPerson} per person for eligible drips (NAD+ excluded).`];
{
  const f = 'iv-therapy/index.html'; let h = rd(f);
  const sec = `<section class="sec alt" aria-labelledby="pr-t" id="iv-menu"><div class="wrap"><span class="eyebrow">IV menu &amp; prices</span><h2 id="pr-t">Choose your drip</h2>` +
    `<p class="sub">US dollars, tax included. Same price at our clinic, your hotel, villa or yacht. Every drip is paid in full by card when you book, with a 100% refund if we cannot attend you.</p>` +
    `<div class="incl"><div><b>Included</b><ul><li>Medical screening</li><li>Nurse-administered IV</li><li>Physician supervision</li></ul></div><div><b>Not included</b><ul><li>Doctor visit if the screening shows you need one</li><li>Medicines beyond the drip</li></ul></div></div>` +
    `<div id="iv-catalog" class="ivc">${staticList('en')}</div>${promo('en')}</div></section>`;
  h = sub(h, /<section class="sec alt" aria-labelledby="pr-t"[\s\S]*?<\/section>/, sec);
  h = h.replace(/<p class="ivx-jump">[\s\S]*?<\/p>/g, '');
  h = sub(h, /(<div class="ctas">[\s\S]*?<\/div>)/, (m) => `${m}<p class="ivx-jump"><a href="#iv-menu">See all drips &amp; prices</a><a href="${L.en.grp}#group-builder">Group of ${G.minEligible}+? ${usd(G.pricePerPerson)} per person</a></p>`);
  h = sub(h, /<li><a href="[^"]*"( data-book="[^"]*")?>Group bookings <span>[^<]*<\/span><\/a><\/li>/, `<li><a href="${L.en.grp}">Group bookings <span>$${G.pricePerPerson} pp</span></a></li>`);
  h = h.replace(/Hydration and recovery drips are \$159 USD, other drips \$169, (Total Wellness \$189, )?NAD\+ \$279, tax included\.[^<"]*/g, () => EN_FAQ_PRICE[1]);
  h = h.replace(/<link rel="alternate" hreflang="[^"]*" href="[^"]*">\n?/g, '');
  h = sub(h, /<link rel="canonical" href="[^"]*">/, (m) => `${m}\n${hreflang(L.en.url, L.es.url)}`);
  h = h.replace(/<script type="application\/ld\+json">\{"@context":"https:\/\/schema.org","@type":"Service"[^<]*<\/script>\n?/g, '');
  h = sub(h, '</head>', ldTag(serviceLd('en', L.en.url)) + '\n</head>');
  wr(f, withAssets(h));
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
  ['No hidden fees', 'No travel fee. Any extraordinary cost is explained and accepted before payment.'],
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
const grpMain = (lang, faq, cond) => {
  const es = lang === 'es';
  return `<section class="sec" aria-labelledby="h1"><div class="wrap"><span class="eyebrow">${es ? 'Sueros IV para grupos · Los Cabos' : 'Group IV therapy · Los Cabos'}</span>` +
    `<h1 id="h1">${es ? `Sueros IV para grupos en Cabo: ${usd(G.pricePerPerson)} por persona` : `Group IV therapy in Cabo: ${usd(G.pricePerPerson)} per person`}</h1>` +
    `<p class="lead">${es ? `Para bodas, despedidas de soltera, retiros y viajes en familia de ${G.minEligible} o más personas. En nuestra clínica, tu hotel, una villa privada o un yate en Los Cabos. Cada quien elige su suero; NAD+ conserva su precio.` : `For weddings, bachelorette weekends, retreats and family trips of ${G.minEligible} or more. At our clinic, your hotel, a private villa or a yacht in Los Cabos. Everyone picks their own drip; NAD+ keeps its own price.`}</p>` +
    `<p><a class="btn btn--navy" href="#group-builder">${es ? 'Calcular y solicitar' : 'Build your group quote'}</a> <a class="btn btn--wa" href="https://wa.me/${CAT.business.whatsapp}?text=${encodeURIComponent(es ? 'Hola, quiero información de sueros IV para un grupo.' : 'Hi! I would like information about group IV therapy.')}" target="_blank" rel="noopener">WhatsApp</a></p>${exHtml(lang)}</div></section>` +
    `<section class="sec alt" aria-labelledby="gb-t" id="group-builder"><div class="wrap"><span class="eyebrow">${es ? 'Cotización en línea' : 'Online quote'}</span><h2 id="gb-t">${es ? 'Arma la cotización de tu grupo' : 'Build your group quote'}</h2>` +
    `<p class="sub">${es ? 'Elige lugar, fecha y sueros. Ves el total, el ahorro y el anticipo al momento. No se cobra nada al enviar.' : 'Choose the place, date and drips. You see the total, savings and deposit instantly. Nothing is charged when you send it.'}</p>` +
    `<div id="iv-group"><noscript><p>${es ? 'Activa JavaScript o escríbenos por' : 'Enable JavaScript or message us on'} <a href="https://wa.me/${CAT.business.whatsapp}">WhatsApp</a>.</p></noscript></div></div></section>` +
    audHtml(lang) +
    `<section class="sec alt" aria-labelledby="cd-t"><div class="wrap"><span class="eyebrow">${es ? 'Condiciones' : 'Conditions'}</span><h2 id="cd-t">${es ? 'Condiciones claras antes de pagar' : 'Clear conditions before you pay'}</h2>${condHtml(cond)}<p class="ivc-note">${es ? 'Precios en USD, impuestos incluidos. El precio de grupo no se combina con otros descuentos.' : 'Prices in USD, tax included. Group pricing is not combined with other discounts.'} <a href="${es ? '/es/politica-de-reembolso/' : '/refund-policy/'}">${es ? 'Política de reembolso' : 'Refund policy'}</a>.</p></div></section>` +
    `<section class="sec" aria-labelledby="st-t"><div class="wrap"><span class="eyebrow">${es ? 'Cómo funciona' : 'How it works'}</span><h2 id="st-t">${es ? 'Cinco pasos' : 'Five steps'}</h2><ol class="steps4">` +
    (es ? ['Envías la solicitud|Recibes un folio al momento.', 'Confirmamos|Acceso al lugar, personal, materiales y capacidad.', 'Anticipo|Te enviamos un enlace seguro para el 50%.', 'Valoración|El día del servicio, antes de cada suero.', 'Sesión|En el lugar y horario confirmados.']
        : ['Send the request|You get a folio right away.', 'We confirm|Venue access, staff, supplies and capacity.', 'Deposit|We send a secure link for the 50%.', 'Assessment|On the day of the service, before each IV.', 'Session|At the confirmed place and time.']).map((x) => { const [b, s] = x.split('|'); return `<li><b>${b}</b><span>${s}</span></li>`; }).join('') +
    `</ol></div></section>` +
    `<section class="sec alt" aria-labelledby="mn-t"><div class="wrap"><span class="eyebrow">${es ? 'Menú' : 'Menu'}</span><h2 id="mn-t">${es ? 'Sueros disponibles' : 'Available drips'}</h2><p class="sub"><a href="${L[lang].url}">${es ? 'Ver el catálogo completo con detalles y comparador' : 'See the full catalog with details and compare'}</a></p>${staticList(lang)}</div></section>` +
    `<section class="sec"><div class="wrap"><h2>${es ? 'Preguntas frecuentes' : 'Frequently asked questions'}</h2>${faqHtml(faq)}<p class="note">${es ? 'Dolor de pecho, dificultad para respirar o signos de derrame son emergencias: <strong>llama al 911</strong>.' : 'Chest pain, trouble breathing or stroke signs are emergencies: <strong>call 911</strong>.'}</p></div></section>`;
};
build('iv-therapy/index.html', 'group-iv-therapy-los-cabos/index.html',
  { title: `Group IV Therapy in Los Cabos | $${G.pricePerPerson} per Person (6+)`, desc: `Group IV drips in Cabo for weddings, bachelorettes, retreats and yachts: $${G.pricePerPerson} USD per person for 6+, tax included. 50% deposit only after we confirm.`,
    url: L.en.grp, en: L.en.grp, es: L.es.grp, ld: [crumbs('en', 'Group IV therapy', L.en.grp), faqLd('en', GRP_EN_FAQ), serviceLd('en', L.en.grp)] },
  grpMain('en', GRP_EN_FAQ, condEn), { href: '#group-builder', label: `Group quote · $${G.pricePerPerson} pp` });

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
  ['Sin cargos ocultos', 'Sin cargo por traslado. Cualquier costo extraordinario se explica y acepta antes de pagar.'],
];
build('es/clinica-medica-cabo-san-lucas/index.html', 'es/sueros-iv-para-grupos-cabo/index.html',
  { title: `Sueros IV para grupos en Los Cabos | $${G.pricePerPerson} por persona`, desc: `Sueros IV para bodas, despedidas, retiros y yates en Cabo: $${G.pricePerPerson} USD por persona para grupos de 6+, impuestos incluidos. Anticipo del 50% solo tras confirmar.`,
    url: L.es.grp, en: L.en.grp, es: L.es.grp, ld: [crumbs('es', 'Sueros IV para grupos', L.es.grp), faqLd('es', GRP_ES_FAQ), serviceLd('es', L.es.grp)] },
  grpMain('es', GRP_ES_FAQ, condEs), { href: '#group-builder', label: `Cotizar grupo · $${G.pricePerPerson} c/u` });

// ---------- 3c. ES catalog page ----------
const CAT_ES_FAQ = [
  ['¿Cuánto cuesta un suero IV en Cabo?', `Hidratación y recuperación $159 USD; otros sueros $169; Total Wellness $189; NAD+ $279, impuestos incluidos. Grupos de ${G.minEligible} o más: $${G.pricePerPerson} por persona (sin NAD+).`],
  ['¿El suero es seguro para todos?', 'No. Primero hay una valoración; algunas condiciones de salud hacen que el suero no sea adecuado y te podemos referir con un médico.'],
  ['¿Pueden ir a mi hotel?', 'Sí. Vamos a tu hotel, villa o yate en Los Cabos, cuando el lugar lo permite. El precio es el mismo que en la clínica.'],
  ['¿El suero cura la resaca o una enfermedad?', 'No. Los sueros rehidratan; no son una cura. Si te sientes muy mal, consulta a un médico.'],
];
const esCatMain = `<section class="sec" aria-labelledby="h1"><div class="wrap"><span class="eyebrow">Sueros IV · Cabo San Lucas</span><h1 id="h1">Sueros IV en Cabo San Lucas: clínica, hotel, villa o yate</h1>` +
  `<p class="lead">Sueros de hidratación y bienestar desde $159 USD, impuestos incluidos, con valoración previa y supervisión médica. Personal que habla inglés y español.</p>` +
  `<p><a class="btn btn--navy" href="#iv-menu">Ver sueros y precios</a> <a class="btn btn--line" href="${L.es.grp}">Grupos: $${G.pricePerPerson} por persona</a></p></div></section>` +
  `<section class="sec alt" aria-labelledby="pr-t" id="iv-menu"><div class="wrap"><span class="eyebrow">Menú y precios</span><h2 id="pr-t">Elige tu suero</h2><p class="sub">USD, impuestos incluidos. Mismo precio en la clínica, tu casa, condominio, hotel, villa o yate, en Cabo San Lucas, el Corredor y <a href="/es/sueros-iv-san-jose-del-cabo/">San José del Cabo</a>. Cada suero se paga completo con tarjeta al reservar; si no podemos atenderte, te reembolsamos el 100%.</p>` +
  `<div class="incl"><div><b>Incluye</b><ul><li>Valoración médica</li><li>Suero aplicado por enfermería</li><li>Supervisión médica</li></ul></div><div><b>No incluye</b><ul><li>Consulta médica si la valoración la indica</li><li>Medicamentos adicionales</li></ul></div></div>` +
  `<div id="iv-catalog" class="ivc">${staticList('es')}</div>${promo('es')}</div></section>` +
  `<section class="sec" aria-labelledby="st-t"><div class="wrap"><span class="eyebrow">Cómo funciona</span><h2 id="st-t">Tres pasos, sin sorpresas</h2><ol class="steps4"><li><b>Reserva o escríbenos</b><span>Dinos dónde estás y cómo te sientes.</span></li><li><b>Valoración</b><span>Preguntas y signos vitales para confirmar que el suero es adecuado.</span></li><li><b>Suero y seguimiento</b><span>Te damos seguimiento después.</span></li></ol></div></section>` +
  `<section class="sec alt"><div class="wrap"><h2>Preguntas frecuentes</h2>${faqHtml(CAT_ES_FAQ)}<p class="note">Dolor de pecho, dificultad para respirar o signos de derrame son emergencias: <strong>llama al 911</strong>. No somos sala de urgencias.</p></div></section>`;
build('es/clinica-medica-cabo-san-lucas/index.html', 'es/sueros-iv-cabo/index.html',
  { title: 'Sueros IV en Cabo San Lucas | Desde $159 USD', desc: 'Sueros IV en Cabo San Lucas desde $159 USD, impuestos incluidos: en clínica, hotel, villa o yate. Valoración previa, supervisión médica y grupos desde $119 por persona.',
    url: L.es.url, en: L.en.url, es: L.es.url, ld: [crumbs('es', 'Sueros IV', L.es.url), faqLd('es', CAT_ES_FAQ), serviceLd('es', L.es.url)] },
  esCatMain, { href: '#iv-menu', label: 'Ver sueros · desde $159' });

console.log('iv: widget data + 4 pages written');
