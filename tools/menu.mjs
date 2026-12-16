// V28.1 (owner, 2026-12-14): navigation panel. One HTML panel (#mm) serves as the mobile menu (full-height sheet under the
// header, its own scroll) and the desktop mega menu (opened by "Services"). Every link is a plain <a href> (crawlable).
// The four main services open the booking modal directly (data-book); prices come from api/_catalog.json.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CLARA_IC } from './clara-icon.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const CAT = JSON.parse(readFileSync(join(root, 'api/_catalog.json'), 'utf8')).services;
const usd = (k) => '$' + CAT[k].price;
const IVMIN = Math.min(...Object.entries(CAT).filter(([k, s]) => /^iv-/.test(k) && s.payment === 'deposit' && typeof s.price === 'number').map(([, s]) => s.price));

const ic = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
export const MI = {
  hotel: ic('<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/><path d="M12 11v6M9 14h6"/>'),
  clinic: ic('<rect x="4" y="7" width="16" height="13" rx="1.5"/><path d="M9 7V4h6v3M12 10.5v5M9.5 13h5"/>'),
  iv: ic('<path d="M9 3h6v9a3 3 0 0 1-6 0z"/><path d="M12 15v6M10 6h4"/>'),
  video: ic('<rect x="3" y="6" width="12.5" height="12" rx="2.2"/><path d="m15.5 10.5 5.5-3.2v9.4l-5.5-3.2"/>'),
  find: ic('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>'),
  team: ic('<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>'),
  ins: ic('<path d="M12 3 5 6v5.5c0 4.4 3 7.9 7 9.5 4-1.6 7-5.1 7-9.5V6z"/><path d="m9 12 2 2 4-4"/>'),
  star: ic('<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z"/>'),
  pin: ic('<path d="M12 21s7-6.6 7-12a7 7 0 0 0-14 0c0 5.4 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>'),
  phone: ic('<path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/>'),
  care: ic('<path d="M12 21s-7-4.4-7-10.2A4.3 4.3 0 0 1 12 8a4.3 4.3 0 0 1 7 2.8C19 16.6 12 21 12 21z"/><path d="M12 11.5v4M10 13.5h4"/>'),
  cal: ic('<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  go: ic('<path d="m9 6 6 6-6 6"/>'),
};

const D = {
  en: {
    label: 'Main', services: 'Services', close: 'Close menu', status: 'Clinic open daily 9 AM &ndash; 11 PM', book: 'Book Now', clara: 'Ask Clara', claraS: 'Digital booking guide',
    main: [['home-doctor', 'hotel', 'Doctor at your hotel', '/book/?service=home-doctor'], ['clinic-consult', 'clinic', 'Clinic visit', '/book/?service=clinic-consult'], ['@iv', 'iv', 'IV therapy', '/iv-therapy/'], ['video-consult', 'video', 'Video doctor', '/book/?service=video-consult']],
    from: 'from', find: ['Find my hotel or villa', 'Hotels, villas and condos in Los Cabos'], findHref: '/home-doctor/#find',
    groups: [
      ['Doctor visits', [['/walk-in-clinic-doctor-cabo-san-lucas/', 'Walk-in clinic', usd('clinic-consult')], ['/home-doctor/', 'Hotel doctor &amp; house calls', usd('home-doctor')], ['/video-doctor-consultation/', 'Video visit', usd('video-consult')], ['/english-speaking-doctor-cabo-san-lucas/', 'English-speaking doctor'], ['/english-speaking-doctor-san-jose-del-cabo/', 'Doctor in San Jos&eacute; del Cabo'], ['/after-hours-weekend-doctor-cabo/', 'After hours &amp; weekends'], ['/medical-concierge-cabo/', 'Hotel &amp; villa guest guide'], ['/tourist-medical-clinic-cabo-san-lucas/', 'Tourist medical clinic']]],
      ['IV therapy', [['/iv-therapy/', 'Mobile IV therapy', 'from $' + IVMIN], ['/group-iv-therapy-los-cabos/', 'Group IV therapy', '$' + 119 + ' pp'], ['/iv-therapy/hydration/', 'Hydration IV'], ['/hangover-iv-drip-cabo-san-lucas/', 'Hangover recovery IV'], ['/jet-lag-post-flight-iv-los-cabos/', 'Post-flight IV'], ['/immune-boost-iv-drip-los-cabos/', 'Immune support IV'], ['/iv-therapy/glow/', 'Glow IV'], ['/iv-therapy/athletic-recovery/', 'Athletic recovery IV'], ['/iv-therapy/total-wellness/', 'Total Wellness IV'], ['/iv-therapy/nad-plus/', 'NAD+ IV'], ['/iv-therapy-san-jose-del-cabo/', 'IV in San Jos&eacute; del Cabo']]],
      ['Tests &amp; nursing', [['/lab-tests/', 'Lab tests', 'Quote'], ['/radiology-x-ray-cabo-san-lucas/', 'X-ray', 'Quote'], ['/nurse-care/', 'Nurse care', 'Quote'], ['/post-op-nursing-care-cabo/', 'Post-op nursing'], ['/geriatric-care/', 'Senior care'], ['/ambulance-medical-transport-cabo/', 'Ambulance coordination']]],
      ['Common reasons to visit', [['/urgent-care-near-me-cabo-san-lucas/', 'Urgent care'], ['/fever-treatment-cabo-san-lucas/', 'Fever'], ['/food-poisoning-doctor-cabo/', 'Food poisoning'], ['/sinus-infection-treatment-cabo/', 'Sinus infection'], ['/uti-treatment-cabo-san-lucas/', 'Urinary infection'], ['/sunburn-heat-exhaustion-treatment-cabo/', 'Sunburn &amp; heat'], ['/doctor-near-cabo-san-lucas-cruise-port/', 'Near the cruise port'], ['/doctor-near-los-cabos-airport-sjd/', 'Near SJD airport'], ['/emergency-care-cabo/', 'Emergencies: call 911']]],
    ],
    quick: [['team', 'Doctors', '/about/#team'], ['care', 'Care Coordination', '/medical-concierge-cabo/#hospital'], ['ins', 'Insurance', '/insurance-billing-cabo/'], ['star', 'Reviews', '/#reviews'], ['pin', 'Location', '/contact/#location']],
    more: [['/hotel-concierge-medical-partnerships/', 'Hotels &amp; concierge partners'], ['/refund-policy/', 'Refund policy'], ['/contact/', 'Contact']],
  },
  es: {
    label: 'Principal', services: 'Servicios', close: 'Cerrar men&uacute;', status: 'Cl&iacute;nica abierta todos los d&iacute;as, 9 AM &ndash; 11 PM', book: 'Reservar', clara: 'Pregunta a Clara', claraS: 'Gu&iacute;a digital de reservas',
    main: [['home-doctor', 'hotel', 'M&eacute;dico en tu hotel', '/es/reservar/?service=home-doctor'], ['clinic-consult', 'clinic', 'Consulta en cl&iacute;nica', '/es/reservar/?service=clinic-consult'], ['@iv', 'iv', 'Sueros IV', '/es/sueros-iv-cabo/'], ['video-consult', 'video', 'Videoconsulta', '/es/reservar/?service=video-consult']],
    from: 'desde', find: ['Encuentra mi hotel o villa', 'Hoteles, villas y condominios en Los Cabos'], findHref: '/es/medico-a-domicilio-cabo-san-lucas/#find',
    groups: [
      ['Visitas m&eacute;dicas', [['/es/clinica-medica-cabo-san-lucas/', 'Consulta en cl&iacute;nica', usd('clinic-consult')], ['/es/medico-a-domicilio-cabo-san-lucas/', 'M&eacute;dico a domicilio', usd('home-doctor')], ['/es/videoconsulta-medica/', 'Videoconsulta', usd('video-consult')], ['/es/medico-a-domicilio-san-jose-del-cabo/', 'M&eacute;dico en San Jos&eacute; del Cabo']]],
      ['Sueros IV', [['/es/sueros-iv-cabo/', 'Sueroterapia a domicilio', 'desde $' + IVMIN], ['/es/sueros-iv-para-grupos-cabo/', 'Sueros para grupos', '$119 c/u'], ['/es/sueros-iv-san-jose-del-cabo/', 'Sueros en San Jos&eacute; del Cabo']]],
      ['Estudios y enfermer&iacute;a', [['/lab-tests/', 'Laboratorio (EN)', 'Cotizaci&oacute;n'], ['/radiology-x-ray-cabo-san-lucas/', 'Rayos X (EN)', 'Cotizaci&oacute;n'], ['/nurse-care/', 'Enfermer&iacute;a (EN)', 'Cotizaci&oacute;n']]],
      ['Cl&iacute;nica', [['/es/seguros-medicos-internacionales-cabo/', 'Seguros internacionales'], ['/es/contacto/', 'Contacto y ubicaci&oacute;n'], ['/about/', 'Equipo m&eacute;dico (EN)'], ['/es/politica-de-reembolso/', 'Pol&iacute;tica de reembolso']]],
    ],
    quick: [['team', 'M&eacute;dicos', '/es/#equipo'], ['care', 'Coordinaci&oacute;n m&eacute;dica', '/es/seguros-medicos-internacionales-cabo/#coordinacion'], ['ins', 'Seguros', '/es/seguros-medicos-internacionales-cabo/'], ['star', 'Rese&ntilde;as', '/es/#reviews'], ['pin', 'Ubicaci&oacute;n', '/es/contacto/#ubicacion']],
    more: [],
  },
};

// header row nav (desktop) + panel; `other` is the language switch target, `t` the chrome strings (doctors, insurance...)
export function menu(path, lang, other, langLabel, langCode) {
  const m = D[lang], cur = (h) => (h === path ? ' aria-current="page"' : '');
  const price = (k) => (k === '@iv' ? `${m.from} $${IVMIN}` : usd(k));
  const cards = m.main.map(([k, i, n, h]) => `<a class="mm-card" href="${h}" data-book="${k}"><i>${MI[i]}</i><b>${n}</b><small>${price(k)} USD</small></a>`).join('');
  const groups = m.groups.map(([g, links], n) => `<div class="mm-grp"><button class="mm-gh" type="button" aria-expanded="false" aria-controls="mm-g${n}">${g}</button><ul id="mm-g${n}">${links.map(([h, l, p]) => `<li><a href="${h}"${cur(h)}><span>${l}</span>${p ? `<small>${p}</small>` : ''}</a></li>`).join('')}</ul></div>`).join('');
  const quick = m.quick.map(([i, l, h]) => `<a href="${h}">${MI[i]}<span>${l}</span></a>`).join('');
  const more = m.more.length ? `<p class="mm-more">${m.more.map(([h, l]) => `<a href="${h}"${cur(h)}>${l}</a>`).join('<span aria-hidden="true"> &middot; </span>')}</p>` : '';
  const nav = `<nav class="main" id="site-nav" aria-label="${m.label}"><button class="mm-btn" type="button" aria-expanded="false" aria-controls="mm">${m.services}</button>${m.quick.map(([, l, h]) => `<a href="${h}"${cur(h)}>${l}</a>`).join('')}</nav>`;
  const panel = `<div class="mm" id="mm" role="region" aria-label="${m.services}"><div class="mm-in">
<div class="mm-top"><span class="mm-st" data-open-status><span class="open-dot" aria-hidden="true"></span><span class="st">${m.status}</span></span><a class="mm-lang" href="${other}" hreflang="${langCode}" lang="${langCode}">${langLabel}</a></div>
<div class="mm-cards">${cards}</div>
<a class="mm-find" href="${m.findHref}" data-clara="hotel">${MI.find}<span><b>${m.find[0]}</b><small>${m.find[1]}</small></span>${MI.go}</a>
<div class="mm-cols">${groups}</div>
<div class="mm-quick">${quick}<a href="tel:+526242261023">${MI.phone}<span>+52 624 226 1023</span></a></div>${more}
<div class="mm-act"><button class="mm-clara" type="button" data-clara>${CLARA_IC}<span><b>${m.clara}</b><small>${m.claraS}</small></span></button><a class="mm-book" href="${lang === 'es' ? '/es/reservar/' : '/book/'}" data-book="">${MI.cal}<span>${m.book}</span></a></div>
</div></div>`;
  return { nav, panel, clara: `<button class="hdr-clara" type="button" data-clara aria-label="${m.clara}">${CLARA_IC}<span>Clara</span></button>` };
}
