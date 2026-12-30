// Apply the v4 site chrome (utility bar, header, footer, v4 assets, hreflang) to every live page.
// usage: node tools/chrome.mjs            (idempotent: re-running replaces the same blocks)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fixMaps } from './maps.mjs'; // V28: Maps links by intent (directions / listing / review)
import { CLARA_IC } from './clara-icon.mjs'; // V28: Clara button in the mobile bar
import { menu } from './menu.mjs'; // V28.1: mobile panel + desktop mega menu

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const vercel = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
const redirected = new Set((vercel.redirects || []).filter(r => !r.has).map(r => r.source.replace(/\/?$/, '/')));

// EN <-> ES equivalents (only pages that really exist in both languages)
export const PAIRS = {
  '/iv-therapy/': '/es/sueros-iv-cabo/',
  '/group-iv-therapy-los-cabos/': '/es/sueros-iv-para-grupos-cabo/',
  '/': '/es/',
  '/walk-in-clinic-doctor-cabo-san-lucas/': '/es/clinica-medica-cabo-san-lucas/',
  '/home-doctor/': '/es/medico-a-domicilio-cabo-san-lucas/',
  '/video-doctor-consultation/': '/es/videoconsulta-medica/',
  '/insurance-billing-cabo/': '/es/seguros-medicos-internacionales-cabo/',
  '/contact/': '/es/contacto/',
  '/book/': '/es/reservar/',
  '/refund-policy/': '/es/politica-de-reembolso/',
  '/english-speaking-doctor-san-jose-del-cabo/': '/es/medico-a-domicilio-san-jose-del-cabo/',
  '/iv-therapy-san-jose-del-cabo/': '/es/sueros-iv-san-jose-del-cabo/',
};
const ES2EN = Object.fromEntries(Object.entries(PAIRS).map(([a, b]) => [b, a]));

const WA = 'https://wa.me/5216243186477';
const MAPS = 'https://maps.app.goo.gl/6KLir6R7JC4PyAMd6';
// Logo (owner 2026-12-29: proposal A, cobalt/ink/ocean, no red). 'legacy' restores the previous CABO + red cross wordmark.
const LOGO = 'a';
const ICONS_A = '<link rel="icon" href="/assets/brand/a/cwc-symbol-small.v1.svg" type="image/svg+xml">\n<link rel="icon" href="/favicon.ico" sizes="48x48">\n<link rel="icon" href="/assets/brand/a/favicon-32.png" type="image/png" sizes="32x32">\n<link rel="apple-touch-icon" href="/assets/brand/a/apple-touch-icon-180.png">';
const ICONS_OLD = '<link rel="icon" href="/favicon.svg" type="image/svg+xml">\n<link rel="icon" href="/favicon.ico" sizes="48x48">\n<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">';
const CROSS = '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><g fill="#D32F2F"><rect x="9.5" y="2" width="5" height="20" rx="1"></rect><rect x="2" y="9.5" width="20" height="5" rx="1"></rect></g></svg>';
const I = {
  clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 100 20 10 10 0 000-20zm1 5v5.4l4 2.4-.8 1.3L11 13V7h2z"/></svg>',
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C8.1 2 5 5.1 5 9c0 5.2 7 13 7 13s7-7.8 7-13c0-3.9-3.1-7-7-7zm0 9.5a2.5 2.5 0 110-5 2.5 2.5 0 010 5z"/></svg>',
  phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.57 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.25 1z"/></svg>',
};

const T = {
  en: {
    skip: 'Skip to main content', home: 'Cabo Walk-In Clinic &mdash; Home', status: 'Clinic open daily 9 AM &ndash; 11 PM',
    addr: 'Francisco I. Madero, Downtown Cabo San Lucas', services: 'Services', doctors: 'Doctors', insurance: 'Insurance', location: 'Location',
    book: 'Book Visit', menu: 'Menu', lang: 'Espa&ntilde;ol', langCode: 'es', navLabel: 'Main',
    svc: [
      ['/walk-in-clinic-doctor-cabo-san-lucas/', 'Walk-in clinic', 'See a doctor today, downtown', '$99'],
      ['/video-doctor-consultation/', 'Video visit', 'A doctor by video, from your room', '$59'],
      ['/home-doctor/', 'Hotel doctor &amp; house calls', 'A doctor at your hotel or villa', '$189'],
      ['/iv-therapy/', 'Mobile IV therapy', 'Hotel, villa or our clinic', 'from $159'],
      ['/group-iv-therapy-los-cabos/', 'Group IV therapy', '6+ people: clinic, hotel, villa or yacht', '$119 pp'],
      ['/lab-tests/', 'Lab tests', 'Blood draws, hotel or clinic', 'Quote'],
      ['/radiology-x-ray-cabo-san-lucas/', 'X-ray', 'Licensed radiology team', 'Quote'],
      ['/nurse-care/', 'Nurse care', 'Wound care, injections, post-op', 'Quote'],
      ['/insurance-billing-cabo/', 'Insurance &amp; billing', 'US &amp; Canada, subject to verification', ''],
    ],
    links: { doctors: '/about/#team', insurance: '/insurance-billing-cabo/', location: '/contact/#location', book: '/book/' },
    foot: {
      tag: 'English-speaking doctors in downtown Cabo San Lucas. Walk-in visits, video visits and house calls.',
      visit: 'Visit', addr: 'Francisco I. Madero S/N, between Vicente Guerrero &amp; Miguel Hidalgo, Centro, 23450, Cabo San Lucas, B.C.S., Mexico',
      hours: 'Clinic: 9:00 AM &ndash; 11:00 PM daily, walk-ins welcome<br>After hours (11 PM &ndash; 9 AM): by appointment, confirmed by a doctor<br>Online requests received 24/7',
      maps: 'Get directions', care: 'Care', company: 'Clinic',
      careLinks: [['/walk-in-clinic-doctor-cabo-san-lucas/', 'Walk-in clinic'], ['/video-doctor-consultation/', 'Video visit'], ['/home-doctor/', 'Hotel doctor &amp; house calls'], ['/iv-therapy/', 'Mobile IV therapy'], ['/group-iv-therapy-los-cabos/', 'Group IV therapy'], ['/english-speaking-doctor-san-jose-del-cabo/', 'Doctor in San Jos&eacute; del Cabo'], ['/iv-therapy-san-jose-del-cabo/', 'IV in San Jos&eacute; del Cabo'], ['/lab-tests/', 'Lab tests'], ['/radiology-x-ray-cabo-san-lucas/', 'X-ray'], ['/nurse-care/', 'Nurse care'], ['/english-speaking-doctor-cabo-san-lucas/', 'English-speaking doctor'], ['/medical-concierge-cabo/', 'Concierge doctor'], ['/urgent-care-near-me-cabo-san-lucas/', 'Urgent care']],
      coLinks: [['/about/', 'About &amp; team'], ['/insurance-billing-cabo/', 'Insurance &amp; billing'], ['/hotel-concierge-medical-partnerships/', 'Hotels &amp; concierge partners'], ['/contact/', 'Contact &amp; location'], ['/book/', 'Book online'], ['/privacy-policy/', 'Privacy policy'], ['/terms-of-service/', 'Terms of service'], ['/refund-policy/', 'Refund policy'], ['/medical-disclaimer/', 'Medical disclaimer']],
      badges: ['Prices in USD, tax included', 'Licensed physicians', 'US &amp; Canada insurance, subject to verification'],
      fine: '&copy; 2026 Cabo Walk-In Clinic. This site provides general information and does not replace professional medical advice. Video visits have limits: the doctor may ask you to come in or go to a hospital. <strong>Not for emergencies &mdash; call 911.</strong>',
      legal: 'Responsable sanitaria: Dra. Rosibel N&uacute;&ntilde;ez Rojo &middot; C&eacute;dula profesional 7408277 &middot; Aviso de funcionamiento 2603045036X00153',
      wa: 'WhatsApp or call',
    },
  },
  es: {
    skip: 'Ir al contenido', home: 'Cabo Walk-In Clinic &mdash; Inicio', status: 'Cl&iacute;nica abierta todos los d&iacute;as, 9 AM &ndash; 11 PM',
    addr: 'Francisco I. Madero, Centro de Cabo San Lucas', services: 'Servicios', doctors: 'M&eacute;dicos', insurance: 'Seguros', location: 'Ubicaci&oacute;n',
    book: 'Reservar', menu: 'Men&uacute;', lang: 'English', langCode: 'en', navLabel: 'Principal',
    svc: [
      ['/es/clinica-medica-cabo-san-lucas/', 'Consulta en cl&iacute;nica', 'Sin cita, en el centro', '$99'],
      ['/es/videoconsulta-medica/', 'Videoconsulta', 'Un m&eacute;dico por video', '$59'],
      ['/es/medico-a-domicilio-cabo-san-lucas/', 'M&eacute;dico a domicilio', 'Hotel, villa o yate', '$189'],
      ['/es/sueros-iv-cabo/', 'Sueroterapia a domicilio', 'Hotel, villa o cl&iacute;nica', 'desde $159'],
      ['/es/sueros-iv-para-grupos-cabo/', 'Sueros para grupos', '6+ personas: cl&iacute;nica, hotel, villa o yate', '$119 c/u'],
      ['/lab-tests/', 'Laboratorio', 'Toma de muestras (en ingl&eacute;s)', 'Cotizaci&oacute;n'],
      ['/radiology-x-ray-cabo-san-lucas/', 'Rayos X', 'Equipo de radiolog&iacute;a (en ingl&eacute;s)', 'Cotizaci&oacute;n'],
      ['/es/seguros-medicos-internacionales-cabo/', 'Seguros internacionales', 'EE. UU. y Canad&aacute;, sujeto a verificaci&oacute;n', ''],
      ['/es/contacto/', 'Contacto y ubicaci&oacute;n', 'C&oacute;mo llegar', ''],
    ],
    links: { doctors: '/es/#equipo', insurance: '/es/seguros-medicos-internacionales-cabo/', location: '/es/contacto/#ubicacion', book: '/es/reservar/' },
    foot: {
      tag: 'M&eacute;dicos biling&uuml;es en el centro de Cabo San Lucas. Consulta en cl&iacute;nica, videoconsulta y m&eacute;dico a domicilio.',
      visit: 'Vis&iacute;tanos', addr: 'Francisco I. Madero S/N, entre Vicente Guerrero y Miguel Hidalgo, Centro, 23450, Cabo San Lucas, B.C.S., M&eacute;xico',
      hours: 'Cl&iacute;nica: 9:00 a 23:00 todos los d&iacute;as, sin cita<br>Fuera de horario (23:00 a 09:00): con cita, confirmada por un m&eacute;dico<br>Solicitudes en l&iacute;nea 24/7',
      maps: 'C&oacute;mo llegar', care: 'Atenci&oacute;n', company: 'Cl&iacute;nica',
      careLinks: [['/es/clinica-medica-cabo-san-lucas/', 'Consulta en cl&iacute;nica'], ['/es/videoconsulta-medica/', 'Videoconsulta'], ['/es/medico-a-domicilio-cabo-san-lucas/', 'M&eacute;dico a domicilio'], ['/es/sueros-iv-cabo/', 'Sueroterapia a domicilio'], ['/es/sueros-iv-para-grupos-cabo/', 'Sueros para grupos'], ['/es/medico-a-domicilio-san-jose-del-cabo/', 'M&eacute;dico en San Jos&eacute; del Cabo'], ['/es/sueros-iv-san-jose-del-cabo/', 'Sueros en San Jos&eacute; del Cabo'], ['/lab-tests/', 'Laboratorio (EN)'], ['/radiology-x-ray-cabo-san-lucas/', 'Rayos X (EN)']],
      coLinks: [['/about/', 'Equipo (EN)'], ['/es/seguros-medicos-internacionales-cabo/', 'Seguros internacionales'], ['/es/contacto/', 'Contacto y ubicaci&oacute;n'], ['/es/reservar/', 'Reservar en l&iacute;nea'], ['/privacy-policy/', 'Aviso de privacidad (EN)'], ['/es/politica-de-reembolso/', 'Pol&iacute;tica de reembolso']],
      badges: ['Precios en USD con impuestos incluidos', 'M&eacute;dicos con c&eacute;dula', 'Seguros de EE. UU. y Canad&aacute;, sujeto a verificaci&oacute;n'],
      fine: '&copy; 2026 Cabo Walk-In Clinic. Este sitio ofrece informaci&oacute;n general y no sustituye una consulta m&eacute;dica. La videoconsulta tiene l&iacute;mites: el m&eacute;dico puede pedirte acudir a la cl&iacute;nica o a un hospital. <strong>No es un servicio de emergencias &mdash; llama al 911.</strong>',
      legal: 'Responsable sanitaria: Dra. Rosibel N&uacute;&ntilde;ez Rojo &middot; C&eacute;dula profesional 7408277 &middot; Aviso de funcionamiento 2603045036X00153',
      wa: 'WhatsApp o llamada',
    },
  },
};

export function chrome(path, lang) {
  const t = T[lang];
  const other = lang === 'en' ? (PAIRS[path] || (/^\/iv-therapy\/|iv-drip|-iv-los-cabos/.test(path) ? '/es/sueros-iv-cabo/' : '/es/')) : (ES2EN[path] || '/');
  const cur = (href) => (href === path ? ' aria-current="page"' : '');
  const util = `<div class="utilbar"><div class="wrap"><span class="ub-st" data-open-status><span class="open-dot" aria-hidden="true"></span><span class="st">${t.status}</span></span><span class="ub-sep" aria-hidden="true">|</span><a class="ub-addr" href="${MAPS}" target="_blank" rel="noopener">${I.pin}${t.addr}</a><a href="tel:+526243186477">${I.phone}+52 624 318 6477</a><a class="ub-lang" href="${other}" hreflang="${t.langCode}" lang="${t.langCode}">${t.lang}</a></div></div>`;
  const mm = menu(path, lang, other, t.lang, t.langCode);
  const header = `<header class="top"><div class="wrap">
${LOGO === 'a' ? `<a class="brand cwc-logo cwc-logo-a" href="${lang === 'es' ? '/es/' : '/'}" aria-label="${t.home}" style="display:flex;align-items:center"><picture><source media="(max-width:479px)" srcset="/assets/brand/a/cwc-logo-compact.v1.svg"><img src="/assets/brand/a/cwc-logo-horizontal.v1.svg" alt="Cabo Walk-In Clinic" width="184" height="36" style="display:block;height:36px;width:auto;max-width:100%"></picture></a>` : `<a class="brand cwc-logo" href="${lang === 'es' ? '/es/' : '/'}" aria-label="${t.home}"><span>CABO</span><span class="cwc-logo-cross" aria-hidden="true">${CROSS}</span><span>WALK-IN CLINIC</span></a>`}
${mm.nav}<div class="hdr-actions">${path === '/' || path === '/es/' ? `<a class="hdr-lang" href="${other}" hreflang="${t.langCode}" lang="${t.langCode}" aria-label="${t.lang}">${t.langCode.toUpperCase()}</a>` : ''}${mm.clara}<a class="btn hdr-book" href="${t.links.book}" data-book="">${t.book}</a><button class="nav-toggle" type="button" aria-label="${t.menu}" aria-expanded="false" aria-controls="mm"><span class="nt-bars" aria-hidden="true"></span><span class="nt-label">${t.menu}</span></button></div>
</div>${mm.panel}</header>`;
  const f = t.foot;
  const col = (h, links) => `<div><h2 class="ft-h">${h}</h2><p>${links.map(([u, n]) => `<a href="${u}">${n}</a>`).join('<br>')}</p></div>`;
  const footer = `<footer class="site"><div class="wrap">
<div class="cols">
<div><p class="ft-brand">CABO <span style="color:#e57373">+</span> WALK-IN CLINIC</p><p>${f.tag}</p><div class="ft-badges">${f.badges.map(b => `<span>${b}</span>`).join('')}</div></div>
<div><h2 class="ft-h">${f.visit}</h2><p>${f.addr}<br><a href="${MAPS}" target="_blank" rel="noopener">${f.maps}</a></p><p>${f.hours}</p><p>${f.wa}: <a href="${WA}" target="_blank" rel="noopener">+52 624 318 6477</a><br>${lang === 'es' ? 'Emergencias y quejas' : 'Emergencies and complaints'}: <a href="tel:+526242261023">+52 624 226 1023</a></p></div>
${col(f.care, f.careLinks)}
${col(f.company, f.coLinks)}
</div>
<p class="cwc-legal" style="font-size:13px;opacity:.85;margin:22px 0 0;line-height:1.6">${f.legal}</p><div class="fine">${f.fine}</div>
</div></footer>`;
  return { util, header, footer, other };
}

// CSS bundle: base + booking + v3 + v4 + v5, content-hashed so the immutable /assets/ cache is safe.
import { createHash } from 'node:crypto';
const CSS_PARTS = ['assets/shared/aa9c50901312.css', 'assets/book/book.v11.css', 'assets/shared/site.v3.css', 'assets/shared/site.v4.css', 'assets/shared/site.v5.css', 'assets/shared/site.v6.css', 'assets/shared/site.v7.css', 'assets/shared/site.v8.css'];
const CSS_SRC = CSS_PARTS.map(p => `/* ${p} */\n` + readFileSync(join(root, p), 'utf8')).join('\n');
const BUNDLE = `cwc.${createHash('sha1').update(CSS_SRC).digest('hex').slice(0, 10)}.css`;
writeFileSync(join(root, 'assets/shared', BUNDLE), CSS_SRC);

const HEAD_ADD ='<link rel="preload" href="/assets/fonts/source-serif-4-600-latin.woff2" as="font" type="font/woff2" crossorigin>\n<link rel="stylesheet" href="/assets/shared/site.v4.css">';

export function applyChrome(html, path) {
  const lang = path.startsWith('/es/') ? 'es' : 'en';
  const c = chrome(path, lang);
  let h = html;
  // remove an earlier utility bar, then replace header + footer
  h = h.replace(/<div class="utilbar">[\s\S]*?<\/div><\/div>(?=<header class="top">)/, '');
  if (!/<header class="top">[\s\S]*?<\/header>/.test(h)) throw new Error('no header ' + path);
  h = h.replace(/<header class="top">[\s\S]*?<\/header>/, c.util + c.header);
  if (!/<footer class="site">[\s\S]*?<\/footer>/.test(h)) throw new Error('no footer ' + path);
  h = h.replace(/<footer class="site">[\s\S]*?<\/footer>/, c.footer);
  h = h.replace(/<a class="skip-link" href="#main">[^<]*<\/a>/, `<a class="skip-link" href="#main">${T[lang].skip}</a>`);
  // assets: one render-blocking stylesheet (content-hashed bundle of base + booking + v3 + v4 layers)
  const CSS_RE = /<link rel="stylesheet" href="\/assets\/(?:shared\/aa9c50901312\.css|book\/book\.v11\.css|shared\/site\.v3\.css|shared\/site\.v4\.css|shared\/cwc\.[0-9a-f]{10}\.css)">\n?/g;
  if (CSS_RE.test(h)) {
    let first = true;
    h = h.replace(CSS_RE, () => (first ? (first = false, `<link rel="stylesheet" href="/assets/shared/${BUNDLE}">\n`) : ''));
  } else h = h.replace('</head>', `<link rel="stylesheet" href="/assets/shared/${BUNDLE}">\n</head>`);
  if (!h.includes('source-serif-4-600-latin.woff2" as="font"')) h = h.replace(`<link rel="stylesheet" href="/assets/shared/${BUNDLE}">`, `${HEAD_ADD.split('\n')[0]}\n<link rel="stylesheet" href="/assets/shared/${BUNDLE}">`);
  h = h.replace(/\n\n+(<link rel="stylesheet" href="\/assets\/shared\/cwc)/, '\n$1');
  h = LOGO === 'a' ? h.replace(ICONS_OLD, () => ICONS_A) : h.replace(ICONS_A, () => ICONS_OLD);
  h = h.replace(/\/assets\/shared\/site\.v[2-5]\.js/g, '/assets/shared/site.v6.js').replace(/\/assets\/book\/book\.v(1[0-9]|20)\.js/g, '/assets/book/book.v21.js');
  // one clinic entity (V19): the structured data says the same phone and address as the page; one share image, without prices
  h = h.replace(/("telephone":\s*")\+5216243186477"/g, (_, a) => a + '+526243186477"').replace(/href="tel:\+5216243186477"/g, 'href="tel:+526243186477"')
    .replace(/("streetAddress":\s*")Francisco I\. Madero, Centro"/g, (_, a) => a + 'Francisco I. Madero S/N, Centro"')
    .replace(/\/images\/og-cabo\.jpg/g, '/images/og-cabo-v2.jpg');
  // hreflang for real pairs only
  h = h.replace(/<link rel="alternate" hreflang="[^"]+" href="[^"]+">\n?/g, '');
  const en = lang === 'en' ? path : ES2EN[path], es = lang === 'es' ? path : PAIRS[path];
  if (en && es && existsSync(join(root, es, 'index.html'))) {
    const base = 'https://www.cabowalkinclinic.com';
    const alt = `<link rel="alternate" hreflang="en" href="${base}${en}">\n<link rel="alternate" hreflang="es" href="${base}${es}">\n<link rel="alternate" hreflang="x-default" href="${base}${en}">\n`;
    h = h.replace(/(<link rel="canonical"[^>]*>)\n?/, (_, l) => `${l}\n${alt}`);
  }
  if (lang === 'es') h = h.replace(/<html lang="[^"]*"/, '<html lang="es"');
  // mobile action bar (V28, owner V6): Book + Call + Clara + WhatsApp (idempotent); directions and hours live in Clara
  h = h.replace(/<div class="stickybar">([\s\S]*?)<\/div>(?=\s*<script)/, (m, inner) => {
    inner = inner.replace(/<a class="sb-ic[\s\S]*?<\/a>|<button class="sb-ic[\s\S]*?<\/button>/g, '');
    const call = `<a class="sb-ic" href="tel:+526243186477" aria-label="${lang === 'es' ? 'Llamar a la clínica' : 'Call the clinic'}">${I.phone}</a>`;
    const wa = /wa\.me/.test(inner) ? '' : `<a class="sb-ic sb-wa" href="${WA}?text=${encodeURIComponent(lang === 'es' ? 'Hola, tengo una pregunta para Cabo Walk-In Clinic.' : 'Hi! I have a question for Cabo Walk-In Clinic.')}" target="_blank" rel="noopener" aria-label="WhatsApp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.05 0A11.9 11.9 0 001.74 17.84L.06 24l6.3-1.65A11.9 11.9 0 1012.05 0zm0 21.8a9.9 9.9 0 01-5.04-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.9 9.9 0 1118.27-5.27 9.9 9.9 0 01-9.89 9.9z"/></svg></a>`;
    const dir = `<button class="sb-ic sb-clara" type="button" data-clara aria-label="${lang === 'es' ? 'Clara, ayuda para reservar' : 'Clara, booking help'}">${CLARA_IC}<i aria-hidden="true"></i></button>`;
    return `<div class="stickybar">${inner}${call}${dir}${wa}</div>`;
  });
  return h;
}

// CLI
if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const { readdirSync } = await import('node:fs');
  const walk = (dir, rel = '') => readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    if (!e.isDirectory() || /^(\.|node_modules|tools|docs|_drafts|assets|api|images|wp-|customer-cabinet)/.test(e.name)) return [];
    const r = rel + '/' + e.name;
    return [...(existsSync(join(dir, e.name, 'index.html')) ? [r + '/'] : []), ...walk(join(dir, e.name), r)];
  });
  const pages = ['/', ...walk(root)].filter(p => !redirected.has(p));
  let n = 0;
  for (const p of pages) {
    const f = join(root, p, 'index.html');
    const src = readFileSync(f, 'utf8').replace(/\r\n/g, '\n'); // CRLF checkouts made every run add blank lines to <head>
    if (/noindex/.test(src) && p !== '/thanks/') continue;
    writeFileSync(f, fixMaps(applyChrome(src, p)).replace(/^[\s\S]*?<\/head>/, (head) => head.replace(/\n{2,}/g, '\n'))); n++;
  }
  console.log('chrome applied to', n, 'pages');
}
