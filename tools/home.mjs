import { CLARA_IC } from './clara-icon.mjs';
// V27: home (EN and ES) in the owner-approved design: hero with Dr. Kevin (real photo, background removed) over the Arch,
// three service cards, quotes, trust strip, rating, phone bar; then generated sections (why us, IV list, hotel care, contact)
// and a fixed order for the hand-written ones. Prices come from api/_catalog.json. Styles: tools/home.css (inlined).
// usage: node tools/home.mjs   (then chrome.mjs, sitemap.mjs, test.mjs)
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { reviews } from './reviews.mjs';
import { FICHAS } from './drips.data.mjs';
import { ENTITY } from './entity.mjs'; // V29: one clinic identity
const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const S = JSON.parse(readFileSync(join(root, 'api/_catalog.json'), 'utf8')).services;
const usd = (k) => `$${S[k].price} USD`;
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
  cal: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  phone: svg('<path class="s" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.6a1 1 0 0 1-.25 1z"/>'),
  wa: svg('<path class="s" d="M12 2.2A9.7 9.7 0 0 0 3.7 16.9L2.4 21.6l4.9-1.3A9.7 9.7 0 1 0 12 2.2zm0 17.7a8 8 0 0 1-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 1 1 12 19.9zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 4.9 4.9 0 0 0 1 2.6 11.2 11.2 0 0 0 4.3 3.8c1.6.7 2.2.7 3 .6.5-.1 1.4-.6 1.6-1.1.2-.6.2-1 .1-1.1l-.5-.3z"/>'),
  check: svg('<circle cx="12" cy="12" r="9"/><path d="m8 12.2 2.7 2.7L16.2 9.4"/>'),
  shield: svg('<path d="M12 2.8 4.5 5.6v6c0 4.6 3.2 8.1 7.5 9.6 4.3-1.5 7.5-5 7.5-9.6v-6z"/><path d="m8.6 12 2.4 2.4 4.4-4.6"/>'),
  card: svg('<rect x="2.8" y="5.5" width="18.4" height="13" rx="2.2"/><path d="M2.8 9.6h18.4M6.4 14.6h4.4"/>'),
  tag: svg('<path d="M3 12.6V4.2A1.2 1.2 0 0 1 4.2 3h8.4l8.4 8.4-9.6 9.6z"/><circle cx="7.8" cy="7.8" r="1.6"/>'),
  video: svg('<rect x="2.8" y="6" width="12.8" height="12" rx="2.4"/><path d="m15.6 10.4 5.6-3.2v9.6l-5.6-3.2"/>'),
  globe: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>'),
  g: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" class="hs-g"><path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.1a11 11 0 0 0 0 9.9z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg>',
};
const P = (k) => `$${S[k].price}`;
const DRIPS = Object.keys(S).filter((k) => /^iv-/.test(k) && k !== 'iv-group' && S[k].payment === 'deposit' && FICHAS[k]);
const REVIEWS_URL = 'https://maps.app.goo.gl/6KLir6R7JC4PyAMd6', RATING = '4.8', COUNT = 47; // public Maps listing, checked 2026-12-18 (test 1a2 guards it)
const IVMIN = Math.min(...DRIPS.map((k) => S[k].price));
const T = {
  en: {
    book: '/book/', h1: ['Medical Care', 'in Los Cabos'], lead: 'English-speaking doctors, walk-in clinic visits, mobile IV therapy and medical diagnostics in Cabo San Lucas and San Jos&eacute; del Cabo.',
    checks: ['Tourists &amp; residents', 'Online requests 24/7', 'Bilingual doctors'], b1: 'Book a Service', b2: 'Call Us Now',
    where: 'Our clinic is in downtown Cabo San Lucas. Doctors and IV nurses visit hotels, villas and homes in both cities and along the Corridor.',
    doc: ['Dr. Kevin Gonz&aacute;lez Adame, physician at Cabo Walk-In Clinic', 'Physician &middot; C&eacute;dula 14796516'],
    choose: 'Choose Your Service', il: 'Illustration', from: 'From',
    cards: [['home-doctor', 'hotel', 'Doctor at My Hotel or Home', 'Book a Doctor', '/images/home/card-hotel-visit-414.webp', '', 'Book'], ['clinic-consult', 'clinic', 'Visit Our Clinic', 'Book a Clinic Visit', '/images/home/card-clinic-640.webp', 'Downtown Cabo San Lucas', 'Book'], ['iv', 'iv', 'IV Therapy', 'Explore IV Menu', '/images/iv/photo/brand/hydration-480.webp', '', 'See IVs'], ['video-consult', 'video', 'Video Doctor', 'Request a Video Visit', '/images/home/card-video-414.webp', '', 'Request']],
    ivUrl: '/iv-therapy/#iv-menu', xray: 'Get an X&#8209;ray Quote', lab: 'Get a Lab Test Quote', video: ['/video-doctor-consultation/', 'Video Doctor Consultation'],
    trust: [['shield', 'Licensed doctors', 'C&eacute;dula you can verify', '/about/#team'], ['tag', 'Clear USD prices', 'Tax included', '#services'], ['card', 'US &amp; Canada insurance', 'Subject to verification', '#insurance']],
    reviews: 'Google reviews', open: 'Open daily 9 AM &ndash; 11 PM', addr: 'Francisco I. Madero S/N, Centro, Cabo San Lucas', dir: 'Get directions',
    learn: [['/home-doctor/', 'Hotel doctor &amp; house calls'], ['/walk-in-clinic-doctor-cabo-san-lucas/', 'Walk-in clinic'], ['/iv-therapy/', 'Mobile IV therapy'], ['/english-speaking-doctor-san-jose-del-cabo/', 'Doctor in San Jos&eacute; del Cabo'], ['/video-doctor-consultation/', 'Video doctor']], learnT: 'More about',
    // V2 variant B (first screen): three main options with the server price, secondary options one tap away
    pk: { lead: 'English-speaking doctors and mobile IV therapy at our clinic in downtown Cabo San Lucas, or at your hotel, villa or home in Los Cabos.', h2: 'What do you need?',
      opts: [['home-doctor', 'hotel', 'Doctor at my hotel', 'Exam and treatment plan in your room, villa or home. Paid at booking.'],
        ['clinic-consult', 'clinic', 'Visit the clinic', 'Walk in 9 AM &ndash; 11 PM and pay there, or book online.'],
        ['iv', 'iv', 'IV therapy', 'At your hotel, villa or our clinic. A nurse gives it after a medical screening.']],
      more: 'More', video: 'Video visit', xray: 'X&#8209;ray', lab: 'Lab tests', ins: 'Insurance', quote: 'Get a quote', check: 'Verify',
      note: 'USD, tax included. Medicines, tests and imaging are not included. Paying does not confirm the time: a person confirms it with you.' },
    bar: ['Quick contact', 'Call', 'WhatsApp', 'Book Now', 'Clara', 'Clara, booking help'], find: ['Find my hotel or villa', 'Doctor visits at your hotel, villa or home'], wa: 'Hi! I have a question for Cabo Walk-In Clinic.',
    why: ['Why choose Cabo Walk-In Clinic?', [
      ['shield', 'Doctors you can verify', 'Each doctor is named, with a c&eacute;dula profesional you can check in Mexico&rsquo;s public registry.'],
      ['globe', 'English and Spanish', 'Our doctors speak English and Spanish, so you can explain what is wrong in your own words.'],
      ['tag', 'Prices before you book', `USD, tax included: clinic ${P('clinic-consult')}, hotel or home visit ${P('home-doctor')}, IV from $${IVMIN}. Booked online, you pay by card, and we refund 100% if we cannot attend you.`],
      ['clinic', 'Our clinic or where you stay', 'Walk in downtown Cabo San Lucas, 9 AM &ndash; 11 PM daily, or book a visit at your hotel, villa, condo or home in Cabo San Lucas, the Corridor or San Jos&eacute; del Cabo.']]],
    ivs: ['IV therapy treatments', 'Given by a nurse after a medical screening, at our clinic or where you are staying. USD, tax included.', 'Compare all IV drips', '/iv-therapy/#iv-menu', ['/group-iv-therapy-los-cabos/', `Groups of 6+: ${P('iv-group')} per person (NAD+ excluded)`]],
    hotel: ['Medical care at your hotel', `A licensed doctor comes to your room, villa, condo or home in Los Cabos: ${P('home-doctor')} USD per visit, tax included. Some hotels need prior authorization or do not admit outside providers, so we confirm access with the property before the visit. If access is denied, we refund 100%.`, `Book a Doctor Visit &middot; ${P('home-doctor')}`,
      [['/home-doctor/', 'Hotel doctor &amp; house calls in Cabo San Lucas'], ['/english-speaking-doctor-san-jose-del-cabo/', 'English-speaking doctor in San Jos&eacute; del Cabo'], ['/medical-concierge-cabo/', 'Guide for hotel &amp; villa guests'], ['/video-doctor-consultation/', `Video visit from your room &middot; ${P('video-consult')}`]]],
    contact: ['Contact &amp; clinic location', 'Francisco I. Madero S/N, between Vicente Guerrero &amp; Miguel Hidalgo, Centro, 23450 Cabo San Lucas, B.C.S., Mexico',
      [['Clinic', 'Open daily 9 AM &ndash; 11 PM, no appointment needed'], ['After hours', 'By appointment, confirmed by a doctor'], ['Online requests', 'We receive online requests 24/7']], 'Call', 'Google Maps listing'],
  },
  es: {
    book: '/es/reservar/', h1: ['Atenci&oacute;n m&eacute;dica', 'en Los Cabos'], lead: 'M&eacute;dicos que hablan ingl&eacute;s y espa&ntilde;ol, consulta sin cita, sueros IV a domicilio y estudios de diagn&oacute;stico en Cabo San Lucas y San Jos&eacute; del Cabo.',
    checks: ['Turistas y residentes', 'Solicitudes en l&iacute;nea 24/7', 'M&eacute;dicos biling&uuml;es'], b1: 'Reservar servicio', b2: 'Llamar ahora',
    where: 'La cl&iacute;nica est&aacute; en el centro de Cabo San Lucas. M&eacute;dicos y enfermeras de sueros van a hoteles, villas y casas en ambas ciudades y en el Corredor.',
    doc: ['Dr. Kevin Gonz&aacute;lez Adame, m&eacute;dico de Cabo Walk-In Clinic', 'M&eacute;dico &middot; C&eacute;dula 14796516'],
    choose: 'Elige tu servicio', il: 'Ilustraci&oacute;n', from: 'Desde',
    cards: [['home-doctor', 'hotel', 'M&eacute;dico en mi hotel o casa', 'Reservar m&eacute;dico', '/images/home/card-hotel-visit-414.webp', '', 'Reservar'], ['clinic-consult', 'clinic', 'Consulta en la cl&iacute;nica', 'Reservar consulta', '/images/home/card-clinic-640.webp', 'Centro de Cabo San Lucas', 'Reservar'], ['iv', 'iv', 'Sueros IV', 'Ver sueros IV', '/images/iv/photo/brand/hydration-480.webp', '', 'Ver sueros'], ['video-consult', 'video', 'Videoconsulta', 'Solicitar videoconsulta', '/images/home/card-video-414.webp', '', 'Solicitar']],
    pk: { lead: 'M&eacute;dicos que hablan ingl&eacute;s y espa&ntilde;ol y sueros IV a domicilio, en nuestra cl&iacute;nica del centro de Cabo San Lucas o en tu hotel, villa o casa en Los Cabos.', h2: '&iquest;Qu&eacute; necesitas?',
      opts: [['home-doctor', 'hotel', 'M&eacute;dico en mi hotel', 'Revisi&oacute;n y plan de tratamiento en tu habitaci&oacute;n, villa o casa. Se paga al reservar.'],
        ['clinic-consult', 'clinic', 'Ir a la cl&iacute;nica', 'Llega sin cita de 9 AM a 11 PM y paga ah&iacute;, o reserva en l&iacute;nea.'],
        ['iv', 'iv', 'Sueros IV', 'En tu hotel, villa o en la cl&iacute;nica. Los aplica una enfermera despu&eacute;s de una valoraci&oacute;n m&eacute;dica.']],
      more: 'M&aacute;s', video: 'Videoconsulta', xray: 'Rayos&nbsp;X', lab: 'Laboratorio', ins: 'Seguro', quote: 'Cotizar', check: 'Verificar',
      note: 'USD, impuestos incluidos. Medicinas, estudios e imagen no est&aacute;n incluidos. Pagar no confirma la hora: una persona la confirma contigo.' },
    ivUrl: '/es/sueros-iv-cabo/#iv-menu', xray: 'Cotizar rayos&nbsp;X', lab: 'Cotizar laboratorio', video: ['/es/videoconsulta-medica/', 'Videoconsulta m&eacute;dica'],
    trust: [['shield', 'M&eacute;dicos con c&eacute;dula', 'Verificable en el registro', '#equipo'], ['tag', 'Precios en USD', 'Impuestos incluidos', '#precios'], ['card', 'Seguros de EE.&nbsp;UU. y Canad&aacute;', 'Sujeto a verificaci&oacute;n', '#seguros']],
    reviews: 'rese&ntilde;as en Google', open: 'Todos los d&iacute;as, 9 AM &ndash; 11 PM', addr: 'Francisco I. Madero S/N, Centro, Cabo San Lucas', dir: 'C&oacute;mo llegar',
    learn: [['/es/medico-a-domicilio-cabo-san-lucas/', 'M&eacute;dico a domicilio'], ['/es/clinica-medica-cabo-san-lucas/', 'Consultorio m&eacute;dico'], ['/es/sueros-iv-cabo/', 'Sueros IV a domicilio'], ['/es/medico-a-domicilio-san-jose-del-cabo/', 'M&eacute;dico en San Jos&eacute; del Cabo'], ['/es/videoconsulta-medica/', 'Videoconsulta']], learnT: 'M&aacute;s sobre',
    bar: ['Contacto r&aacute;pido', 'Llamar', 'WhatsApp', 'Reservar', 'Clara', 'Clara, ayuda para reservar'], find: ['Encuentra mi hotel o villa', 'M&eacute;dico en tu hotel, villa o casa'], wa: 'Hola, tengo una pregunta para Cabo Walk-In Clinic.',
    why: ['&iquest;Por qu&eacute; Cabo Walk-In Clinic?', [
      ['shield', 'M&eacute;dicos que puedes verificar', 'Cada m&eacute;dico aparece con nombre y c&eacute;dula profesional, que puedes consultar en el registro p&uacute;blico de M&eacute;xico.'],
      ['globe', 'Ingl&eacute;s y espa&ntilde;ol', 'Nuestros m&eacute;dicos hablan ingl&eacute;s y espa&ntilde;ol, para que expliques lo que sientes con tus palabras.'],
      ['tag', 'Precio antes de reservar', `USD, impuestos incluidos: consulta ${P('clinic-consult')}, visita en hotel o casa ${P('home-doctor')}, sueros desde $${IVMIN}. Al reservar en l&iacute;nea pagas con tarjeta, y si no podemos atenderte reembolsamos el 100%.`],
      ['clinic', 'En la cl&iacute;nica o donde te hospedas', 'Ven sin cita al centro de Cabo San Lucas, de 9 AM a 11 PM todos los d&iacute;as, o reserva una visita en tu hotel, villa, condominio o casa en Cabo San Lucas, el Corredor o San Jos&eacute; del Cabo.']]],
    ivs: ['Sueros IV', 'Los aplica una enfermera despu&eacute;s de una valoraci&oacute;n m&eacute;dica, en la cl&iacute;nica o donde te hospedas. USD, impuestos incluidos.', 'Ver y comparar los sueros', '/es/sueros-iv-cabo/#iv-menu', ['/es/sueros-iv-para-grupos-cabo/', `Grupos de 6+: ${P('iv-group')} por persona (excepto NAD+)`]],
    hotel: ['M&eacute;dico en tu hotel', `Un m&eacute;dico con c&eacute;dula va a tu habitaci&oacute;n, villa, condominio o casa en Los Cabos: ${P('home-doctor')} USD por visita, impuestos incluidos. Algunos hoteles piden autorizaci&oacute;n previa o no admiten proveedores externos, as&iacute; que confirmamos el acceso con el hotel antes de la visita. Si lo niegan, reembolsamos el 100%.`, `Reservar m&eacute;dico &middot; ${P('home-doctor')}`,
      [['/es/medico-a-domicilio-cabo-san-lucas/', 'M&eacute;dico a domicilio en Cabo San Lucas'], ['/es/medico-a-domicilio-san-jose-del-cabo/', 'M&eacute;dico a domicilio en San Jos&eacute; del Cabo'], ['/es/videoconsulta-medica/', `Videoconsulta desde tu habitaci&oacute;n &middot; ${P('video-consult')}`]]],
    contact: ['Contacto y ubicaci&oacute;n de la cl&iacute;nica', 'Francisco I. Madero S/N, entre Vicente Guerrero y Miguel Hidalgo, Centro, 23450 Cabo San Lucas, B.C.S., M&eacute;xico',
      [['Cl&iacute;nica', 'Todos los d&iacute;as, 9 AM &ndash; 11 PM, sin cita'], ['Fuera de horario', 'Con cita confirmada por un m&eacute;dico'], ['En l&iacute;nea', 'Recibimos solicitudes en l&iacute;nea 24/7']], 'Llamar', 'Ficha en Google Maps'],
  },
};
const ivFromTxt = (t) => `${t.from} $${IVMIN} USD`;
const wa = (t) => `https://wa.me/5216242261023?text=${encodeURIComponent(t.wa)}`;
const TEL = 'tel:+526242261023';

// The owner chose to keep the photo cards (A, 2026-12-24). HOME_VARIANT=B rebuilds the compact chooser of V2, which is not approved.
export const VARIANT = process.env.HOME_VARIANT === 'B' ? 'B' : 'A';
export const hero = (lang) => (VARIANT === 'A' ? heroA(lang) : heroB(lang));
const heroB = (lang) => { const t = T[lang], k = t.pk, ins = lang === 'es' ? '/es/seguros-medicos-internacionales-cabo/' : '/insurance-billing-cabo/';
  const opt = ([key, ic, name, sub]) => { const iv = key === 'iv', href = iv ? t.ivUrl : `${t.book}?service=${key}`;
    return `<a class="hsb-o" href="${href}" data-book="${iv ? '@iv' : key}"><span class="hsb-i">${IC[ic]}</span><span class="hsb-n"><b>${name}</b><small>${sub}</small></span><span class="hsb-p">${iv ? `<i>${t.from}</i>$${IVMIN}` : '$' + S[key].price}</span>${IC.go}</a>`; };
  return `<section class="hs hsb" aria-labelledby="h1">
<div class="hsb-top"><picture class="hs-bg"><source media="(min-width:701px)" srcset="/images/home/arch-1600.webp" width="1600" height="1067"><img src="/images/home/arch-900.webp" alt="" width="900" height="600" fetchpriority="high" decoding="async"></picture>
<div class="wrap hsb-tw"><div class="hsb-txt"><h1 id="h1">${t.h1[0]} <span>${t.h1[1]}</span></h1><p class="hsb-lead">${k.lead}</p></div>
<figure class="hsb-doc"><img srcset="/images/team/dr-kevin-cutout-300.webp 300w, /images/team/dr-kevin-cutout-600.webp 600w" sizes="(max-width:700px) 120px, 220px" src="/images/team/dr-kevin-cutout-300.webp" alt="${t.doc[0]}" width="600" height="800" fetchpriority="high" decoding="async"><figcaption><b>Dr. Kevin Gonz&aacute;lez Adame</b><span>${t.doc[1]}</span></figcaption></figure></div></div>
<div class="wrap hsb-pick"><h2 class="hsb-h2" id="svc-c">${k.h2}</h2>
<nav class="hsb-opts" aria-labelledby="svc-c">${k.opts.map(opt).join('')}</nav>
<ul class="hsb-more" aria-label="${k.more}"><li><a href="${t.book}?service=video-consult" data-book="video-consult"><b>${k.video}</b><span>$${S['video-consult'].price}</span></a></li><li><a href="${t.book}?service=xray" data-book="xray"><b>${k.xray}</b><span>${k.quote}</span></a></li><li><a href="${t.book}?service=lab" data-book="lab"><b>${k.lab}</b><span>${k.quote}</span></a></li><li><a href="${ins}"><b>${k.ins}</b><span>${k.check}</span></a></li></ul>
<p class="hsb-note">${k.note}</p>
<a class="hs-find" href="${lang === 'es' ? '/es/medico-a-domicilio-cabo-san-lucas/#find' : '/home-doctor/#find'}" data-clara="hotel">${IC.pin}<span><b>${t.find[0]}</b><small>${t.find[1]}</small></span>${IC.go}</a>
<ul class="hs-trust">${t.trust.map(([ic, b, s2, u]) => `<li><a href="${u}">${IC[ic]}<span><b>${b}</b><small>${s2}</small></span></a></li>`).join('')}</ul>
<div class="hs-meta"><a class="hs-rate" href="${REVIEWS_URL}" target="_blank" rel="noopener">${IC.g}<b>${RATING}</b><span class="hs-stars" aria-hidden="true"><i style="width:${Math.round(+RATING / 5 * 100)}%"></i></span><span>${t.reviews}</span>${IC.go}</a>
<p class="hs-loc">${IC.pin}<span>${t.addr} &middot; <span data-open-status><span class="open-dot" aria-hidden="true"></span><span class="st">${t.open}</span></span></span><a href="${MAPS}" target="_blank" rel="noopener">${t.dir}</a></p></div>
<p class="hs-learn">${t.learnT}: ${t.learn.map(([u, n]) => `<a href="${u}">${n}</a>`).join(' &middot; ')}</p></div>
<nav class="hs-bar" aria-label="${t.bar[0]}"><a href="${TEL}">${IC.phone}<span>${t.bar[1]}</span></a><a href="${wa(t)}" target="_blank" rel="noopener">${IC.wa}<span>${t.bar[2]}</span></a><button class="hs-bar-c" type="button" data-clara aria-label="${t.bar[5]}">${CLARA_IC}<span>${t.bar[4]}</span></button><a class="hs-bar-b" href="${t.book}" data-book="">${IC.cal}<span>${t.bar[3]}</span></a></nav>
</section>`; };
const heroA = (lang) => { const t = T[lang];
  const card = ([k, ic, name, cta, img, tag, short]) => { const iv = k === 'iv', href = iv ? t.ivUrl : `${t.book}?service=${k}`, il = iv || /-414\.webp$/.test(img), w = /-414\.webp$/.test(img) ? 414 : iv ? 480 : 640, h = w === 414 ? 414 : 480;
    return `<a class="hs-card${iv ? ' hs-card--iv' : ''}${k === 'video-consult' ? ' hs-card--video' : ''}" href="${href}" data-book="${iv ? '@iv' : k}"><span class="hs-ph"><img src="${img}" alt="" width="${w}" height="${h}" loading="lazy" decoding="async">${il ? `<i class="hs-il" aria-hidden="true">${t.il}</i>` : ''}${tag ? `<i class="hs-tag">${tag}</i>` : ''}</span><span class="hs-ic">${IC[ic]}</span><b class="hs-cn">${name}</b><small class="hs-cp">${iv ? ivFromTxt(t) : usd(k)}</small><span class="hs-cta"><span class="hs-ct">${cta}</span><span class="hs-cs" aria-hidden="true">${short}</span>${IC.go}</span></a>`; };
  return `<section class="hs" aria-labelledby="h1">
<div class="hs-hero"><picture class="hs-bg"><source media="(min-width:701px)" srcset="/images/home/arch-1600.webp" width="1600" height="1067"><img src="/images/home/arch-900.webp" alt="" width="900" height="600" fetchpriority="high" decoding="async"></picture>
<div class="wrap hs-hw"><div class="hs-top"><div class="hs-txt"><h1 id="h1">${t.h1[0]} <span>${t.h1[1]}</span></h1><p class="hs-lead">${t.lead}</p></div>
<figure class="hs-doc"><img srcset="/images/team/dr-kevin-cutout-300.webp 300w, /images/team/dr-kevin-cutout-600.webp 600w" sizes="(max-width:700px) 46vw, 380px" src="/images/team/dr-kevin-cutout-600.webp" alt="${t.doc[0]}" width="600" height="800" fetchpriority="high" decoding="async"><figcaption><b>Dr. Kevin Gonz&aacute;lez Adame</b><span>${t.doc[1]}</span></figcaption></figure></div>
<div class="hs-low"><ul class="hs-checks">${t.checks.map((c) => `<li>${IC.check}<span>${c}</span></li>`).join('')}</ul>
<div class="hs-btns"><a class="hs-b1" href="${t.book}" data-book="">${IC.cal}<span>${t.b1}</span>${IC.go}</a><a class="hs-b2" href="${TEL}">${IC.phone}<span>${t.b2}</span></a></div>
<p class="hs-where">${t.where}</p></div></div></div>
<div class="wrap hs-svc"><h2 class="hs-h2" id="svc-c">${t.choose}</h2>
<nav class="hs-cards" aria-labelledby="svc-c">${t.cards.map(card).join('')}</nav>
<a class="hs-find" href="${lang === 'es' ? '/es/medico-a-domicilio-cabo-san-lucas/#find' : '/home-doctor/#find'}" data-clara="hotel">${IC.pin}<span><b>${t.find[0]}</b><small>${t.find[1]}</small></span>${IC.go}</a>
<div class="hs-two"><a class="hs-q2" href="${t.book}?service=xray" data-book="xray">${IC.xray}<b>${t.xray}</b>${IC.go}</a><a class="hs-q2" href="${t.book}?service=lab" data-book="lab">${IC.lab}<b>${t.lab}</b>${IC.go}</a></div>
<ul class="hs-trust">${t.trust.map(([ic, b, s, u]) => `<li><a href="${u}">${IC[ic]}<span><b>${b}</b><small>${s}</small></span></a></li>`).join('')}</ul>
<div class="hs-meta"><a class="hs-rate" href="${REVIEWS_URL}" target="_blank" rel="noopener">${IC.g}<b>${RATING}</b><span class="hs-stars" aria-hidden="true"><i style="width:${Math.round(+RATING / 5 * 100)}%"></i></span><span>${COUNT} ${t.reviews}</span>${IC.go}</a>
<p class="hs-loc">${IC.pin}<span>${t.addr} &middot; <span data-open-status><span class="open-dot" aria-hidden="true"></span><span class="st">${t.open}</span></span></span><a href="${MAPS}" target="_blank" rel="noopener">${t.dir}</a></p></div>
<p class="hs-learn">${t.learnT}: ${t.learn.map(([u, n]) => `<a href="${u}">${n}</a>`).join(' &middot; ')}</p></div>
<nav class="hs-bar" aria-label="${t.bar[0]}"><a href="${TEL}">${IC.phone}<span>${t.bar[1]}</span></a><a href="${wa(t)}" target="_blank" rel="noopener">${IC.wa}<span>${t.bar[2]}</span></a><button class="hs-bar-c" type="button" data-clara aria-label="${t.bar[5]}">${CLARA_IC}<span>${t.bar[4]}</span></button><a class="hs-bar-b" href="${t.book}" data-book="">${IC.cal}<span>${t.bar[3]}</span></a></nav>
</section>`; };

// Sections under the first screen (generated): why us, IV treatments, care at your hotel, contact & location.
const why = (t) => `<section class="sec hm7" id="why" aria-labelledby="why-t"><div class="wrap"><h2 id="why-t">${t.why[0]}</h2>
<ul class="hm7-g">${t.why[1].map(([ic, h, p]) => `<li><span class="hm7-i">${IC[ic]}</span><h3>${h}</h3><p>${p}</p></li>`).join('')}</ul></div></section>`;
const ivs = (t, lang) => { const [h, lead, cta, url, grp] = t.ivs;
  const item = (k) => { const n = lang === 'es' ? FICHAS[k].shortEs : FICHAS[k].short; return lang === 'es' ? `<li><span><b>${n}</b><span>$${S[k].price}</span></span></li>` : `<li><a href="${FICHAS[k].url}"><b>${n}</b><span>$${S[k].price}</span></a></li>`; };
  return `<section class="sec alt hm7" id="iv-list" aria-labelledby="ivl-t"><div class="wrap"><h2 id="ivl-t">${h}</h2><p class="hm7-lead">${lead}</p>
<ul class="hm7-iv">${DRIPS.map(item).join('')}</ul>
<p class="hm7-acts"><a class="hm7-btn" href="${url}">${cta}</a><a class="hm7-lk" href="${grp[0]}">${grp[1]}</a></p></div></section>`; };
const hotel = (t) => { const [h, p, cta, links] = t.hotel;
  return `<section class="sec hm7" id="hotel-care" aria-labelledby="htc-t"><div class="wrap hm7-two"><div><h2 id="htc-t">${h}</h2><p>${p}</p><p class="hm7-acts"><a class="hm7-btn" href="${t.book}?service=home-doctor" data-book="home-doctor">${cta}</a></p></div>
<ul class="hm7-links">${links.map(([u, n]) => `<li><a href="${u}">${n}${IC.go}</a></li>`).join('')}</ul></div></section>`; };
const contact = (t) => { const [h, addr, hrs, call, listing] = t.contact;
  return `<section class="sec hm7" id="location" aria-labelledby="loc-t"><div class="wrap hm7-two"><div><h2 id="loc-t">${h}</h2><p class="hm7-addr"><b>Cabo Walk-In Clinic</b><br>${addr}</p>
<dl class="hm7-hrs">${hrs.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></div>
<div class="hm7-cta"><a class="hm7-btn" href="${MAPS}" target="_blank" rel="noopener">${IC.pin}${t.dir}</a><a class="hm7-btn hm7-btn--o" href="${TEL}">${IC.phone}${call} +52 624 226 1023</a><a class="hm7-btn hm7-btn--o" href="${wa(t)}" target="_blank" rel="noopener">${IC.wa}WhatsApp</a><a class="hm7-lk" href="${REVIEWS_URL}" target="_blank" rel="noopener">${listing}</a></div></div></section>`; };

// Page order under the first screen. Hand-written sections are kept as they are, only moved.
const ORDER = { en: ['hs', 'services', 'team', 'why', 'iv-list', 'hotel-care', 'insurance', 'areas', 'reviews', 'faq', 'more', 'location'],
  es: ['hs', 'precios', 'equipo', 'why', 'iv-list', 'hotel-care', 'seguros', 'pasos', 'reviews', 'faq', 'location'] };
const kind = (s) => { const o = s.slice(0, s.indexOf('>') + 1), id = (o.match(/ id="([^"]+)"/) || [])[1], h2 = (s.match(/<h2[^>]*>([^<]*)/) || [])[1] || '';
  if (/class="hs[ "]/.test(o)) return 'hs'; if (id) return id;
  if (/aria-labelledby="ar-t"/.test(o)) return 'areas'; if (/aria-labelledby="mo-t"/.test(o)) return 'more';
  if (/^(Frequently asked|Preguntas frecuentes)/.test(h2)) return 'faq'; if (/^Seguros/.test(h2)) return 'seguros'; if (/^Tres pasos/.test(h2)) return 'pasos';
  throw new Error('unknown section: ' + o + ' ' + h2); };
const TITLE = { en: 'Cabo Walk-In Clinic | Doctors &amp; IV Therapy in Cabo San Lucas', es: 'Clínica médica en Cabo San Lucas | Cabo Walk-In Clinic' };
const DESC = { en: `English-speaking doctors: hotel &amp; home visits ${P('home-doctor')}, walk-in clinic ${P('clinic-consult')}, mobile IV from $${IVMIN}, X-ray and lab quotes. Cabo San Lucas &amp; San José del Cabo.`,
  es: `Clínica médica sin cita en el centro de Cabo San Lucas, 9 AM a 11 PM. Consulta ${P('clinic-consult')} USD, médico a domicilio ${P('home-doctor')} y sueros IV desde $${IVMIN} en Los Cabos.` };
const LD = { en: 'English-speaking doctors in Los Cabos: walk-in clinic in downtown Cabo San Lucas, hotel and home doctor visits, mobile IV therapy, and X-ray and lab coordination in Cabo San Lucas and San José del Cabo.',
  es: 'Médicos que hablan inglés y español en Los Cabos: clínica sin cita en el centro de Cabo San Lucas, médico a domicilio, sueros IV y coordinación de rayos X y laboratorio en Cabo San Lucas y San José del Cabo.' };
const CSS = readFileSync(join(root, 'tools/home.css'), 'utf8').trim();
// V29: WebSite node (site name in Google), published by the one clinic entity. No SearchAction: the site has no search.
const WEBSITE = JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', '@id': ENTITY.websiteId, url: ENTITY.url, name: ENTITY.name, inLanguage: ['en', 'es'], publisher: { '@id': ENTITY.id } });

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) for (const [lang, f] of [['en', 'index.html'], ['es', 'es/index.html']]) {
  const t = T[lang]; let h = readFileSync(join(root, f), 'utf8').replace(/\r\n/g, '\n');
  const a = h.indexOf('<main'), a2 = h.indexOf('>', a) + 1, z = h.indexOf('</main>'); if (a < 0 || z < 0) throw new Error('no main ' + f);
  const secs = {}; for (const m of h.slice(a2, z).matchAll(/<section\b[\s\S]*?<\/section>/g)) secs[kind(m[0])] = m[0];
  if (lang === 'es' && secs.seguros) secs.seguros = secs.seguros.replace(/^<section class="sec alt">/, '<section class="sec alt" id="seguros">');
  Object.assign(secs, { hs: hero(lang), why: why(t), 'iv-list': ivs(t, lang), 'hotel-care': hotel(t), location: contact(t) });
  if (secs.seguros === undefined && lang === 'es') throw new Error('no insurance section ' + f);
  for (const k of Object.keys(secs)) if (!ORDER[lang].includes(k)) throw new Error('section not placed: ' + k + ' ' + f);
  const body = ORDER[lang].map((k) => { if (!secs[k]) throw new Error('missing section ' + k + ' ' + f); return secs[k]; }).join('\n');
  h = h.slice(0, a2) + '\n' + body + '\n' + h.slice(z);
  const rv = /<section id="reviews"[\s\S]*?<\/section>/; if (!rv.test(h)) throw new Error('no reviews block ' + f);
  h = h.replace(rv, () => reviews(lang, ['rachael', 'estefany', 'sandy', 'valeria', 'guille']))
    .replace(/(<meta (?:name="description"|property="og:description"|name="twitter:description") content=")[^"]*/g, (_, x) => x + DESC[lang])
    .replace(/<title>[^<]*<\/title>/, () => `<title>${TITLE[lang]}</title>`).replace(/(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*/g, (_, x) => x + TITLE[lang])
    .replace(/("@type": \["MedicalClinic", "LocalBusiness"\], "@id": "https:\/\/www\.cabowalkinclinic\.com\/#clinic",[^\n]*?"description": ")[^"]*/, (_, x) => x + LD[lang])
    .replace(/<script type="application\/ld\+json">\{"@context": ?"https:\/\/schema\.org", ?"@type": ?"WebSite"[^<]*<\/script>\n?/g, '')
    .replace(/<script type="application\/ld\+json">\{"@context": "https:\/\/schema\.org", "@type": \["MedicalClinic"[^<]*<\/script>\n?/, (m) => m + (m.endsWith('\n') ? '' : '\n') + '<script type="application/ld+json">' + WEBSITE + '</script>\n')
    .replace(/<style id="hs-css">[\s\S]*?<\/style>\n?/, '').replace('</head>', () => `<style id="hs-css">\n${CSS}\n</style>\n</head>`)
    .replace(/<link rel="preload" as="image"[^>]*(arch-\d+|dr-kevin)[^>]*>\n?/g, '')
    .replace('</head>', () => '<link rel="preload" as="image" href="/images/home/arch-900.webp" media="(max-width:700px)" fetchpriority="high">\n<link rel="preload" as="image" href="/images/home/arch-1600.webp" media="(min-width:701px)" fetchpriority="high">\n</head>');
  writeFileSync(join(root, f), h); console.log('home:', f);
}
