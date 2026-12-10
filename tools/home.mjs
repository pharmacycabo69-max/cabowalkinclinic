// V22: first screen of the home (EN and ES): one question, five ways to get care. Prices and booking keys come from
// api/_catalog.json, the same file the wizard and the checkout read. The rest of both pages is hand-written.
// usage: node tools/home.mjs   (then chrome.mjs, sitemap.mjs, test.mjs)
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { reviews } from './reviews.mjs';
const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const S = JSON.parse(readFileSync(join(root, 'api/_catalog.json'), 'utf8')).services;
const usd = (k) => `$${S[k].price} USD`;
const ivFrom = `$${Math.min(...Object.keys(S).filter((k) => /^iv-/.test(k) && k !== 'iv-group' && S[k].payment === 'deposit').map((k) => S[k].price))} USD`;
for (const k of ['lab', 'xray']) if (S[k].payment !== 'quote') throw new Error(k + ' is no longer a quote');
const MAPS = 'https://www.google.com/maps/dir/?api=1&amp;destination=Cabo+Walk-In+Clinic&amp;destination_place_id=ChIJJxfywoZLr4YR04qw_ptwW-A';
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;
const IC = {
  hotel: svg('<path d="M3 11.6 12 4l9 7.6"/><path d="M5.4 9.8V20h13.2V9.8"/><path class="r" d="M12 11.4v5.6M9.2 14.2h5.6"/>'),
  clinic: svg('<path d="M3.5 20V9.5H8V4h8v5.5h4.5V20z"/><path d="M10 20v-4.4h4V20"/><path class="r" d="M12 6.4v4.8M9.6 8.8h4.8"/>'),
  iv: svg('<path d="M12 1.6v1.9M8 3.5h8A1.5 1.5 0 0 1 17.5 5v8.2a3.6 3.6 0 0 1-3.6 3.6h-3.8a3.6 3.6 0 0 1-3.6-3.6V5A1.5 1.5 0 0 1 8 3.5zM12 16.8v5.4"/><path class="f" d="M7.4 9.6h9.2v3.6a2.7 2.7 0 0 1-2.7 2.7h-3.8a2.7 2.7 0 0 1-2.7-2.7z"/>'),
  xray: svg('<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 6v12M12 8.6c-1.6-1.3-3.2-1.3-4.6-.1M12 8.6c1.6-1.3 3.2-1.3 4.6-.1M12 12c-1.8-1.3-3.6-1.3-5.2 0M12 12c1.8-1.3 3.6-1.3 5.2 0M12 15.4c-1.5-1-3-.9-4.2.2M12 15.4c1.5-1 3-.9 4.2.2"/>'),
  lab: svg('<path d="M8.4 3h7.2M9.6 3v14.6a2.4 2.4 0 0 0 4.8 0V3"/><path class="rf" d="M10.4 11h3.2v6.5a1.6 1.6 0 0 1-3.2 0z"/>'),
  pin: svg('<path class="s" d="M12 2C8.1 2 5 5.1 5 9c0 5.2 7 13 7 13s7-7.8 7-13c0-3.9-3.1-7-7-7zm0 9.5a2.5 2.5 0 110-5 2.5 2.5 0 010 5z"/>'),
  go: svg('<path d="m9 5 7 7-7 7"/>'),
};
const T = {
  en: {
    book: '/book/', h1: 'English-speaking walk-in clinic in Cabo San Lucas', q: 'How can we help you today?',
    hotel: 'Book a doctor at my hotel or home', clinic: 'Book a clinic visit', dir: 'Get directions', open: 'Open daily 9 AM &ndash; 11 PM',
    iv: 'View IV drips &amp; prices', from: 'From', ivUrl: '/iv-therapy/#iv-menu', xray: 'Get an <span style="white-space:nowrap">X-ray</span> quote', lab: 'Get a lab test quote',
    more: 'More ways to reach us', video: ['/video-doctor-consultation/', 'Prefer a video visit?'], wa: ['Hi! I have a question for Cabo Walk-In Clinic.', 'WhatsApp us'],
    team: ['/about/#team', 'Meet our team'], alt: 'Dr. Kevin Gonz&aacute;lez Adame, physician at Cabo Walk-In Clinic', role: 'Physician &middot; Speaks English and Spanish', lic: 'License (c&eacute;dula) 14796516',
    visit: 'Visit us downtown', addr: 'Francisco I. Madero S/N, between Vicente Guerrero &amp; Miguel Hidalgo, Centro', hours: 'No appointment needed. After hours by appointment, confirmed by a doctor.',
    call: 'Call', rating: '46 Google reviews', learn: (l) => `Our ${l('/walk-in-clinic-doctor-cabo-san-lucas/', 'walk-in clinic')} is in downtown Cabo San Lucas. We also visit hotels, villas and homes across Los Cabos: ${l('/home-doctor/', 'hotel doctor and house calls')}, ${l('/iv-therapy/', 'mobile IV therapy')}.`,
  },
  es: {
    book: '/es/reservar/', h1: 'Clínica médica en Cabo San Lucas, sin cita', q: '¿Cómo te ayudamos hoy?',
    hotel: 'Reservar médico en mi hotel o casa', clinic: 'Reservar en la clínica', dir: 'Cómo llegar', open: 'Todos los días, 9 AM &ndash; 11 PM',
    iv: 'Ver sueros IV y precios', from: 'Desde', ivUrl: '/es/sueros-iv-cabo/#iv-menu', xray: 'Cotizar rayos&nbsp;X', lab: 'Cotizar laboratorio',
    more: 'Otras formas de atención', video: ['/es/videoconsulta-medica/', '¿Prefieres videoconsulta?'], wa: ['Hola, tengo una pregunta para Cabo Walk-In Clinic.', 'WhatsApp'],
    team: ['/es/#equipo', 'Conoce al equipo'], alt: 'Dr. Kevin González Adame, médico de Cabo Walk-In Clinic', role: 'Médico &middot; Español e inglés', lic: 'Cédula 14796516',
    visit: 'Visítanos en el centro', addr: 'Francisco I. Madero S/N, entre Vicente Guerrero y Miguel Hidalgo, Centro', hours: 'Sin cita. Fuera de horario, con cita confirmada por un médico.',
    call: 'Llamar', rating: '46 reseñas en Google', learn: (l) => `Nuestra ${l('/es/clinica-medica-cabo-san-lucas/', 'clínica sin cita')} está en el centro de Cabo San Lucas. También vamos a casas, hoteles y villas en Los Cabos: ${l('/es/medico-a-domicilio-cabo-san-lucas/', 'médico a domicilio')} y ${l('/es/sueros-iv-cabo/', 'sueros IV a domicilio')}.`,
  },
};
// Descriptions: where the clinic is, and where its doctors go.
const P = (k) => `$${S[k].price}`;
const DESC = { en: `English-speaking walk-in clinic in downtown Cabo San Lucas. No appointment, 9 AM to 11 PM daily. Visits ${P('clinic-consult')}; doctor house calls in Los Cabos ${P('home-doctor')}.`, es: `Clínica médica sin cita en el centro de Cabo San Lucas, de 9 AM a 11 PM todos los días. Consulta ${P('clinic-consult')} USD; médico a domicilio en Los Cabos ${P('home-doctor')}.` };
const RED = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="#D32F2F"><rect x="9.5" y="2" width="5" height="20" rx="1"/><rect x="2" y="9.5" width="20" height="5" rx="1"/></g></svg>';
export const hero = (lang) => { const t = T[lang], a = ([u, n], c = '') => `<a${c} href="${u}">${n}</a>`;
  const row = (cls, href, key, ic, name, price) => `<a class="hs-row${cls}" href="${href}"${key ? ` data-book="${key}"` : ''}><span class="hs-i">${IC[ic]}</span><span class="hs-n"><b>${name}</b><small>${price}</small></span><span class="hs-go">${IC.go}</span></a>`;
  const wa = `https://wa.me/5216242261023?text=${encodeURIComponent(t.wa[0])}`;
  return `<section class="hs" aria-labelledby="h1" ontouchstart=""><div class="wrap">
<div class="hs-main"><h1 id="h1">${t.h1}</h1><p class="hs-q" id="hs-q">${t.q}</p>
<nav class="hs-list" aria-labelledby="hs-q">
${row('', `${t.book}?service=home-doctor`, 'home-doctor', 'hotel', t.hotel, usd('home-doctor'))}
<div class="hs-clinic">${row('', `${t.book}?service=clinic-consult`, 'clinic-consult', 'clinic', t.clinic, usd('clinic-consult'))}
<div class="hs-dir"><a href="${MAPS}" target="_blank" rel="noopener">${IC.pin}<span>${t.dir}</span></a><span class="hs-open" data-open-status><span class="open-dot" aria-hidden="true"></span><span class="st">${t.open}</span></span></div></div>
${row(' hs-iv', t.ivUrl, '', 'iv', t.iv, `${t.from} ${ivFrom}`)}
<div class="hs-two"><a class="hs-q2" href="${t.book}?service=xray" data-book="xray"><span>${IC.xray}</span><b>${t.xray}</b></a><a class="hs-q2" href="${t.book}?service=lab" data-book="lab"><span>${IC.lab}</span><b>${t.lab}</b></a></div>
</nav>
<p class="hs-more">${`<a href="${t.video[0]}">${t.video[1]} <b>$${S['video-consult'].price}</b></a>`}<a href="${wa}" target="_blank" rel="noopener">${t.wa[1]}</a></p></div>
<div class="hs-side" id="location"><div class="hs-doc"><img src="/images/dr-kevin-adame-portrait.jpg" alt="${t.alt}" width="600" height="800" loading="lazy" decoding="async"><div><b>Dr. Kevin Gonz&aacute;lez Adame</b><span>${t.role}</span><span>${t.lic}</span>${a(t.team, ' class="hs-team"')}</div></div>
<div class="hs-loc"><h2>${t.visit}</h2><p>${t.addr}</p><p class="hs-hrs"><b>${t.open}</b></p><p class="hs-fine">${t.hours}</p><p class="hs-acts"><a href="${MAPS}" target="_blank" rel="noopener">${t.dir}</a><a href="tel:+526242261023">${t.call} +52 624 226 1023</a><a href="https://maps.app.goo.gl/6KLir6R7JC4PyAMd6" target="_blank" rel="noopener"><b>4.8 &#9733;</b> ${t.rating}</a></p></div>
<p class="hs-learn">${t.learn((u, n) => a([u, n]))}</p></div>
</div></section>`; };
// Styles live only on the two home pages, so nothing else on the site changes.
const CSS = `<style id="hs-css">
.hs{background:var(--paper);border-bottom:1px solid var(--line);padding:30px 0 40px}
.hs .wrap{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,.8fr);gap:48px;align-items:start}
.hs h1{font:600 16px/1.3 var(--sans);letter-spacing:0;color:#33424f;margin:0 0 6px}
.hs-q{font:600 clamp(26px,7.1vw,42px)/1.12 var(--serif);letter-spacing:-.012em;color:var(--navy);margin:0 0 16px}
.hs-list{display:grid;gap:10px}
.hs a{-webkit-tap-highlight-color:transparent}
.hs a:focus-visible{outline:3px solid #b5813f;outline-offset:3px}
.hs-row{display:grid;grid-template-columns:54px minmax(0,1fr) 22px;gap:14px;align-items:center;min-height:86px;box-sizing:border-box;padding:12px 14px;border-radius:18px;background:var(--navy);color:#fff;text-decoration:none;transition:background .15s,transform .15s}
.hs-row:active,.hs-q2:active{transform:scale(.985)}
@media(prefers-reduced-motion:reduce){.hs-row:active,.hs-q2:active{transform:none}}
.hs-row:hover{background:var(--navy2)}.hs-row:active{background:var(--navy3)}
.hs-i{width:54px;height:54px;border-radius:14px;background:#fff;display:grid;place-items:center}
.hs svg{fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.hs-i svg{width:40px;height:40px;color:var(--navy)}
.hs svg .r{stroke:#c9202a;stroke-width:2.4}.hs svg .f{fill:#bcd6ea;stroke:none}.hs svg .rf{fill:#c9202a;stroke:none}.hs svg .s{fill:currentColor;stroke:none}
.hs-n b{display:block;font:700 19px/1.22 var(--sans)}
.hs-n small{display:block;font:500 16.5px/1.3 var(--sans);margin-top:3px;color:#e6edf4}
.hs-go svg{width:22px;height:22px;display:block;opacity:.85;stroke-width:2.2}
.hs-clinic{background:var(--navy);border-radius:18px}
.hs-dir{display:flex;align-items:center;justify-content:space-between;gap:6px 14px;flex-wrap:wrap;border-top:1px solid rgba(255,255,255,.22);margin:5px 14px 0;padding:3px 0}
.hs-dir a{display:inline-flex;align-items:center;gap:8px;min-height:50px;color:#fff;font:600 16px/1.2 var(--sans);text-decoration:underline;text-underline-offset:4px}
.hs-dir svg{width:20px;height:20px;flex:none}
.hs-open{font:500 14px/1.3 var(--sans);color:#e6edf4;white-space:nowrap}
.hs-iv{background:#1c5f9b}.hs-iv:hover{background:#185487}.hs-iv:active{background:#134672}
.hs-iv .hs-n small{color:#fff}.hs-iv .hs-go svg{opacity:1}
.hs-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.hs-q2{display:flex;align-items:center;gap:10px;min-height:66px;box-sizing:border-box;padding:8px 12px;border-radius:16px;background:#fff;border:1.5px solid var(--navy);color:var(--navy);text-decoration:none}
.hs-q2:hover{background:#f2f5f9}.hs-q2:active{background:#e4eef6}
.hs-q2 svg{width:32px;height:32px;display:block;flex:none}
.hs-q2 b{font:700 16px/1.25 var(--sans)}
.hs-more{display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 18px;margin:8px 0 0}
.hs-more a{display:inline-flex;align-items:center;gap:6px;min-height:48px;color:var(--navy);font:600 16px/1.3 var(--sans);text-decoration:underline;text-underline-offset:4px}
.hs-side{display:grid;gap:16px;scroll-margin-top:84px}
.hs-doc{display:grid;grid-template-columns:150px 1fr;background:#fff;border:1px solid var(--line);border-radius:18px;overflow:hidden;box-shadow:var(--shadow)}
.hs-doc img{display:block;width:100%;height:100%;min-height:176px;object-fit:cover;object-position:center 15%}
.hs-doc>div{padding:14px 16px;display:flex;flex-direction:column;justify-content:center;gap:4px;font-size:15px;line-height:1.4;color:#33424f}
.hs-doc b{font-size:17.5px;line-height:1.25;color:var(--navy)}
.hs-team,.hs-acts a{display:inline-flex;align-items:center;min-height:44px;color:var(--navy);font-weight:700;text-decoration:underline;text-underline-offset:4px}
.hs-loc{font-size:16px;line-height:1.5;color:#33424f}
.hs-loc h2{font-size:24px;margin:0 0 6px}
.hs-loc p{margin:0 0 6px}
.hs-hrs b{color:var(--navy)}
.hs-fine{font-size:14.5px}
.hs-acts{display:flex;flex-wrap:wrap;gap:0 20px}.hs-acts b{margin-right:5px}
.hs-learn{font-size:14.5px;line-height:1.6;color:#4a5a6a;margin:0}
.hs-learn a{color:var(--navy);display:inline-block;padding:3px 0}
.hm-a{display:block}.board .row .n a{color:var(--navy);text-decoration:underline;text-underline-offset:3px}
.hm-h{border:1px solid var(--line);border-radius:16px;background:#fff;padding:4px 18px;margin-top:18px;scroll-margin-top:84px}
.hm-h summary{cursor:pointer;font-weight:700;color:var(--navy);padding:14px 0;font-size:16.5px}
.home4 .htl{margin-top:0}
@media(max-width:700px){.home4 .board{padding:4px 18px}.home4 .board .dots{display:none}.home4 .board .row{justify-content:space-between}.home4 .board .row .n{flex:1 1 auto}.home4 .board .row .v{font-size:18px;white-space:normal;text-align:right;max-width:38%}.home4 section.sec{padding:40px 0}}
.hdr-lang{display:none}
.skip-link:not(:focus){box-shadow:none}
@media(min-width:901px){.hs-q2 b{font-size:17px}.hs-n b{font-size:21px}.hs-side{padding-top:27px}.hs-doc{grid-template-columns:170px 1fr}.hs-doc img{min-height:210px}}
@media(max-width:900px){
 .hs{padding:12px 0 30px}.hs .wrap{grid-template-columns:1fr;gap:20px}
 .hs h1{font-size:min(15px,3.95vw);margin:0 0 2px}.hs-q{margin:0 0 12px}
}
@media(max-width:860px){
 body:has(.hs) .utilbar,body:has(.hs) .stickybar,body:has(.hs) .cwc-wa{display:none!important}
 body:has(.hs){padding-bottom:0!important}
 body:has(.hs) header.top .wrap{min-height:56px}
 body:has(.hs) header.top .cwc-logo span:not(.cwc-logo-cross){font-size:min(17px,4.45vw)!important}
 body:has(.hs) .hdr-lang{display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;font:700 15px/1 var(--sans);color:var(--navy);text-decoration:none}
}
@media(max-width:389px){.hs-dir{gap:6px}.hs-dir a{font-size:15.5px;gap:6px}.hs-open{font-size:13px}.hs-open .open-dot{margin-right:5px}}
@media(max-width:352px){.hs-open{display:none}}
@media(max-width:340px){.hs-row{grid-template-columns:44px minmax(0,1fr) 18px;gap:10px}.hs-i{width:44px;height:44px}.hs-q2{flex-direction:column;align-items:flex-start}}
</style>`;
if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) for (const [lang, f] of [['en', 'index.html'], ['es', 'es/index.html']]) {
  let h = readFileSync(join(root, f), 'utf8').replace(/\r\n/g, '\n');
  const re = /<section class="hs" aria-labelledby="h1"[^>]*>[\s\S]*?<\/section>/; if (!re.test(h)) throw new Error('no first block ' + f);
  h = h.replace(re, () => hero(lang)).replace(/<style id="hs-css">[\s\S]*?<\/style>\n?/, '').replace('</head>', () => CSS + '\n</head>').replace(/<link rel="preload" as="image" href="\/images\/dr-kevin-adame-portrait\.jpg"[^>]*>\n?/, '');
  const rv = /<section id="reviews"[\s\S]*?<\/section>/; if (!rv.test(h)) throw new Error('no reviews block ' + f);
  h = h.replace(rv, () => reviews(lang, ['rachael', 'estefany', 'sandy', 'valeria', 'guille'])).replace(/(<meta (?:name="description"|property="og:description"|name="twitter:description") content=")[^"]*/g, (_, x) => x + DESC[lang]);
  writeFileSync(join(root, f), h); console.log('home:', f);
}
