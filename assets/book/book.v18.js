/* Cabo Walk-In Clinic booking wizard v18 (V28: Clara guide in the bottom bar, one-tap booking from a hotel/zone, quote-first zones; V19: selected service always visible, place for IV drips; pay in full at booking, optional tip; owner 2026-12-07) (vanilla JS, EN/ES). Mounts as a modal on [data-book] clicks, or inline in #cwcb-inline.
   The service list between the SV markers is generated from api/_catalog.json by tools/catalog.mjs (do not edit by hand).
   Prices are for display only: /api/checkout and /api/request read the catalog on the server.
   Flow (2026-12-07): services the catalog marks "deposit" are paid in full by card when booked (100% refund if we cannot
   attend); video consultations and quotes are requests (no charge). Group IV keeps its own deposit flow. */
(function () {
  'use strict';
  var TZ = 'America/Mazatlan';
  var WA = '5216242261023';
  /*ZN*/var ZN = [{"a":"Médano","q":0,"al":["medano beach","playa el medano","el medano"]},{"a":"Cabo San Lucas · RIU","q":0,"al":["riu"]},{"a":"Marina · Centro","q":0,"al":["downtown","cabo san lucas","marina cabo san lucas"]},{"a":"Pedregal · Land’s End","q":0,"al":["lands end","el pedregal"]},{"a":"Pacífico · Quivira","q":0,"al":["pacific side","quivira"]},{"a":"Pacífico · Diamante","q":0,"al":["diamante"]},{"a":"Corredor · Cabo del Sol","q":0,"al":["tourist corridor","corredor turistico","cabo del sol"]},{"a":"Corredor · Santa María y Chileno","q":0,"al":["santa maria","chileno"]},{"a":"Corredor · El Tule y El Dorado","q":0,"al":["el tule","el dorado","cabo real"]},{"a":"Palmilla · Costa Azul","q":0,"al":["palmilla","costa azul"]},{"a":"San José del Cabo","q":0,"al":["sjd","san jose","zona hotelera san jose"]},{"a":"Puerto Los Cabos","q":0,"al":["la playita"]},{"a":"Costa Palmas · La Ribera","q":1,"al":["east cape","la ribera","costa palmas"]},{"a":"Los Cerritos · El Pescadero","q":1,"al":["cerritos","pescadero"]}];/*/ZN*/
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
  var T2 = {
    en: { change: 'Change', at: 'Place:', byQuote: 'By quote · nothing charged now', sendQ: 'Send quote request · nothing charged', ivPick: 'Choose your IV therapy',
      quoteFine: 'Quote first: our team confirms travel, price, time and access with you before anything is charged. A request is not a confirmed visit yet.' },
    es: { change: 'Cambiar', at: 'Lugar:', byQuote: 'Por cotizaci\u00f3n \u00b7 sin cargo ahora', sendQ: 'Enviar solicitud de cotizaci\u00f3n \u00b7 sin cargo', ivPick: 'Elige tu suero IV',
      quoteFine: 'Primero cotizamos: el equipo confirma contigo traslado, precio, horario y acceso antes de cualquier cargo. Una solicitud todav\u00eda no es una visita confirmada.' }
  }[L];
  var DRAFT = null, resumeOffered = true; /* in-memory booking draft for Clara's "resume" (never stored) */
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
    S.dest = ''; S.area = ''; S.quote = false; S.ivOnly = !!opts.ivOnly;
    if (opts.dest) { S.dest = opts.dest.n || ''; S.area = opts.dest.a || ''; S.quote = !!opts.dest.q; S.loc = S.dest; }
    if (opts.draft) { ['date', 'time', 'dest', 'area', 'quote', 'place'].forEach(function (f) { if (opts.draft[f] !== undefined) S[f] = opts.draft[f]; }); S.loc = S.dest || ''; if (S.date && S.date < iso(now.y, now.m, now.d)) { S.date = ''; S.time = ''; } }
    /* back from Stripe without paying: restore the booking at the review step (same device, this tab only) */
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
      var l = S.loc; if (!o.m) return l;
      if (S.area && fold(l).indexOf(fold(S.area)) < 0) l += (l ? ' \u00b7 ' : '') + S.area;
      return S.quote ? l + ' \u00b7 QUOTE FIRST (travel, price, time, access)' : l;
    }

    function s1() {
      var h = '', g = '';
      SV.forEach(function (o) {
        if (o.hidden && S.k !== o.k) return;
        if (S.ivOnly && o.g !== 'iv') return;
        if (o.g !== g) { g = o.g; h += (h ? '</div>' : '') + '<h3>' + esc(T.groups[g] || g) + '</h3><div class="cwcb-sv' + (S.ivOnly ? ' cwcb-sv2' : '') + '">'; }
        h += '<button type="button" class="cwcb-o" data-k="' + o.k + '" aria-pressed="' + (S.k === o.k) + '"><b>' + esc(nm(o)) + '</b><span>' + esc(priceTxt(o)) + '</span></button>';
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
        (o.m && !yacht && !(isIv(o) && S.place === 'clinic') ? field('cwcb-lc', 'loc', T.loc, ' autocomplete="street-address"', S.loc) : '') +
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
      root.innerHTML = S.done === 'ok' ? sOk() : S.done === 'fail' ? sFail() : S.done === 'wa' ? sWa() : (S.step === 1 ? s1() : S.step === 2 ? s2() : S.step === 3 ? s3() : s4());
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
        try { sessionStorage.setItem('cwcb_pay', JSON.stringify({ k: S.k, date: S.date, time: S.time, name: S.name, phone: S.phone, email: S.email, loc: S.loc, place: S.place, notes: S.notes, tip: S.tip, tipC: S.tipC, ref: S.ref })); } catch (e) {}
        track('booking_submit', { service: o.k, value: o.p, currency: 'USD' }); /* tip not sent to analytics */
        var f = document.createElement('form'); f.method = 'POST'; f.action = '/api/checkout'; f.style.display = 'none';
        var d = { option: o.k, ref: S.ref, lang: L, tip: S.tip === 'c' ? '' : S.tip, tip_usd: S.tip === 'c' ? String(tipUsd(o, S)) : '', date: S.date, time: S.time, name: S.name, phone: S.phone, email: S.email, location: locTxt(o) };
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
      if (t.hasAttribute('data-chplace')) { S.dest = ''; S.area = ''; S.quote = false; S.loc = ''; return render(); }
      if (t.dataset.k) { if (t.dataset.k === 'iv-group') { location.href = L === 'es' ? '/es/sueros-iv-para-grupos-cabo/' : '/group-iv-therapy-los-cabos/'; return; } S.k = t.dataset.k; return render(); }
      if (t.dataset.cm) { var m = new Date(S.cy, S.cm + (+t.dataset.cm), 1); S.cy = m.getFullYear(); S.cm = m.getMonth(); return render(); }
      if (t.dataset.d) { S.date = t.dataset.d; S.time = ''; return render(); }
      if (t.dataset.place) { S.place = t.dataset.place; S.err = ''; opts.focus = false; return render(); }
      if (t.dataset.t) { S.time = t.dataset.t; return render(); }
      if (t.hasAttribute('data-back')) { S.step = Math.max(1, S.step - 1); S.err = ''; return render(); }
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
    root.addEventListener('input', function (e) { if (e.target.hasAttribute && e.target.hasAttribute('data-tipc')) S.tipC = e.target.value; });
    root.addEventListener('change', function (e) { if (e.target.hasAttribute && e.target.hasAttribute('data-tipc')) { S.tipC = e.target.value; opts.focus = false; render(); } });
    render();
    return { root: root, S: S };
  }

  /* ---------- modal ---------- */
  var open = null;
  function openModal(k, x) {
    x = x || {}; var W = null;
    if (open) return;
    var prev = document.activeElement;
    var ov = document.createElement('div'); ov.className = 'cwcb-ov';
    var box = document.createElement('div'); box.className = 'cwcb'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'cwcb-t');
    ov.appendChild(box); document.body.appendChild(ov);
    var overflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    function close() {
      try { var ws = W && W.S; if (ws && ws.done) DRAFT = null; else if (ws && !ws.busy && ws.k && ws.step > 1) { DRAFT = { k: ws.k, date: ws.date, time: ws.time, dest: ws.dest, area: ws.area, quote: ws.quote, place: ws.place }; resumeOffered = false; } } catch (e) {}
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
      el.className = 'cwcb cwcb-in'; Wizard(el, { inline: true, k: svc(k) ? k : '', focus: false, cancelled: new URLSearchParams(location.search).get('cancelled') === '1' });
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
    out.sort(function (a, b) { return a.r - b.r || b.z - a.z || fold(a.d.n || a.d.a).localeCompare(fold(b.d.n || b.d.a)); });
    return out.slice(0, 8);
  }
  /*/FIND*/
  var CL = {
    en: { sub: 'Booking guide &middot; not medical advice', close: 'Close', back: '&larr; Back', hi: 'Hi! Where would you like to see a doctor?',
      hotel: 'At my hotel or villa', clinic: 'Visit the clinic', iv: 'Explore IV therapy', video: 'Video visit', dir: 'Directions &amp; hours', ins: 'International insurance', team: 'Speak to the team', emg: 'Possible emergency &middot; 911',
      resume: 'Resume your booking', findT: 'Find your hotel or villa', findL: 'Hotel, villa, condo or area', findHint: 'Type at least 2 letters. Accents are optional.', useTyped: 'Not listed? Use', area: 'Area', pending: 'Access to confirm', quoteTag: 'Quote first',
      placeT: 'Doctor visits at', areaT: 'Doctor visits in', indep: 'Independent clinic. No hotel affiliation.',
      access: 'Some properties need prior authorization or do not admit outside providers. We confirm access with you before the visit; if access is denied, you get a full refund.',
      quote: 'Quote first: we confirm travel, price, time and access with you before anything is charged.',
      reqDoc: 'Request a doctor', chooseIv: 'Choose IV therapy', groupIv: 'Group IV (6+ people)', quoteDoc: 'Request a doctor visit quote', quoteIv: 'Request an IV quote', nothing: 'Nothing is charged now',
      hours: 'The clinic is open daily, 9 AM &ndash; 11 PM (Cabo time); walk-ins welcome. After-hours visits (11 PM &ndash; 9 AM) are by appointment, confirmed by a doctor. We receive online requests 24/7.',
      addr: 'Francisco I. Madero S/N, Centro, Cabo San Lucas', dirB: 'Get directions', mapB: 'Open in Google Maps',
      insT: 'We accept international health and travel insurance from the United States and Canada, subject to policy verification and coverage confirmation. Please do not type policy numbers here: message us and we verify it privately before the visit. Self-pay is always available.',
      teamT: 'Talk to a person from our team:', emgT: 'If this could be a life-threatening emergency, call 911 now or go to the nearest emergency room. Do not wait for a chat reply.', call911: 'Call 911',
      call: 'Call', wa: 'WhatsApp', waMsg: 'Hi! I have a question for Cabo Walk-In Clinic.', group: '/group-iv-therapy-los-cabos/', more: 'IV therapy menu', ivPage: '/iv-therapy/' },
    es: { sub: 'Gu&iacute;a de reservas &middot; no es consejo m&eacute;dico', close: 'Cerrar', back: '&larr; Atr&aacute;s', hi: '&iexcl;Hola! &iquest;D&oacute;nde quieres ver a un m&eacute;dico?',
      hotel: 'En mi hotel o villa', clinic: 'En la cl&iacute;nica', iv: 'Ver sueros IV', video: 'Videoconsulta', dir: 'C&oacute;mo llegar y horario', ins: 'Seguro internacional', team: 'Hablar con el equipo', emg: 'Posible emergencia &middot; 911',
      resume: 'Continuar tu reserva', findT: 'Busca tu hotel o villa', findL: 'Hotel, villa, condominio o zona', findHint: 'Escribe al menos 2 letras. Los acentos son opcionales.', useTyped: '&iquest;No aparece? Usar', area: 'Zona', pending: 'Acceso por confirmar', quoteTag: 'Primero cotizaci&oacute;n',
      placeT: 'M&eacute;dico en', areaT: 'M&eacute;dico en', indep: 'Cl&iacute;nica independiente. Sin afiliaci&oacute;n con el hotel.',
      access: 'Algunos lugares piden autorizaci&oacute;n previa o no admiten proveedores externos. Confirmamos el acceso contigo antes de la visita; si te niegan el acceso, te reembolsamos el 100%.',
      quote: 'Primero cotizamos: confirmamos contigo traslado, precio, horario y acceso antes de cualquier cargo.',
      reqDoc: 'Solicitar m&eacute;dico', chooseIv: 'Elegir suero IV', groupIv: 'Sueros para grupos (6+)', quoteDoc: 'Cotizar visita m&eacute;dica', quoteIv: 'Cotizar suero IV', nothing: 'Sin cargo ahora',
      hours: 'La cl&iacute;nica abre todos los d&iacute;as de 9:00 a 23:00 (hora de Cabo); puedes venir sin cita. Fuera de horario (23:00 a 9:00): con cita, confirmada por un m&eacute;dico. Recibimos solicitudes en l&iacute;nea 24/7.',
      addr: 'Francisco I. Madero S/N, Centro, Cabo San Lucas', dirB: 'C&oacute;mo llegar', mapB: 'Abrir en Google Maps',
      insT: 'Aceptamos seguros m&eacute;dicos y de viaje internacionales de Estados Unidos y Canad&aacute;, sujetos a verificaci&oacute;n de la p&oacute;liza y confirmaci&oacute;n de cobertura. No escribas n&uacute;meros de p&oacute;liza aqu&iacute;: escr&iacute;benos y la verificamos en privado antes de la visita. Tambi&eacute;n puedes pagar como paciente particular.',
      teamT: 'Habla con una persona del equipo:', emgT: 'Si puede ser una emergencia que pone en riesgo la vida, llama al 911 ahora o ve a urgencias. No esperes respuesta por chat.', call911: 'Llamar al 911',
      call: 'Llamar', wa: 'WhatsApp', waMsg: 'Hola, tengo una pregunta para Cabo Walk-In Clinic.', group: '/es/sueros-iv-para-grupos-cabo/', more: 'Men&uacute; de sueros IV', ivPage: '/es/sueros-iv-cabo/' }
  }[L];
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
  function resultsHtml(q) {
    var d = dir || { zones: ZN, hotels: [] }, r = findDest(q, d.zones, d.hotels), h = '';
    r.forEach(function (x, i) {
      var o = x.d, z = !!x.z;
      h += '<li><button type="button" class="cl-r" data-pick="' + (z ? 'z' : 'h') + i + '"><b>' + esc(z ? o.a : o.n) + '</b><small>' + (z ? CL.area : esc(o.a)) +
        (o.q ? ' &middot; ' + CL.quoteTag : !z && o.p ? ' &middot; ' + CL.pending : '') + '</small></button></li>';
    });
    if (fold(q).length >= 2) h += '<li><button type="button" class="cl-r cl-typed" data-pick="t"><small>' + CL.useTyped + '</small><b>&ldquo;' + esc(q.trim().slice(0, 80)) + '&rdquo;</b></button></li>';
    return { html: h, list: r };
  }
  function pickFrom(list, q, v) {
    if (v === 't') return { n: q.trim().slice(0, 80), a: '', q: 0, typed: 1 };
    var x = list[+v.slice(1)]; if (!x) return null;
    return x.z ? { n: '', a: x.d.a, q: x.d.q } : { n: x.d.n, a: x.d.a, q: x.d.q, p: x.d.p };
  }
  function P(k) { var o = svc(k); return o ? priceTxt(o) : ''; }

  var ov = null, cv = 'home', cq = '', cdest = null, clPrev = null, clList = [];
  function clView() {
    var b = '', wa = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(CL.waMsg);
    function opt(a, label, extra, cls) { return '<button type="button" class="cl-o' + (cls ? ' ' + cls : '') + '" data-cgo="' + a + '"><span>' + label + '</span>' + (extra ? '<small>' + extra + '</small>' : '') + '</button>'; }
    function back() { return '<button type="button" class="cl-bk" data-cgo="home">' + CL.back + '</button>'; }
    if (cv === 'home') {
      b = '<p class="cl-say">' + CL.hi + '</p>';
      if (DRAFT && !resumeOffered && svc(DRAFT.k)) { resumeOffered = true; b += opt('resume', CL.resume, esc(nm(svc(DRAFT.k))) + (DRAFT.date ? ' &middot; ' + esc(dlabel(DRAFT.date)) : ''), 'cl-res'); }
      b += '<div class="cl-os">' + opt('find', CL.hotel, P('home-doctor')) + opt('book:clinic-consult', CL.clinic, P('clinic-consult')) + opt('iv', CL.iv, (L === 'es' ? 'Desde ' : 'From ') + ivFrom()) +
        opt('book:video-consult', CL.video, P('video-consult')) + opt('dir', CL.dir) + opt('ins', CL.ins) + opt('team', CL.team) + '</div>' + opt('emg', CL.emg, '', 'cl-emg');
    } else if (cv === 'find') {
      var r = resultsHtml(cq); clList = r.list;
      b = back() + '<label class="cl-say" for="cl-q">' + CL.findT + '</label><input id="cl-q" class="cl-q" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80" placeholder="' + CL.findL + '" value="' + esc(cq) + '">' +
        '<p class="cl-hint">' + CL.findHint + '</p><ul class="cl-rs" role="list">' + r.html + '</ul>';
    } else if (cv === 'place' && cdest) {
      var d = cdest, title = d.n ? CL.placeT + ' ' + esc(d.n) : CL.areaT + ' ' + esc(d.a);
      b = '<button type="button" class="cl-bk" data-cgo="find">' + CL.back + '</button><p class="cl-pt">' + title + '</p>' + (d.n && d.a ? '<p class="cl-pa">' + esc(d.a) + '</p>' : '') +
        (d.q ? '<p class="cl-note">' + CL.quote + '</p><div class="cl-os cl-os1">' + opt('book:home-doctor', CL.quoteDoc, CL.nothing, 'cl-pri') + opt('iv', CL.quoteIv, CL.nothing) + opt('book:video-consult', CL.video, P('video-consult')) + '</div>'
          : '<div class="cl-os cl-os1">' + opt('book:home-doctor', CL.reqDoc, P('home-doctor'), 'cl-pri') + opt('iv', CL.chooseIv, (L === 'es' ? 'Desde ' : 'From ') + ivFrom()) + opt('book:video-consult', CL.video, P('video-consult')) +
            '<a class="cl-o" href="' + CL.group + '"><span>' + CL.groupIv + '</span></a></div><p class="cl-note">' + CL.access + '</p>') +
        '<p class="cl-fine">' + CL.indep + '</p>';
    } else if (cv === 'dir') {
      b = back() + '<p class="cl-say">' + CL.hours + '</p><p class="cl-fine">' + CL.addr + '</p><div class="cl-os cl-os1"><a class="cl-o cl-pri" href="' + MAPS_DIR + '" target="_blank" rel="noopener"><span>' + CL.dirB + '</span></a><a class="cl-o" href="' + MAPS_LIST + '" target="_blank" rel="noopener"><span>' + CL.mapB + '</span></a></div>';
    } else if (cv === 'ins') {
      b = back() + '<p class="cl-say">' + CL.insT + '</p><div class="cl-os cl-os1"><a class="cl-o cl-pri" href="' + wa + '" target="_blank" rel="noopener"><span>' + CL.wa + '</span></a></div>';
    } else if (cv === 'team') {
      b = back() + '<p class="cl-say">' + CL.teamT + '</p><div class="cl-os cl-os1"><a class="cl-o cl-pri" href="' + wa + '" target="_blank" rel="noopener"><span>' + CL.wa + '</span></a><a class="cl-o" href="tel:+526242261023"><span>' + CL.call + ' &middot; +52 624 226 1023</span></a></div>';
    } else if (cv === 'emg') {
      b = back() + '<p class="cl-say cl-warn" role="alert">' + CL.emgT + '</p><div class="cl-os cl-os1"><a class="cl-o cl-911b" href="tel:911"><span>' + CL.call911 + '</span></a></div>';
    }
    return b;
  }
  function ivFrom() { var m = null; SV.forEach(function (o) { if (o.g === 'iv' && o.pay === 'deposit' && typeof o.p === 'number' && (m === null || o.p < m)) m = o.p; }); return m === null ? '' : money(m) + ' USD'; }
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
    if (cv === 'find') loadDir().then(function () { if (!ov.hidden && cv === 'find') { var r = resultsHtml(cq); clList = r.list; var ul = ov.querySelector('.cl-rs'); if (ul) ul.innerHTML = r.html; } });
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
    if (p) { var d = pickFrom(clList, cq, p); if (d) { cdest = d; cv = 'place'; clRender(true); } return; }
    var a = t.getAttribute('data-cgo'); if (!a) return;
    if (a === 'resume' && DRAFT) { var dr = DRAFT; clClose(true); return openModal(dr.k, { draft: dr }); }
    if (a === 'iv') { var dv = cv === 'place' ? cdest : null; clClose(true); return openModal('', { ivOnly: true, dest: dv }); }
    if (a.indexOf('book:') === 0) { var k = a.slice(5), dd = cv === 'place' && svc(k) && svc(k).m ? cdest : null; clClose(true); return openModal(k, { dest: dd }); }
    if (a === 'find') loadDir();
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
        cq = inp.value; cdest = d; clOpen('place');
      });
    });
  }
  window.cwcClara = { open: clOpen, find: findDest, fold: fold };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', finder); else finder();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
