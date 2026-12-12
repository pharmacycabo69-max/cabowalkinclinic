/* Cabo Walk-In Clinic — IV catalog + group builder (V19: the cards are static HTML, the group page has a
   people counter; V12.1: request labels, comparator actions, mobile summary, field errors, draft kept in this tab).
   Prices and group rules are generated from api/_catalog.json by tools/iv.mjs (between the IVDATA markers); the server
   re-prices every request, so these numbers are only a preview. Privacy: drip choices are never sent to analytics or
   ads; cwcTrack receives event names only. */
(function () {
  'use strict';
  /*IVDATA*/var IV = {"wa":"5216242261023","group":{"pp":119,"min":6,"max":40,"share":0.5,"settings":["clinic","hotel","villa","yacht"],"eligible":["iv-hydration","iv-recovery","iv-immune","iv-postflight","iv-glow","iv-athletic","iv-total-wellness"]},"drips":{"iv-hydration":{"p":159,"pay":"deposit","n":{"en":"IV Hydration Drip","es":"Suero de hidratación"},"cat":"hydration","img":"/images/iv/photo/brand/hydration-960.webp","w":960,"h":960,"en":{"best":"Sun, heat or a long beach day","desc":"IV fluids and electrolytes after sun, heat or a long beach day.","comp":"IV fluids and electrolytes","alt":"Illustration: Hydration IV IV bag with the Cabo Walk-In Clinic label, on a terrace facing the Arch"},"es":{"best":"Sol, calor o un día largo de playa","desc":"Líquidos y electrolitos después del sol, el calor o un día largo de playa.","comp":"Líquidos y electrolitos","alt":"Ilustración: bolsa de suero Hidratación con la etiqueta de Cabo Walk-In Clinic, en una terraza frente al Arco"}},"iv-recovery":{"p":159,"pay":"deposit","n":{"en":"IV Recovery Drip","es":"Suero de recuperación"},"cat":"hydration","img":"/images/iv/photo/brand/recovery-960.webp","w":960,"h":960,"en":{"best":"The morning after a celebration","desc":"Rehydration for the morning after a celebration.","comp":"IV fluids, for rehydration","alt":"Illustration: Hangover Recovery IV bag with the Cabo Walk-In Clinic label, on a terrace facing the Arch"},"es":{"best":"La mañana después de una celebración","desc":"Rehidratación para la mañana después de una celebración.","comp":"Líquidos, para rehidratar","alt":"Ilustración: bolsa de suero Recuperación con la etiqueta de Cabo Walk-In Clinic, en una terraza frente al Arco"}},"iv-immune":{"p":169,"pay":"deposit","n":{"en":"IV Immune Support","es":"Suero de apoyo inmune"},"cat":"wellness","img":"/images/iv/photo/brand/immune-960.webp","w":960,"h":960,"en":{"best":"Feeling run-down on your trip","desc":"A vitamin drip for when you feel run-down. It does not prevent or treat infections.","comp":"Vitamins","alt":"Illustration: Immune Support IV bag with the Cabo Walk-In Clinic label, on a terrace facing the Arch"},"es":{"best":"Si te sientes cansado durante el viaje","desc":"Suero de vitaminas para cuando te sientes cansado. No previene ni trata infecciones.","comp":"Vitaminas","alt":"Ilustración: bolsa de suero Apoyo inmune con la etiqueta de Cabo Walk-In Clinic, en una terraza frente al Arco"}},"iv-postflight":{"p":169,"pay":"deposit","n":{"en":"IV Post-Flight Reset","es":"Suero post-vuelo"},"cat":"travel","img":"/images/iv/photo/brand/post-flight-960.webp","w":960,"h":960,"en":{"best":"Arriving after a long flight","desc":"Rehydration for the day you land after a long flight.","comp":"IV fluids, for rehydration","alt":"Illustration: Post-Flight Recovery IV bag with the Cabo Walk-In Clinic label, on a terrace facing the Arch"},"es":{"best":"Al llegar de un vuelo largo","desc":"Rehidratación para el día que llegas de un vuelo largo.","comp":"Líquidos, para rehidratar","alt":"Ilustración: bolsa de suero Post-vuelo con la etiqueta de Cabo Walk-In Clinic, en una terraza frente al Arco"}},"iv-glow":{"p":169,"pay":"deposit","n":{"en":"IV Glow Drip","es":"Suero Glow"},"cat":"wellness","img":"/images/iv/photo/brand/glow-960.webp","w":960,"h":960,"en":{"best":"Spa and self-care days","desc":"A vitamin drip for a spa or rest day. No cosmetic results are promised.","comp":"Vitamins","alt":"Illustration: Beauty Glow IV bag with the Cabo Walk-In Clinic label, on a terrace facing the Arch"},"es":{"best":"Días de spa y descanso","desc":"Suero de vitaminas para un día de spa o descanso. No prometemos resultados estéticos.","comp":"Vitaminas","alt":"Ilustración: bolsa de suero Glow con la etiqueta de Cabo Walk-In Clinic, en una terraza frente al Arco"}},"iv-athletic":{"p":169,"pay":"deposit","n":{"en":"IV Athletic Recovery","es":"Suero de recuperación deportiva"},"cat":"travel","img":"/images/iv/photo/brand/athletic-960.webp","w":960,"h":960,"en":{"best":"After golf, hiking or a workout","desc":"IV fluids and electrolytes after golf, hiking or a workout.","comp":"IV fluids and electrolytes","alt":"Illustration: Athletic Recovery IV bag with the Cabo Walk-In Clinic label, on a terrace facing the Arch"},"es":{"best":"Después de golf, caminata o ejercicio","desc":"Líquidos y electrolitos después de golf, caminata o ejercicio.","comp":"Líquidos y electrolitos","alt":"Ilustración: bolsa de suero Recuperación deportiva con la etiqueta de Cabo Walk-In Clinic, en una terraza frente al Arco"}},"iv-total-wellness":{"p":189,"pay":"deposit","n":{"en":"Total Wellness IV","es":"Suero Total Wellness"},"cat":"wellness","img":"/images/iv/photo/brand/total-wellness-960.webp","w":960,"h":960,"en":{"best":"A general wellness drip","desc":"A wellness drip whose formula the physician confirms for you.","comp":"Confirmed by the physician","alt":"Illustration: Total Wellness IV bag with the Cabo Walk-In Clinic label, on a terrace facing the Arch"},"es":{"best":"Un suero de bienestar general","desc":"Suero de bienestar con una fórmula que el médico confirma para ti.","comp":"La confirma el médico","alt":"Ilustración: bolsa de suero Total Wellness con la etiqueta de Cabo Walk-In Clinic, en una terraza frente al Arco"}},"iv-nad":{"p":279,"pay":"deposit","n":{"en":"NAD+ IV","es":"Suero NAD+"},"cat":"advanced","img":"/images/iv/photo/brand/nad-960.webp","w":960,"h":960,"en":{"best":"After a medical screening","desc":"An NAD+ infusion, given only after a medical screening.","comp":"NAD+","alt":"Illustration: NAD+ IV bag with the Cabo Walk-In Clinic label, on a terrace facing the Arch"},"es":{"best":"Tras valoración médica","desc":"Infusión de NAD+, solo después de una valoración médica.","comp":"NAD+","alt":"Ilustración: bolsa de suero NAD+ con la etiqueta de Cabo Walk-In Clinic, en una terraza frente al Arco"}}},"needs":{"flight":["iv-postflight","iv-hydration"],"night":["iv-recovery","iv-hydration"],"sports":["iv-athletic","iv-hydration"],"wellness":["iv-total-wellness","iv-immune","iv-glow","iv-nad"]},"ui":{"en":{"cats":{"all":"All drips","hydration":"Hydration & recovery","wellness":"Wellness","travel":"Travel & active","advanced":"NAD+"},"settings":{"clinic":"At our clinic","hotel":"Hotel room","villa":"Private villa","yacht":"Yacht"},"search":"Search drips","searchPh":"e.g. hydration, flight, NAD+","where":"Where","people":"People","minus":"One person less","plus":"One person more","illus":"Illustration","from":"per person","each":"each","groupPrice":"Group price","groupOff":"Not part of group pricing","details":"View details","hide":"Hide details","book":"Book now","bookGroup":"Book for the group","compare":"Compare","compareN":"Compare selected","clear":"Clear","best":"Often chosen for","screen":"Ingredients and infusion time are confirmed by the physician at your screening. Your choice is a preference; the medical team decides what is appropriate.","none":"No drips match your search.","sumTitle":"Your estimate","indiv":"Individual price","total":"Total","save":"You save","dep":"50% deposit after we confirm","bal":"Balance","needMore":"Add {n} more with eligible drips to unlock $119 per person.","unlocked":"Group price unlocked: $119 per person (NAD+ excluded).","tax":"USD, tax included. A single drip is paid in full when you book, with a 100% refund if you cancel at least 24 hours before, if the venue denies access or if we cannot attend you. For groups, nothing is charged until we confirm.","cmpTitle":"Compare drips","close":"Close","cmpMax":"You can compare up to 3 drips.","rows":{"price":"Price","comp":"What is in it","where":"Where","screen":"Medical screening","group":"Groups of 6+","best":"Often chosen for"},"yes":"$119","no":"No group price","everywhere":"Your hotel, villa or home, or our clinic","scrAll":"Always, before the drip","same":"These drips have the same published ingredients. Choose by the reason for your visit; the medical team confirms it with you.","grpPage":"/group-iv-therapy-los-cabos/","bookPage":"/book/"},"es":{"cats":{"all":"Todos","hydration":"Hidratación y recuperación","wellness":"Bienestar","travel":"Viaje y actividad","advanced":"NAD+"},"settings":{"clinic":"En la clínica","hotel":"Habitación de hotel","villa":"Villa privada","yacht":"Yate"},"search":"Buscar sueros","searchPh":"ej. hidratación, vuelo, NAD+","where":"Dónde","people":"Personas","minus":"Una persona menos","plus":"Una persona más","illus":"Ilustración","from":"por persona","each":"c/u","groupPrice":"Precio de grupo","groupOff":"No participa en precio de grupo","details":"Ver detalles","hide":"Ocultar detalles","book":"Reservar","bookGroup":"Reservar para el grupo","compare":"Comparar","compareN":"Comparar selección","clear":"Limpiar","best":"Se elige para","screen":"Los ingredientes y la duración los confirma el médico en tu valoración. Tu elección es una preferencia; el equipo médico decide lo adecuado.","none":"Ningún suero coincide con tu búsqueda.","sumTitle":"Tu estimado","indiv":"Precio individual","total":"Total","save":"Ahorras","dep":"Anticipo 50% después de confirmar","bal":"Saldo","needMore":"Agrega {n} más con sueros elegibles para obtener $119 por persona.","unlocked":"Precio de grupo activo: $119 por persona (sin NAD+).","tax":"USD, impuestos incluidos. Un suero individual se paga completo al reservar, con reembolso del 100% si cancelas con 24 horas o más, si el lugar niega el acceso o si no podemos atenderte. En grupos no se cobra nada hasta confirmar.","cmpTitle":"Comparar sueros","close":"Cerrar","cmpMax":"Puedes comparar hasta 3 sueros.","rows":{"price":"Precio","comp":"Qué contiene","where":"Dónde","screen":"Valoración médica","group":"Grupos de 6+","best":"Se elige para"},"yes":"$119","no":"Sin precio de grupo","everywhere":"Tu hotel, villa o casa, o la clínica","scrAll":"Siempre, antes del suero","same":"Estos sueros tienen los mismos ingredientes publicados. Elige según el motivo; el equipo médico lo confirma contigo.","grpPage":"/es/sueros-iv-para-grupos-cabo/","bookPage":"/es/reservar/"}}};/*IVDATA-END*/
  var L = (document.documentElement.lang || 'en').slice(0, 2) === 'es' ? 'es' : 'en';
  var U = IV.ui[L], G = IV.group, D = IV.drips;
  var KEYS = Object.keys(D);
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function usd(n) { n = Number(n); return '$' + n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
  function track(n) { try { if (window.cwcTrack) window.cwcTrack(n, {}); } catch (e) {} }
  function el(h) { var t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; }
  function eligible(k) { return G.eligible.indexOf(k) >= 0; }
  function isReq(k) { return D[k].pay === 'request'; }
  var X = {
    en: { req: 'Request availability', how: 'How to book', shown: ['1 option', '{n} options'], atClinic: 'At our downtown clinic', atStay: 'At your hotel, villa or home', taxed: 'Same price at our clinic and where you are staying.', howDep: 'Paid in full by card when you book', howReq: 'Request first; nothing is charged until we confirm', cat: 'Category',
      choose: 'Choose and book', chooseReq: 'Choose and request', chooseGrp: 'Choose for the group', people: 'people', depLater: 'Deposit after we confirm', yacht: 'If your yacht is away from the dock, we quote the boat transfer first. Nothing is charged until you accept it.', restored: 'We kept the details you typed in this tab.',
      fe: { date: 'Choose a date from today on.', name: 'Write the organizer\'s name.', phone: 'Write a WhatsApp or phone number.', location: 'Write the hotel, villa or marina.', consent: 'Please confirm you have read the conditions.', email: 'Check the email address.' } },
    es: { req: 'Solicitar disponibilidad', how: 'Cómo se reserva', shown: ['1 opción', '{n} opciones'], atClinic: 'En la clínica del centro', atStay: 'En tu hotel, villa o casa', taxed: 'Mismo precio en la clínica y donde te hospedas.', howDep: 'Pago completo con tarjeta al reservar', howReq: 'Primero solicitas; no se cobra nada hasta confirmar', cat: 'Categoría',
      choose: 'Elegir y reservar', chooseReq: 'Elegir y solicitar', chooseGrp: 'Elegir para el grupo', people: 'personas', depLater: 'Anticipo tras confirmar', yacht: 'Si tu yate está fuera del muelle, primero cotizamos el traslado en lancha. No se cobra nada hasta que lo aceptes.', restored: 'Conservamos los datos que escribiste en esta pestaña.',
      fe: { date: 'Elige una fecha a partir de hoy.', name: 'Escribe el nombre del organizador.', phone: 'Escribe un WhatsApp o teléfono.', location: 'Escribe el hotel, villa o marina.', consent: 'Confirma que leíste las condiciones.', email: 'Revisa el correo.' } },
  }[L];

  // same rule as api/_lib/group.js (server is authoritative)
  function quote(items) {
    var e = 0, s = 0, tot = 0, list = 0, lines = [];
    KEYS.forEach(function (k) { var q = items[k] || 0; if (!q) return; if (eligible(k)) e += q; else s += q; list += q * D[k].p; lines.push({ k: k, q: q }); });
    var grp = e >= G.min;
    lines.forEach(function (l) { l.unit = grp && eligible(l.k) ? G.pp : D[l.k].p; l.sub = l.unit * l.q; tot += l.sub; });
    var dep = Math.round(tot * G.share * 100) / 100;
    return { grp: grp, eligible: e, separate: s, people: e + s, total: tot, list: list, save: list - tot, dep: dep, bal: Math.round((tot - dep) * 100) / 100, lines: lines };
  }

  /* ---------------- place and need: remembered in this tab only ---------------- */
  function load() { try { return JSON.parse(sessionStorage.getItem('cwc_iv') || '{}') || {}; } catch (e) { return {}; } }
  function store(o) { try { sessionStorage.setItem('cwc_iv', JSON.stringify(o)); } catch (e) {} }
  function places() {
    document.querySelectorAll('[data-placebar]').forEach(function (bar) {
      bar.hidden = false;
      function show(p) {
        bar.querySelectorAll('[data-place]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.place === p); });
        document.querySelectorAll('.ivk-c').forEach(function (c) { c.querySelector('[data-w]').textContent = (p === 'clinic' ? X.atClinic : X.atStay) ; });
        var t = document.querySelector('.ivb .price1 span'); if (t) t.textContent = (L === 'es' ? 'USD con impuestos, ' : 'USD, tax included, ') + (p === 'clinic' ? X.atClinic : X.atStay).replace(/^./, function (c) { return c.toLowerCase(); }) + '. ' + X.taxed;
      }
      bar.addEventListener('click', function (e) { var b = e.target.closest('[data-place]'); if (!b) return; var o = load(); o.place = b.dataset.place; store(o); show(o.place); });
      show(load().place === 'clinic' ? 'clinic' : 'stay');
    });
  }

  /* ---------------- catalog ----------------
     The cards are already in the page (tools/iv.mjs). This only adds the need selector and the comparator. */
  function catalog(root) {
    var list = root.querySelector('.ivk'); if (!list) return;
    var cards = [].slice.call(list.querySelectorAll('[data-drip]')), S = { cmp: [] };
    var bar0 = document.querySelector('.ivn'), NEED = IV.needs || {}, st = load();
    function need(k, quiet) {
      var want = NEED[k], n = 0;
      cards.forEach(function (c) { c.hidden = !!want && want.indexOf(c.dataset.drip) < 0; if (!c.hidden) n++; });
      if (want) want.slice().reverse().forEach(function (d) { var c = list.querySelector('[data-drip="' + d + '"]'); if (c) list.insertBefore(c, list.firstChild); });
      else KEYS.forEach(function (d) { var c = list.querySelector('[data-drip="' + d + '"]'); if (c) list.appendChild(c); });
      bar0.querySelectorAll('[data-need]').forEach(function (x) { if (x.dataset.need === (want ? k : 'all')) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current'); });
      bar0.querySelector('[data-needstatus]').textContent = want ? X.shown[n === 1 ? 0 : 1].replace('{n}', n) : '';
      st.need = want ? k : ''; store(st);
      if (!quiet) track('iv_filter'); /* the choice itself is never sent: it can reveal a health need */
    }
    if (bar0) {
      bar0.addEventListener('click', function (e) {
        var b = e.target.closest('[data-need]'); if (!b) return;
        e.preventDefault(); need(b.dataset.need);
      });
      var q0 = new URLSearchParams(location.search).get('need');
      if (q0 && NEED[q0]) need(q0, true); else if (st.need) need(st.need, true);
    }
    root.insertBefore(el('<div class="ivc-cmpbar" data-cmpbar hidden><span data-cmpn></span><button type="button" class="btn btn--navy" data-cmpgo>' + esc(U.compareN) + '</button><button type="button" class="ivc-link" data-cmpclr>' + esc(U.clear) + '</button><span role="status" data-hint></span></div>'), list);
    root.appendChild(el('<div class="ivc-modal" data-modal hidden role="dialog" aria-modal="true" aria-labelledby="ivc-mt"><div class="ivc-mbox"><div class="ivc-mh"><h3 id="ivc-mt">' + esc(U.cmpTitle) + '</h3><button type="button" class="ivc-x" data-mclose aria-label="' + esc(U.close) + '">&times;</button></div><div data-mbody></div></div></div>'));
    cards.forEach(function (c) {
      var k = c.dataset.drip;
      (c.querySelector('.ivk-x') || c.querySelector('.ivk-b')).appendChild(el('<label class="ivk-cmp"><input type="checkbox" data-cmp="' + k + '"> ' + esc(U.compare) + '<span class="sr"> ' + esc(D[k].n[L]) + '</span></label>'));
    });
    function bar() {
      root.querySelector('[data-cmpbar]').hidden = S.cmp.length < 2;
      root.querySelector('[data-cmpn]').textContent = S.cmp.length + ' / 3';
      root.querySelector('[data-hint]').textContent = '';
    }
    function compare() {
      var r = U.rows, cols = S.cmp;
      var row = function (label, f) { return '<tr><th scope="row">' + esc(label) + '</th>' + cols.map(function (k) { return '<td>' + f(k) + '</td>'; }).join('') + '</tr>'; };
      root.querySelector('[data-mbody]').innerHTML = '<div class="ivc-tw"><table class="ivc-t"><thead><tr><td></td>' + cols.map(function (k) { return '<th scope="col">' + esc(D[k].n[L]) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        row(r.price, function (k) { return usd(D[k].p); }) +
        row(r.comp, function (k) { return esc(D[k][L].comp); }) +
        row(r.where, function () { return esc(U.everywhere); }) +
        row(r.screen, function () { return esc(U.scrAll); }) +
        row(r.best, function (k) { return esc(D[k][L].best); }) +
        row(r.group, function (k) { return eligible(k) ? U.yes + ' ' + esc(U.from) : esc(U.no); }) +
        row(X.how, function (k) { return esc(isReq(k) ? X.howReq : X.howDep); }) +
        '<tr class="ivc-ta"><td></td>' + cols.map(function (k) {
          return '<td><a class="btn btn--navy" href="' + U.bookPage + '?service=' + k + '" data-book="' + k + '" data-pick>' + esc(isReq(k) ? X.req : X.choose) + '<span class="sr"> — ' + esc(D[k].n[L]) + '</span></a></td>';
        }).join('') + '</tr></tbody></table></div>' + (cols.every(function (k) { return D[k][L].comp === D[cols[0]][L].comp; }) ? '<p class="ivc-same">' + esc(U.same) + '</p>' : '') + '<p class="ivc-note">' + esc(U.screen) + '</p>';
      var m = root.querySelector('[data-modal]'); m.hidden = false; m.querySelector('[data-mclose]').focus();
    }
    root.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t) return;
      if (t.hasAttribute('data-cmpgo')) { compare(); track('iv_compare'); }
      else if (t.hasAttribute('data-cmpclr')) { S.cmp = []; root.querySelectorAll('[data-cmp]').forEach(function (x) { x.checked = false; }); bar(); }
      else if (t.hasAttribute('data-mclose')) { root.querySelector('[data-modal]').hidden = true; var g = root.querySelector('[data-cmpgo]'); if (g) g.focus(); }
    });
    root.addEventListener('change', function (e) {
      var t = e.target; if (!t.dataset.cmp) return;
      var k = t.dataset.cmp, i = S.cmp.indexOf(k);
      if (t.checked && i < 0) { if (S.cmp.length >= 3) { t.checked = false; root.querySelector('[data-hint]').textContent = U.cmpMax; return; } S.cmp.push(k); }
      if (!t.checked && i >= 0) S.cmp.splice(i, 1);
      bar();
    });
    root.addEventListener('keydown', function (e) { if (e.key === 'Escape') root.querySelector('[data-modal]').hidden = true; });
    root.querySelector('[data-modal]').addEventListener('click', function (e) {
      if (e.target === e.currentTarget) e.currentTarget.hidden = true;
      else if (e.target.closest('[data-pick]')) { track('iv_compare_pick'); e.currentTarget.hidden = true; }
    });
  }

  /* ---------------- group builder ---------------- */
  var GT = {
    en: { s1: 'Where', s2: 'When', s3: 'Drips and people', s4: 'Your details', date: 'Preferred date', time: 'Preferred start time', any: 'Flexible',
      name: 'Your name (organizer)', phone: 'WhatsApp or phone', email: 'Email (optional, for your quote)', loc: 'Hotel, villa or marina, and room or slip', notes: 'Access notes (gate, lobby, boat name) — no medical details',
      consent: 'I understand that sending this request charges nothing; the team first confirms availability, venue access, staff and supplies, and only then sends the 50% deposit link. Each participant has an individual medical assessment on the day of the service, before their IV, and the physician may decide an IV is not appropriate for someone.',
      send: 'Request group availability', sending: 'Sending…', ok: 'Request received', folio: 'Folio', nothing: 'Nothing has been charged. We will confirm venue access, staff and supplies, then send a secure link for the 50% deposit.',
      wa: 'Message us on WhatsApp', err: 'Please check the highlighted fields.', fail: 'We could not register the request. Please message us on WhatsApp.', min: 'Group pricing needs at least 6 people with eligible drips.',
      count: '{e} eligible · {s} NAD+', cond: 'Group conditions' },
    es: { s1: 'Dónde', s2: 'Cuándo', s3: 'Sueros y personas', s4: 'Tus datos', date: 'Fecha preferida', time: 'Hora de inicio preferida', any: 'Flexible',
      name: 'Tu nombre (organizador)', phone: 'WhatsApp o teléfono', email: 'Correo (opcional, para tu cotización)', loc: 'Hotel, villa o marina, y habitación o muelle', notes: 'Notas de acceso (caseta, lobby, nombre del barco) — sin datos médicos',
      consent: 'Entiendo que enviar esta solicitud no cobra nada; el equipo confirma primero la disponibilidad, el acceso al lugar, el personal y los insumos, y solo después envía el enlace del anticipo del 50%. Cada participante recibe una valoración médica individual el día del servicio, antes de su suero, y el médico puede decidir que un suero no es adecuado para alguien.',
      send: 'Solicitar disponibilidad para el grupo', sending: 'Enviando…', ok: 'Solicitud recibida', folio: 'Folio', nothing: 'No se ha cobrado nada. Confirmaremos acceso al lugar, personal y materiales, y después te enviaremos un enlace seguro para el anticipo del 50%.',
      wa: 'Escríbenos por WhatsApp', err: 'Revisa los campos marcados.', fail: 'No pudimos registrar la solicitud. Escríbenos por WhatsApp.', min: 'El precio de grupo requiere al menos 6 personas con sueros elegibles.',
      count: '{e} elegibles · {s} NAD+', cond: 'Condiciones de grupo' },
  }[L];

  function cabToday() { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mazatlan' }).format(new Date()); } catch (e) { return new Date().toISOString().slice(0, 10); } }

  function builder(root) {
    var S = { setting: 'hotel', items: {}, busy: false };
    var p = new URLSearchParams(location.search);
    if (G.settings.indexOf(p.get('setting')) >= 0) S.setting = p.get('setting');
    (p.get('items') || '').split(',').forEach(function (x) { var a = x.split(':'); if (D[a[0]] && /^\d+$/.test(a[1] || '')) S.items[a[0]] = Math.min(G.max, +a[1]); });
    if (!Object.keys(S.items).length) S.items['iv-hydration'] = 6;
    var today = cabToday();
    var times = ['', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00'];
    root.innerHTML = '<form class="ivg" novalidate>' +
      '<fieldset><legend>1 · ' + GT.s1 + '</legend><div class="ivg-set">' + G.settings.map(function (s) { return '<label><input type="radio" name="setting" value="' + s + '"' + (s === S.setting ? ' checked' : '') + '> <span>' + esc(U.settings[s]) + '</span></label>'; }).join('') + '</div><p class="ivg-note" data-yacht hidden>' + esc(X.yacht) + '</p></fieldset>' +
      '<fieldset><legend>2 · ' + GT.s2 + '</legend><div class="ivg-2"><label>' + GT.date + '<input type="date" name="date" min="' + today + '" required aria-describedby="ivg-fe-date"><small class="ivg-fe" id="ivg-fe-date" data-fe="date"></small></label>' +
      '<label>' + GT.time + '<select name="time">' + times.map(function (t) { return '<option value="' + t + '">' + (t || GT.any) + '</option>'; }).join('') + '</select></label></div></fieldset>' +
      '<fieldset><legend>3 · ' + GT.s3 + '</legend><div class="ivg-items">' + KEYS.map(function (k) {
        return '<div class="ivg-it"><span><b>' + esc(D[k].n[L]) + '</b><small>' + (eligible(k) ? usd(D[k].p) + ' → ' + usd(G.pp) + ' (6+)' : usd(D[k].p) + ' · ' + esc(U.groupOff)) + '</small></span>' +
          '<span class="ivc-pp"><button type="button" data-q="' + k + '" data-d="-1" aria-label="' + esc(U.minus) + ' — ' + esc(D[k].n[L]) + '">&minus;</button><output data-v="' + k + '" aria-live="polite">0</output><button type="button" data-q="' + k + '" data-d="1" aria-label="' + esc(U.plus) + ' — ' + esc(D[k].n[L]) + '">+</button></span></div>';
      }).join('') + '</div></fieldset>' +
      '<div class="ivg-sum" aria-live="polite" data-sum></div>' +
      '<fieldset><legend>4 · ' + GT.s4 + '</legend><div class="ivg-2">' +
        '<label>' + GT.name + '<input name="name" autocomplete="name" required maxlength="100" aria-describedby="ivg-fe-name"><small class="ivg-fe" id="ivg-fe-name" data-fe="name"></small></label>' +
        '<label>' + GT.phone + '<input name="phone" type="tel" autocomplete="tel" required maxlength="40" aria-describedby="ivg-fe-phone"><small class="ivg-fe" id="ivg-fe-phone" data-fe="phone"></small></label>' +
        '<label>' + GT.email + '<input name="email" type="email" autocomplete="email" maxlength="120" aria-describedby="ivg-fe-email"><small class="ivg-fe" id="ivg-fe-email" data-fe="email"></small></label>' +
        '<label data-locw>' + GT.loc + '<input name="location" maxlength="200" aria-describedby="ivg-fe-location"><small class="ivg-fe" id="ivg-fe-location" data-fe="location"></small></label></div>' +
        '<label>' + GT.notes + '<input name="notes" maxlength="300"></label>' +
        '<input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px">' +
        '<label class="ivg-ok"><input type="checkbox" name="consent" required aria-describedby="ivg-fe-consent"> <span>' + GT.consent + '</span></label><small class="ivg-fe" id="ivg-fe-consent" data-fe="consent"></small></fieldset>' +
      '<p class="ivg-note" data-restored hidden>' + esc(X.restored) + '</p>' +
      '<div class="ivg-mini" data-mini aria-live="polite"></div>' +
      '<p class="ivg-err" role="alert" data-err></p>' +
      '<button class="btn btn--navy ivg-send" type="submit">' + GT.send + '</button></form>';
    var form = root.querySelector('form');
    var DK = 'cwc_ivg_draft', FIELDS = ['date', 'time', 'name', 'phone', 'email', 'location', 'notes'];
    function save() {
      try { var o = { setting: S.setting, items: S.items }; FIELDS.forEach(function (n) { o[n] = form.elements[n].value; }); sessionStorage.setItem(DK, JSON.stringify(o)); } catch (x) {}
    }
    (function restore() {
      var o = null; try { o = JSON.parse(sessionStorage.getItem(DK) || 'null'); } catch (x) {}
      if (!o) return;
      var had = false;
      FIELDS.forEach(function (n) { if (o[n] && form.elements[n]) { form.elements[n].value = String(o[n]).slice(0, 300); had = true; } });
      if (form.elements.date.value && form.elements.date.value < today) form.elements.date.value = '';
      if (!p.get('items') && o.items) { var it = {}; Object.keys(o.items).forEach(function (k) { if (D[k] && o.items[k] > 0) it[k] = Math.min(G.max, o.items[k] | 0); }); if (Object.keys(it).length) S.items = it; }
      if (!p.get('setting') && G.settings.indexOf(o.setting) >= 0) { S.setting = o.setting; var r = form.querySelector('input[name="setting"][value="' + o.setting + '"]'); if (r) r.checked = true; }
      if (had) root.querySelector('[data-restored]').hidden = false;
    })();
    function fieldErr(el, on) {
      var slot = root.querySelector('[data-fe="' + el.name + '"]');
      if (on) { el.setAttribute('aria-invalid', 'true'); if (slot) slot.textContent = X.fe[el.name] || GT.err; }
      else { el.removeAttribute('aria-invalid'); if (slot) slot.textContent = ''; }
    }
    form.addEventListener('input', function (e) { if (e.target.name && e.target.getAttribute('aria-invalid')) fieldErr(e.target, false); save(); });
    // hide the fixed bottom bar while typing so it never covers the field or the keyboard
    form.addEventListener('focusin', function (e) { if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && !/^(radio|checkbox)$/.test(e.target.type)) document.body.classList.add('ivg-typing'); });
    form.addEventListener('focusout', function () { setTimeout(function () { var a = document.activeElement; if (!a || !form.contains(a) || /^(radio|checkbox|submit|button)$/.test(a.type)) document.body.classList.remove('ivg-typing'); }, 50); });

    /* people counter at the top of the page: same numbers as the form */
    var gc = document.getElementById('group-calc');
    function counter(q) {
      if (!gc) return;
      var n = q.grp ? q.eligible : G.min, t = q.grp ? q.total : G.min * G.pp;
      gc.querySelector('[data-gcn]').textContent = n;
      gc.querySelector('[data-gct]').textContent = usd(t);
      var dp = q.grp ? q.dep : t * G.share; gc.querySelector('[data-gcd]').textContent = usd(dp); gc.querySelector('[data-gcb]').textContent = usd(t - dp);
      gc.querySelector('[data-gc="-1"]').disabled = n <= G.min;
      gc.querySelector('[data-gc="1"]').disabled = q.people >= G.max;
    }
    if (gc) gc.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-gc]'); if (!b) return;
      var d = +b.dataset.gc, q = quote(S.items), has = KEYS.filter(function (k) { return eligible(k) && S.items[k] > 0; });
      if (d > 0 ? q.people >= G.max : q.eligible <= G.min) return;
      var k = has[0] || 'iv-hydration';
      S.items[k] = q.eligible < G.min ? (S.items[k] || 0) + (G.min - q.eligible) + d : (S.items[k] || 0) + d;
      draw();
    });

    function draw() {
      KEYS.forEach(function (k) { root.querySelector('[data-v="' + k + '"]').textContent = S.items[k] || 0; });
      var q = quote(S.items);
      var lw = root.querySelector('[data-locw]'); lw.hidden = S.setting === 'clinic';
      root.querySelector('[data-yacht]').hidden = S.setting !== 'yacht';
      counter(q);
      var h = '<h3>' + esc(U.sumTitle) + '</h3><p class="ivg-cnt">' + GT.count.replace('{e}', q.eligible).replace('{s}', q.separate) + '</p>';
      h += q.grp ? '<p class="ivg-good">' + esc(U.unlocked) + '</p>' : '<p class="ivg-warn">' + esc(U.needMore.replace('{n}', Math.max(0, G.min - q.eligible))) + '</p>';
      h += '<dl><dt>' + esc(U.indiv) + '</dt><dd>' + usd(q.list) + '</dd>' +
        '<dt>' + esc(U.total) + '</dt><dd><b>' + usd(q.total) + '</b></dd>' +
        (q.save > 0 ? '<dt>' + esc(U.save) + '</dt><dd class="ivg-save">' + usd(q.save) + '</dd>' : '') +
        '<dt>' + esc(U.dep) + '</dt><dd>' + usd(q.dep) + '</dd><dt>' + esc(U.bal) + '</dt><dd>' + usd(q.bal) + '</dd></dl><p class="ivc-note">' + esc(U.tax) + '</p>';
      root.querySelector('[data-sum]').innerHTML = h;
      root.querySelector('[data-mini]').innerHTML = '<span>' + q.people + ' ' + esc(X.people) + '</span><span>' + esc(U.total) + ' <b>' + usd(q.total) + '</b></span><span>' + esc(X.depLater) + ' <b>' + usd(q.dep) + '</b></span><span>' + esc(U.bal) + ' ' + usd(q.bal) + '</span>';
      save();
    }

    root.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-q]'); if (!b) return;
      var k = b.dataset.q, n = (S.items[k] || 0) + +b.dataset.d, tot = quote(S.items).people;
      if (+b.dataset.d > 0 && tot >= G.max) return;
      S.items[k] = Math.max(0, n); draw();
    });
    form.addEventListener('change', function (e) { if (e.target.name === 'setting') { S.setting = e.target.value; draw(); } else { if (e.target.name === 'consent' && e.target.checked) fieldErr(e.target, false); save(); } });
    form.addEventListener('submit', function (e) {
      e.preventDefault(); if (S.busy) return;
      var f = form.elements, err = root.querySelector('[data-err]'), bad = [];
      form.querySelectorAll('[aria-invalid]').forEach(function (x) { fieldErr(x, false); });
      var q = quote(S.items);
      if (!q.grp) { err.textContent = GT.min; return; }
      if (!f.date.value || f.date.value < today) bad.push(f.date);
      if (f.name.value.trim().length < 2) bad.push(f.name);
      if (f.phone.value.replace(/\D/g, '').length < 7) bad.push(f.phone);
      if (S.setting !== 'clinic' && !f.location.value.trim()) bad.push(f.location);
      if (f.email.value.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.value.trim())) bad.push(f.email);
      if (!f.consent.checked) bad.push(f.consent);
      if (bad.length) { bad.forEach(function (x) { fieldErr(x, true); }); err.textContent = GT.err; bad[0].focus(); return; }
      err.textContent = ''; S.busy = true;
      var btn = form.querySelector('.ivg-send'); btn.disabled = true; btn.textContent = GT.sending;
      var attr = {}; try { attr = JSON.parse(localStorage.getItem('cwc_attr') || '{}'); } catch (x) {}
      var body = { service: 'iv-group', lang: L, setting: S.setting, items: S.items, date: f.date.value, time: f.time.value, name: f.name.value, phone: f.phone.value, email: f.email.value,
        location: S.setting === 'clinic' ? '' : f.location.value, notes: f.notes.value, website: f.website.value, utm_source: attr.utm_source || '', utm_campaign: attr.utm_campaign || '', entry: (function () { try { return sessionStorage.getItem('cwc_entry') || ''; } catch (x) { return ''; } })() };
      fetch('/api/request', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
        .then(function (x) {
          if (x.j && x.j.ok) {
            track('booking_submit');
            try { sessionStorage.removeItem(DK); } catch (z) {}
            document.body.classList.remove('ivg-typing');
            var qq = x.j.quote || {};
            root.innerHTML = '<div class="ivg-done" tabindex="-1"><h3>' + GT.ok + '</h3><p>' + GT.folio + ': <b>' + esc(x.j.ref) + '</b></p>' +
              (qq.totalC ? '<p>' + esc(U.total) + ': <b>' + usd(qq.totalC / 100) + '</b> · ' + esc(U.dep) + ': ' + usd(qq.depositC / 100) + '</p>' : '') +
              '<p>' + GT.nothing + '</p><a class="btn btn--wa" href="' + esc(x.j.whatsapp) + '" target="_blank" rel="noopener">' + GT.wa + '</a></div>';
            root.querySelector('.ivg-done').focus();
          } else {
            var es = (x.j && x.j.errors) || {};
            if (es.items === 'min_group') err.textContent = GT.min;
            else if (x.s === 400) { var first = null; Object.keys(es).forEach(function (n) { if (f[n] && f[n].name) { fieldErr(f[n], true); first = first || f[n]; } }); err.textContent = GT.err; if (first) first.focus(); }
            else err.innerHTML = esc(GT.fail) + ' <a href="https://wa.me/' + IV.wa + '" target="_blank" rel="noopener">WhatsApp</a>';
            S.busy = false; btn.disabled = false; btn.textContent = GT.send;
          }
        })
        .catch(function () { err.innerHTML = esc(GT.fail) + ' <a href="https://wa.me/' + IV.wa + '" target="_blank" rel="noopener">WhatsApp</a>'; S.busy = false; btn.disabled = false; btn.textContent = GT.send; });
    });
    draw();
  }

  function init() {
    places();
    var c = document.getElementById('iv-catalog'); if (c) catalog(c);
    var g = document.getElementById('iv-group'); if (g) builder(g);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
