/* Cabo Walk-In Clinic booking wizard v18 (V28: Clara guide in the bottom bar, one-tap booking from a hotel/zone, quote-first zones; V19: selected service always visible, place for IV drips; pay in full at booking, optional tip; owner 2026-12-07) (vanilla JS, EN/ES). Mounts as a modal on [data-book] clicks, or inline in #cwcb-inline.
   The service list between the SV markers is generated from api/_catalog.json by tools/catalog.mjs (do not edit by hand).
   Prices are for display only: /api/checkout and /api/request read the catalog on the server.
   Flow (2026-12-07): services the catalog marks "deposit" are paid in full by card when booked (100% refund if we cannot
   attend); video consultations and quotes are requests (no charge). Group IV keeps its own deposit flow. */
(function () {
  'use strict';
  var TZ = 'America/Mazatlan';
  var WA = '5216242261023';
  /*IVC*/var IVC = {"iv-hydration":{"img":"/images/iv/photo/brand/hydration-480.webp","en":"Sun, heat or a long beach day","es":"Sol, calor o un día largo de playa","u":"/iv-therapy/hydration/"},"iv-recovery":{"img":"/images/iv/photo/brand/recovery-480.webp","en":"The morning after a celebration","es":"La mañana después de una celebración","u":"/hangover-iv-drip-cabo-san-lucas/"},"iv-immune":{"img":"/images/iv/photo/brand/immune-480.webp","en":"Feeling run-down on your trip","es":"Si te sientes cansado durante el viaje","u":"/immune-boost-iv-drip-los-cabos/"},"iv-postflight":{"img":"/images/iv/photo/brand/post-flight-480.webp","en":"Arriving after a long flight","es":"Al llegar de un vuelo largo","u":"/jet-lag-post-flight-iv-los-cabos/"},"iv-glow":{"img":"/images/iv/photo/brand/glow-480.webp","en":"Spa and self-care days","es":"Días de spa y descanso","u":"/iv-therapy/glow/"},"iv-athletic":{"img":"/images/iv/photo/brand/athletic-480.webp","en":"After golf, hiking or a workout","es":"Después de golf, caminata o ejercicio","u":"/iv-therapy/athletic-recovery/"},"iv-total-wellness":{"img":"/images/iv/photo/brand/total-wellness-480.webp","en":"A general wellness drip","es":"Un suero de bienestar general","u":"/iv-therapy/total-wellness/"},"iv-nad":{"img":"/images/iv/photo/brand/nad-480.webp","en":"After a medical screening","es":"Tras valoración médica","u":"/iv-therapy/nad-plus/"}};/*/IVC*/
  /*ZN*/var ZN = [{"a":"Médano","q":0,"al":["medano beach","playa el medano","el medano"],"pr":99},{"a":"Cabo San Lucas · RIU","q":0,"al":[],"pr":99},{"a":"Marina · Centro","q":0,"al":["downtown","cabo san lucas","marina cabo san lucas"],"pr":99},{"a":"Pedregal · Land’s End","q":0,"al":["lands end","el pedregal"],"pr":99},{"a":"Pacífico · Quivira","q":0,"al":["pacific side","quivira"],"pr":99},{"a":"Pacífico · Diamante","q":0,"al":["diamante"],"pr":99},{"a":"Corredor · Cabo del Sol","q":0,"al":["tourist corridor","corredor turistico","cabo del sol"],"pr":12},{"a":"Corredor · Santa María y Chileno","q":0,"al":["santa maria","chileno"],"pr":12},{"a":"Corredor · El Tule y El Dorado","q":0,"al":["el tule","el dorado","cabo real"],"pr":12},{"a":"Palmilla · Costa Azul","q":0,"al":["palmilla","costa azul"],"pr":99},{"a":"San José del Cabo","q":0,"al":["sjd","san jose","zona hotelera san jose"],"pr":99},{"a":"Puerto Los Cabos","q":0,"al":["la playita"],"pr":11},{"a":"Costa Palmas · La Ribera","q":1,"al":["east cape","la ribera","costa palmas"],"pr":99},{"a":"Los Cerritos · El Pescadero","q":1,"al":["cerritos","pescadero"],"pr":99}];/*/ZN*/
  /*SV*/var SV = [{"k":"clinic-consult","n":{"en":"Walk-in clinic visit","es":"Consulta en clínica"},"p":99,"g":"doctor","m":false,"pay":"deposit"},{"k":"home-doctor","n":{"en":"Doctor house call","es":"Médico a domicilio"},"p":189,"g":"doctor","m":true,"pay":"deposit"},{"k":"video-consult","n":{"en":"Video doctor consultation","es":"Videoconsulta médica"},"p":59,"g":"doctor","m":false,"pay":"request"},{"k":"iv-hydration","n":{"en":"IV Hydration Drip","es":"Suero de hidratación"},"p":159,"g":"iv","m":true,"pay":"deposit"},{"k":"iv-recovery","n":{"en":"IV Recovery Drip","es":"Suero de recuperación"},"p":159,"g":"iv","m":true,"pay":"deposit"},{"k":"iv-immune","n":{"en":"IV Immune Support","es":"Suero de apoyo inmune"},"p":169,"g":"iv","m":true,"pay":"deposit"},{"k":"iv-postflight","n":{"en":"IV Post-Flight Reset","es":"Suero post-vuelo"},"p":169,"g":"iv","m":true,"pay":"deposit"},{"k":"iv-glow","n":{"en":"IV Glow Drip","es":"Suero Glow"},"p":169,"g":"iv","m":true,"pay":"deposit"},{"k":"iv-athletic","n":{"en":"IV Athletic Recovery","es":"Suero de recuperación deportiva"},"p":169,"g":"iv","m":true,"pay":"deposit"},{"k":"iv-nad","n":{"en":"NAD+ IV","es":"Suero NAD+"},"p":279,"g":"iv","m":true,"pay":"deposit"},{"k":"iv-total-wellness","n":{"en":"Total Wellness IV","es":"Suero Total Wellness"},"p":189,"g":"iv","m":true,"pay":"deposit"},{"k":"iv-group","n":{"en":"Group IV (6+ people)","es":"Sueros para grupos (6+)"},"p":119,"g":"iv","m":true,"pay":"group"},{"k":"nursing","n":{"en":"Nursing care","es":"Enfermería"},"p":null,"g":"care","m":true,"pay":"quote"},{"k":"lab","n":{"en":"Laboratory tests","es":"Estudios de laboratorio"},"p":null,"g":"care","m":false,"pay":"quote"},{"k":"xray","n":{"en":"X-ray (with radiology partners)","es":"Rayos X (con radiólogos colaboradores)"},"p":null,"g":"care","m":false,"pay":"quote"},{"k":"insurance-check","n":{"en":"Insurance verification","es":"Verificación de seguro"},"p":0,"g":"care","m":false,"pay":"request"},{"k":"partner","n":{"en":"Hotel / concierge partnership","es":"Convenio con hotel o concierge"},"p":null,"g":"b2b","m":false,"pay":"quote","hidden":true},{"k":"test-pago","n":{"en":"Test payment (internal)","es":"Pago de prueba (interno)"},"p":2,"g":"test","m":false,"pay":"deposit","hidden":true}];/*SV-END*/
  var L = /^es/i.test(document.documentElement.lang || '') ? 'es' : 'en';
  var T = {
    en: {
      months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
      wd: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'], locale: 'en-US',
      groups: { doctor: 'Doctor visits', iv: 'IV therapy · after a medical assessment', care: 'Tests, nursing & insurance', b2b: 'Business', test: 'Internal test' },
      quote: 'Quote', free: 'Free', book: 'Book or request care', cont: 'Continue', choose: 'Choose a service', close: 'Close', back: '&larr; Back', edit: '&larr; Edit',
      when: 'Preferred date & time', tz: 'Preferred time (Cabo time)', asap: 'Earliest available', prevM: 'Previous month', nextM: 'Next month',
      noSlots: 'No more clinic-hour slots today. Choose "Earliest available" or another day. After-hours visits (11 PM&ndash;9 AM) are by appointment and subject to doctor confirmation.',
      timesFine: 'Times are preferences. Our team confirms the exact time with you. We receive online requests 24/7; visits outside clinic hours (9 AM&ndash;11 PM) depend on doctor availability.',
      chooseTime: 'Choose a time', chooseDate: 'Choose a date', details: 'Your details', name: 'Full name *', phone: 'WhatsApp / phone *', email: 'Email (for your receipt)',
      loc: 'Hotel / villa and room, or address *', notes: 'Access notes (optional)', notesPh: 'Room number, gate code, parking. Please share symptoms with the doctor, not here.',
      insurer: 'Insurance company (optional)', insurerFine: 'Do not upload or type policy numbers here. We ask for documents privately after we contact you.', people: 'Number of people', perPerson: '/ person (6+)',
      review: 'Review', reviewT: 'Review & send', reviewPay: 'Review & pay', svc: 'Service', date: 'Date', time: 'Time', nm: 'Name', ph: 'Phone', em: 'Email', lc: 'Location', price: 'Price',
      payDep: 'Pay and book', opening: 'Opening secure payment&hellip;', payCancelled: 'The payment was not completed and nothing was charged. Your details are saved: you can pay below.', reqNoPay: 'Request without paying now', reqClinic: 'Request appointment · pay at the clinic', depNow: 'Pay now by card',
      send: 'Request availability', sendQuote: 'Request a quote', viaWa: 'Send on WhatsApp instead', depRow: 'Service (card)', depOpt: 'Service (card)', balRow: 'Balance after the service',
      fineDep: 'You pay the full price by card with Stripe. Payment received is not a confirmed visit yet: our team confirms access and the exact time by WhatsApp or phone. 100% refund if you cancel at least 24 hours before, if your hotel denies access and we cannot see you, or if we cannot attend you (<a href="/refund-policy/">refund policy</a>).',
      fineClinic: 'You pay the full price by card with Stripe. Our team confirms the exact time by WhatsApp or phone. 100% refund if you cancel at least 24 hours before or if we cannot attend you (<a href="/refund-policy/">refund policy</a>).',
      arrive: 'Arrival date & preferred time', place: 'Where would you like it? *', plClinic: 'Your clinic, downtown', plStay: 'My hotel, villa or home', plYacht: 'A yacht', plClinicLoc: 'At our clinic, downtown Cabo San Lucas', yachtT: 'For a yacht, we first confirm the marina, the captain&rsquo;s permission and any boat transfer, so there is nothing to pay yet.', yachtB: 'Ask for a yacht quote on WhatsApp', yachtWa: 'Hi! I would like a quote for an IV on a yacht: ',
      fineReq: 'This is a request, not a confirmed appointment. Nothing is charged now: our team confirms availability and price by WhatsApp or phone.',
      fineVideo: 'Video consultations are confirmed by our team first; we then send you the payment instructions.',
      walkIn: 'You can also walk in without a booking, 9 AM&ndash;11 PM daily.', emergency: 'Not for emergencies &mdash; call 911 or go to the nearest hospital.',
      sending: 'Sending&hellip;', okT: 'Request received', okLead: 'Your folio', okStatus: 'Status: received, pending confirmation. It is not confirmed yet and nothing has been charged.',
      okNext: 'We will contact you by WhatsApp or phone. Keep your folio for any question.', okWa: 'Message us on WhatsApp',
      failT: 'We could not register your request', failLead: 'Please send it on WhatsApp or call +52 624 226 1023 so it is not lost.', failWa: 'Send on WhatsApp',
      waDone: 'Send the WhatsApp message to complete your request.', waDoneFine: 'If WhatsApp did not open, use the button below or call +52 (624) 226 1023.', openWa: 'Open WhatsApp',
      eName: 'Please enter your name.', ePhone: 'Please enter a valid WhatsApp / phone number.', eEmail: 'That email does not look right.', eLoc: 'Please tell us your hotel / villa and room, or address.',
      waHi: 'Hi! I would like to request: ', waOn: ' on ', waCabo: ' (Cabo time).', waName: 'Name: ', waPhone: 'Phone: ', waEmail: 'Email: ', waLoc: 'Location: ', waNotes: 'Access notes: ',
      tipT: 'Tip for the care team (optional)', tipNone: 'No tip', tipOther: 'Other', tipAmt: 'Tip amount in USD', tipRow: 'Tip', nowRow: 'Charged now (card)',
      tipFine: 'The tip is voluntary and goes to the team that cares for you. It does not change the price of the service.'
    },
    es: {
      months: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
      wd: ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'], locale: 'es-MX',
      groups: { doctor: 'Consultas médicas', iv: 'Terapia IV · tras valoración médica', care: 'Estudios, enfermería y seguros', b2b: 'Empresas', test: 'Prueba interna' },
      quote: 'Cotización', free: 'Sin costo', book: 'Reservar o solicitar atención', cont: 'Continuar', choose: 'Elige un servicio', close: 'Cerrar', back: '&larr; Atrás', edit: '&larr; Editar',
      when: 'Fecha y hora preferidas', tz: 'Hora preferida (hora de Cabo)', asap: 'Lo antes posible', prevM: 'Mes anterior', nextM: 'Mes siguiente',
      noSlots: 'Ya no hay horarios de clínica hoy. Elige "Lo antes posible" u otro día. Las visitas fuera de horario (23:00&ndash;09:00) son con cita y sujetas a confirmación médica.',
      timesFine: 'Los horarios son preferencias; nuestro equipo te confirma la hora exacta. Recibimos solicitudes en línea 24/7; la atención fuera del horario de clínica (9:00&ndash;23:00) depende de la disponibilidad médica.',
      chooseTime: 'Elige una hora', chooseDate: 'Elige una fecha', details: 'Tus datos', name: 'Nombre completo *', phone: 'WhatsApp / teléfono *', email: 'Correo (para tu comprobante)',
      loc: 'Hotel / villa y habitación, o domicilio *', notes: 'Indicaciones de acceso (opcional)', notesPh: 'Habitación, código de acceso, estacionamiento. Los síntomas compártelos con el médico, no aquí.',
      insurer: 'Aseguradora (opcional)', insurerFine: 'No escribas ni subas números de póliza aquí. Pedimos los documentos de forma privada cuando te contactemos.', people: 'Número de personas', perPerson: '/ persona (6+)',
      review: 'Revisar', reviewT: 'Revisar y enviar', reviewPay: 'Revisar y pagar', svc: 'Servicio', date: 'Fecha', time: 'Hora', nm: 'Nombre', ph: 'Teléfono', em: 'Correo', lc: 'Ubicación', price: 'Precio',
      payDep: 'Pagar y reservar', opening: 'Abriendo el pago seguro&hellip;', payCancelled: 'El pago no se completó y no se cobró nada. Tus datos están guardados: puedes pagar abajo.', reqNoPay: 'Solicitar sin pagar ahora', reqClinic: 'Solicitar cita · pago en la clínica', depNow: 'Pagar ahora con tarjeta',
      send: 'Solicitar disponibilidad', sendQuote: 'Solicitar cotización', viaWa: 'Enviar por WhatsApp', depRow: 'Servicio (tarjeta)', depOpt: 'Servicio (tarjeta)', balRow: 'Saldo después del servicio',
      fineDep: 'Pagas el precio completo con tarjeta mediante Stripe. El pago recibido todavía no es una visita confirmada: nuestro equipo te confirma el acceso y la hora exacta por WhatsApp o teléfono. Reembolso del 100% si cancelas con 24 horas o más de anticipación, si tu hotel niega el acceso y no podemos verte, o si no podemos atenderte (<a href="/es/politica-de-reembolso/">política de reembolso</a>).',
      fineClinic: 'Pagas el precio completo con tarjeta mediante Stripe. Nuestro equipo te confirma la hora exacta por WhatsApp o teléfono. Reembolso del 100% si cancelas con 24 horas o más de anticipación o si no podemos atenderte (<a href="/es/politica-de-reembolso/">política de reembolso</a>).',
      arrive: 'Fecha de llegada y hora preferida', place: '¿Dónde lo quieres? *', plClinic: 'En la clínica del centro', plStay: 'Mi hotel, villa o casa', plYacht: 'Un yate', plClinicLoc: 'En nuestra clínica, centro de Cabo San Lucas', yachtT: 'Para un yate confirmamos primero la marina, el permiso del capitán y el traslado en lancha, así que todavía no se paga nada.', yachtB: 'Pedir cotización para yate por WhatsApp', yachtWa: 'Hola, quiero cotizar un suero IV en un yate: ',
      fineReq: 'Es una solicitud, no una cita confirmada. No se cobra nada ahora: nuestro equipo confirma disponibilidad y precio por WhatsApp o teléfono.',
      fineVideo: 'Las videoconsultas las confirma primero nuestro equipo; después te enviamos las instrucciones de pago.',
      walkIn: 'También puedes venir sin cita, de 9:00 a 23:00 todos los días.', emergency: 'No es un servicio de emergencias &mdash; llama al 911 o acude al hospital más cercano.',
      sending: 'Enviando&hellip;', okT: 'Solicitud recibida', okLead: 'Tu folio', okStatus: 'Estado: recibida, pendiente de confirmación. Todavía no está confirmada y no se ha cobrado nada.',
      okNext: 'Te contactaremos por WhatsApp o teléfono. Guarda tu folio para cualquier duda.', okWa: 'Escríbenos por WhatsApp',
      failT: 'No pudimos registrar tu solicitud', failLead: 'Envíala por WhatsApp o llama al +52 624 226 1023 para que no se pierda.', failWa: 'Enviar por WhatsApp',
      waDone: 'Envía el mensaje de WhatsApp para completar tu solicitud.', waDoneFine: 'Si WhatsApp no se abrió, usa el botón o llama al +52 (624) 226 1023.', openWa: 'Abrir WhatsApp',
      eName: 'Escribe tu nombre.', ePhone: 'Escribe un WhatsApp / teléfono válido.', eEmail: 'Ese correo no parece correcto.', eLoc: 'Indica tu hotel / villa y habitación, o domicilio.',
      waHi: '¡Hola! Quiero solicitar: ', waOn: ' el ', waCabo: ' (hora de Cabo).', waName: 'Nombre: ', waPhone: 'Teléfono: ', waEmail: 'Correo: ', waLoc: 'Ubicación: ', waNotes: 'Indicaciones de acceso: ',
      tipT: 'Propina para el equipo (opcional)', tipNone: 'Sin propina', tipOther: 'Otra', tipAmt: 'Monto de la propina en USD', tipRow: 'Propina', nowRow: 'Se cobra ahora (tarjeta)',
      tipFine: 'La propina es voluntaria y es para el equipo que te atiende. No cambia el precio del servicio.'
    }
  }[L];
  /* V2: the "where are you staying?" step (mobile services, place unknown); on with the stay module only */
  var W = L === 'es' ? { t: '\u00bfD\u00f3nde te hospedas?', q: 'Hotel, villa, condominio o zona', ph: 'Ej. Riu Palace, Pedregal, una direcci\u00f3n', fine: 'Confirmamos el acceso con la propiedad despu\u00e9s de tu solicitud: elegir un lugar no garantiza el acceso ni significa un convenio. Si la propiedad no lo permite, te reembolsamos el 100%.', clinic: 'Prefiero ir a la cl\u00ednica', group: 'Grupo de 6 o m\u00e1s', zone: '\u00bfEn qu\u00e9 zona est\u00e1?', other: 'Otro lugar (cotizamos antes de cobrar)', room: 'Habitaci\u00f3n, villa o indicaciones de acceso (opcional)', incl: 'Incluye', iHome: 'Visita del m\u00e9dico, revisi\u00f3n y plan de tratamiento. Medicinas, estudios e imagen se cobran aparte.', iClinic: 'Consulta, revisi\u00f3n y plan de tratamiento. Medicinas, estudios e imagen se cobran aparte.', iIv: 'El suero, aplicado por una enfermera despu\u00e9s de una valoraci\u00f3n m\u00e9dica.', roomFine: 'Solo la ve el equipo que te atiende.' }
    : { t: 'Where are you staying?', q: 'Hotel, villa, condo or area', ph: 'E.g. Riu Palace, Pedregal, a street address', fine: 'We confirm access with the property after your request: choosing a place does not guarantee access or mean a partnership. If the property does not allow it, we refund 100%.', clinic: 'I prefer to visit the clinic', group: 'Group of 6 or more', zone: 'Which area is it in?', other: 'Somewhere else (we quote before charging)', room: 'Room, villa number or access notes (optional)', incl: 'Includes', iHome: 'Doctor visit, exam and treatment plan. Medicines, tests and imaging are extra.', iClinic: 'Doctor consultation, exam and treatment plan. Medicines, tests and imaging are extra.', iIv: 'The IV, given by a nurse after a medical screening.', roomFine: 'Only the team caring for you sees it.' };
  var T2 = {
    en: { grpT: 'Group IV therapy &middot; 6+ people', grpD: '$119 per person when 6 or more choose eligible drips (any mix). NAD+ keeps its price and does not count toward the 6. 50% deposit only after we confirm.', grpGo: 'Build your group quote', nadNote: 'Not part of group pricing', change: 'Change', at: 'Place:', byQuote: 'By quote · nothing charged now', sendQ: 'Send quote request · nothing charged', ivPick: 'Choose your IV therapy',
      quoteFine: 'Quote first: our team confirms travel, price, time and access with you before anything is charged. A request is not a confirmed visit yet.' },
    es: { grpT: 'Sueros para grupos &middot; 6+ personas', grpD: '$119 por persona cuando 6 o m\u00e1s eligen sueros elegibles (cualquier mezcla). NAD+ conserva su precio y no cuenta para los 6. Anticipo del 50% solo despu\u00e9s de confirmar.', grpGo: 'Armar cotizaci\u00f3n de grupo', nadNote: 'Sin precio de grupo', change: 'Cambiar', at: 'Lugar:', byQuote: 'Por cotizaci\u00f3n \u00b7 sin cargo ahora', sendQ: 'Enviar solicitud de cotizaci\u00f3n \u00b7 sin cargo', ivPick: 'Elige tu suero IV',
      quoteFine: 'Primero cotizamos: el equipo confirma contigo traslado, precio, horario y acceso antes de cualquier cargo. Una solicitud todav\u00eda no es una visita confirmada.' }
  }[L];
  /* booking draft for Clara's "resume": this tab only (sessionStorage), never name, phone, room, notes or health data; offered once per draft */
  var DRAFT = null, resumeOffered = true;
  try { var dj = JSON.parse(sessionStorage.getItem('cwc_draft') || 'null'); if (dj && dj.d && dj.d.k) { DRAFT = dj.d; resumeOffered = !!dj.o; } } catch (e) {}
  function saveDraft() { try { if (DRAFT) sessionStorage.setItem('cwc_draft', JSON.stringify({ d: DRAFT, o: resumeOffered ? 1 : 0 })); else sessionStorage.removeItem('cwc_draft'); } catch (e) {} }
  var HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]; /* clinic 9:00-23:00; after-hours 23:00-09:00 by request, doctor confirms */
  var MAX_DAYS = 90;

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(y, m, d) { return y + '-' + pad(m + 1) + '-' + pad(d); }
  function svc(k) { for (var i = 0; i < SV.length; i++) if (SV[i].k === k) return SV[i]; return null; }
  function nm(o) { return o.n[L] || o.n.en; }
  function money(n) { return '$' + (n % 1 ? n.toFixed(2) : n); }
  var TIPS = ['0', '10', '15', '20'];
  function tipUsd(o, S) {
    if (typeof o.p !== 'number' || !(o.p > 0)) return 0;
    if (S.tip === 'c') { var v = parseFloat(String(S.tipC).replace(/[^0-9.]/g, '')); return v > 0 ? Math.min(Math.round(v * 100) / 100, o.p) : 0; }
    return Math.round(o.p * (+S.tip || 0)) / 100;
  }
  function priceTxt(o) { return o.p === null ? T.quote : o.p === 0 ? T.free : o.pay === 'group' ? money(o.p) + ' USD ' + T.perPerson : money(o.p) + ' USD'; }
  function hlabel(h) { return L === 'es' ? pad(h) + ':00' : (h % 12 || 12) + ':00 ' + (h < 12 ? 'AM' : 'PM'); }
  function payable(o) { return o.pay === 'deposit' || o.pay === 'optional'; }

  function cabo() {
    try {
      var p = {};
      new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric' })
        .formatToParts(new Date()).forEach(function (x) { p[x.type] = +x.value; });
      return { y: p.year, m: p.month - 1, d: p.day, h: p.hour };
    } catch (e) {
      var n = new Date(); return { y: n.getFullYear(), m: n.getMonth(), d: n.getDate(), h: n.getHours() };
    }
  }
  function dlabel(s) {
    var a = s.split('-'); var d = new Date(+a[0], +a[1] - 1, +a[2]);
    return d.toLocaleDateString(T.locale, { weekday: 'short', month: 'short', day: 'numeric' });
  }
  function tlabel(t) { return t === 'ASAP' ? T.asap : hlabel(+t.split(':')[0]); }
  /* V6 §21: never send the service (it can reveal a study or treatment) to analytics or ad platforms */
  function track(name, extra) { try { var e = {}; if (extra && extra.value) { e.value = extra.value; e.currency = 'USD'; } if (window.cwcTrack) window.cwcTrack(name, e); } catch (x) {} }
  function attr() { var d = {}; try { var at = JSON.parse(localStorage.getItem('cwc_attr') || '{}'); ['utm_source', 'utm_campaign'].forEach(function (k) { if (at[k]) d[k] = String(at[k]).slice(0, 120); }); d.entry = sessionStorage.getItem('cwc_entry') || ''; } catch (x) {} return d; }

  function Wizard(root, opts) {
    var now = cabo();
    var S = { step: opts.k && svc(opts.k) && !svc(opts.k).hidden && svc(opts.k).pay !== 'group' ? 2 : 1, k: opts.k || '', date: '', time: '', name: '', phone: '', email: '', loc: '', place: 'stay', notes: '', insurer: '', people: '3', err: '', cy: now.y, cm: now.m, done: '', ref: '', busy: false, tip: '15', tipC: '' };
    var inline = !!opts.inline, lastStep = 0;
    try { if (/^iv-/.test(S.k) && JSON.parse(sessionStorage.getItem('cwc_iv') || '{}').place === 'clinic') S.place = 'clinic'; } catch (e) {}
    S.dest = ''; S.destId = ''; S.area = ''; S.quote = false; S.ivOnly = !!opts.ivOnly; S.wq = ''; S.wl = []; S.wz = false; S.room = ''; S.whereOk = false;
    if (!opts.dest && STAY_ON && svc(S.k) && svc(S.k).m) { var gs = getStay(); if (gs && (gs.n || gs.a)) opts.dest = gs; } /* V2: the stay chosen earlier in this tab (any language), shown with "Change" */
    if (opts.dest) { S.dest = opts.dest.n || ''; S.destId = opts.dest.id || ''; S.area = opts.dest.a || ''; S.quote = !!opts.dest.q; S.loc = S.dest || S.area; }
    if (opts.draft) { ['date', 'time', 'dest', 'destId', 'area', 'quote', 'place'].forEach(function (f) { if (opts.draft[f] !== undefined) S[f] = opts.draft[f]; }); S.loc = S.dest || ''; if (S.date && S.date < iso(now.y, now.m, now.d)) { S.date = ''; S.time = ''; } }
    /* back from Stripe without paying: restore the booking at the review step (same device, this tab only) */
    if (opts.confirm) { try { var cv2 = JSON.parse(sessionStorage.getItem('cwcb_pay') || 'null'); if (cv2 && cv2.k === S.k) { for (var ck in cv2) S[ck] = cv2[ck]; S.step = 4; S.busy = false; S.done = ''; } } catch (e) {} S.quote = true; } /* the server asked to confirm first: request only, nothing charged */
    if (opts.cancelled) { try { var sv = JSON.parse(sessionStorage.getItem('cwcb_pay') || 'null'); if (sv && sv.k === S.k) { for (var sk in sv) S[sk] = sv[sk]; S.step = 4; S.busy = false; S.done = ''; S.cancelled = true; } } catch (e) {} }

    function steps() { var h = ''; for (var i = 1; i <= 4; i++) h += '<i class="' + (S.step >= i ? 'on' : '') + '"></i>'; return '<div class="cwcb-st" aria-hidden="true">' + h + '</div>'; }
    function frame(title, body) {
      return '<div class="cwcb-h"><small>Cabo Walk-In Clinic</small><h2 id="cwcb-t">' + title + '</h2>' +
        (inline ? '' : '<button class="cwcb-x" type="button" data-x aria-label="' + T.close + '">&times;</button>') + sel() + (S.done ? '' : steps()) + '</div><div class="cwcb-b" aria-live="polite">' + body + '</div>';
    }

    /* what is being booked, on the date and details steps */
    function pTxt(o) { return S.quote && o.m ? T2.byQuote : priceTxt(o); }
    function sel() {
      var o = svc(S.k); if (!o || S.done || S.step < 2 || S.step > 3) return '';
      var h = '<p class="cwcb-sel"><b>' + (isIv(o) ? '1 &times; ' : '') + esc(nm(o)) + '</b><span>' + esc(pTxt(o)) + '</span><button type="button" class="cwcb-ch" data-chsvc>' + T2.change + '</button></p>';
      if (o.m && (S.dest || S.area) && !(isIv(o) && S.place !== 'stay')) h += '<p class="cwcb-place"><span>' + T2.at + ' <b>' + esc(S.dest || S.area) + '</b>' + (S.dest && S.area ? ' <small>' + esc(S.area) + '</small>' : '') + '</span><button type="button" class="cwcb-ch" data-chplace>' + T2.change + '</button></p>';
      return h;
    }
    function isIv(o) { return o.g === 'iv' && o.pay === 'deposit'; }
    function locTxt(o) {
      if (isIv(o) && S.place === 'clinic') return T.plClinicLoc;
      var l = STAY_ON && (S.dest || S.area) ? [S.dest, S.room].filter(Boolean).join(', ') : S.loc; if (!o.m) return l;
      if (S.area && fold(l).indexOf(fold(S.area)) < 0) l += (l ? ' \u00b7 ' : '') + S.area;
      return S.quote ? l + ' \u00b7 QUOTE FIRST (travel, price, time, access)' : l;
    }

    function needPlace() { var o = svc(S.k); return STAY_ON && !!o && !!o.m && !(isIv(o) && S.place !== 'stay') && !S.dest && !S.area && !S.whereOk; }
    function sP() {
      var o = svc(S.k), iv = isIv(o), h;
      if (S.wz) {
        var d = dir || { zones: ZN }; h = '<p class="cwcb-fine"><b>' + esc(S.wq.trim().slice(0, 80)) + '</b></p><h3>' + W.zone + '</h3><div class="cwcb-wz">' +
          d.zones.map(function (z, i) { return '<button type="button" class="cwcb-o" data-wzone="' + i + '"><b>' + esc(z.a) + '</b>' + (z.q ? '<span>' + T2.byQuote + '</span>' : '') + '</button>'; }).join('') +
          '<button type="button" class="cwcb-o" data-wzone="x"><b>' + W.other + '</b></button></div>';
      } else {
        h = '<label for="cwcb-wq">' + W.q + '</label><input id="cwcb-wq" data-wq type="search" autocomplete="off" enterkeyhint="search" placeholder="' + esc(W.ph) + '" value="' + esc(S.wq) + '"><ul class="cl-rs cwcb-wr">' + wList() + '</ul>';
        if (iv) h += '<div class="cwcb-ac" style="margin-top:10px"><button class="cwcb-bt cwcb-bk" type="button" data-wclinic>' + W.clinic + '</button><a class="cwcb-bt cwcb-bk" href="' + (L === 'es' ? '/es/sueros-iv-para-grupos-cabo/' : '/group-iv-therapy-los-cabos/') + '">' + W.group + '</a></div>';
      }
      h += '<p class="cwcb-fine">' + W.fine + '</p><div class="cwcb-ac"><button class="cwcb-bt cwcb-bk" type="button" data-back>' + T.back + '</button></div>';
      return frame(W.t, h);
    }
    function wList() { var r = resultsHtml(S.wq); S.wl = r.list; return r.html; }
    function wPick(d) { S.dest = d.n || ''; S.destId = d.id || ''; S.area = d.a || ''; S.quote = !!d.q; S.loc = S.dest || S.area; S.whereOk = true; S.wz = false; if (!d.typed) setStay(d, 'search'); }
    function s1() {
      var h = '', g = '';
      SV.forEach(function (o) {
        if (o.hidden && S.k !== o.k) return;
        if (S.ivOnly && o.g !== 'iv') return;
        if (o.g !== g) { g = o.g; h += (h ? '</div>' : '') + '<h3>' + esc(T.groups[g] || g) + '</h3><div class="cwcb-sv' + (g === 'iv' ? ' cwcb-sv2 cwcb-ivc' : '') + '">'; }
        if (o.k === 'iv-group') h += '<button type="button" class="cwcb-o cwcb-grp" data-k="iv-group"><b>' + T2.grpT + '</b><small>' + T2.grpD + '</small><span>' + T2.grpGo + ' &rarr;</span></button>';
        else if (o.g === 'iv' && IVC[o.k]) h += '<button type="button" class="cwcb-o cwcb-iv" data-k="' + o.k + '" aria-pressed="' + (S.k === o.k) + '"><span class="cwcb-ivp"><img src="' + IVC[o.k].img + '" alt="" width="480" height="480" loading="lazy" decoding="async"><i>' + (L === 'es' ? 'Ilustraci\u00f3n' : 'Illustration') + '</i></span><b>' + esc(nm(o)) + '</b><small>' + esc(IVC[o.k][L]) + (o.k === 'iv-nad' ? ' &middot; ' + T2.nadNote : '') + '</small><span>' + esc(priceTxt(o)) + '</span></button>';
        else h += '<button type="button" class="cwcb-o" data-k="' + o.k + '" aria-pressed="' + (S.k === o.k) + '"><b>' + esc(nm(o)) + '</b><span>' + esc(priceTxt(o)) + '</span></button>';
      });
      h += '</div><div class="cwcb-ac"><button class="cwcb-bt cwcb-n" type="button" data-next ' + (S.k ? '' : 'disabled') + '>' + (S.k ? T.cont : T.choose) + '</button></div>';
      return frame(S.ivOnly ? T2.ivPick : T.book, h);
    }

    function cal() {
      var n = cabo(), first = new Date(S.cy, S.cm, 1).getDay(), days = new Date(S.cy, S.cm + 1, 0).getDate();
      var todayIso = iso(n.y, n.m, n.d);
      var last = new Date(n.y, n.m, n.d + MAX_DAYS), lastIso = iso(last.getFullYear(), last.getMonth(), last.getDate());
      var h = '<div class="cwcb-cal"><div class="cwcb-cn"><button type="button" data-cm="-1" aria-label="' + T.prevM + '" ' + ((S.cy === n.y && S.cm === n.m) ? 'disabled' : '') + '>&lsaquo;</button><b>' + T.months[S.cm] + ' ' + S.cy + '</b>' +
        '<button type="button" data-cm="1" aria-label="' + T.nextM + '" ' + (iso(S.cy, S.cm + 1, 1) > lastIso ? 'disabled' : '') + '>&rsaquo;</button></div><div class="cwcb-g">';
      T.wd.forEach(function (w) { h += '<div class="w">' + w + '</div>'; });
      for (var i = 0; i < first; i++) h += '<div></div>';
      for (var d = 1; d <= days; d++) {
        var s = iso(S.cy, S.cm, d), dis = s < todayIso || s > lastIso;
        h += '<button type="button" data-d="' + s + '" ' + (dis ? 'disabled ' : '') + 'class="' + (S.date === s ? 'sel ' : '') + (s === todayIso ? 'td' : '') + '"' + (S.date === s ? ' aria-pressed="true"' : '') + '>' + d + '</button>';
      }
      return h + '</div></div>';
    }
    function times() {
      if (!S.date) return '';
      var n = cabo(), isToday = S.date === iso(n.y, n.m, n.d), h = '<h3 style="margin-top:16px">' + T.tz + '</h3><div class="cwcb-tm">';
      if (isToday) h += '<button type="button" class="asap" data-t="ASAP" aria-pressed="' + (S.time === 'ASAP') + '">' + T.asap + '</button>';
      var shown = 0;
      HOURS.forEach(function (x) {
        if (isToday && x <= n.h + 1) return;
        shown++;
        var v = pad(x) + ':00';
        h += '<button type="button" data-t="' + v + '" aria-pressed="' + (S.time === v) + '">' + hlabel(x) + '</button>';
      });
      if (isToday && !shown) h += '<p class="cwcb-fine" style="grid-column:1/-1">' + T.noSlots + '</p>';
      return h + '</div>';
    }
    function s2() {
      var ok = S.date && S.time;
      return frame(S.k === 'iv-postflight' ? T.arrive : T.when, cal() + times() + '<p class="cwcb-fine">' + T.timesFine + '</p>' +
        '<div class="cwcb-ac"><button class="cwcb-bt cwcb-bk" type="button" data-back>' + T.back + '</button><button class="cwcb-bt cwcb-n" type="button" data-next ' + (ok ? '' : 'disabled') + '>' +
        (ok ? T.cont : (S.date ? T.chooseTime : T.chooseDate)) + '</button></div>');
    }

    function field(id, f, label, extra, val) { return '<label for="' + id + '">' + label + '</label><input id="' + id + '" data-f="' + f + '"' + (extra || '') + ' value="' + esc(val) + '">'; }
    function s3() {
      var o = svc(S.k), yacht = isIv(o) && S.place === 'yacht';
      return frame(T.details,
        '<div class="cwcb-f">' + field('cwcb-nm', 'name', T.name, ' autocomplete="name"', S.name) +
        field('cwcb-ph', 'phone', T.phone, ' type="tel" autocomplete="tel" placeholder="+1 555 000 0000"', S.phone) +
        field('cwcb-em', 'email', T.email, ' type="email" autocomplete="email" placeholder="you@email.com"', S.email) +
        (isIv(o) ? '<div class="cwcb-pl" role="group" aria-label="' + esc(T.place) + '"><span class="cwcb-plt">' + T.place + '</span>' + [['stay', T.plStay], ['clinic', T.plClinic], ['yacht', T.plYacht]].map(function (x) { return '<button type="button" data-place="' + x[0] + '" aria-pressed="' + (S.place === x[0]) + '">' + esc(x[1]) + '</button>'; }).join('') + '</div>' : '') +
        (yacht ? '<p class="cwcb-fine">' + T.yachtT + '</p>' : '') +
        (o.m && !yacht && !(isIv(o) && S.place === 'clinic') ? (STAY_ON && (S.dest || S.area) ? field('cwcb-rm', 'room', W.room, ' autocomplete="off" maxlength="120"', S.room) + '<p class="cwcb-fine">' + W.roomFine + '</p>' : field('cwcb-lc', 'loc', T.loc, ' autocomplete="street-address"', S.loc)) : '') +
        (o.k === 'insurance-check' ? field('cwcb-in', 'insurer', T.insurer, ' autocomplete="off" maxlength="80"', S.insurer) + '<p class="cwcb-fine">' + T.insurerFine + '</p>' : '') +
        (o.k === 'iv-group' ? field('cwcb-pp', 'people', T.people, ' type="number" min="3" max="50" inputmode="numeric"', S.people) : '') +
        '<label for="cwcb-nt">' + T.notes + '</label><textarea id="cwcb-nt" data-f="notes" rows="2" maxlength="500" placeholder="' + esc(T.notesPh) + '">' + esc(S.notes) + '</textarea>' +
        '<input type="text" name="website" data-f="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px"></div>' +
        (S.err ? '<div class="cwcb-er" role="alert">' + esc(S.err) + '</div>' : '') +
        '<div class="cwcb-ac"><button class="cwcb-bt cwcb-bk" type="button" data-back>' + T.back + '</button>' + (yacht ? '<a class="cwcb-bt cwcb-w" href="https://wa.me/' + WA + '?text=' + encodeURIComponent(T.yachtWa + nm(o) + '.') + '" target="_blank" rel="noopener">' + T.yachtB + '</a>' : '<button class="cwcb-bt cwcb-n" type="button" data-next>' + T.review + '</button>') + '</div>');
    }

    function waText() {
      var o = svc(S.k);
      return T.waHi + nm(o) + ' (' + pTxt(o) + ')' + T.waOn + dlabel(S.date) + ', ' + tlabel(S.time) + T.waCabo + (S.ref ? '\nFolio: ' + S.ref : '') + '\n' + T.waName + S.name + '\n' + T.waPhone + S.phone +
        (S.email ? '\n' + T.waEmail + S.email : '') + (locTxt(o) ? '\n' + T.waLoc + locTxt(o) : '') + (S.notes ? '\n' + T.waNotes + S.notes : '');
    }
    function waLink() { return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(waText()); }

    function s4() {
      var o = svc(S.k);
      var rows = [[T.svc, nm(o)], [T.date, dlabel(S.date)], [T.time, tlabel(S.time)], [T.nm, S.name], [T.ph, S.phone]];
      if (S.email) rows.push([T.em, S.email]); if (locTxt(o)) rows.push([T.lc, locTxt(o)]);
      rows.push([T.price, pTxt(o)]);
      var inc = o.k === 'home-doctor' ? W.iHome : o.k === 'clinic-consult' ? W.iClinic : isIv(o) ? W.iIv : ''; if (inc) rows.push([W.incl, inc]); /* V2: what the price includes, before paying */
      // the amount charged now and the balance, before leaving for Stripe
      var qOnly = !!(S.quote && o.m), cardOk = !qOnly && (o.pay === 'deposit' || o.pay === 'optional') && typeof o.p === 'number', tip = cardOk ? tipUsd(o, S) : 0, dep = 0;
      if (cardOk) { dep = o.p; rows.push([o.pay === 'deposit' ? T.depRow : T.depOpt, money(dep)], [T.tipRow, money(tip)], [T.nowRow, money(Math.round((dep + tip) * 100) / 100)]); }
      var sm = rows.map(function (r) { return '<div><span>' + r[0] + '</span><span>' + esc(r[1]) + '</span></div>'; }).join('');
      var b = '', fine = '';
      var dis = S.busy ? ' disabled' : '';
      var tipBox = !cardOk ? '' : '<fieldset class="cwcb-tip" style="border:1px solid #e8e2d6;border-radius:12px;padding:12px;margin:12px 0"><legend style="font-weight:600;padding:0 6px">' + T.tipT + '</legend><div style="display:flex;flex-wrap:wrap;gap:8px">' +
        TIPS.concat(['c']).map(function (v) { var on = S.tip === v; return '<button type="button" class="cwcb-bt ' + (on ? 'cwcb-p' : 'cwcb-bk') + '" style="flex:1 1 60px;min-width:60px" aria-pressed="' + on + '" data-tip="' + v + '">' + (v === '0' ? T.tipNone : v === 'c' ? T.tipOther : v + '%') + '</button>'; }).join('') + '</div>' +
        (S.tip === 'c' ? '<label style="display:block;margin-top:8px">' + T.tipAmt + ' <input data-tipc inputmode="decimal" style="width:7em" value="' + esc(S.tipC) + '"></label>' : '') +
        '<p class="cwcb-fine" style="margin:8px 0 0">' + T.tipFine + '</p></fieldset>';
      if (qOnly) {
        b = '<button class="cwcb-bt cwcb-p" type="button" data-req' + dis + '>' + T2.sendQ + '</button>';
        fine = T2.quoteFine;
      } else if (o.pay === 'deposit') {
        b = '<button class="cwcb-bt cwcb-p" type="button" data-pay' + dis + '>' + (S.busy ? T.opening : T.payDep + ' &middot; ' + money(Math.round((o.p + tip) * 100) / 100)) + '</button>';
        fine = o.m ? T.fineDep : T.fineClinic;
      } else if (o.pay === 'optional') {
        b = '<button class="cwcb-bt cwcb-p" type="button" data-req' + dis + '>' + T.reqClinic + '</button>' +
          '<button class="cwcb-bt cwcb-bk" type="button" data-pay' + dis + '>' + T.depNow + ' &middot; ' + money(Math.round((o.p + tip) * 100) / 100) + '</button>';
        fine = T.fineReq + ' ' + T.walkIn + ' ' + T.fineDep;
      } else {
        b = '<button class="cwcb-bt cwcb-p" type="button" data-req' + dis + '>' + (o.pay === 'quote' ? T.sendQuote : T.send) + '</button>';
        fine = T.fineReq + (o.k === 'video-consult' ? ' ' + T.fineVideo : '');
      }
      return frame(o.pay === 'deposit' && !qOnly ? T.reviewPay : T.reviewT,
        (S.cancelled ? '<div class="cwcb-er" role="status">' + T.payCancelled + '</div>' : '') +
        '<div class="cwcb-sm">' + sm + '</div>' + tipBox +
        '<div class="cwcb-vs">' + b + '<a class="cwcb-bt cwcb-w" data-wa href="' + waLink() + '" target="_blank" rel="noopener">' + T.viaWa + '</a></div>' +
        (S.busy ? '<p class="cwcb-fine">' + T.sending + '</p>' : '') +
        '<p class="cwcb-fine">' + fine + ' ' + T.emergency + '</p>' +
        '<div class="cwcb-ac"><button class="cwcb-bt cwcb-bk" type="button" data-back>' + T.edit + '</button></div>');
    }
    function sOk() {
      return frame(T.okT,
        '<div class="cwcb-ok"><div class="t">&#10003;</div><p>' + T.okLead + ': <b class="cwcb-ref">' + esc(S.ref) + '</b></p><p><b>' + T.okStatus + '</b></p><p class="cwcb-fine">' + T.okNext + ' ' + T.emergency + '</p></div>' +
        '<div class="cwcb-vs"><a class="cwcb-bt cwcb-w" data-wa-after href="' + waLink() + '" target="_blank" rel="noopener">' + T.okWa + '</a>' +
        (inline ? '' : '<button class="cwcb-bt cwcb-bk" type="button" data-x>' + T.close + '</button>') + '</div>');
    }
    function sFail() {
      return frame(T.failT,
        '<div class="cwcb-er" role="alert">' + T.failLead + '</div>' +
        '<div class="cwcb-vs"><a class="cwcb-bt cwcb-w" data-wa href="' + waLink() + '" target="_blank" rel="noopener">' + T.failWa + '</a><a class="cwcb-bt cwcb-bk" href="tel:+526242261023">+52 624 226 1023</a></div>');
    }
    function sWa() {
      return frame(T.openWa,
        '<div class="cwcb-ok"><div class="t">&#10003;</div><p><b>' + T.waDone + '</b></p><p class="cwcb-fine">' + T.waDoneFine + '</p></div>' +
        '<div class="cwcb-vs"><a class="cwcb-bt cwcb-w" data-wa-after href="' + waLink() + '" target="_blank" rel="noopener">' + T.openWa + '</a>' +
        (inline ? '' : '<button class="cwcb-bt cwcb-bk" type="button" data-x>' + T.close + '</button>') + '</div>');
    }

    function render() {
      root.innerHTML = S.done === 'ok' ? sOk() : S.done === 'fail' ? sFail() : S.done === 'wa' ? sWa() : (S.step === 1 ? s1() : S.step === 2 ? (needPlace() ? sP() : s2()) : S.step === 3 ? s3() : s4());
      if (opts.focus && S.step !== lastStep) {
        var f = root.querySelector('[data-f],.cwcb-o,[data-d]:not([disabled]),[data-pay],[data-req]');
        if (f) { try { f.focus({ preventScroll: true }); } catch (e) {} }
      }
      if (S.step !== lastStep && !inline) { root.scrollTop = 0; if (root.parentNode) root.parentNode.scrollTop = 0; }
      lastStep = S.step; opts.focus = true;
    }

    function validate() {
      var o = svc(S.k); S.err = '';
      if (!S.name.trim()) S.err = T.eName;
      else if (S.phone.replace(/\D/g, '').length < 7) S.err = T.ePhone;
      else if (S.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(S.email)) S.err = T.eEmail;
      else if (o.m && !locTxt(o).trim()) S.err = T.eLoc;
      return !S.err;
    }
    function payload(intent) {
      var o = svc(S.k), a = attr();
      var d = { service: o.k, intent: intent, lang: L, date: S.date, time: S.time, name: S.name, phone: S.phone, email: S.email, location: locTxt(o), notes: S.notes, insurer: S.insurer, people: S.people, website: S.website || '' };
      for (var k in a) d[k] = a[k];
      return d;
    }
    function post(intent) {
      return fetch('/api/request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload(intent)), credentials: 'same-origin' })
        .then(function (r) { return r.json().catch(function () { return { ok: false }; }); });
    }
    function request() {
      if (S.busy) return; S.busy = true; render();
      var o = svc(S.k);
      post('request').then(function (j) {
        S.busy = false;
        if (j && j.ok && j.ref) { S.ref = j.ref; S.done = 'ok'; track('booking_request', { service: o.k }); }
        else S.done = 'fail';
        render();
      }, function () { S.busy = false; S.done = 'fail'; render(); });
    }
    function pay() {
      if (S.busy) return; S.busy = true; render();
      var o = svc(S.k);
      var gone = false;
      function go() {
        if (gone) return; gone = true;
        try { sessionStorage.setItem('cwcb_pay', JSON.stringify({ k: S.k, date: S.date, time: S.time, name: S.name, phone: S.phone, email: S.email, loc: S.loc, place: S.place, dest: S.dest, destId: S.destId, area: S.area, quote: S.quote, room: S.room, whereOk: S.whereOk, notes: S.notes, tip: S.tip, tipC: S.tipC, ref: S.ref })); } catch (e) {}
        track('booking_submit', { service: o.k, value: o.p, currency: 'USD' }); /* tip not sent to analytics */
        var f = document.createElement('form'); f.method = 'POST'; f.action = '/api/checkout'; f.style.display = 'none';
        var d = { option: o.k, ref: S.ref, lang: L, tip: S.tip === 'c' ? '' : S.tip, tip_usd: S.tip === 'c' ? String(tipUsd(o, S)) : '', date: S.date, time: S.time, name: S.name, phone: S.phone, email: S.email, location: locTxt(o), dest_out: S.areaOut ? '1' : '', dest_id: isIv(o) && S.place !== 'stay' ? '' : S.destId || '', dest_area: isIv(o) && S.place !== 'stay' ? '' : S.area || '' }; /* place id and area only: the server re-checks quote-first zones before charging */
        Object.keys(d).forEach(function (k) { var i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = d[k] || ''; f.appendChild(i); });
        document.body.appendChild(f); f.submit();
      }
      /* register the folio first (team is told a card payment started); never block the payment if that fails */
      var t = setTimeout(go, 4000);
      post('pay').then(function (j) { if (j && j.ref) S.ref = j.ref; clearTimeout(t); go(); }, function () { clearTimeout(t); go(); });
    }

    root.addEventListener('click', function (e) {
      var t = e.target.closest('button,a'); if (!t || !root.contains(t)) return;
      if (t.hasAttribute('data-x')) return opts.close && opts.close();
      if (t.hasAttribute('data-chsvc')) { var co = svc(S.k); S.ivOnly = !!(co && isIv(co)); S.step = 1; S.err = ''; return render(); }
      if (t.hasAttribute('data-chplace')) { S.dest = ''; S.destId = ''; S.area = ''; S.quote = false; S.loc = ''; S.room = ''; S.whereOk = false; S.wz = false; setStay(null); if (STAY_ON && S.step > 2) S.step = 2; return render(); } /* a new place invalidates the previous price: zone checked again */
      if (t.dataset.pick && S.step === 2) { var pk = pickFrom(S.wl, S.wq, t.dataset.pick); if (!pk) return; if (pk.typed) { S.wz = true; opts.focus = false; return render(); } wPick(pk); return render(); }
      if (t.dataset.wzone) { var dz = dir || { zones: ZN }, zz = dz.zones[+t.dataset.wzone]; wPick(zz ? { n: S.wq.trim().slice(0, 80), a: zz.a, q: zz.q, typed: 1 } : { n: S.wq.trim().slice(0, 80), a: '', q: 1, typed: 1 }); if (!zz) S.areaOut = true; return render(); }
      if (t.hasAttribute('data-wclinic')) { S.place = 'clinic'; S.whereOk = true; return render(); }
      if (t.dataset.k) { if (t.dataset.k === 'iv-group') { location.href = L === 'es' ? '/es/sueros-iv-para-grupos-cabo/' : '/group-iv-therapy-los-cabos/'; return; } S.k = t.dataset.k; var so = svc(S.k); if (so && so.pay !== 'group') { S.step = 2; S.err = ''; } return render(); }
      if (t.dataset.cm) { var m = new Date(S.cy, S.cm + (+t.dataset.cm), 1); S.cy = m.getFullYear(); S.cm = m.getMonth(); return render(); }
      if (t.dataset.d) { S.date = t.dataset.d; S.time = ''; return render(); }
      if (t.dataset.place) { S.place = t.dataset.place; S.err = ''; opts.focus = false; return render(); }
      if (t.dataset.t) { S.time = t.dataset.t; return render(); }
      if (t.hasAttribute('data-back')) { if (S.step === 2 && S.wz) { S.wz = false; return render(); } if (S.step === 3 && STAY_ON && S.whereOk && !S.date) { S.whereOk = false; } S.step = Math.max(1, S.step - 1); S.err = ''; return render(); }
      if (t.hasAttribute('data-next')) {
        if (S.step === 3 && !validate()) return render();
        if (S.step < 4) { S.step++; S.err = ''; render(); } return;
      }
      if (t.dataset.tip) { S.tip = t.dataset.tip; return render(); }
      if (t.hasAttribute('data-pay')) return pay();
      if (t.hasAttribute('data-req')) return request();
      if (t.hasAttribute('data-wa')) { track('booking_submit', { method: 'whatsapp', service: S.k }); if (!S.done || S.done === 'fail') setTimeout(function () { S.done = 'wa'; render(); }, 50); }
    });
    root.addEventListener('input', function (e) { var f = e.target.getAttribute && e.target.getAttribute('data-f'); if (f) S[f] = e.target.value; });
    root.addEventListener('input', function (e) { if (e.target.hasAttribute && e.target.hasAttribute('data-wq')) { S.wq = e.target.value; var ul = root.querySelector('.cwcb-wr'); if (ul) ul.innerHTML = wList(); } });
    if (STAY_ON) loadDir().then(function () { if (S.step === 2 && needPlace()) { var ul = root.querySelector('.cwcb-wr'); if (ul) ul.innerHTML = wList(); } });
    root.addEventListener('input', function (e) { if (e.target.hasAttribute && e.target.hasAttribute('data-tipc')) S.tipC = e.target.value; });
    root.addEventListener('change', function (e) { if (e.target.hasAttribute && e.target.hasAttribute('data-tipc')) { S.tipC = e.target.value; opts.focus = false; render(); } });
    render();
    return { root: root, S: S };
  }

  /* ---------- V2 stay context ("Your stay · hotel") ----------
     This tab only (sessionStorage), 6 h, place id/name/area only: never room, name, phone or health data, never in URLs,
     analytics or prefilled messages. Cleared by "Not my stay", by a new place, after a paid booking and when the tab closes.
     A QR entry (#stay=<place id>) is only an editable suggestion ("Staying at …?"), never proof of being a guest. */
  var careAns = '';
  var CC = L === 'es' ? { care: 'Especialista u hospital', careS: 'Coordinaci&oacute;n m&eacute;dica', careT: 'Si necesitas un especialista o atenci&oacute;n hospitalaria, nuestro equipo de Coordinaci&oacute;n m&eacute;dica te orienta. Antes de aceptar te decimos qu&eacute; centro, por qu&eacute;, qui&eacute;n factura y qu&eacute; queda pendiente; t&uacute; eliges.', e911: 'Emergencia: llama al 911 primero. No necesitas formulario, reserva ni pago.', talk: 'Hablar con el equipo', which: '&iquest;Con qu&eacute; hospital trabajan?', wait: 'Un momento&hellip;', fail: 'No pudimos cargar la respuesta. Escr&iacute;benos por WhatsApp.', my: '&iquest;Ya reservaste? Mi visita', noRes: 'No compartimos resultados ni diagn&oacute;sticos por chat. Pide al equipo tu enlace privado o ll&aacute;manos.' }
    : { care: 'Specialist or hospital care', careS: 'Care Coordination', careT: 'If you need a specialist or hospital care, our Care Coordination team guides you. Before you agree we tell you which facility, why, who bills and what is pending; you choose.', e911: 'Emergency: call 911 first. No form, booking or payment needed.', talk: 'Talk to our care team', which: 'Which hospital do you work with?', wait: 'One moment&hellip;', fail: 'We could not load the answer. Message us on WhatsApp.', my: 'Already booked? My visit', noRes: 'We do not share results or diagnoses by chat. Ask the team for your private link or call us.' };
  var STAY_K = 'cwc_stay', STAY_TTL = 6 * 3600 * 1000, PRODHOST = location.hostname === 'www.cabowalkinclinic.com';
  var STAY_ON = !PRODHOST; /* V2: off on the production host unless /api/destinations says stay:true (env FLAG_STAY=on); on in preview and local */
  function getStay() { try { var j = JSON.parse(sessionStorage.getItem(STAY_K) || 'null'); if (j && (j.n || j.a) && Date.now() - j.ts < STAY_TTL) return j; sessionStorage.removeItem(STAY_K); } catch (e) {} return null; }
  function setStay(d, src) { try { if (!d) sessionStorage.removeItem(STAY_K); else sessionStorage.setItem(STAY_K, JSON.stringify({ id: d.id || '', n: d.n || '', a: d.a || '', q: d.q ? 1 : 0, src: src || 'search', ts: Date.now() })); } catch (e) {} paintStay(); }
  var ST = L === 'es' ? { your: 'Tu estancia', at: '¿Te hospedas en ', q: '?', change: 'Cambiar hotel', clear: 'No es mi estancia', doctor: 'Pedir médico aquí', iv: 'Ver opciones de sueros', quote: 'Pedir cotización', ins: 'Verificar mi seguro', more: 'Ver otras opciones', clinic: 'Ir a la clínica', video: 'Videoconsulta', call: 'Llamar', sub: 'Prestador médico independiente. Confirmamos contigo el acceso y el horario.', qz: 'Esta zona es con cotización previa: traslado, precio y horario se confirman antes de cualquier cargo.', sjd: 'Nuestra clínica está en el centro de Cabo San Lucas; médicos y enfermería te visitan en San José del Cabo.', where: '¿Dónde te hospedas?', find: 'Busca tu hotel o villa' }
    : { your: 'Your stay', at: 'Staying at ', q: '?', change: 'Change hotel', clear: 'Not my stay', doctor: 'Request a doctor here', iv: 'Explore IV options', quote: 'Request a quote', ins: 'Check my insurance', more: 'See other options', clinic: 'Visit our clinic', video: 'Video visit', call: 'Call', sub: 'Independent medical provider. We\u2019ll confirm access and timing with you.', qz: 'This area is quote first: travel, price and time are confirmed before any charge.', sjd: 'Our clinic is in downtown Cabo San Lucas; doctors and nurses visit you in San Jos\u00e9 del Cabo.', where: 'Where are you staying?', find: 'Find your hotel or villa' };
  function intent() {
    var p = location.pathname;
    if (/^\/(es\/)?$/.test(p)) return 'home';
    if (/lab-tests/.test(p)) return 'quote:lab';
    if (/radiology/.test(p)) return 'quote:xray';
    if (/insurance-billing|seguros-medicos/.test(p)) return 'ins';
    if (/iv-therapy|sueros-iv|hangover-iv|jet-lag|immune-boost/.test(p)) return 'iv';
    if (/home-doctor|medico-a-domicilio|english-speaking-doctor|medical-concierge|after-hours|tourist-medical|urgent-care|walk-in-clinic|clinica-medica/.test(p)) return 'doctor';
    return '';
  }
  function stayHtml(st, it) {
    var nm = esc(st.n || st.a), b = '<div class="stay-h">' + (st.src === 'qr' ? '<b>' + ST.at + nm + ST.q + '</b>' : '<span>' + ST.your + ' &middot; </span><b>' + nm + '</b>') +
      '<button type="button" class="stay-ch" data-stay-change>' + ST.change + '</button><button type="button" class="stay-x" data-stay-clear aria-label="' + ST.clear + '">&times;</button></div>';
    var main = it === 'iv' ? [['@iv', ST.iv]] : it === 'quote:lab' ? [['lab', ST.quote]] : it === 'quote:xray' ? [['xray', ST.quote]] : it === 'ins' ? [['insurance-check', ST.ins]] : it === 'doctor' ? [['home-doctor', ST.doctor]] : [['home-doctor', ST.doctor], ['@iv', ST.iv]];
    b += '<div class="stay-a">' + main.map(function (m, i) { return '<button type="button" class="stay-p' + (i ? ' stay-p2' : '') + '" data-stay-book="' + m[0] + '">' + m[1] + '</button>'; }).join('') + (it === 'home' ? '<button type="button" class="stay-p stay-p3" data-clara="">' + ST.more + '</button>' : '') + '</div>';
    b += '<p class="stay-s"><button type="button" data-stay-book="clinic-consult">' + ST.clinic + '</button><button type="button" data-stay-book="video-consult">' + ST.video + '</button><a href="tel:+526242261023">' + ST.call + '</a><a href="https://wa.me/5216242261023" target="_blank" rel="noopener">WhatsApp</a></p>';
    b += '<p class="stay-n">' + ST.sub + (st.q ? ' ' + ST.qz : /San Jos|Puerto Los Cabos|Palmilla|Costa Azul|Zona Hotelera/i.test(st.a || '') ? ' ' + ST.sjd : '') + '</p>';
    return b;
  }
  function paintStay() {
    if (!STAY_ON) return;
    var it = intent(), main = document.getElementById('main') || document.querySelector('main'); if (!it || !main) return;
    var el = document.querySelector('.stay-bar'), st = getStay();
    if (!st && it !== 'doctor' && it !== 'iv') { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('section'); el.className = 'stay-bar'; el.setAttribute('aria-label', st ? ST.your : ST.where); var first = main.querySelector('section'); if (first && first.nextSibling) main.insertBefore(el, first.nextSibling); else main.appendChild(el); }
    el.setAttribute('aria-label', st ? ST.your : ST.where);
    el.innerHTML = '<div class="wrap">' + (st ? stayHtml(st, it) : '<p class="stay-w"><span>' + ST.where + '</span><button type="button" class="stay-ch" data-stay-change>' + ST.find + '</button></p>') + '</div>';
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-stay-change],[data-stay-clear],[data-stay-book]'); if (!t) return;
    if (t.hasAttribute('data-stay-clear')) { setStay(null); return; }
    if (t.hasAttribute('data-stay-change')) { if (window.cwcClara) window.cwcClara.open('find'); return; }
    var k = t.getAttribute('data-stay-book'), st = getStay();
    openModal(k, { dest: st && (k === '@iv' || (svc(k) && svc(k).m)) ? st : null });
  });
  /* QR entry: /api/r/<token> sends the visitor to a page with #stay=<place id>; the id is resolved here and removed */
  function qrStay() {
    var m = /^#stay=([a-z0-9-]{3,40})$/.exec(location.hash || ''); if (!m) return;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    loadDir().then(function (d) { var h = null; (d.hotels || []).forEach(function (x) { if (x.id === m[1]) h = x; }); if (h) setStay(h, 'qr'); });
  }
  /* a paid booking ends the visit: forget the stay and the resume draft in this tab */
  if (/^\/thanks\/?$/.test(location.pathname)) { try { sessionStorage.removeItem(STAY_K); sessionStorage.removeItem('cwc_draft'); } catch (e) {} }

  /* ---------- modal ---------- */
  var open = null;
  function openModal(k, x) {
    x = x || {}; var W = null;
    if (k === '@iv') { k = ''; x.ivOnly = true; }
    if (open) return;
    var prev = document.activeElement;
    var ov = document.createElement('div'); ov.className = 'cwcb-ov';
    var box = document.createElement('div'); box.className = 'cwcb'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'cwcb-t');
    ov.appendChild(box); document.body.appendChild(ov);
    var overflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    function close() {
      try { var ws = W && W.S; if (ws && ws.done) DRAFT = null; else if (ws && !ws.busy && ws.k && ws.step > 1) { DRAFT = { k: ws.k, date: ws.date, time: ws.time, dest: ws.dest, destId: ws.destId, area: ws.area, quote: ws.quote, place: ws.place }; resumeOffered = false; } saveDraft(); } catch (e) {}
      document.removeEventListener('keydown', key); ov.remove(); document.body.style.overflow = overflow; open = null;
      if (prev && prev.focus) try { prev.focus(); } catch (e) {}
    }
    function key(e) {
      if (e.key === 'Escape') return close();
      if (e.key !== 'Tab') return;
      var f = [].slice.call(box.querySelectorAll('button:not([disabled]),a[href],input:not([tabindex="-1"]),textarea')).filter(function (x) { return x.offsetParent !== null; });
      if (!f.length) return;
      var a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
    ov.addEventListener('mousedown', function (e) { if (e.target === ov) close(); });
    document.addEventListener('keydown', key);
    open = true;
    var st = !x.dest && !x.draft ? getStay() : null, sk = svc(k);
    if (st && (x.ivOnly || (sk && sk.m))) x.dest = st; /* the stay chosen earlier: never asked twice */
    W = Wizard(box, { k: svc(k) ? k : '', close: close, dest: x.dest, ivOnly: x.ivOnly, draft: x.draft });
    var x = box.querySelector('[data-x]'); if (x) x.focus();
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-book]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); openModal(a.getAttribute('data-book') || '');
  });

  function init() {
    var el = document.getElementById('cwcb-inline');
    if (el) {
      var k = (new URLSearchParams(location.search).get('service')) || '';
      el.className = 'cwcb cwcb-in'; Wizard(el, { inline: true, k: svc(k) ? k : '', focus: false, cancelled: new URLSearchParams(location.search).get('cancelled') === '1', confirm: new URLSearchParams(location.search).get('confirm') === '1' });
      if (/[?&]cancelled=1/.test(location.search)) try { el.scrollIntoView({ block: 'start' }); } catch (e) {}
    }
  }

  /* ---------- Clara (V28, owner V6): rule-based booking guide. No AI and no symptom questions: it never suggests a service
     from symptoms, keeps a booking draft in memory only (never storage), offers "resume" once, always shows call,
     WhatsApp and 911, and sends only "clara_open" to analytics (no place, no service). One overlay at a time. ---------- */
  /*FIND*/
  function fold(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[’'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function findDest(q, zones, hotels) {
    var qt = fold(q).split(' ').filter(Boolean), fq = qt.join(' '), out = [];
    if (!qt.length || fq.length < 2) return out;
    function hit(words) { var w = fold(words).split(' '); return qt.every(function (t) { return w.some(function (x) { return x.indexOf(t) === 0; }); }); }
    function rank(name, al, area) {
      var fn = fold(name);
      if (fn === fq) return 0;
      if (al.some(function (a) { return fold(a) === fq; })) return 1;
      if (hit(name)) return fn.indexOf(fq) === 0 ? 1 : 2;
      if (al.some(hit)) return 3;
      if (area && hit(area)) return 5;
      return -1;
    }
    (hotels || []).forEach(function (h) { var r = rank(h.n, h.al || [], h.a); if (r >= 0) out.push({ r: r, z: 0, d: h }); });
    (zones || []).forEach(function (z) { var r = rank(z.a, z.al || [], ''); if (r >= 0) out.push({ r: r, z: 1, d: z }); });
    out.sort(function (a, b) { return a.r - b.r || b.z - a.z || (a.d.pr == null ? 99 : a.d.pr) - (b.d.pr == null ? 99 : b.d.pr) || fold(a.d.n || a.d.a).localeCompare(fold(b.d.n || b.d.a)); });
    return out.slice(0, 8);
  }
  /*/FIND*/
  var CL = {
    en: { sub: 'Booking guide &middot; not medical advice', close: 'Close', back: '&larr; Back', hi: 'Hi! Where would you like to see a doctor?',
      hotel: 'At my hotel or villa', clinic: 'Visit the clinic', iv: 'Explore IV therapy', video: 'Video visit', dir: 'Directions &amp; hours', ins: 'International insurance', team: 'Speak to the team', emg: 'Possible emergency &middot; 911',
      resume: 'Resume your booking', findT: 'Find your hotel or villa', findL: 'Hotel, villa, condo or area', findHint: 'Type at least 2 letters. Accents are optional.', useTyped: 'Not listed? Use', area: 'Area', pending: 'Request available &middot; access confirmed after', verified: 'Access verified', popular: 'Popular hotels and areas', quoteTag: 'Quote first',
      placeT: 'Doctor visits at', areaT: 'Doctor visits in', indep: 'Independent clinic. No hotel affiliation.',
      verifiedNote: 'Access to this property is verified by our team. We still confirm the visit time with you.', access: 'Some properties need prior authorization or do not admit outside providers. We confirm access with you before the visit; if access is denied, you get a full refund.',
      quote: 'Quote first: we confirm travel, price, time and access with you before anything is charged.',
      reqDoc: 'Request a doctor', chooseIv: 'Choose IV therapy', groupIv: 'Group IV (6+ people)', quoteDoc: 'Request a doctor visit quote', quoteIv: 'Request an IV quote', nothing: 'Nothing is charged now',
      hours: 'The clinic is open daily, 9 AM &ndash; 11 PM (Cabo time); walk-ins welcome. After-hours visits (11 PM &ndash; 9 AM) are by appointment, confirmed by a doctor. We receive online requests 24/7.',
      addr: 'Francisco I. Madero S/N, Centro, Cabo San Lucas', dirB: 'Get directions', mapB: 'Open in Google Maps',
      insT: 'We accept international health and travel insurance from the United States and Canada, subject to policy verification and coverage confirmation. Please do not type policy numbers here: message us and we verify it privately before the visit. Self-pay is always available.',
      teamT: 'Talk to a person from our team:', emgT: 'If this could be a life-threatening emergency, call 911 now or go to the nearest emergency room. Do not wait for a chat reply.', call911: 'Call 911',
      call: 'Call', wa: 'WhatsApp', waMsg: 'Hi! I have a question for Cabo Walk-In Clinic.', group: '/group-iv-therapy-los-cabos/', more: 'IV therapy menu', ivPage: '/iv-therapy/' },
    es: { sub: 'Gu&iacute;a de reservas &middot; no es consejo m&eacute;dico', close: 'Cerrar', back: '&larr; Atr&aacute;s', hi: '&iexcl;Hola! &iquest;D&oacute;nde quieres ver a un m&eacute;dico?',
      hotel: 'En mi hotel o villa', clinic: 'En la cl&iacute;nica', iv: 'Ver sueros IV', video: 'Videoconsulta', dir: 'C&oacute;mo llegar y horario', ins: 'Seguro internacional', team: 'Hablar con el equipo', emg: 'Posible emergencia &middot; 911',
      resume: 'Continuar tu reserva', findT: 'Busca tu hotel o villa', findL: 'Hotel, villa, condominio o zona', findHint: 'Escribe al menos 2 letras. Los acentos son opcionales.', useTyped: '&iquest;No aparece? Usar', area: 'Zona', pending: 'Puedes solicitar &middot; acceso se confirma despu&eacute;s', verified: 'Acceso verificado', popular: 'Hoteles y zonas frecuentes', quoteTag: 'Primero cotizaci&oacute;n',
      placeT: 'M&eacute;dico en', areaT: 'M&eacute;dico en', indep: 'Cl&iacute;nica independiente. Sin afiliaci&oacute;n con el hotel.',
      verifiedNote: 'Nuestro equipo verific&oacute; el acceso a este lugar. Aun as&iacute; confirmamos contigo el horario de la visita.', access: 'Algunos lugares piden autorizaci&oacute;n previa o no admiten proveedores externos. Confirmamos el acceso contigo antes de la visita; si te niegan el acceso, te reembolsamos el 100%.',
      quote: 'Primero cotizamos: confirmamos contigo traslado, precio, horario y acceso antes de cualquier cargo.',
      reqDoc: 'Solicitar m&eacute;dico', chooseIv: 'Elegir suero IV', groupIv: 'Sueros para grupos (6+)', quoteDoc: 'Cotizar visita m&eacute;dica', quoteIv: 'Cotizar suero IV', nothing: 'Sin cargo ahora',
      hours: 'La cl&iacute;nica abre todos los d&iacute;as de 9:00 a 23:00 (hora de Cabo); puedes venir sin cita. Fuera de horario (23:00 a 9:00): con cita, confirmada por un m&eacute;dico. Recibimos solicitudes en l&iacute;nea 24/7.',
      addr: 'Francisco I. Madero S/N, Centro, Cabo San Lucas', dirB: 'C&oacute;mo llegar', mapB: 'Abrir en Google Maps',
      insT: 'Aceptamos seguros m&eacute;dicos y de viaje internacionales de Estados Unidos y Canad&aacute;, sujetos a verificaci&oacute;n de la p&oacute;liza y confirmaci&oacute;n de cobertura. No escribas n&uacute;meros de p&oacute;liza aqu&iacute;: escr&iacute;benos y la verificamos en privado antes de la visita. Tambi&eacute;n puedes pagar como paciente particular.',
      teamT: 'Habla con una persona del equipo:', emgT: 'Si puede ser una emergencia que pone en riesgo la vida, llama al 911 ahora o ve a urgencias. No esperes respuesta por chat.', call911: 'Llamar al 911',
      call: 'Llamar', wa: 'WhatsApp', waMsg: 'Hola, tengo una pregunta para Cabo Walk-In Clinic.', group: '/es/sueros-iv-para-grupos-cabo/', more: 'Men&uacute; de sueros IV', ivPage: '/es/sueros-iv-cabo/' }
  }[L];
  CL.here = L === 'es' ? 'Para esta p\u00e1gina' : 'For this page'; CL.all = L === 'es' ? 'Todos los servicios' : 'All services'; CL.allS = L === 'es' ? 'Laboratorio, rayos X, enfermer\u00eda, grupos' : 'Lab, X-ray, nursing, groups';
  CL.allT = L === 'es' ? 'Elige un servicio y empieza tu reserva:' : 'Choose a service to start booking:'; CL.noCharge = L === 'es' ? 'sin cargo en l\u00ednea' : 'no online charge';
  CL.bookThis = L === 'es' ? 'Reservar ' : 'Book '; CL.grpQ = L === 'es' ? 'Cotizar sueros para grupo' : 'Get a group IV quote';
  function ci(p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>'; }
  var CI = { hotel: ci('<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/><path d="M12 11v6M9 14h6"/>'), clinic: ci('<rect x="4" y="7" width="16" height="13" rx="1.5"/><path d="M9 7V4h6v3M12 10.5v5M9.5 13h5"/>'),
    iv: ci('<path d="M9 3h6v9a3 3 0 0 1-6 0z"/><path d="M12 15v6M10 6h4"/>'), video: ci('<rect x="3" y="6" width="12.5" height="12" rx="2.2"/><path d="m15.5 10.5 5.5-3.2v9.4l-5.5-3.2"/>'),
    dir: ci('<path d="M12 21s7-6.6 7-12a7 7 0 0 0-14 0c0 5.4 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>'), ins: ci('<path d="M12 3 5 6v5.5c0 4.4 3 7.9 7 9.5 4-1.6 7-5.1 7-9.5V6z"/><path d="m9 12 2 2 4-4"/>'),
    team: ci('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z"/>'), emg: ci('<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>'),
    all: ci('<rect x="4" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2"/>'),
    group: ci('<circle cx="8" cy="8" r="3"/><circle cx="16.5" cy="9" r="2.5"/><path d="M3 20c0-3 2.2-5 5-5s5 2 5 5M13.5 20c0-2.5 1.4-4.3 3-4.3s3.5 1.8 3.5 4.3"/>'), resume: ci('<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5"/>') };
  /* one suggestion from the page the visitor is on (never from symptoms) */
  function pageCtx() {
    var p = location.pathname, k = '';
    for (var dk in IVC) { var u = IVC[dk].u; if (u && p.indexOf(u) === 0) k = dk; }
    if (k && svc(k)) return ['book:' + k, CL.bookThis + esc(nm(svc(k))), esc(priceTxt(svc(k))), 'iv'];
    if (/sueros-iv-para-grupos|group-iv/.test(p)) return ['grp', CL.grpQ, '$119 ' + (L === 'es' ? 'por persona (6+)' : 'per person (6+)'), 'group'];
    if (/^\/(iv-therapy|es\/sueros-iv|hangover-iv|jet-lag|immune-boost)/.test(p)) return ['iv', CL.iv, (L === 'es' ? 'Desde ' : 'From ') + ivFrom(), 'iv'];
    if (/home-doctor|medico-a-domicilio|hotel-concierge|medical-concierge|english-speaking-doctor-san-jose/.test(p)) return ['find', CL.hotel, P('home-doctor'), 'hotel'];
    if (/video/.test(p)) return ['book:video-consult', CL.video, P('video-consult'), 'video'];
    if (/walk-in-clinic|clinica-medica|urgent-care|tourist-medical/.test(p)) return ['book:clinic-consult', CL.clinic, P('clinic-consult'), 'clinic'];
    return null;
  }
  var MAPS_DIR = 'https://www.google.com/maps/dir/?api=1&destination=Cabo+Walk-In+Clinic&destination_place_id=ChIJJxfywoZLr4YR04qw_ptwW-A';
  var MAPS_LIST = 'https://www.google.com/maps/search/?api=1&query=Cabo+Walk-In+Clinic&query_place_id=ChIJJxfywoZLr4YR04qw_ptwW-A';
  var dir = null, dirP = null;
  function loadDir() {
    if (dirP) return dirP;
    var fb = { zones: ZN, hotels: [] };
    dirP = (window.fetch ? fetch('/api/destinations', { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : fb; }) : Promise.resolve(fb))
      .then(function (j) { dir = j && j.zones && j.hotels ? j : fb; return dir; }, function () { dir = fb; return dir; });
    return dirP;
  }
  function popular(d) { return d.hotels.concat(d.zones).filter(function (x) { return x.pr != null && x.pr < 99; }).sort(function (a, b) { return a.pr - b.pr || fold(a.n || a.a).localeCompare(fold(b.n || b.a)); }).filter(function (x, i, arr) { return !x.n || !arr.slice(0, i).some(function (y) { return y.n && y.pr === x.pr; }); }).slice(0, 14).map(function (x) { return { r: 9, z: x.n ? 0 : 1, d: x }; }); }
  function resultsHtml(q) {
    var d = dir || { zones: ZN, hotels: [] }, empty = fold(q).length < 2, r = empty ? popular(d) : findDest(q, d.zones, d.hotels), h = empty && r.length ? '<li class="cl-pop">' + CL.popular + '</li>' : '';
    r.forEach(function (x, i) {
      var o = x.d, z = !!x.z;
      h += '<li><button type="button" class="cl-r" data-pick="' + (z ? 'z' : 'h') + i + '"><b>' + esc(z ? o.a : o.n) + '</b><small>' + (z ? CL.area : esc(o.a)) +
        (o.q ? ' &middot; ' + CL.quoteTag : !z && o.v ? ' &middot; ' + CL.verified : !z && o.p ? ' &middot; ' + CL.pending : '') + '</small></button></li>';
    });
    if (/\b(result|results|diagnos\w*|resultado\w*|receta|prescription|lab report)\b/i.test(fold(q))) h = '<li class="cl-pop">' + CC.noRes + '</li>' + h;
    if (fold(q).length >= 2) h += '<li><button type="button" class="cl-r cl-typed" data-pick="t"><small>' + CL.useTyped + '</small><b>&ldquo;' + esc(q.trim().slice(0, 80)) + '&rdquo;</b></button></li>';
    return { html: h, list: r };
  }
  function pickFrom(list, q, v) {
    if (v === 't') return { n: q.trim().slice(0, 80), a: '', q: 0, typed: 1 };
    var x = list[+v.slice(1)]; if (!x) return null;
    return x.z ? { n: '', a: x.d.a, q: x.d.q } : { id: x.d.id, n: x.d.n, a: x.d.a, q: x.d.q, p: x.d.p, v: x.d.v };
  }
  function P(k) { var o = svc(k); return o ? priceTxt(o) : ''; }

  var ov = null, cv = 'home', cq = '', cdest = null, clPrev = null, clList = [];
  function clView() {
    var b = '', wa = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(CL.waMsg);
    function opt(a, label, extra, cls, ic) { return '<button type="button" class="cl-o' + (cls ? ' ' + cls : '') + '" data-cgo="' + a + '">' + (ic ? '<i class="cl-i" aria-hidden="true">' + CI[ic] + '</i>' : '') + '<span class="cl-tx"><span>' + label + '</span>' + (extra ? '<small>' + extra + '</small>' : '') + '</span></button>'; }
    function back() { return '<button type="button" class="cl-bk" data-cgo="home">' + CL.back + '</button>'; }
    if (cv === 'home') {
      b = '<p class="cl-say">' + CL.hi + '</p>';
      var cs = getStay(); if (cs) b += opt('stay', ST.your + ' &middot; ' + esc(cs.n || cs.a), ST.change, 'cl-stay', 'hotel');
      if (DRAFT && !resumeOffered && svc(DRAFT.k)) { resumeOffered = true; saveDraft(); b += opt('resume', CL.resume, esc(nm(svc(DRAFT.k))) + (DRAFT.dest ? ' &middot; ' + esc(DRAFT.dest) : '') + (DRAFT.date ? ' &middot; ' + esc(dlabel(DRAFT.date)) : ''), 'cl-res', 'resume'); }
      var cx = pageCtx(); if (cx) b += '<p class="cl-lbl">' + CL.here + '</p>' + opt(cx[0], cx[1], cx[2], 'cl-pri', cx[3]);
      b += '<div class="cl-os">' + opt('find', CL.hotel, P('home-doctor'), '', 'hotel') + opt('book:clinic-consult', CL.clinic, P('clinic-consult'), '', 'clinic') + opt('iv', CL.iv, (L === 'es' ? 'Desde ' : 'From ') + ivFrom(), '', 'iv') +
        opt('book:video-consult', CL.video, P('video-consult'), '', 'video') + opt('all', CL.all, CL.allS, '', 'all') + opt('dir', CL.dir, '', '', 'dir') + opt('ins', CL.ins, '', '', 'ins') + opt('care', CC.care, CC.careS, '', 'team') + opt('team', CL.team, '', '', 'team') + (STAY_ON ? '<a class="cl-o" href="/api/care?m=portal' + (L === 'es' ? '&lang=es' : '') + '"><span class="cl-tx"><span>' + CC.my + '</span></span></a>' : '') + '</div>' + opt('emg', CL.emg, '', 'cl-emg', 'emg');
    } else if (cv === 'all') {
      b = back() + '<p class="cl-say">' + CL.allT + '</p><div class="cl-os cl-os1">';
      SV.forEach(function (o) { if (o.hidden || o.g === 'test' || o.g === 'b2b') return; b += o.pay === 'group' ? '<a class="cl-o" href="' + CL.group + '"><i class="cl-i" aria-hidden="true">' + CI.group + '</i><span class="cl-tx"><span>' + esc(nm(o)) + '</span><small>' + esc(priceTxt(o)) + '</small></span></a>' : opt('book:' + o.k, esc(nm(o)), esc(priceTxt(o)) + (o.pay === 'request' || o.pay === 'quote' ? ' &middot; ' + CL.noCharge : ''), '', o.g === 'iv' ? 'iv' : o.k === 'video-consult' ? 'video' : o.m ? 'hotel' : o.k === 'clinic-consult' ? 'clinic' : 'all'); });
      b += '</div>';
    } else if (cv === 'find') {
      var r = resultsHtml(cq); clList = r.list;
      b = back() + '<label class="cl-say" for="cl-q">' + CL.findT + '</label><input id="cl-q" class="cl-q" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80" placeholder="' + CL.findL + '" value="' + esc(cq) + '">' +
        '<p class="cl-hint">' + CL.findHint + '</p><ul class="cl-rs" role="list">' + r.html + '</ul>';
    } else if (cv === 'place' && cdest) {
      var d = cdest, title = d.n ? CL.placeT + ' ' + esc(d.n) : CL.areaT + ' ' + esc(d.a);
      b = '<button type="button" class="cl-bk" data-cgo="find">' + CL.back + '</button><p class="cl-pt">' + title + '</p>' + (d.n && d.a ? '<p class="cl-pa">' + esc(d.a) + '</p>' : '') +
        (d.q ? '<p class="cl-note">' + CL.quote + '</p><div class="cl-os cl-os1">' + opt('book:home-doctor', CL.quoteDoc, CL.nothing, 'cl-pri') + opt('iv', CL.quoteIv, CL.nothing) + opt('book:video-consult', CL.video, P('video-consult')) + '</div>'
          : '<div class="cl-os cl-os1">' + opt('book:home-doctor', CL.reqDoc, P('home-doctor'), 'cl-pri') + opt('iv', CL.chooseIv, (L === 'es' ? 'Desde ' : 'From ') + ivFrom()) + opt('book:video-consult', CL.video, P('video-consult')) +
            '<a class="cl-o" href="' + CL.group + '"><i class="cl-i" aria-hidden="true">' + CI.group + '</i><span class="cl-tx"><span>' + CL.groupIv + '</span></span></a></div><p class="cl-note">' + (d.v ? CL.verifiedNote : CL.access) + '</p>') +
        '<p class="cl-fine">' + CL.indep + '</p>';
    } else if (cv === 'dir') {
      b = back() + '<p class="cl-say">' + CL.hours + '</p><p class="cl-fine">' + CL.addr + '</p><div class="cl-os cl-os1"><a class="cl-o cl-pri" href="' + MAPS_DIR + '" target="_blank" rel="noopener"><span>' + CL.dirB + '</span></a><a class="cl-o" href="' + MAPS_LIST + '" target="_blank" rel="noopener"><span>' + CL.mapB + '</span></a></div>';
    } else if (cv === 'ins') {
      b = back() + '<p class="cl-say">' + CL.insT + '</p><div class="cl-os cl-os1"><a class="cl-o cl-pri" href="' + wa + '" target="_blank" rel="noopener"><span>' + CL.wa + '</span></a></div>';
    } else if (cv === 'care') {
      b = back() + '<p class="cl-say">' + CC.careT + '</p><p class="cl-hint">' + CC.e911 + '</p><div class="cl-os cl-os1"><a class="cl-o cl-pri" href="' + wa + '" target="_blank" rel="noopener"><span>' + CC.talk + '</span></a>' + opt('careq', CC.which, '', '', '') + '</div>' + (careAns ? '<p class="cl-say" role="status">' + (careAns === CC.wait || careAns === CC.fail ? careAns : esc(careAns)) + '</p>' : '');
    } else if (cv === 'team') {
      b = back() + '<p class="cl-say">' + CL.teamT + '</p><div class="cl-os cl-os1"><a class="cl-o cl-pri" href="' + wa + '" target="_blank" rel="noopener"><span>' + CL.wa + '</span></a><a class="cl-o" href="tel:+526242261023"><span>' + CL.call + ' &middot; +52 624 226 1023</span></a></div>';
    } else if (cv === 'emg') {
      b = back() + '<p class="cl-say cl-warn" role="alert">' + CL.emgT + '</p><div class="cl-os cl-os1"><a class="cl-o cl-911b" href="tel:911"><span>' + CL.call911 + '</span></a></div>';
    }
    return b;
  }
  function ivFrom() { var m = null; SV.forEach(function (o) { if (o.g === 'iv' && o.pay === 'deposit' && typeof o.p === 'number' && (m === null || o.p < m)) m = o.p; }); return m === null ? '' : money(m) + ' USD'; }
  function refreshFind() { if (ov && !ov.hidden && cv === 'find') { var r = resultsHtml(cq); clList = r.list; var ul = ov.querySelector('.cl-rs'); if (ul) ul.innerHTML = r.html; } }
  function clRender(focus) {
    var body = ov.querySelector('.cl-b'); body.innerHTML = clView(); body.scrollTop = 0;
    if (cv === 'find') { var q = body.querySelector('.cl-q'); if (q && focus !== false) { q.focus(); try { q.setSelectionRange(q.value.length, q.value.length); } catch (e) {} } }
    else if (focus) { var f = body.querySelector('button,a'); if (f) f.focus(); }
  }
  function clKey(e) {
    if (!ov || ov.hidden) return;
    if (e.key === 'Escape') return clClose();
    if (e.key !== 'Tab') return;
    var f = [].slice.call(ov.querySelectorAll('button,a[href],input')).filter(function (x) { return x.offsetParent !== null; });
    if (!f.length) return; var a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  }
  var clOverflow = '';
  function clOpen(view, q) {
    if (open) return; /* the booking modal is open: one overlay at a time */
    if (!ov) {
      ov = document.createElement('div'); ov.className = 'cl-ov'; ov.hidden = true;
      ov.innerHTML = '<div class="cl" role="dialog" aria-modal="true" aria-labelledby="cl-t"><div class="cl-h"><span class="cl-av" aria-hidden="true">C</span><div><b id="cl-t">Clara</b><small>' + CL.sub + '</small></div><button class="cl-x" type="button" data-clx aria-label="' + CL.close + '">&times;</button></div>' +
        '<div class="cl-b" aria-live="polite"></div><div class="cl-f"><a href="tel:+526242261023">' + CL.call + '</a><a href="https://wa.me/' + WA + '?text=' + encodeURIComponent(CL.waMsg) + '" target="_blank" rel="noopener">' + CL.wa + '</a><a class="cl-911" href="tel:911">911</a></div></div>';
      document.body.appendChild(ov);
      ov.addEventListener('mousedown', function (e) { if (e.target === ov) clClose(); });
      ov.addEventListener('click', clClick);
      ov.addEventListener('input', function (e) {
        if (!e.target.classList.contains('cl-q')) return; cq = e.target.value;
        var r = resultsHtml(cq); clList = r.list; ov.querySelector('.cl-rs').innerHTML = r.html;
      });
      document.addEventListener('keydown', clKey);
    }
    clPrev = document.activeElement; cv = view || 'home'; if (q !== undefined) cq = q;
    if (cv === 'find') loadDir().then(refreshFind);
    ov.hidden = false; clOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; document.documentElement.classList.add('cl-on');
    clRender(true);
    if (cv !== 'find') { var x = ov.querySelector('[data-clx]'); if (x) x.focus(); }
    track('clara_open');
  }
  function clClose(noFocus) {
    if (!ov || ov.hidden) return;
    ov.hidden = true; document.body.style.overflow = clOverflow; document.documentElement.classList.remove('cl-on');
    if (!noFocus && clPrev && clPrev.focus) try { clPrev.focus(); } catch (e) {}
  }
  function clClick(e) {
    var t = e.target.closest('button,a'); if (!t) return;
    if (t.hasAttribute('data-clx')) return clClose();
    var p = t.getAttribute('data-pick');
    if (p) { var d = pickFrom(clList, cq, p); if (d) { cdest = d; setStay(d, 'search'); cv = 'place'; clRender(true); } return; }
    var a = t.getAttribute('data-cgo'); if (!a) return;
    if (a === 'careq') { careAns = CC.wait; clRender(true); fetch('/api/care?m=answer&lang=' + L, { credentials: 'omit' }).then(function (r) { return r.json(); }).then(function (j) { careAns = j && j.text ? j.text : CC.fail; clRender(true); }, function () { careAns = CC.fail; clRender(true); }); return; }
    if (a === 'stay') { var s2 = getStay(); if (s2) { cdest = s2; cv = 'place'; clRender(true); } return; }
    if (a === 'resume' && DRAFT) { var dr = DRAFT; clClose(true); return openModal(dr.k, { draft: dr }); }
    if (a === 'grp') { clClose(true); location.href = CL.group; return; }
    if (a === 'iv') { var dv = cv === 'place' ? cdest : null; clClose(true); return openModal('', { ivOnly: true, dest: dv }); }
    if (a.indexOf('book:') === 0) { var k = a.slice(5), dd = cv === 'place' && svc(k) && svc(k).m ? cdest : null; clClose(true); return openModal(k, { dest: dd }); }
    if (a === 'find') loadDir().then(refreshFind);
    cv = a; clRender(true);
  }
  /* bottom-bar button, "Find my hotel or villa" links and the floating chat button open Clara */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-clara],.cwc-wa');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); var v = a.getAttribute('data-clara'); clOpen(v === 'hotel' ? 'find' : 'home');
  });
  /* inline finder on /home-doctor/ (same directory and search; a pick opens Clara on that place) */
  function finder() {
    [].forEach.call(document.querySelectorAll('[data-clara-find]'), function (box) {
      var inp = box.querySelector('input'), ul = box.querySelector('ul'); if (!inp || !ul) return;
      var list = [];
      function draw() { var r = resultsHtml(inp.value); list = r.list; ul.innerHTML = r.html; }
      inp.addEventListener('focus', function () { loadDir().then(draw); }, { once: true });
      inp.addEventListener('input', draw);
      box.addEventListener('submit', function (e) { e.preventDefault(); draw(); });
      ul.addEventListener('click', function (e) {
        var b = e.target.closest('[data-pick]'); if (!b) return;
        var d = pickFrom(list, inp.value, b.getAttribute('data-pick')); if (!d) return;
        cq = inp.value; cdest = d; setStay(d, 'search'); clOpen('place');
      });
    });
  }
  window.cwcClara = { open: clOpen, find: findDest, fold: fold, stay: getStay };
  function stayInit() { if (PRODHOST) { if (intent() || /^#stay=/.test(location.hash)) loadDir().then(function (d) { if (d && d.stay === true) { STAY_ON = true; qrStay(); paintStay(); } }); return; } qrStay(); paintStay(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', stayInit); else stayInit();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', finder); else finder();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
