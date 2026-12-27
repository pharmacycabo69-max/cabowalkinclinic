// V31 Gate C: medical guide A–Z hub, /medical-guide/ (EN) and /es/guia-medica/ (ES), from tools/medguide.data.mjs.
// - Lists only topics whose destination page exists, is indexable and names the topic (proof). Backlog topics: none.
// - noindex, follow and unlinked until HUB_APPROVED (owner); a "medical review pending" note until MAPPING_REVIEW.
//   The sitemap skips noindex pages by itself; chrome.mjs skips them too, so re-run this after chrome.mjs.
// - The search filters the list in the browser only: no request, no storage, no URL change, no analytics event.
//   The pages are outside the Ads path allowlist (cwcP), so the Ads tag reports "/" for them.
// - Prices from api/_catalog.json. No IV links from symptoms (V31 rule).
// usage: node tools/medguide.mjs            write both hubs
//        node tools/medguide.mjs --csv      also write .private/v31/AZ-CATALOG-V31.csv (git-excluded)
//        node tools/medguide.mjs --template also write .private/v31/az/ficha-template.html (design reference, placeholders only)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VERSION, HUB_APPROVED, MAPPING_REVIEW, DEST, CATS, TOPICS } from './medguide.data.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const SITE = 'https://www.cabowalkinclinic.com';
export const PATHS = { en: '/medical-guide/', es: '/es/guia-medica/' };
const S = JSON.parse(readFileSync(join(root, 'api/_catalog.json'), 'utf8')).services;
const usd = (k) => '$' + S[k].price;
const e = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const readPage = (p) => readFileSync(join(root, p.slice(1), 'index.html'), 'utf8').replace(/\r\n/g, '\n');
export const visibleText = (h) => ((h.match(/<main[\s\S]*<\/main>/) || [''])[0]).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, ' ');

// every listed topic must point to a live, indexable page that names it
export function checkTopics() {
  const bad = [];
  for (const t of TOPICS.filter((x) => x.listed)) {
    for (const p of DEST[t.dest].filter(Boolean)) {
      if (!existsSync(join(root, p.slice(1), 'index.html'))) { bad.push(`${t.id}: ${p} missing`); continue; }
      const h = readPage(p);
      if (/<meta name="robots" content="[^"]*noindex/.test(h)) bad.push(`${t.id}: ${p} is noindex`);
    }
    if (!t.proof.test(visibleText(readPage(DEST[t.dest][0])))) bad.push(`${t.id}: ${DEST[t.dest][0]} does not mention ${t.proof}`);
  }
  return bad;
}

const T = {
  en: {
    shell: 'medical-concierge-cabo/index.html', lang: 'en',
    title: 'Medical Conditions & Symptoms A–Z | Cabo Walk-In Clinic',
    desc: 'Find the page for your symptom in Cabo San Lucas: what our clinic can see, when to call 911, and how to see a doctor at the clinic, your hotel or by video.',
    eyebrow: 'Patient guide · Cabo San Lucas', h1: 'Symptoms and conditions A–Z',
    lead: 'Find the page for what you are feeling. This guide points you to care; it does not give a diagnosis.',
    draft: 'DRAFT, not published. Medical review of this guide: pending.',
    sos: '<strong>Emergency?</strong> Chest pain, trouble breathing, signs of a stroke, a severe allergic reaction or a serious injury: call <a href="tel:911">911</a> or go to the nearest hospital. Do not book online or wait for a reply.',
    careH: 'How to see a doctor',
    care: [['/walk-in-clinic-doctor-cabo-san-lucas/', 'Walk in today', usd('clinic-consult'), 'Downtown Cabo San Lucas, 9 AM to 11 PM daily. No appointment needed.'],
      ['/home-doctor/', 'Doctor at your hotel or home', usd('home-doctor'), 'Hotels, villas and homes in Los Cabos. We confirm access and timing with you.'],
      ['/video-doctor-consultation/', 'Video visit', usd('video-consult'), 'For questions and mild symptoms. Never for emergencies; you may still need an exam.']],
    careNote: 'USD, tax included. Tests, procedures and medicines are quoted before they are given.', book: 'Book a visit',
    q: 'Search a symptom', ph: 'Ear pain, fever, sunburn…', reset: 'Clear', priv: 'The search stays on this page and is not saved or sent. Please leave out personal details.',
    all: 'All', topics: 'Topics', letters: 'First letter', h2: 'Symptoms and conditions', er: '911',
    note: 'Several topics lead to the same page. Topics marked 911 are emergencies: call first, then read.',
    empty: 'No match. Try a shorter word, or call the clinic and we will tell you where to go:',
    moreH: 'Guides for visitors', resH: 'Before your visit',
    res: [['/contact/', 'Location and directions'], ['/insurance-billing-cabo/', 'Insurance and itemized invoices (subject to verification)'], ['/about/', 'Our doctors'], ['/refund-policy/', 'Refund policy']],
    fine: 'General information. It does not replace a medical consultation.', top: 'Back to the list', version: 'Topic list version',
  },
  es: {
    shell: 'es/politica-de-reembolso/index.html', lang: 'es', // same short clinic entity as the EN shell
    title: 'Guía médica de síntomas y condiciones A–Z | Cabo Walk-In Clinic',
    desc: 'Encuentra la página de tu síntoma en Cabo San Lucas: qué atendemos en la clínica, cuándo llamar al 911 y cómo ver a un médico en la clínica, tu hotel o por video.',
    eyebrow: 'Guía para pacientes · Cabo San Lucas', h1: 'Síntomas y condiciones de la A a la Z',
    lead: 'Encuentra la página de lo que sientes. Esta guía te orienta hacia la atención; no da un diagnóstico.',
    draft: 'BORRADOR, no publicado. Revisión médica de esta guía: pendiente.',
    sos: '<strong>¿Emergencia?</strong> Dolor en el pecho, dificultad para respirar, signos de derrame cerebral, una reacción alérgica grave o una lesión seria: llama al <a href="tel:911">911</a> o acude al hospital más cercano. No reserves en línea ni esperes respuesta.',
    careH: 'Cómo ver a un médico',
    care: [['/es/clinica-medica-cabo-san-lucas/', 'Consulta en clínica hoy', usd('clinic-consult'), 'Centro de Cabo San Lucas, de 9:00 a 23:00 todos los días. Sin cita.'],
      ['/es/medico-a-domicilio-cabo-san-lucas/', 'Médico en tu hotel o casa', usd('home-doctor'), 'Hoteles, villas y casas en Los Cabos. Confirmamos contigo el acceso y el horario.'],
      ['/es/videoconsulta-medica/', 'Videoconsulta', usd('video-consult'), 'Para dudas y síntomas leves. Nunca para emergencias; puede que necesites una revisión presencial.']],
    careNote: 'USD, impuestos incluidos. Estudios, procedimientos y medicamentos se cotizan antes de aplicarse.', book: 'Reservar consulta',
    q: 'Busca un síntoma', ph: 'Dolor de oído, fiebre, quemadura de sol…', reset: 'Borrar', priv: 'La búsqueda no sale de esta página, no se guarda ni se envía. No escribas datos personales.',
    all: 'Todos', topics: 'Temas', letters: 'Primera letra', h2: 'Síntomas y condiciones', er: '911',
    note: 'Varios temas llevan a la misma página. Los temas con 911 son emergencias: llama primero y después lee. Las páginas marcadas EN están en inglés.',
    empty: 'Sin resultados. Prueba con una palabra más corta, o llama a la clínica y te diremos a dónde acudir:',
    moreH: 'Guías para visitantes (en inglés)', resH: 'Antes de tu visita',
    res: [['/es/contacto/', 'Ubicación y cómo llegar'], ['/es/seguros-medicos-internacionales-cabo/', 'Seguros y facturas desglosadas (sujeto a verificación)'], ['/about/', 'Nuestros médicos', 1], ['/es/politica-de-reembolso/', 'Política de reembolso']],
    fine: 'Información general. No sustituye una consulta médica.', top: 'Volver a la lista', version: 'Versión de la lista de temas',
  },
};

const GUIDES = [['/guides/what-to-do-if-you-get-sick-in-cabo/', 'What to do if you get sick in Cabo'], ['/guides/urgent-care-vs-hospital-cabo/', 'Urgent care or hospital?'], ['/guides/doctor-visit-cost-cabo/', 'What a doctor visit costs'], ['/guides/medical-care-in-cabo-for-americans-and-canadians/', 'Medical care for Americans and Canadians']];

const CSS = `<style>.gz-draft{background:#fff4d6;color:#5b4300;font-weight:700;font-size:14px;padding:8px 0}.gz-top{background:#edf6fc;padding:30px 0 22px}.gz-eye{font-weight:700;color:#136267;font-size:12px;letter-spacing:.12em;text-transform:uppercase;margin:0}.gz-top h1{margin:6px 0 8px}.gz-top p.lead{margin:0;font-size:18px;max-width:640px}
.gz-sos{margin:18px 0 0;background:#fff5f1;padding:13px 16px;border-left:3px solid #bd4944;font-size:15px}.gz-sos strong,.gz-sos a{color:#942e29}
.gz-sec{padding:24px 0;border-bottom:1px solid #dce6f0}.gz-sec h2{margin:4px 0 10px}
.gz-opts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:0}.gz-opts a{display:block;border:1px solid #cddce8;border-radius:14px;padding:14px;text-decoration:none;color:#163c63;background:#fff}.gz-opts b{display:block;font-size:17px}.gz-opts strong{display:block;font-size:21px;color:#14675f;margin:3px 0}.gz-opts span{font-size:15px;color:#425c73}
.gz-q label{display:block;font-weight:700}.gz-search{display:flex;align-items:center;gap:10px;border:1px solid #91aec5;padding:6px 8px 6px 14px;border-radius:13px;margin:7px 0;background:#fff}.gz-search:focus-within{outline:2px solid #2875ad}.gz-search input{border:0;min-width:0;flex:1;font:inherit;color:inherit;padding:9px 0;background:transparent}.gz-search input:focus{outline:none}
.gz button{font:600 14px/1.2 inherit;border-radius:22px;background:#eff5fa;color:#174673;border:1px solid transparent;min-height:44px;cursor:pointer;padding:8px 14px}.gz button[aria-pressed=true]{color:#fff;background:#12365c}.gz-topics,.gz-letters{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 8px}.gz-letters{gap:4px}.gz-letters button,.gz-letters span{min-width:40px;text-align:center;border-radius:8px;padding:6px}.gz-letters button{background:#fff;border:1px solid #d4e3f0}.gz-letters span{color:#a7b6c4;border:1px dashed #e1e8ef;font-weight:600;font-size:14px;line-height:30px}.gz-small{color:#52677d;font-size:14px}
.gz-head{display:flex;justify-content:space-between;align-items:baseline;gap:12px}.gz-list{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));list-style:none;margin:10px 0 0;padding:0;gap:0 24px}.gz-list li{padding:12px 0;border-top:1px solid #dce6f0}.gz-list a{color:#163c63;font-weight:700;text-decoration:none}.gz-list a:hover{text-decoration:underline}.gz-list small{display:block;margin-top:3px;color:#52677d}.gz-list .er a{color:#942e29}.gz-911{display:inline-block;font-size:12px;font-weight:800;color:#fff;background:#bd4944;border-radius:4px;padding:1px 6px;margin-left:6px;vertical-align:2px;text-decoration:none!important}.gz-en{font-size:11px;font-weight:700;color:#52677d;border:1px solid #c9d6e2;border-radius:4px;padding:0 4px;margin-left:4px;vertical-align:2px}
.gz-info{display:grid;grid-template-columns:1fr 1fr;gap:24px}.gz-info a{display:block;padding:6px 0}.gz [hidden]{display:none!important}
@media(max-width:780px){.gz-list,.gz-opts{grid-template-columns:repeat(2,minmax(0,1fr))}.gz-info{grid-template-columns:1fr}}
@media(max-width:560px){.gz-list,.gz-opts{grid-template-columns:1fr}.gz-topics{flex-wrap:nowrap;overflow-x:auto;margin-right:-16px;padding-bottom:4px}.gz-topics button{flex:none}.gz-top{padding:18px 0 14px}.gz-top p.lead{font-size:16px}.gz-sos{font-size:14px;padding:11px 13px}.gz-sec{padding:18px 0}.gz button{padding:7px 12px}}</style>`;

// the search only filters this list in the browser: no request, storage, URL change or analytics. Each typed word must
// start a word of the topic ("ear" finds ear pain, not heart attack).
const JS = `<script>(function(){var $=function(s){return document.querySelector(s)},items=[].slice.call(document.querySelectorAll('#gz-list li')),btns=[].slice.call(document.querySelectorAll('.gz button[data-cat],.gz button[data-letter]')),input=$('#gz-q');
var norm=function(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/['\\u2019]/g,'').trim()};var cat='all',letter='';
function show(){var n=0,words=norm(input.value).split(/\\s+/);items.forEach(function(el){var m=' '+norm(el.getAttribute('data-match')).replace(/[^a-z0-9]+/g,' ')+' ';el.hidden=!(cat==='all'||el.getAttribute('data-cat')===cat)||(letter&&el.getAttribute('data-letter')!==letter)||!words.every(function(w){return m.indexOf(' '+w)>-1});if(!el.hidden)n++});
btns.forEach(function(b){var l=b.getAttribute('data-letter');b.setAttribute('aria-pressed',String(l?l===letter:!letter&&!input.value&&b.getAttribute('data-cat')===cat))});$('#gz-count').textContent=n+' / '+items.length;$('#gz-empty').hidden=n>0}
input.addEventListener('input',function(){letter='';cat='all';show()});btns.forEach(function(b){b.addEventListener('click',function(){input.value='';cat=b.getAttribute('data-cat')||'all';letter=b.getAttribute('data-letter')||'';show()})});
$('#gz-clear').addEventListener('click',function(){input.value='';letter='';cat='all';show();input.focus()});$('.gz-q').hidden=false;show()})();</script>`;

function mainHtml(L) {
  const t = T[L], other = L === 'en' ? 'es' : 'en';
  const name = (x) => x[L];
  const listed = TOPICS.filter((x) => x.listed).sort((a, b) => fold(name(a)).localeCompare(fold(name(b)), L));
  const letterOf = (x) => fold(name(x))[0].toUpperCase();
  const active = new Set(listed.map(letterOf));
  const cats = Object.keys(CATS).filter((c) => listed.some((x) => x.cat === c));
  const enTag = ' <span class="gz-en" lang="en">EN</span>';
  const li = listed.map((x) => {
    const [en, es] = DEST[x.dest], href = L === 'es' ? es || en : en, isEn = L === 'es' && !es;
    return `<li data-cat="${x.cat}" data-letter="${letterOf(x)}" data-match="${e(`${x.en} ${x.es} ${x.syn}`)}"${x.scope === 'er' ? ' class="er"' : ''}><a href="${href}"${isEn ? ' hreflang="en"' : ''}>${e(name(x))}</a>${isEn ? enTag : ''}${x.scope === 'er' ? ` <a class="gz-911" href="tel:911">${t.er}</a>` : ''}<small>${e(CATS[x.cat][L === 'en' ? 0 : 1])}</small></li>`;
  }).join('\n');
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c) => (active.has(c) ? `<button type="button" data-letter="${c}" aria-pressed="false">${c}</button>` : `<span aria-hidden="true">${c}</span>`)).join('');
  return `<main id="main" class="gz">
${MAPPING_REVIEW ? '' : `<div class="gz-draft"><div class="wrap">${t.draft}</div></div>\n`}<section class="gz-top"><div class="wrap">
<p class="gz-eye">${t.eyebrow}</p>
<h1>${t.h1}</h1>
<p class="lead">${t.lead}</p>
<p class="gz-sos" role="note">${t.sos}</p>
</div></section>
<div class="wrap">
<section class="gz-sec" id="list" aria-labelledby="gz-h">
<div class="gz-q" hidden>
<label for="gz-q">${t.q}</label>
<div class="gz-search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15l7 7"/></svg><input id="gz-q" type="search" placeholder="${t.ph}" autocomplete="off" spellcheck="false" enterkeyhint="search"><button type="button" id="gz-clear">${t.reset}</button></div>
<p class="gz-small">${t.priv}</p>
<div class="gz-topics" role="group" aria-label="${t.topics}"><button type="button" data-cat="all" aria-pressed="true">${t.all}</button>${cats.map((c) => `<button type="button" data-cat="${c}" aria-pressed="false">${e(CATS[c][L === 'en' ? 0 : 1])}</button>`).join('')}</div>
<div class="gz-letters" role="group" aria-label="${t.letters}">${letters}</div>
</div>
<div class="gz-head"><h2 id="gz-h">${t.h2}</h2><span class="gz-small" role="status" id="gz-count"></span></div>
<p class="gz-small">${t.note}</p>
<ul class="gz-list" id="gz-list">
${li}
</ul>
<p id="gz-empty" hidden>${t.empty} <a href="tel:+526242261023">+52 624 226 1023</a></p>
</section>
<section class="gz-sec" aria-labelledby="gz-c"><h2 id="gz-c">${t.careH}</h2>
<div class="gz-opts">${t.care.map((c) => `<a href="${c[0]}"><b>${c[1]}</b><strong>${c[2]} USD</strong><span>${c[3]}</span></a>`).join('')}</div>
<p class="gz-small">${t.careNote} <a href="${L === 'en' ? '/book/' : '/es/reservar/'}" data-book="">${t.book} &rarr;</a></p>
</section>
<section class="gz-sec" aria-labelledby="gz-m"><div class="gz-info">
<div><h2 id="gz-m">${t.moreH}</h2>${GUIDES.map(([u, n]) => `<a href="${u}"${L === 'es' ? ' hreflang="en"' : ''}>${n}${L === 'es' ? enTag : ''}</a>`).join('')}</div>
<div><h2>${t.resH}</h2>${t.res.map((x) => `<a href="${x[0]}"${x[2] ? ' hreflang="en"' : ''}>${x[1]}${x[2] ? enTag : ''}</a>`).join('')}</div>
</div></section>
<p class="gz-small">${t.fine} ${t.version}: ${VERSION}. <a href="#list">${t.top} &uarr;</a></p>
</div>
</main>`;
}

export function renderHub(L) {
  const t = T[L], url = SITE + PATHS[L];
  let h = readFileSync(join(root, t.shell), 'utf8');
  const crlf = h.includes('\r\n'); h = h.replace(/\r\n/g, '\n');
  for (const re of [/<main id="main"[^>]*>[\s\S]*<\/main>/, /<meta name="robots"[^>]*>/, /<title>[^<]*<\/title>/, /<link rel="canonical" href="[^"]*">/]) if (!re.test(h)) throw new Error(`${L}: shell changed (${re})`);
  h = h.replace(/<main id="main"[^>]*>[\s\S]*<\/main>/, () => mainHtml(L))
    .replace(/<meta name="robots"[^>]*>/, () => (HUB_APPROVED ? '<meta name="robots" content="index, follow, max-snippet:-1, max-video-preview:-1, max-image-preview:large"/>' : '<meta name="robots" content="noindex, follow"/>'))
    .replace(/<title>[^<]*<\/title>/, () => `<title>${e(t.title)}</title>`)
    .replace(/(<meta (?:name="(?:twitter:)?description"|property="og:description") content=")[^"]*/g, (_, a) => a + e(t.desc))
    .replace(/(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*/g, (_, a) => a + e(t.title))
    .replace(/(<link rel="canonical" href=")[^"]*/, (_, a) => a + url)
    .replace(/(<meta property="og:url" content=")[^"]*/, (_, a) => a + url)
    .replace(/<link rel="alternate" hreflang="[^"]+" href="[^"]+">\n?/g, '')
    // only the clinic entity stays; no page-specific structured data or styles from the shell
    .replace(/<script type="application\/ld\+json">\{"@context":\s*"https:\/\/schema\.org",\s*"@type":\s*"(?!\[?"?MedicalClinic)[\s\S]*?<\/script>\n?/g, '')
    .replace(/<style>[\s\S]*?<\/style>\n?/g, '')
    .replace(/ aria-current="page"/g, '') // the shell page is not this page
    .replace(/(<a class="(?:ub|mm)-lang" href=")[^"]*(" hreflang=")/g, (_, a, b) => a + PATHS[L === 'en' ? 'es' : 'en'] + b);
  h = h.replace('</head>', () => `<link rel="alternate" hreflang="en" href="${SITE}${PATHS.en}">\n<link rel="alternate" hreflang="es" href="${SITE}${PATHS.es}">\n<link rel="alternate" hreflang="x-default" href="${SITE}${PATHS.en}">\n${CSS}\n</head>`)
    .replace('</main>', () => '</main>\n' + JS);
  return crlf ? h.replace(/\n/g, '\r\n') : h;
}

// design reference for a future topic page (V31 plan §5 "Plantilla de ficha"). Placeholders only: no clinical text.
export function renderTemplate() {
  const P = (s) => `<span class="ph">[${s}]</span>`;
  const main = `<main id="main" class="gz"><div class="gz-draft"><div class="wrap">TEMPLATE, not a page. Every bracket is filled by the editor and checked by the reviewing physician.</div></div>
<section class="gz-top"><div class="wrap"><p class="gz-eye">Medical guide &middot; Cabo San Lucas</p>
<h1>${P('Natural H1 for the intent, e.g. "Ear pain or swimmer’s ear in Cabo San Lucas: what to do and where to get care"')}</h1>
<p class="lead">${P('2–3 sentences: what the problem usually means, when to get checked, where (clinic 9 AM–11 PM, hotel visit), the confirmed consultation price or "quote", one limitation, the next step')}</p>
<p class="gz-sos" role="note"><strong>Call 911 or go to a hospital if:</strong> ${P('warning signs from the reviewed sources, visible before any button')}</p></div></section>
<div class="wrap">
<section class="gz-sec"><h2>When to see a doctor</h2><p>${P('reviewed criteria; no doses, no brands, no automatic diagnosis')}</p></section>
<section class="gz-sec"><h2>What happens at the visit</h2><p>${P('exam; tests only if the doctor finds them necessary; when an in-person exam, imaging or referral is needed; limits of a video visit')}</p></section>
<section class="gz-sec"><h2>Where to get care</h2><div class="gz-opts"><a href="/walk-in-clinic-doctor-cabo-san-lucas/"><b>Clinic</b><strong>${usd('clinic-consult')} USD</strong><span>Downtown Cabo San Lucas</span></a><a href="/home-doctor/"><b>Hotel or home</b><strong>${usd('home-doctor')} USD</strong><span>Access confirmed first</span></a><a href="/video-doctor-consultation/"><b>Video, if suitable</b><strong>${usd('video-consult')} USD</strong><span>${P('say when video is not suitable')}</span></a></div>
<p class="gz-small">The booking button opens the general wizard; the topic is never sent to analytics, the checkout URL or Stripe.</p></section>
<section class="gz-sec"><h2>Travel notes</h2><p>${P('language, hotel access, paperwork, insurance subject to verification')}</p></section>
<section class="gz-sec"><h2>Related</h2><p>${P('hub, related topic, service page, emergency page')}</p></section>
<section class="gz-sec"><h2>Sources</h2><p>${P('official sources read on a date: CDC Yellow Book, MedlinePlus/NIH, WHO/PAHO, Secretaría de Salud')}</p>
<p class="gz-small">${P('Medically reviewed by <name>, cédula <number>, <month year>')} &middot; ${P('next review date')} &middot; General information; it does not replace a consultation.</p></section>
</div></main>`;
  let h = renderHub('en').replace(/\r\n/g, '\n').replace(/<main id="main"[\s\S]*<\/main>\n?<script>[\s\S]*?<\/script>/, () => main);
  return h.replace('</style>', () => '.ph{background:#fff4d6;color:#5b4300;font-style:italic}</style>');
}

export function csv() {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['version', 'id', 'title_en', 'title_es', 'synonyms', 'category', 'scope', 'status', 'dest_en', 'dest_es', 'proof', 'priority', 'mapping_review', 'source', 'next_step'];
  const rows = TOPICS.map((x) => [VERSION, x.id, x.en, x.es, x.syn, CATS[x.cat][0], x.scope, x.listed ? 'listed (page exists, mapping pending review)' : 'backlog', x.dest ? DEST[x.dest][0] : '', x.dest ? DEST[x.dest][1] || '(EN page)' : '', x.proof ? String(x.proof) : '', x.prio, MAPPING_REVIEW ? MAPPING_REVIEW.name : 'pending', 'to assign by the reviewing physician', x.listed ? 'physician confirms the mapping' : 'demand check (GSC), then write + review before any page']);
  return [head, ...rows].map((r) => r.map(q).join(',')).join('\n') + '\n';
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const bad = checkTopics();
  if (bad.length) { console.error('medguide: topics without a valid page:\n  ' + bad.join('\n  ')); process.exit(1); }
  for (const L of ['en', 'es']) {
    const out = join(root, PATHS[L].slice(1), 'index.html');
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, renderHub(L));
  }
  const n = TOPICS.filter((x) => x.listed).length;
  console.log(`medguide ${VERSION}: ${n} listed, ${TOPICS.length - n} backlog; ${HUB_APPROVED ? 'INDEXABLE' : 'noindex (not approved)'}`);
  if (process.argv.includes('--csv')) { mkdirSync(join(root, '.private/v31'), { recursive: true }); writeFileSync(join(root, '.private/v31/AZ-CATALOG-V31.csv'), '\ufeff' + csv()); console.log('csv: .private/v31/AZ-CATALOG-V31.csv'); }
  if (process.argv.includes('--template')) { mkdirSync(join(root, '.private/v31/az'), { recursive: true }); writeFileSync(join(root, '.private/v31/az/ficha-template.html'), renderTemplate()); console.log('template: .private/v31/az/ficha-template.html'); }
}
