// /api/portal — patient portal, Stage 1 (V31 Gate D). Off unless env PORTAL=on (404 otherwise).
//   GET                 signed in -> my bookings; else the sign-in form (email used at booking)
//   GET  ?t=token       emailed link -> a button only (mail scanners cannot use up the one-time token)
//   GET  ?ref=FOLIO     one booking: visit status and payment status, kept apart (a payment is not a confirmation)
//   POST action=login   email -> if it has a booking, emails a one-time link (same answer either way; rate limited)
//   POST action=redeem  t -> 2 h session cookie
//   POST action=ask     ref, kind=callback|cancel, csrf -> becomes a team task (nothing is charged, refunded or sent to the patient)
//   POST action=logout | logout_all (ends every session of this email)
// Shows no documents, notes, symptoms, location or contact data. No tags, pixels or analytics; no-store; closed CSP.
// It never writes the booking record: patient requests go to their own list (pt:ask:<folio>).
const CATALOG = require("./_catalog.json");
const { getStore, loadRecord, unseal } = require("./_lib/store");
const { sendEmail } = require("./_lib/notify");
const { folioUrl } = require("./_lib/folio");
const { isTest } = require("./_lib/kpi");
const P = require("./_lib/portal");
const { esc, usd, send, readBody, query } = require("./_lib/teamui");

const SITE = process.env.SITE_URL || "https://www.cabowalkinclinic.com";
const WA = "https://wa.me/5216243186477", TEL = "tel:+526243186477", PHONE = "+52 624 318 6477";
const T = (es, en, sp) => (es ? sp : en);
const D = (es, iso) => { try { return new Intl.DateTimeFormat(es ? "es-MX" : "en-US", { timeZone: "America/Mazatlan", dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)); } catch { return ""; } };
const DAY = (es, ymd) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ""); if (!m) return ""; try { return new Intl.DateTimeFormat(es ? "es-MX" : "en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" }).format(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))); } catch { return ymd; } };

const CSS = `body{font:16px/1.5 system-ui,sans-serif;margin:0;background:#f5f7fa;color:#0b2a4a}main{max-width:620px;margin:0 auto;padding:16px 16px 40px}h1{font-size:22px;margin:6px 0}h2{font-size:17px;margin:22px 0 6px}
.sos{background:#fdecea;color:#7f1d1a;border-radius:10px;padding:10px 12px;margin:0 0 12px;font-size:15px}.sos a{color:#7f1d1a;font-weight:700}
dl{display:grid;grid-template-columns:auto 1fr;gap:6px 12px;background:#fff;border:1px solid #d9e1ea;border-radius:10px;padding:12px;margin:0}dt{color:#51606f}dd{margin:0;font-weight:600}
.st{display:inline-block;border-radius:999px;padding:2px 10px;font-size:13px;background:#e8eef5;margin:2px 4px 2px 0}.ok{background:#e3f4e8;color:#1b6b38}.bad{background:#fdecea;color:#a12622}.warn{background:#fff4e0;color:#7a4b00}
form{margin:0 0 10px}input{font:inherit;font-size:16px;width:100%;box-sizing:border-box;padding:11px;border:1px solid #c5d0dc;border-radius:8px;margin:4px 0 10px}label{font-weight:600}
button,.btn{display:block;width:100%;box-sizing:border-box;text-align:center;font:inherit;font-size:17px;padding:13px;border-radius:10px;border:0;background:#0b2a4a;color:#fff;text-decoration:none;margin:8px 0;cursor:pointer}.line{background:#fff;color:#0b2a4a;border:1px solid #c5d0dc}.wa{background:#1f8f4e}
.note{font-size:14px;color:#51606f}.q{display:block;background:#fff;border:1px solid #d9e1ea;border-radius:10px;padding:12px;margin:0 0 10px;color:inherit;text-decoration:none}.q b{display:block}.q small{display:block;color:#51606f;margin:2px 0}
.top{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:14px;margin:0 0 10px}.top form{margin:0}.top button{width:auto;padding:6px 12px;font-size:14px;margin:0}`;

function shell(es, body, code = 200, top = "") {
  return { code, html: `<!doctype html><html lang="${es ? "es" : "en"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>${T(es, "My bookings", "Mis reservas")} · Cabo Walk-In Clinic</title><style>${CSS}</style></head><body><main>
${top}<p class="sos" role="note">${T(es, `Emergency? Call <a href="tel:911">911</a> now. You do not need to sign in, book or pay.`, `¿Emergencia? Llama al <a href="tel:911">911</a> ahora. No necesitas iniciar sesión, reservar ni pagar.`)}</p>
${body}
<p class="note">${T(es, "Questions about a booking", "Dudas sobre una reserva")}: <a href="${WA}">WhatsApp</a> · <a href="${TEL}">${PHONE}</a> · <a href="/${es ? "es/politica-de-reembolso/" : "refund-policy/"}">${T(es, "Refund policy", "Política de reembolso")}</a></p>
</main></body></html>` };
}
const hidden = (o) => Object.entries(o).map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`).join("");
const langQ = (es) => (es ? "?lang=es" : "");

function signIn(es, msg) {
  return shell(es, `<h1>${T(es, "My bookings", "Mis reservas")}</h1>
${msg ? `<p class="st ok" role="status">${esc(msg)}</p>` : ""}
<p>${T(es, "See the status of your request and your payment.", "Consulta el estado de tu solicitud y de tu pago.")}</p>
<form method="post" action="/api/portal">${hidden({ action: "login", lang: es ? "es" : "en" })}
<label for="pe">${T(es, "The email you gave when you booked", "El correo que diste al reservar")}</label><input id="pe" name="email" type="email" autocomplete="email" required maxlength="120">
<button type="submit">${T(es, "Email me a sign-in link", "Envíame un enlace para entrar")}</button></form>
<p class="note">${T(es, "The link works once, for 15 minutes. Your folio number is not a password and does not open anything by itself.", "El enlace funciona una vez, durante 15 minutos. Tu número de folio no es una contraseña y no abre nada por sí solo.")}</p>`);
}

// what the patient sees, from facts the team or Stripe recorded. Visit and payment are separate lines on purpose.
function visitStatus(rec, es) {
  const st = (rec.attention && rec.attention.state) || "";
  const paid = !!(rec.pay && rec.pay.cents);
  const map = {
    contacted: ["warn", T(es, "We contacted you. Availability is not confirmed yet.", "Te contactamos. La disponibilidad aún no está confirmada.")],
    confirmed: ["ok", T(es, "Confirmed with you by our team", "Confirmada contigo por nuestro equipo")],
    completed: ["ok", T(es, "Completed", "Completada")],
    cancelled: ["bad", T(es, "Cancelled", "Cancelada")],
    no_show: ["bad", T(es, "Closed: the visit did not take place", "Cerrada: la visita no se realizó")],
    not_suitable: ["bad", T(es, "Closed after the medical assessment", "Cerrada después de la valoración médica")],
    not_concluded: ["bad", T(es, "Closed: not concluded", "Cerrada: no concluida")],
  };
  if (map[st]) return map[st];
  if (paid) return ["warn", T(es, "Received and paid. Pending confirmation of availability by our team.", "Recibida y pagada. Pendiente de que el equipo confirme la disponibilidad.")];
  return ["warn", T(es, "Received, pending confirmation", "Recibida, pendiente de confirmación")];
}
function payStatus(rec, es) {
  const s = CATALOG.services[rec.service] || {};
  const pay = rec.pay || {}, refunded = rec.refundedCents || 0;
  const out = [];
  if (pay.cents) {
    out.push(["ok", T(es, `Paid by card: ${usd(pay.cents)} USD`, `Pagado con tarjeta: ${usd(pay.cents)} USD`)]);
    if (pay.tipC) out.push(["", T(es, `Optional tip, separate: ${usd(pay.tipC)} USD`, `Propina opcional, aparte: ${usd(pay.tipC)} USD`)]);
    if (refunded) out.push(["bad", T(es, `Refunded: ${usd(refunded)} USD`, `Reembolsado: ${usd(refunded)} USD`)]);
    else out.push(["", T(es, "Nothing else to pay at the visit for this service. Tests or medicines, if needed, are quoted first.", "No hay nada más que pagar en la visita por este servicio. Estudios o medicamentos, si hacen falta, se cotizan antes.")]);
  } else if (rec.status === "payment_expired" || rec.status === "payment_failed") out.push(["bad", T(es, "The card payment was not completed. Nothing was charged.", "El pago con tarjeta no se completó. No se cobró nada.")]);
  else if (rec.status === "payment_pending") out.push(["warn", T(es, "Card payment not completed yet.", "Pago con tarjeta aún no completado.")]);
  else if (rec.service === "video-consult") out.push(["", T(es, "Video visits are not charged online. The team explains how to pay.", "Las videoconsultas no se cobran en línea. El equipo te explica cómo pagar.")]);
  else if (s.payment === "quote" || s.payment === "group" || rec.quote) out.push(["", T(es, "Quote: nothing has been charged.", "Cotización: no se ha cobrado nada.")]);
  else out.push(["", T(es, "Nothing has been charged online.", "No se ha cobrado nada en línea.")]);
  return out;
}
const chip = ([cls, txt]) => `<span class="st ${cls}">${esc(txt)}</span>`;
const svc = (rec, es) => { const s = CATALOG.services[rec.service] || {}; return (es ? s.es : s.en) || T(es, "Request", "Solicitud"); };

async function visible(store, ref) {
  const rec = await loadRecord(store, ref).catch(() => null);
  if (!rec || rec.service === "partner") return null;
  const who = (!rec.unreadable && rec.sealed && unseal(store, rec.sealed)) || {};
  if (isTest(rec, who.name)) return null; // test folios never appear
  return { rec, when: [who.date, who.time].filter(Boolean) };
}

async function list(store, sess, es, top) {
  const items = [];
  for (const ref of await P.refsFor(store, sess.eh)) {
    if (!(await P.owns(store, sess.eh, ref))) continue;
    const v = await visible(store, ref); if (v) items.push({ ref, ...v });
  }
  items.sort((a, b) => Date.parse(b.rec.createdAt) - Date.parse(a.rec.createdAt));
  await P.audit(store, sess.eh.slice(0, 12), "list", "-", String(items.length));
  return shell(es, `<h1>${T(es, "My bookings", "Mis reservas")}</h1>${items.map((i) => `<a class="q" href="/api/portal?ref=${esc(i.ref)}${es ? "&lang=es" : ""}"><b>${esc(svc(i.rec, es))}</b><small>${T(es, "Folio", "Folio")} ${esc(i.ref)} · ${T(es, "requested", "solicitada")} ${esc(D(es, i.rec.createdAt))}</small>${chip(visitStatus(i.rec, es))}</a>`).join("") || `<p>${T(es, "We have no bookings to show for this email. Older bookings and bookings made by phone or WhatsApp do not appear here.", "No hay reservas para mostrar con este correo. Las reservas antiguas o hechas por teléfono o WhatsApp no aparecen aquí.")}</p>`}`, 200, top);
}

async function detail(store, sess, es, top, ref, msg) {
  const v = (await P.owns(store, sess.eh, ref)) ? await visible(store, ref) : null;
  if (!v) { await P.audit(store, sess.eh.slice(0, 12), "view", String(ref).slice(0, 20), "denied"); return shell(es, `<p>${T(es, "Not found.", "No encontrado.")}</p><p><a href="/api/portal${langQ(es)}">${T(es, "My bookings", "Mis reservas")}</a></p>`, 404, top); }
  await P.audit(store, sess.eh.slice(0, 12), "view", ref, "ok");
  const { rec, when } = v;
  const asked = await P.asks(store, ref);
  const closed = ["completed", "cancelled", "no_show", "not_suitable", "not_concluded"].includes((rec.attention && rec.attention.state) || "");
  const askF = (kind, label, cls) => `<form method="post" action="/api/portal">${hidden({ action: "ask", ref, kind, csrf: sess.csrf, lang: es ? "es" : "en" })}<button type="submit"${cls ? ` class="${cls}"` : ""}>${label}</button></form>`;
  const askLabel = (k) => (k === "cancel" ? T(es, "You asked to cancel", "Pediste cancelar") : T(es, "You asked for a call back", "Pediste que te llamemos"));
  return shell(es, `${msg ? `<p class="st ok" role="status">${esc(msg)}</p>` : ""}<h1>${esc(svc(rec, es))}</h1>
<dl><dt>${T(es, "Folio", "Folio")}</dt><dd>${esc(ref)}</dd>
<dt>${T(es, "Sent", "Enviada")}</dt><dd>${esc(D(es, rec.createdAt))}</dd>
${when.length ? `<dt>${T(es, "Time you asked for", "Horario que pediste")}</dt><dd>${esc([DAY(es, when[0]) || when[0], when[1] === "ASAP" ? T(es, "as soon as possible", "lo antes posible") : when[1]].filter(Boolean).join(" · "))}</dd>` : ""}</dl>
<h2>${T(es, "Visit", "Visita")}</h2><p>${chip(visitStatus(rec, es))}</p>
<p class="note">${T(es, "The time is final only when our team confirms it with you by phone or WhatsApp.", "El horario es definitivo solo cuando nuestro equipo lo confirma contigo por teléfono o WhatsApp.")}</p>
<h2>${T(es, "Payment", "Pago")}</h2><p>${payStatus(rec, es).map(chip).join("<br>")}</p>
<p class="note">${T(es, "A payment does not confirm the visit. If we cannot attend you, we refund 100%.", "Un pago no confirma la visita. Si no podemos atenderte, te reembolsamos el 100%.")}</p>
${asked.length ? `<h2>${T(es, "Your requests", "Tus solicitudes")}</h2><ul>${asked.map((a) => `<li>${esc(askLabel(a.kind))} · ${esc(D(es, a.at))}</li>`).join("")}</ul>` : ""}
${closed ? "" : `<h2>${T(es, "Need something?", "¿Necesitas algo?")}</h2>${askF("callback", T(es, "Ask the team to call me", "Pedir que el equipo me llame"))}${askF("cancel", T(es, "I need to cancel", "Necesito cancelar"), "line")}
<p class="note">${T(es, "Your request goes to the team, who will contact you. Refunds follow the refund policy and are never automatic. For anything urgent, call or WhatsApp.", "Tu solicitud llega al equipo, que te contactará. Los reembolsos siguen la política de reembolso y nunca son automáticos. Si es urgente, llama o escribe por WhatsApp.")}</p>`}
<p><a href="/api/portal${langQ(es)}">${T(es, "All my bookings", "Todas mis reservas")}</a></p>`, 200, top);
}

module.exports = async (req, res) => {
  const q = query(req);
  if (!P.on()) return send(res, shell(q.lang === "es", `<p>${T(q.lang === "es", "Not available.", "No disponible.")}</p>`, 404));
  if (!["GET", "POST"].includes(req.method)) { res.setHeader("Allow", "GET, POST"); return send(res, shell(false, "<p>Method not allowed.</p>", 405)); }
  const store = getStore();
  if (!store || !store.kv.take || !store.kv.smembers) return send(res, shell(q.lang === "es", `<p>${T(q.lang === "es", "This page is not available right now. Contact the team by WhatsApp.", "Esta página no está disponible ahora. Escribe al equipo por WhatsApp.")}</p>`, 503));
  const b = req.method === "POST" ? readBody(req) : {};
  const sess = await P.getSession(req, store);
  const es = (b.lang || q.lang || (sess && sess.lang)) === "es";
  const top = sess ? `<div class="top"><span>${T(es, "Signed in", "Sesión iniciada")}</span><form method="post" action="/api/portal">${hidden({ action: "logout", csrf: sess.csrf, lang: es ? "es" : "en" })}<button type="submit" class="line">${T(es, "Sign out", "Salir")}</button></form></div>` : "";

  if (req.method === "POST") {
    if (b.action === "login") {
      const email = P.normEmail(b.email);
      const same = signIn(es, T(es, "If we have a booking with this email, a sign-in link is on its way. Check your inbox and spam.", "Si tenemos una reserva con este correo, ya va un enlace para entrar. Revisa tu bandeja y spam."));
      if (!P.EMAIL.test(email)) return send(res, signIn(es, T(es, "Write a valid email address.", "Escribe un correo válido.")));
      const eh = P.emailKey(store, email);
      const ip = P.h(String(req.headers["x-forwarded-for"] || "").split(",")[0] + "|pt").slice(0, 24);
      const n1 = await store.kv.incr("pt:rl:" + eh, 3600).catch(() => 99), n2 = await store.kv.incr("pt:rlip:" + ip, 3600).catch(() => 99);
      if (n1 > 5 || n2 > 20 || !(await P.hasBooking(store, eh))) { await P.audit(store, eh.slice(0, 12), "login", "-", n1 > 5 || n2 > 20 ? "limited" : "no_booking"); return send(res, same); } // same answer: no way to probe which emails booked
      const t = await P.createLogin(store, eh, es ? "es" : "en");
      const url = `${SITE}/api/portal?t=${t}${es ? "&lang=es" : ""}`;
      await sendEmail([email], T(es, "Cabo Walk-In Clinic — your sign-in link", "Cabo Walk-In Clinic — tu enlace para entrar"),
        T(es, `Link to see your bookings (works once, for 15 minutes):\n${url}\n\nIf you did not ask for it, ignore this email. Please reply on WhatsApp ${PHONE}: this address does not receive replies.\nEmergency: call 911.`,
          `Enlace para ver tus reservas (funciona una vez, durante 15 minutos):\n${url}\n\nSi no lo pediste, ignora este correo. Responde por WhatsApp al ${PHONE}: este correo no recibe respuestas.\nEmergencia: llama al 911.`), "", `portal-login-${t.slice(0, 16)}`);
      await P.audit(store, eh.slice(0, 12), "login", "-", "link_sent");
      return send(res, same);
    }
    if (b.action === "redeem") {
      const o = await P.useLogin(store, b.t);
      if (!o) return send(res, signIn(es, T(es, "This link is not valid or was already used. Ask for a new one.", "Este enlace no es válido o ya se usó. Pide uno nuevo.")));
      const s = await P.createSession(store, o);
      await P.audit(store, o.eh.slice(0, 12), "sign_in", "-", "ok");
      res.setHeader("Set-Cookie", s.cookie); res.setHeader("Cache-Control", "no-store"); res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader("Location", "/api/portal" + (o.lang === "es" ? "?lang=es" : "")); return res.status(303).send("");
    }
    if (!sess) return send(res, signIn(es, T(es, "Your session ended. Sign in again.", "Tu sesión terminó. Vuelve a entrar.")), { "Set-Cookie": await P.endSession(req, store) });
    // a form without the right token is refused but does not end the session (a forged form cannot sign anyone out)
    if (!P.csrfOk(sess, b.csrf)) return send(res, shell(es, `<p>${T(es, "This form expired. Reload the page and try again.", "Este formulario caducó. Recarga la página e inténtalo de nuevo.")}</p>`, 403, top));
    if (b.action === "logout") return send(res, signIn(es, T(es, "Signed out.", "Sesión cerrada.")), { "Set-Cookie": await P.endSession(req, store) });
    if (b.action === "logout_all") { await P.endAll(store, sess.eh); await P.audit(store, sess.eh.slice(0, 12), "logout_all", "-", "ok"); return send(res, signIn(es, T(es, "Signed out on every device.", "Sesión cerrada en todos los dispositivos.")), { "Set-Cookie": await P.endSession(req, store) }); }
    if (b.action === "ask") {
      const ref = String(b.ref || ""), kind = String(b.kind || "");
      if (!(await P.owns(store, sess.eh, ref)) || !(await visible(store, ref))) return detail(store, sess, es, top, ref).then((p) => send(res, p));
      const ok = await P.addAsk(store, ref, kind);
      await P.audit(store, sess.eh.slice(0, 12), "ask_" + kind, ref, ok ? "ok" : "limited");
      if (ok) await sendEmail((process.env.NOTIFY_EMAIL || "").split(",").map((s) => s.trim()).filter(Boolean), `[${ref}] Patient portal: ${kind === "cancel" ? "patient asks to CANCEL" : "patient asks for a call back"}`,
        `Folio ${ref}: the patient used the portal to ${kind === "cancel" ? "ask to cancel" : "ask for a call back"}.\nContact them, then log the contact and state in the folio (team only, sign-in required):\n${folioUrl(store, ref)}\n\nNothing was charged, refunded or sent to the patient. Any refund is done by hand in Stripe, following the refund policy.`,
        "", `portal-ask-${ref}-${kind}-${new Date().toISOString().slice(0, 13)}`).catch(() => {});
      return send(res, await detail(store, sess, es, top, ref, ok ? T(es, "Received. The team will contact you.", "Recibido. El equipo te contactará.") : T(es, "You already sent several requests today. Please call or WhatsApp.", "Ya enviaste varias solicitudes hoy. Llama o escribe por WhatsApp.")));
    }
    return send(res, shell(es, "<p>Unknown action.</p>", 400, top));
  }

  // the emailed link only shows a button: mail scanners that open links cannot use up the one-time token
  if (q.t) return send(res, shell(es, `<h1>${T(es, "My bookings", "Mis reservas")}</h1><form method="post" action="/api/portal">${hidden({ action: "redeem", t: String(q.t).slice(0, 80), lang: es ? "es" : "en" })}<button type="submit">${T(es, "Open my bookings on this device", "Abrir mis reservas en este dispositivo")}</button></form><p class="note">${T(es, "The session lasts 2 hours. Sign out when you finish on a shared device.", "La sesión dura 2 horas. Cierra sesión al terminar si el dispositivo es compartido.")}</p>`));
  if (!sess) return send(res, signIn(es, ""));
  const allOut = `<form method="post" action="/api/portal">${hidden({ action: "logout_all", csrf: sess.csrf, lang: es ? "es" : "en" })}<button type="submit" class="line">${T(es, "Sign out on every device", "Cerrar sesión en todos los dispositivos")}</button></form>`;
  if (q.ref) return send(res, await detail(store, sess, es, top, String(q.ref).slice(0, 20)));
  const p = await list(store, sess, es, top);
  return send(res, { ...p, html: p.html.replace("</main>", () => allOut + "</main>") });
};
