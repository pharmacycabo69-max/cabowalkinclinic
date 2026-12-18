// V19: doctor service entrance in both languages, /home-doctor/ and /es/medico-a-domicilio-cabo-san-lucas/.
// One template, two texts, so both pages always have the same order. Prices come from api/_catalog.json.
// Replaces <main>, the FAQPage JSON-LD and the phone booking button. Title, description, canonical and Service
// JSON-LD stay as they are in the page.
// usage: node tools/doctor.mjs   (then node tools/chrome.mjs, node tools/sitemap.mjs, node tools/test.mjs)
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { reviews } from './reviews.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const S = JSON.parse(readFileSync(join(root, 'api/_catalog.json'), 'utf8')).services;
const P = { home: '$' + S['home-doctor'].price, clinic: '$' + S['clinic-consult'].price, video: '$' + S['video-consult'].price };
const WA = (t) => `https://wa.me/5216242261023?text=${encodeURIComponent(t)}`;
const SEP = 'https://www.cedulaprofesional.sep.gob.mx/';
const MAPS = 'https://maps.app.goo.gl/6KLir6R7JC4PyAMd6';
const IC = {
  cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2h2v2h6V2h2v2h3a1 1 0 011 1v15a1 1 0 01-1 1H4a1 1 0 01-1-1V5a1 1 0 011-1h3V2zm12 8H5v9h14v-9z"/></svg>',
  wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.05 0A11.9 11.9 0 001.74 17.84L.06 24l6.3-1.65A11.9 11.9 0 1012.05 0zm0 21.8a9.9 9.9 0 01-5.04-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.9 9.9 0 1118.27-5.27 9.9 9.9 0 01-9.89 9.9z"/></svg>',
};
IC.talk = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16a2 2 0 012 2v9a2 2 0 01-2 2h-8l-5 4v-4H4a2 2 0 01-2-2V6a2 2 0 012-2z"/></svg>';
IC.ok = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
const HD_CSS = `<style id="hd-css">${readFileSync(new URL('./doctor.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n').trim()}</style>`;
const CROSS = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><g fill="#D32F2F"><rect x="9.5" y="2" width="5" height="20" rx="1"/><rect x="2" y="9.5" width="20" height="5" rx="1"/></g></svg>';
const KEVIN = '/images/dr-kevin-adame-portrait.jpg', MYRIAM = '/images/dra-myriam.webp';

const T = {
  en: {
    file: 'home-doctor/index.html', bookPage: '/book/', cred: '/about/#team',
    desc: `Doctor house calls in Cabo San Lucas: an English-speaking doctor at your hotel, villa, rental or home. ${P.home} USD, tax included; we confirm access and time.`,
    eye: 'English-speaking &middot; Los Cabos',
    h1: 'Home &amp; Hotel Doctor <em>in Cabo San Lucas</em>',
    lead: 'Need a home doctor or a doctor at your hotel in Cabo San Lucas? We visit hotels, villas and homes across Los Cabos, from Cabo San Lucas to San Jos&eacute; del Cabo.',
    kevin: 'Dr. Kevin Gonz&aacute;lez Adame', kRoleS: 'Physician &middot; License', langs: 'English and Spanish', byAv: 'Doctors are assigned by availability.', date: `Choose date &amp; time &middot; ${P.home}`, kevinLink: 'See credentials', kevinAlt: 'Dr. Kevin Gonz&aacute;lez Adame in Cabo Walk-In Clinic scrubs',
    perVisit: 'USD per visit, tax included',
    book: `Book a doctor visit &middot; ${P.home}`, ask: 'Ask about my hotel', waText: 'Hi! I would like a doctor to visit me. Does my hotel allow it? My hotel is: ',
    note: 'Hotel access is subject to confirmation. After you book, we confirm it with you, along with the visit time.', note2: 'Full refund if you cancel at least 24 hours before, or if your hotel does not let us in.',
    credV: 'M&eacute;dico Cirujano y Partero &middot; IPN<br>C&eacute;dula 14796516 &middot; English &amp; Spanish', rate: '46 Google reviews',
    find: ['Where you are staying', 'Find your hotel or villa', 'Search by hotel, villa, condo or area in Cabo San Lucas, the Corridor and San Jos&eacute; del Cabo. Accents are optional. If your place is not listed, use what you typed. Your room number goes only in the booking form.', 'Hotel, villa, condo or area', 'Independent clinic, with no hotel affiliation. Some properties need prior authorization: we confirm access with you before the visit. Costa Palmas / La Ribera and Los Cerritos / El Pescadero are quote first: nothing is charged until travel, price, time and access are confirmed.'],
    inEye: 'What you pay for', inT: `What the ${P.home} visit includes`, inSub: 'One price in US dollars, tax included. The doctor tells you the cost of anything extra before giving it to you.',
    incl: ['The doctor&rsquo;s visit where you are staying', 'Exam, diagnosis and treatment plan in English', 'A prescription when you need one', 'An itemized invoice in English'],
    inclT: 'Included', quoT: 'Quoted separately', quoted: ['Medicines and supplies', '<a href="/lab-tests/">Lab tests</a> and <a href="/radiology-x-ray-cabo-san-lucas/">X-rays</a>', '<a href="/iv-therapy/">IV drips</a>, from $159 after a medical screening'],
    emerg: 'Chest pain, trouble breathing, severe bleeding or stroke signs are emergencies: <strong>call 911</strong>. We are not an emergency room.',
    howEye: 'How it works', howT: 'Getting a doctor to your hotel, resort, villa or home',
    steps: [['You book and pay', 'Choose a day and a preferred time, and tell us where you are staying.'], ['We confirm', 'We check access with the property and confirm the doctor and the time by WhatsApp or phone. Your visit is confirmed only then.'], ['The doctor comes to you', 'Exam and plan in English, where you are staying. Your invoice follows.']],
    needT1: 'Hotel or resort', need1: ['Hotel name and room number', 'We contact the front desk or security before the visit', 'Some hotels ask for authorization or do not admit outside providers, so we cannot promise access'],
    needT2: 'Villa, condo or home', need2: ['Street address or a Google Maps pin by WhatsApp', 'Gate code, guardhouse and unit number', 'A phone number to call when we arrive'],
    when: 'We receive online requests 24/7. Visits between 11 PM and 9 AM are by appointment and confirmed by a doctor. We do not promise an arrival time before confirming it.',
    teamEye: 'Who comes', teamT: 'Licensed doctors you can look up', teamSub: `Your doctor is assigned by availability, and we tell you who is coming. You can check every c&eacute;dula in Mexico&rsquo;s <a href="${SEP}" target="_blank" rel="noopener">public registry</a>.`,
    kRole: 'M&eacute;dico Cirujano y Partero &middot; Instituto Polit&eacute;cnico Nacional', kMeta: 'Clinic, house calls and video visits &middot; English &amp; Spanish',
    mRole: 'M&eacute;dico General &middot; Centro de Estudios Universitarios Xochicalco', mMeta: 'Physician, subject to availability &middot; English &amp; Spanish', lic: 'C&eacute;dula',
    invT: 'Your invoice', inv: ['Itemized, in English, with the services and prices', 'Ready to send to your travel insurer', '<a href="/insurance-billing-cabo/">US and Canada insurance</a> is subject to verification; we do not promise reimbursement'],
    canT: 'If plans change', can: ['Cancel at least 24 hours before: 100% refund', 'Your hotel denies access and we cannot see you: 100% refund', 'We cannot attend you: 100% refund', '<a href="/refund-policy/">Read the refund policy</a>'],
    cmpEye: 'Still deciding?', cmpT: 'Hotel visit, clinic or video', cmp: [
      ['home-doctor', 'Doctor at your hotel', P.home, 'Best if you feel too unwell to travel, or would rather stay in.', 'Book a hotel visit', 1],
      ['clinic-consult', 'Visit our clinic', P.clinic, 'Downtown Cabo San Lucas, 9 AM &ndash; 11 PM daily. You can also just walk in.', 'Book a clinic visit', 0],
      ['video-consult', 'Video visit', P.video, 'For questions and mild symptoms. Nothing is charged online; we confirm the time first.', 'Request a video visit', 0]],
    cmpTax: 'tax included',
    faqT: 'Frequently asked questions',
    faqs: [
      ['Can an English-speaking doctor come to my hotel in Cabo?', 'Yes, where the hotel allows it. Our doctors speak English and visit hotels, resorts, villas, condos and private homes in Cabo San Lucas, the Tourist Corridor and San Jos&eacute; del Cabo. Some hotels need prior authorization or do not admit outside providers, so we confirm access with you before the visit.'],
      ['How much does a hotel doctor cost in Cabo San Lucas?', `${P.home} USD per visit, tax included, paid by card when you book online. Medicines, tests and supplies are quoted before they are given.`],
      ['Is a home doctor the same as a hotel doctor or a house call?', `Yes. All three mean a licensed doctor comes to where you are staying: your hotel room, villa, condo or home in Los Cabos. It is ${P.home} USD per visit, tax included.`],
      ['When is my visit confirmed?', 'When our team tells you so by WhatsApp or phone, after checking hotel access and the doctor&rsquo;s schedule. The payment receipt alone is not a confirmed visit.'],
      ['How fast can a doctor arrive?', 'It depends on where you are staying, traffic and the doctor&rsquo;s schedule. We confirm the visit time with you; we do not promise immediate arrival.'],
      ['Do I need to ask the front desk before booking?', 'No. Book first and tell us your hotel and room number; we coordinate access with the front desk or security. Some resorts ask guests to let the front desk know a doctor is coming.'],
      ['What if my hotel does not let the doctor in?', 'If the hotel denies access and we cannot see you, we refund 100% of what you paid. You can also come to our clinic in downtown Cabo San Lucas.'],
      ['Can I cancel?', 'Yes. Cancel at least 24 hours before your visit and we refund 100%. For later changes, message us as soon as you can; the refund policy explains what happens.'],
      ['Can the doctor see children at the hotel?', 'Yes. Our doctors see adults and children for everyday illnesses and minor injuries.'],
      ['Do you come at night?', 'Visits between 11 PM and 9 AM are by appointment and confirmed by a doctor.'],
      ['Can I get an itemized receipt for travel insurance?', 'Yes. You receive an itemized invoice in English listing the services and prices. US and Canada insurance is subject to verification; we do not bill insurers directly unless your insurer confirms it, and we do not promise reimbursement.'],
      ['Is this for emergencies?', 'No. Call 911 for life-threatening emergencies.'],
    ],
    help: '<section class="sec alt" aria-labelledby="hl-t"><div class="wrap"><span class="eyebrow">Before you book</span><h2 id="hl-t">What a hotel doctor can help with, and when you need a hospital</h2><p class="sub">The doctor examines you where you are staying, explains the diagnosis in English and tells you clearly if you need tests, a clinic visit or a hospital.</p><div class="incl"><div><b>Common reasons for a visit</b><ul><li><a href="/fever-treatment-cabo-san-lucas/">Fever, cough, sore throat</a>, <a href="/sinus-infection-treatment-cabo/">ear or sinus infections</a></li><li><a href="/food-poisoning-doctor-cabo/">Stomach bug or food poisoning</a></li><li><a href="/uti-treatment-cabo-san-lucas/">Urinary infections</a></li><li>Minor injuries, sprains, cuts and scrapes</li><li><a href="/sunburn-heat-exhaustion-treatment-cabo/">Sunburn, heat exhaustion or dehydration</a></li></ul></div><div><b>Call 911 or go to a hospital instead for</b><ul><li>Chest pain or pressure, or trouble breathing</li><li>Signs of a stroke: face drooping, arm weakness, trouble speaking</li><li>Fainting, seizures or severe confusion</li><li>Severe bleeding, major trauma or a severe allergic reaction</li><li>Pregnancy with bleeding or severe pain</li></ul><p>If the doctor finds you need hospital care, we tell you and help coordinate the next step. See <a href="/emergency-care-cabo/">emergency care in Cabo</a> and <a href="/ambulance-medical-transport-cabo/">ambulance and medical transport</a>.</p></div></div></div></section>',
    rel: '<section class="sec" aria-labelledby="rl-t"><div class="wrap"><span class="eyebrow">Nearby services</span><h2 id="rl-t">More ways to see an English-speaking doctor</h2><div class="incl"><div><b>Where you are</b><ul><li><a href="/english-speaking-doctor-cabo-san-lucas/">English-speaking doctor in Cabo San Lucas</a></li><li><a href="/english-speaking-doctor-san-jose-del-cabo/">English-speaking doctor in San Jos&eacute; del Cabo</a></li><li><a href="/doctor-near-cabo-san-lucas-cruise-port/">Doctor near the Cabo San Lucas cruise port</a></li></ul></div><div><b>How and when</b><ul><li><a href="/">English-speaking walk-in clinic in Cabo San Lucas</a></li><li><a href="/urgent-care-near-me-cabo-san-lucas/">Urgent care in Cabo San Lucas, no appointment</a></li><li><a href="/tourist-medical-clinic-cabo-san-lucas/">Medical clinic for visitors to Cabo</a></li><li><a href="/after-hours-weekend-doctor-cabo/">After-hours doctor, by appointment</a></li><li><a href="/iv-therapy/">Mobile IV therapy at your hotel</a></li><li><a href="/medical-concierge-cabo/">Concierge doctor guide for hotel and villa guests</a></li></ul></div></div></div></section>',
    finT: 'Need a doctor where you are staying?', finP: `${P.home} USD, tax included. We confirm access and the time with you.`, sticky: `Book doctor &middot; ${P.home}`,
  },
  es: {
    file: 'es/medico-a-domicilio-cabo-san-lucas/index.html', bookPage: '/es/reservar/', cred: '#medicos',
    desc: `Un médico va a tu casa, hotel o villa en Los Cabos por ${P.home} USD, impuestos incluidos. Elige fecha en línea y te confirmamos el acceso y la hora.`,
    eye: 'Médico bilingüe · Los Cabos',
    h1: 'Médico a domicilio en Cabo San Lucas: <em>hotel, villa o casa</em>',
    lead: '¿Necesitas un doctor a domicilio? Visitamos casas, hoteles y villas en Los Cabos, desde Cabo San Lucas hasta San José del Cabo.',
    kevin: 'Dr. Kevin González Adame', kRoleS: 'Médico · Cédula', langs: 'Español e inglés', byAv: 'El médico se asigna según disponibilidad.', date: `Elegir fecha y hora · ${P.home}`, kevinLink: 'Ver credenciales', kevinAlt: 'Dr. Kevin González Adame con el uniforme de Cabo Walk-In Clinic',
    perVisit: 'USD, impuestos incluidos',
    book: `Reservar médico · ${P.home}`, ask: 'Preguntar por mi hotel', waText: 'Hola, quiero que un médico me visite. ¿Mi hotel lo permite? Estoy en: ',
    note: 'El acceso al hotel está sujeto a confirmación. Después de reservar te lo confirmamos, junto con la hora de la visita.', note2: 'Reembolso completo si cancelas con 24 horas o más de anticipación, o si tu hotel no nos deja entrar.',
    credV: 'Médico Cirujano y Partero · IPN<br>Cédula 14796516 · Español e inglés', rate: '46 reseñas en Google',
    find: ['D&oacute;nde te hospedas', 'Busca tu hotel o villa', 'Busca por hotel, villa, condominio o zona en Cabo San Lucas, el Corredor y San Jos&eacute; del Cabo. Los acentos son opcionales. Si tu lugar no aparece, usa lo que escribiste. El n&uacute;mero de habitaci&oacute;n va solo en el formulario de reserva.', 'Hotel, villa, condominio o zona', 'Cl&iacute;nica independiente, sin afiliaci&oacute;n con ning&uacute;n hotel. Algunos lugares piden autorizaci&oacute;n previa: confirmamos el acceso contigo antes de la visita. Costa Palmas / La Ribera y Los Cerritos / El Pescadero son primero por cotizaci&oacute;n: no se cobra nada hasta confirmar traslado, precio, horario y acceso.'],
    inEye: 'Qué estás pagando', inT: `Qué incluye la visita de ${P.home}`, inSub: 'Un solo precio en dólares con impuestos incluidos. El médico te dice cuánto cuesta cualquier extra antes de aplicarlo.',
    incl: ['La visita del médico donde estás', 'Revisión, diagnóstico y plan en español o inglés', 'Receta si hace falta', 'Factura detallada'],
    inclT: 'Incluye', quoT: 'Se cotiza aparte', quoted: ['Medicamentos y materiales', '<a href="/lab-tests/">Laboratorio</a> y <a href="/radiology-x-ray-cabo-san-lucas/">rayos X</a>', '<a href="/es/sueros-iv-cabo/">Sueros IV</a>, desde $159 tras una valoración'],
    emerg: 'Dolor de pecho, dificultad para respirar, sangrado abundante o señales de infarto cerebral son emergencias: <strong>llama al 911</strong>. No somos sala de urgencias.',
    howEye: 'Cómo funciona', howT: 'Así llega el médico a tu hotel, resort, villa o casa',
    steps: [['Reservas y pagas', 'Eliges día y hora preferida y nos dices dónde estás.'], ['Confirmamos', 'Revisamos el acceso con el lugar y te confirmamos médico y hora por WhatsApp o teléfono. Hasta entonces la visita no está confirmada.'], ['El médico va contigo', 'Revisión y plan en español o inglés donde estás. Después recibes tu factura.']],
    needT1: 'Hotel o resort', need1: ['Nombre del hotel y número de habitación', 'Hablamos con recepción o seguridad antes de la visita', 'Algunos hoteles piden autorización o no admiten proveedores externos: no podemos garantizar el acceso'],
    needT2: 'Villa, condominio o casa', need2: ['Calle y número, o tu ubicación de Google Maps por WhatsApp', 'Caseta o código del portón y número de unidad', 'Un teléfono para llamarte al llegar'],
    when: 'Recibimos solicitudes en línea las 24 horas. Las visitas de 11 PM a 9 AM son con cita y las confirma un médico. No prometemos una hora de llegada antes de confirmarla.',
    teamEye: 'Quién te visita', teamT: 'Médicos con cédula, con nombre y apellido', teamSub: `El médico se asigna según disponibilidad y te decimos quién va. Puedes verificar cada cédula en el <a href="${SEP}" target="_blank" rel="noopener">Registro Nacional de Profesionistas</a>.`,
    kRole: 'Médico Cirujano y Partero · Instituto Politécnico Nacional', kMeta: 'Clínica, domicilio y videoconsulta · Español e inglés',
    mRole: 'Médico General · Centro de Estudios Universitarios Xochicalco', mMeta: 'Médica, sujeta a disponibilidad · Español e inglés', lic: 'Cédula',
    invT: 'Tu factura', inv: ['Detallada, con los servicios y precios', 'En inglés si tu aseguradora la necesita así', 'Los <a href="/es/seguros-medicos-internacionales-cabo/">seguros de Estados Unidos y Canadá</a> están sujetos a verificación; no prometemos reembolso de la aseguradora'],
    canT: 'Si cambian tus planes', can: ['Cancelas con 24 horas o más: reembolso del 100%', 'Tu hotel niega el acceso y no podemos verte: reembolso del 100%', 'No podemos atenderte: reembolso del 100%', '<a href="/es/politica-de-reembolso/">Leer la política de reembolso</a>'],
    cmpEye: '¿Todavía no decides?', cmpT: 'En tu hotel, en la clínica o por video', cmp: [
      ['home-doctor', 'Médico en tu hotel', P.home, 'Si te sientes muy mal para salir o prefieres quedarte.', 'Reservar visita', 1],
      ['clinic-consult', 'Ven a la clínica', P.clinic, 'Centro de Cabo San Lucas, 9 AM – 11 PM todos los días. También puedes llegar sin cita.', 'Reservar consulta', 0],
      ['video-consult', 'Videoconsulta', P.video, 'Para dudas y síntomas leves. No se cobra en línea; primero confirmamos la hora.', 'Solicitar video', 0]],
    cmpTax: 'USD, impuestos incluidos',
    faqT: 'Preguntas frecuentes',
    faqs: [
      ['¿El médico puede ir a mi hotel?', 'Sí, cuando el hotel lo permite. Atendemos en hoteles, resorts, villas, casas y condominios en Cabo San Lucas, el Corredor Turístico y San José del Cabo. Algunos hoteles piden autorización previa o no admiten proveedores externos: confirmamos el acceso contigo antes de la visita y no podemos garantizarlo.'],
      ['¿Cuánto cuesta el médico a domicilio?', `${P.home} USD por visita con impuestos incluidos, pagados con tarjeta al reservar en línea. Medicamentos, estudios y materiales se cotizan antes.`],
      ['¿Cuándo queda confirmada mi visita?', 'Cuando nuestro equipo te lo dice por WhatsApp o teléfono, después de revisar el acceso al hotel y la agenda del médico. El recibo de pago no es una visita confirmada.'],
      ['¿En cuánto tiempo llega el médico?', 'Depende de dónde estás, del tráfico y de la agenda del médico. Te confirmamos la hora de la visita; no prometemos un tiempo de llegada.'],
      ['¿Tengo que avisar en recepción antes de reservar?', 'No. Reserva primero con tu hotel y número de habitación; nosotros coordinamos la entrada con recepción o seguridad. Algunos hoteles te piden avisar que esperas a un médico.'],
      ['¿Y si mi hotel no deja entrar al médico?', 'Si el hotel niega el acceso y no podemos verte, te reembolsamos el 100% de lo pagado. También puedes venir a nuestra clínica en el centro de Cabo San Lucas.'],
      ['¿Puedo cancelar?', 'Sí. Si cancelas con 24 horas o más de anticipación te reembolsamos el 100%. Para cambios posteriores, escríbenos lo antes posible; la política de reembolso explica qué pasa.'],
      ['¿El médico habla inglés?', 'Sí. Nuestros médicos atienden en español y en inglés.'],
      ['¿Atienden de noche?', 'Las visitas fuera de horario (23:00 a 09:00) son con cita y las confirma un médico.'],
      ['¿Dan factura para el seguro de viaje?', 'Sí. Recibes una factura detallada con los servicios y precios. Los seguros de Estados Unidos y Canadá están sujetos a verificación; no prometemos reembolso de la aseguradora.'],
      ['¿Es una emergencia?', 'Si hay riesgo para la vida, llama al 911. No somos un servicio de urgencias.'],
    ],
    help: '',
    rel: '<section class="sec" aria-labelledby="rl-t"><div class="wrap"><span class="eyebrow">Otros servicios</span><h2 id="rl-t">También en Los Cabos</h2><p class="sub"><a href="/es/medico-a-domicilio-san-jose-del-cabo/">Médico a domicilio en San José del Cabo</a> · <a href="/es/">Clínica sin cita en Cabo San Lucas</a> · <a href="/es/sueros-iv-cabo/">Sueros IV a domicilio</a> · <a href="/es/sueros-iv-para-grupos-cabo/">Sueros IV para grupos</a></p></div></section>',
    finT: '¿Necesitas un médico donde estás?', finP: `${P.home} USD con impuestos. Te confirmamos el acceso y la hora.`, sticky: `Reservar médico · ${P.home}`,
  },
};

const li = (a) => `<ul>${a.map((x) => `<li>${x}</li>`).join('')}</ul>`;
function main(t, lang) {
  const href = (k) => `${t.bookPage}?service=${k}`;
  const bookBtn = `<a class="btn btn--navy" href="${href('home-doctor')}" data-book="home-doctor">${IC.cal}${t.book}</a>`;
  const dateBtn = `<a class="btn btn--navy" href="${href('home-doctor')}" data-book="home-doctor">${IC.cal}${t.date}</a>`;
  const askBtn = `<a class="btn btn--line" href="${WA(t.waText)}" target="_blank" rel="noopener">${IC.wa}${t.ask}</a>`;
  return `<main id="main" class="home4 lp"${lang === 'es' ? ' lang="es"' : ''}>
<section class="h4 hero-doc hero-svc hd" aria-labelledby="h1"><div class="wrap"><div>
<span class="eyebrow">${t.eye}</span>
<h1 id="h1">${t.h1}</h1>
<p class="lead">${t.lead}</p>
<div class="hd-box"><div class="docc"><img src="${KEVIN}" alt="${t.kevinAlt}" width="600" height="800" fetchpriority="high"><span><b>${t.kevin}</b><small>${t.kRoleS} 14796516</small><small class="hd-l">${IC.talk}${t.langs}</small><small class="hd-av">${t.byAv} <a href="${t.cred}">${t.kevinLink}</a></small></span></div>
<p class="price1"><b>${P.home}</b> <span>${t.perVisit}</span></p>
<div class="ctas ctas2">${dateBtn}${askBtn}</div></div>
<ul class="hd-ok"><li>${IC.ok}<span>${t.note}</span></li><li>${IC.ok}<span>${t.note2}</span></li></ul>
</div><figure class="doc-visual hd-v"><img src="${KEVIN}" alt="${t.kevinAlt}" width="600" height="800"><figcaption><b>${t.kevin}</b><span>${t.credV}</span><span>${t.byAv} <a href="${t.cred}">${t.kevinLink}</a></span></figcaption></figure></div></section>

<section class="sec cl-sec" id="find" aria-labelledby="fd-t"><div class="wrap"><span class="eyebrow">${t.find[0]}</span><h2 id="fd-t">${t.find[1]}</h2><p class="sub">${t.find[2]}</p><form class="cl-find" role="search" data-clara-find><label class="vh" for="hd-q">${t.find[3]}</label><input id="hd-q" class="cl-q" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80" placeholder="${t.find[3]}"><ul class="cl-rs" role="list" aria-live="polite"></ul></form><p class="cl-fine">${t.find[4]}</p></div></section>

<section class="sec" aria-labelledby="pr-t"><div class="wrap"><span class="eyebrow">${t.inEye}</span><h2 id="pr-t">${t.inT}</h2><p class="sub">${t.inSub}</p><div class="incl"><div><b>${t.inclT}</b>${li(t.incl)}</div><div><b>${t.quoT}</b>${li(t.quoted)}</div></div><p class="note">${t.emerg}</p></div></section>

<section class="sec alt" aria-labelledby="st-t"><div class="wrap"><span class="eyebrow">${t.howEye}</span><h2 id="st-t">${t.howT}</h2><ol class="steps4">${t.steps.map(([b, s]) => `<li><b>${b}</b><span>${s}</span></li>`).join('')}</ol><div class="incl" style="margin-top:16px"><div><b>${t.needT1}</b>${li(t.need1)}</div><div><b>${t.needT2}</b>${li(t.need2)}</div></div><p class="sub" style="margin:16px 0 0">${t.when}</p></div></section>

<section class="sec" id="medicos" aria-labelledby="tm-t"><div class="wrap"><span class="eyebrow">${t.teamEye}</span><h2 id="tm-t">${t.teamT}</h2><p class="sub">${t.teamSub}</p><div class="docs"><div class="dcard"><img src="${KEVIN}" alt="${t.kevin}" width="600" height="800" loading="lazy"><div class="b"><h3>${t.kevin}</h3><span class="role">${t.kRole}</span><span class="meta">${t.kMeta}</span><span class="lic">${t.lic} 14796516</span></div></div><div class="dcard"><img src="${MYRIAM}" alt="Dra. Myriam Aisse Palacios Alarc&oacute;n" width="480" height="480" loading="lazy"><div class="b"><h3>Dra. Myriam Aisse Palacios Alarc&oacute;n</h3><span class="role">${t.mRole}</span><span class="meta">${t.mMeta}</span><span class="lic">${t.lic} 11664989</span></div></div></div><div class="incl" style="margin-top:16px"><div><b>${t.invT}</b>${li(t.inv)}</div><div><b>${t.canT}</b>${li(t.can)}</div></div></div></section>

<section class="sec alt" aria-labelledby="cp-t"><div class="wrap"><span class="eyebrow">${t.cmpEye}</span><h2 id="cp-t">${t.cmpT}</h2><div class="cmp3">${t.cmp.map(([k, n, p, d, b, on]) => `<div${on ? ' class="on"' : ''}><h3>${n}</h3><span><span class="v">${p}</span> <small>${t.cmpTax}</small></span><p>${d}</p><a class="btn ${on ? 'btn--navy' : 'btn--line'}" href="${href(k)}" data-book="${k}">${b} &middot; ${p}</a></div>`).join('')}</div></div></section>

<section class="sec" aria-labelledby="fq-t"><div class="wrap"><h2 id="fq-t">${t.faqT}</h2>${t.faqs.map(([q, a]) => `<details class="faq"><summary>${q}</summary><p>${a}</p></details>`).join('')}</div></section>
${t.help}
${reviews(lang, ['rachael', 'estefany', 'valeria', 'guille'], t.help ? 'sec' : 'sec alt')}
${t.rel}
<section class="sec"><div class="wrap"><div class="final4"><div><h2>${t.finT}</h2><p>${t.finP}</p></div><div class="ctas">${bookBtn}${askBtn}</div></div></div></section>
</main>`;
}

const ENT = { amp: '&', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', middot: '·', eacute: 'é', aacute: 'á', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', hellip: '…' };
const txt = (x) => x.replace(/<[^>]+>/g, '').replace(/&(\w+);/g, (m, e) => ENT[e] || m);

for (const lang of ['en', 'es']) {
  const t = T[lang], f = join(root, t.file);
  let h = readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
  const set = (re, fn) => { if (!re.test(h)) throw new Error(`${t.file}: pattern missing ${re}`); h = h.replace(re, fn); };
  set(/<main id="main"[\s\S]*<\/main>/, () => main(t, lang));
  h = h.replace(/<style id="hd-css">[\s\S]*?<\/style>\n?/, '').replace('</head>', () => HD_CSS + '\n</head>').replace(/(<meta (?:name="description"|property="og:description"|name="twitter:description") content=")[^"]*/g, (_, x) => x + t.desc);
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', ...(lang === 'es' ? { inLanguage: 'es' } : {}), mainEntity: t.faqs.map(([q, a]) => ({ '@type': 'Question', name: txt(q), acceptedAnswer: { '@type': 'Answer', text: txt(a) } })) };
  set(/<script type="application\/ld\+json">\{"@context":\s*"https:\/\/schema\.org",\s*"@type":\s*"FAQPage"[\s\S]*?<\/script>/, () => `<script type="application/ld+json">${JSON.stringify(ld)}</script>`);
  set(/<div class="stickybar"><a class="btn btn--call"[^>]*>[^<]*<\/a>/, () => `<div class="stickybar"><a class="btn btn--call" href="${t.bookPage}?service=home-doctor" data-book="home-doctor">${t.sticky}</a>`);
  writeFileSync(f, h);
  console.log('doctor page', t.file);
}
