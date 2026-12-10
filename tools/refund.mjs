// V12.1 refund policy, EN (/refund-policy/) and ES (/es/politica-de-reembolso/). Idempotent.
// usage: node tools/refund.mjs && node tools/chrome.mjs
// Rules come from CLAUDE.md / api/_catalog.json (groupIv._doc). Do not add penalties, fees or surcharges here
// without an owner decision: changes in the number of group participants are reviewed with the client in writing.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const CAT = JSON.parse(readFileSync(join(root, 'api/_catalog.json'), 'utf8'));
const G = CAT.groupIv;
const SITE = 'https://www.cabowalkinclinic.com';
const WA = 'https://wa.me/5216242261023';
const UPDATED = { en: 'December 10, 2026', es: '10 de diciembre de 2026' };

const P = {
  en: {
    path: '/refund-policy/',
    title: 'Refund Policy | Cabo Walk-In Clinic',
    desc: 'Refund policy of Cabo Walk-In Clinic: cancelling 24 hours before, hotel access denied, group IV deposits, video visits and when you get your money back.',
    crumb: 'Refund policy',
    h1: 'Refund policy',
    body: [
      ['What is charged online', `<p>Clinic visits, doctor house calls and IV therapy booked online are paid in full by card through Stripe when you book; the page shows the price and the optional tip before you pay. If we cannot attend you, we refund 100% of what you paid. You can also walk in to the clinic without a booking and pay there. Video visits, quotes (lab tests, X-ray, nursing) and group IV requests are never charged when you send the request.</p>`],
      ['Video consultations', `<p>Video visits are not paid online by card on this site. Our team confirms the time first and then sends you the payment instructions. If we are unable to help you by video, the visit is refunded.</p>`],
      ['Cancellations', `<p>We refund 100% of what you paid if you cancel at least 24 hours before your visit, if your hotel or venue denies access and we cannot provide the service, or if we cannot attend you.</p><p>If you need to cancel later than that, tell us as soon as possible: if our team has not yet left for your location, we refund 100% of what you paid.</p>`],
      ['Group IV therapy', `<ul><li>Sending a group request is free: you get a folio and a quote, and nothing is charged.</li><li>Before any payment, our team confirms venue access, staff, supplies and capacity. Only then do we send one secure link for a 50% deposit, showing the total, the deposit and the balance due on the day of the service.</li><li>The individual medical assessment happens on the day of the service, before each IV. The doctor may decide that an IV is not appropriate for someone; an IV is never guaranteed for every participant.</li><li>Access to hotels, villas, marinas and yachts is not guaranteed. If the venue denies access and we cannot provide the service, we refund what was paid for the service not provided.</li><li>If the number of participants changes, tell us as soon as possible; the team reviews the quote with you in writing before the service. No charges, penalties or surcharges are ever added automatically.</li></ul>`],
      ['Lab tests and X-ray', `<p>These are coordinated with licensed providers. Before any payment we confirm the study, the provider, availability, preparation and the price.</p>`],
      ['Service issues', `<p>If you are unhappy with a service, message us on WhatsApp within 48 hours at <a href="${WA}?text=Hi%21%20I%20have%20a%20question%20for%20Cabo%20Walk-In%20Clinic." target="_blank" rel="noopener">+52 (624) 226 1023</a> and we will review your case. Refunds go back to the original card through Stripe.</p>`],
    ],
    other: 'Leer en español',
  },
  es: {
    path: '/es/politica-de-reembolso/',
    title: 'Política de reembolso | Cabo Walk-In Clinic',
    desc: 'Política de reembolso de Cabo Walk-In Clinic: cancelar con 24 horas, hotel que niega el acceso, anticipos de sueros para grupos, videoconsultas y devoluciones.',
    crumb: 'Política de reembolso',
    h1: 'Política de reembolso',
    body: [
      ['Qué se cobra en línea', `<p>La consulta en clínica, el médico a domicilio y la terapia IV reservados en línea se pagan completos con tarjeta a través de Stripe al reservar; antes de pagar ves el precio y la propina opcional. Si no podemos atenderte, te reembolsamos el 100% de lo pagado. También puedes venir a la clínica sin cita y pagar ahí. Las videoconsultas, las cotizaciones (laboratorio, rayos X, enfermería) y las solicitudes de sueros para grupos nunca se cobran al enviar la solicitud.</p>`],
      ['Videoconsultas', `<p>Las videoconsultas no se pagan con tarjeta en este sitio. Nuestro equipo confirma primero el horario y después te envía las instrucciones de pago. Si no podemos ayudarte por video, se reembolsa la consulta.</p>`],
      ['Cancelaciones', `<p>Te reembolsamos el 100% de lo pagado si cancelas con 24 horas o más de anticipación, si tu hotel o el lugar niega el acceso y no podemos prestar el servicio, o si no podemos atenderte.</p><p>Si necesitas cancelar después, avísanos lo antes posible: si nuestro equipo aún no ha salido hacia tu ubicación, te reembolsamos el 100% de lo pagado.</p>`],
      ['Sueros IV para grupos', `<ul><li>Enviar una solicitud de grupo es gratis: recibes un folio y una cotización, y no se cobra nada.</li><li>Antes de cualquier pago, nuestro equipo confirma el acceso al lugar, el personal, los insumos y la capacidad. Solo entonces enviamos un único enlace seguro para un anticipo del 50%, con el total, el anticipo y el saldo a pagar el día del servicio.</li><li>La valoración médica individual se hace el día del servicio, antes de cada suero. El médico puede decidir que un suero no es adecuado para alguien; nunca se garantiza un suero para cada participante.</li><li>No garantizamos el acceso a hoteles, villas, marinas ni yates. Si el lugar niega el acceso y no podemos prestar el servicio, devolvemos lo pagado por el servicio no prestado.</li><li>Si cambia el número de participantes, avísanos lo antes posible; el equipo revisa la cotización contigo por escrito antes del servicio. Nunca se agregan cargos, penalizaciones ni recargos automáticos.</li></ul>`],
      ['Laboratorio y rayos X', `<p>Se coordinan con proveedores con licencia. Antes de cualquier pago confirmamos el estudio, el proveedor, la disponibilidad, la preparación y el precio.</p>`],
      ['Problemas con un servicio', `<p>Si no quedaste satisfecho con un servicio, escríbenos por WhatsApp dentro de las 48 horas al <a href="${WA}?text=Hola%2C%20tengo%20una%20pregunta%20para%20Cabo%20Walk-In%20Clinic." target="_blank" rel="noopener">+52 (624) 226 1023</a> y revisaremos tu caso. Los reembolsos se devuelven a la tarjeta original a través de Stripe.</p>`],
    ],
    other: 'Read in English',
  },
};
if (G.minEligible !== 6 || G.depositShare !== 0.5) throw new Error('group rule changed: review the refund policy copy');

const main = (lang) => {
  const d = P[lang], o = P[lang === 'en' ? 'es' : 'en'];
  return `<main id="main" class="sec legal"><div class="wrap" style="max-width:820px"><h1 style="color:var(--navy)">${d.h1}</h1><p>${lang === 'es' ? 'Última actualización' : 'Last updated'}: ${UPDATED[lang]}. <a href="${o.path}" hreflang="${lang === 'en' ? 'es' : 'en'}">${d.other}</a></p>\n` +
    d.body.map(([h, b]) => `<h2>${h}</h2>${b}`).join('\n') + `\n</div></main>`;
};

function render(lang, shell) {
  const d = P[lang];
  let h = shell;
  const set = (re, fn) => { if (!re.test(h)) throw new Error('pattern missing ' + re); h = h.replace(re, fn); };
  set(/<title>[\s\S]*?<\/title>/, () => `<title>${d.title}</title>`);
  set(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${d.desc}">`);
  set(/<meta property="og:title" content="[^"]*">/, () => `<meta property="og:title" content="${d.title}">`);
  set(/<meta property="og:description" content="[^"]*">/, () => `<meta property="og:description" content="${d.desc}">`);
  set(/<link rel="canonical" href="[^"]*">/, () => `<link rel="canonical" href="${SITE}${d.path}">`);
  h = h.replace(/<meta property="og:url" content="[^"]*">/, () => `<meta property="og:url" content="${SITE}${d.path}">`);
  h = h.replace(/<meta property="og:locale" content="[^"]*">/, () => `<meta property="og:locale" content="${lang === 'es' ? 'es_MX' : 'en_US'}">`);
  set(/"position": 2, "name": "[^"]*", "item": "[^"]*"/, () => `"position": 2, "name": "${d.crumb}", "item": "${SITE}${d.path}"`);
  if (lang === 'es') h = h.replace(/"position": 1, "name": "Home", "item": "[^"]*"/, () => `"position": 1, "name": "Inicio", "item": "${SITE}/es/"`);
  set(/<main id="main"[\s\S]*<\/main>/, () => main(lang));
  if (lang === 'es') {
    h = h.replace(/<html lang="[^"]*"/, '<html lang="es"');
    // Spanish mobile bar (chrome.mjs then adds call, directions and WhatsApp icons)
    set(/<div class="stickybar">[\s\S]*?<\/div>(?=\s*<script)/, () => '<div class="stickybar"><a class="btn btn--call" href="/es/reservar/" data-book="">Reservar</a></div>');
  }
  return h;
}

const en = readFileSync(join(root, 'refund-policy/index.html'), 'utf8');
writeFileSync(join(root, 'refund-policy/index.html'), render('en', en));
const esFile = join(root, 'es/politica-de-reembolso/index.html');
mkdirSync(dirname(esFile), { recursive: true });
writeFileSync(esFile, render('es', existsSync(esFile) ? readFileSync(esFile, 'utf8') : en));
console.log('refund policy: /refund-policy/ and /es/politica-de-reembolso/ (run node tools/chrome.mjs next)');
