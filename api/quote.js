// /api/quote — quote-to-pay (owner prompt 2026-12-29). Off (404) unless env QUOTES=on. See api/_lib/quote.js.
// TEAM (signed folio link AND a staff session from /api/staff; POST needs the session CSRF token):
//   GET  ?new=1                         form to register a phone / WhatsApp / concierge / Google request as a folio
//   POST action=intake                  creates the folio (or points to a recent folio with the same phone + service)
//   GET  ?ref&sig                       quote versions, money already received, patient actions, link status
//   POST ref,sig,action=draft           new version (the previous one is superseded; its patient link stops working)
//   POST ref,sig,action=approve|cancel  approve (authorized member, never the author when QUOTE_APPROVERS is unset)
// PATIENT (private signed link, bound to folio + version + expiry; the folio alone opens nothing):
//   GET  ?t=...                         own items, third-party items apart, total now, validity, policy, two buttons
//   POST t, action=accept|clarify       accept: with QUOTE_PAY=on and an eligible service, ONE Stripe Checkout
//                                       session for the balance (re-priced here from the approved version, previous
//                                       open link expired first); otherwise acceptance is recorded and the team
//                                       collects by another authorized method. clarify: the team is asked to call.
// Never accepts a price, amount, currency or item from the patient's browser. Nothing here refunds or messages
// the patient automatically; team emails carry the folio link only (no items, names or clinical details).
const crypto = require("crypto");
const CATALOG = require("./_catalog.json");
const { getStore, seal, unseal, newFolio, saveRecord, loadRecord, nowIso } = require("./_lib/store");
const { apiBase, emailTeam } = require("./_lib/notify");
const { folioSig, verifyFolioSig, folioUrl } = require("./_lib/folio");
const { esc, usd, cab, page, send, readBody, query, topBar } = require("./_lib/teamui");
const S = require("./_lib/staff");
const Q = require("./_lib/quote");

const SITE = process.env.SITE_URL || "https://www.cabowalkinclinic.com";
const WA = CATALOG.business.whatsapp;
const CHANNELS = { phone: "Phone call", whatsapp: "WhatsApp", web: "Website", concierge: "Hotel concierge", google: "Google (profile / Maps)", walkin: "At the clinic" };
const INTAKE_SERVICES = Object.entries(CATALOG.services).filter(([k, s]) => !/^test/.test(k) && s.group !== "test" && k !== "partner" && k !== "iv-group");

// ---------- patient page (bilingual, no scripts, no tags, no caching) ----------
const T = (es, en, sp) => (es ? sp : en);
function patientPage(es, body, code = 200) {
  const p = page(T(es, "Your quote · Cabo Walk-In Clinic", "Tu cotización · Cabo Walk-In Clinic"), `<p class="note" style="background:#fdecea;color:#7f1d1a;border-radius:10px;padding:10px 12px">${T(es, "Emergency? Call", "¿Emergencia? Llama al")} <a href="tel:911" style="color:#7f1d1a;font-weight:700">911</a>. ${T(es, "Do not wait for a quote.", "No esperes una cotización.")}</p>${body}
<p class="note">${T(es, "Questions", "Dudas")}: <a href="https://wa.me/${WA}">WhatsApp</a> · <a href="tel:+526243186477">+52 624 318 6477</a> · <a href="${es ? "/es/politica-de-reembolso/" : "/refund-policy/"}">${T(es, "Refund policy", "Política de reembolso")}</a> · <a href="/privacy-policy/">${T(es, "Privacy", "Privacidad")}</a></p>`, code);
  p.html = p.html.replace('<html lang="en">', `<html lang="${es ? "es" : "en"}">`);
  return p;
}
function lineRows(lines, kind, es) {
  return lines.filter((l) => l.k === kind).map((l) => `<li>${esc(l.d)}${l.q > 1 ? ` × ${l.q}` : ""} · <b>${usd(l.q * l.u)}</b></li>`).join("");
}
async function patientView(store, tok, es, msg) {
  const q = await Q.load(store, tok.ref);
  const v = Q.current(q);
  const gone = patientPage(es, `<h1>${T(es, "This link is no longer valid", "Este enlace ya no es válido")}</h1><p>${T(es, "The quote changed or expired. Ask us for the current version: we will send you a new private link.", "La cotización cambió o venció. Pídenos la versión vigente y te enviaremos un nuevo enlace privado.")}</p><a class="btn wa" href="https://wa.me/${WA}?text=${encodeURIComponent(T(es, "Hi, I need a new link for my quote.", "Hola, necesito un nuevo enlace para mi cotización."))}">WhatsApp</a>`, 410);
  if (!v || v.v !== tok.v || !["approved", "accepted"].includes(v.status) || tok.expired || v.validUntil < Q.cabToday()) return gone;
  const m = await Q.money(store, tok.ref, v);
  const paidThis = m.paid.filter((p) => p.v === v.v).reduce((a, p) => a + p.cents, 0);
  const l = await Q.link(store, tok.ref);
  const pending = l && l.v === v.v && l.expiresAt > Date.now() / 1000 && !paidThis;
  const ext = lineRows(v.lines, "ext", es);
  const canPay = Q.payOn() && Q.eligible(q.service) && m.balanceC > 0;
  const hidden = `<input type="hidden" name="t" value="${esc(tokString(store, tok))}"><input type="hidden" name="lang" value="${es ? "es" : "en"}">`;
  const actions = paidThis || m.balanceC === 0
    ? `<p class="st ok">${T(es, "Paid. Thank you.", "Pagado. Gracias.")}</p><p>${T(es, "The time of the service is final only when our team confirms it with you.", "El horario del servicio es definitivo solo cuando el equipo lo confirma contigo.")}</p>`
    : `<form method="post" action="/api/quote">${hidden}<input type="hidden" name="action" value="accept"><button type="submit">${canPay ? `${T(es, "Accept and pay", "Aceptar y pagar")} · ${usd(m.balanceC)} USD` : T(es, "Accept this quote", "Aceptar esta cotización")}</button></form>
<form method="post" action="/api/quote">${hidden}<input type="hidden" name="action" value="clarify"><button type="submit" class="line">${T(es, "I have a question about this quote", "Aclarar cotización")}</button></form>
${pending ? `<p class="note">${T(es, "A payment page was already opened for this quote. Pressing the button again reopens the same payment, it does not create a second charge.", "Ya se abrió una página de pago para esta cotización. Si vuelves a pulsar, se abre el mismo pago; no se genera un segundo cargo.")}</p>` : ""}
${canPay ? "" : `<p class="note">${T(es, "Online payment is not available for this quote yet: after you accept, our team contacts you to arrange payment.", "El pago en línea aún no está disponible para esta cotización: al aceptar, el equipo te contacta para el pago.")}</p>`}`;
  return patientPage(es, `${msg ? `<p class="st ok">${esc(msg)}</p>` : ""}<h1>${T(es, "Your quote", "Tu cotización")} · ${esc(tok.ref)}</h1>
<p class="note">${T(es, "Version", "Versión")} ${v.v} · ${T(es, "valid until", "vigente hasta")} ${esc(v.validUntil)} · USD, ${T(es, "taxes included", "impuestos incluidos")}</p>
<h2>${T(es, "Cabo Walk-In Clinic services", "Servicios de Cabo Walk-In Clinic")}</h2><ul>${lineRows(v.lines, "own", es)}</ul>
${ext ? `<h2>${T(es, "Paid directly to the external provider (not charged here)", "Se pagan directamente al proveedor externo (no se cobran aquí)")}</h2><ul>${ext}</ul>` : ""}
<dl><dt>${T(es, "Clinic services", "Servicios de la clínica")}</dt><dd>${usd(v.ownC)}</dd>${m.creditC ? `<dt>${T(es, "Already paid", "Ya pagado")}</dt><dd>− ${usd(Math.min(m.creditC, v.ownC))}</dd>` : ""}<dt>${T(es, "To pay now", "A pagar ahora")}</dt><dd>${usd(m.balanceC)} USD</dd></dl>
<p class="note">${T(es, "A payment does not confirm the time: our team confirms it with you. If we cannot provide a paid service, we refund it according to the refund policy. Changes to the quote create a new version and a new link.", "Un pago no confirma el horario: el equipo lo confirma contigo. Si no podemos prestar un servicio pagado, lo reembolsamos según la política de reembolso. Un cambio en la cotización genera una nueva versión y un nuevo enlace.")}</p>
${actions}`);
}
function tokString(store, tok) { return Q.token(store, tok.ref, tok.v, tok.exp); }

async function stripeLink(store, q, v, balanceC, es) {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return { error: "not configured" };
  const base = apiBase("STRIPE_API_BASE", "https://api.stripe.com");
  const old = await Q.link(store, q.ref);
  const fresh = old && old.v === v.v && old.amountC === balanceC && old.expiresAt > Date.now() / 1000 + 300;
  if (fresh) return { url: old.url };
  if (old && old.sessionId && old.expiresAt > Date.now() / 1000) {
    // one payable link per folio: the previous one is expired first; if it was already paid, never create another
    const x = await fetch(`${base}/v1/checkout/sessions/${encodeURIComponent(old.sessionId)}/expire`, { method: "POST", headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(10000) }).catch(() => null);
    const xj = x ? await x.json().catch(() => ({})) : {};
    const msg = (xj.error && xj.error.message) || "";
    if (xj.status === "complete" || /status of complete/i.test(msg)) return { error: "already paid" };
    if (!x || (!x.ok && !/already expired|is not open/i.test(msg))) return { error: "previous link" };
  }
  const expiresAt = Math.floor(Date.now() / 1000) + 23 * 3600;
  const p = new URLSearchParams({
    mode: "payment",
    locale: es ? "es" : "en",
    client_reference_id: q.ref,
    expires_at: String(expiresAt),
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(balanceC),
    // generic on purpose: no test, study or service names go to Stripe
    "line_items[0][price_data][product_data][name]": `Cabo Walk-In Clinic — approved quote ${q.ref}`,
    "line_items[0][price_data][product_data][description]": `Clinic services per approved quote, version ${v.v}. USD, tax included.`,
    "payment_intent_data[description]": `Approved quote v${v.v} — ${q.ref}`,
    success_url: `${SITE}/thanks/?ref=${encodeURIComponent(q.ref)}&sid={CHECKOUT_SESSION_ID}${es ? "&lang=es" : ""}`,
    cancel_url: `${SITE}/api/quote?t=${encodeURIComponent(Q.token(store, q.ref, v.v, Q.linkExp(v)))}${es ? "&lang=es" : ""}`,
  });
  for (const [k, val] of Object.entries({ option: "quote", folio: q.ref, quote_v: String(v.v) })) { p.set(`metadata[${k}]`, val); p.set(`payment_intent_data[metadata][${k}]`, val); }
  const r = await fetch(`${base}/v1/checkout/sessions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": "cwc-q-" + crypto.createHash("sha256").update(`${q.ref}|${v.v}|${balanceC}|${Math.floor(Date.now() / (23 * 3600000))}`).digest("hex").slice(0, 36) },
    body: p,
    signal: AbortSignal.timeout(10000),
  }).catch(() => null);
  const data = r ? await r.json().catch(() => ({})) : {};
  if (!r || !r.ok || !data.url) { console.error("quote: Stripe error", r && r.status); return { error: "stripe" }; }
  await store.kv.set("qlink:" + q.ref, JSON.stringify({ v: v.v, amountC: balanceC, sessionId: data.id || "", url: data.url, expiresAt: data.expires_at || expiresAt, at: nowIso() }), 30 * 86400);
  return { url: data.url };
}

async function patient(req, res, store, b) {
  const es = String(b.lang || "") === "es";
  const tok = Q.readToken(store, b.t);
  if (!tok) {
    await store.kv.incr(`qbad:${String(req.headers["x-forwarded-for"] || "").split(",")[0].trim()}`, 3600).catch(() => 0);
    return send(res, patientPage(es, `<h1>${T(es, "Link not valid", "Enlace no válido")}</h1><p>${T(es, "Ask us for your private quote link.", "Pídenos el enlace privado de tu cotización.")}</p>`, 404));
  }
  if (req.method === "GET") return send(res, await patientView(store, tok, es));
  const act = String(b.action || "");
  const q = await Q.load(store, tok.ref);
  const v = Q.current(q);
  if (!v || v.v !== tok.v || !["approved", "accepted"].includes(v.status) || tok.expired || v.validUntil < Q.cabToday()) return send(res, await patientView(store, tok, es));
  if (act === "clarify") {
    if (!(await Q.addAsk(store, tok.ref, "clarify", v.v))) return send(res, await patientView(store, tok, es, T(es, "We already have your request. The team will contact you.", "Ya tenemos tu solicitud. El equipo te contactará.")));
    await emailTeam(`[${tok.ref}] Quote: the patient asks for a call to clarify`, `The patient opened quote v${v.v} and asked to clarify it.\n\nFolio: ${folioUrl(store, tok.ref)}\n\nCall or WhatsApp the patient. Do not send clinical details by email.`, `q-clarify-${tok.ref}-${v.v}-${Q.cabToday()}`).catch(() => false);
    return send(res, await patientView(store, tok, es, T(es, "Received. The team will contact you.", "Recibido. El equipo te contactará.")));
  }
  if (act !== "accept") return send(res, await patientView(store, tok, es));
  const m = await Q.money(store, tok.ref, v);
  if (v.status !== "accepted") {
    await Q.setVersionStatus(store, tok.ref, v.v, "accepted", "patient", { acceptedAt: nowIso() });
    await Q.addAsk(store, tok.ref, "accepted", v.v);
    await emailTeam(`[${tok.ref}] Quote accepted by the patient`, `Quote v${v.v} was accepted. ${Q.payOn() && Q.eligible(q.service) && m.balanceC > 0 ? "The patient was sent to the secure payment page; the paid notice arrives from Stripe." : "Online payment is not enabled for this quote: arrange payment by an authorized method."}\n\nFolio: ${folioUrl(store, tok.ref)}`, `q-accept-${tok.ref}-${v.v}`).catch(() => false);
  }
  if (!(Q.payOn() && Q.eligible(q.service) && m.balanceC > 0)) return send(res, await patientView(store, tok, es, T(es, "Accepted. The team will contact you to arrange payment and the time.", "Aceptada. El equipo te contactará para el pago y el horario.")));
  const out = await stripeLink(store, q, v, m.balanceC, es);
  if (out.url) { res.setHeader("Cache-Control", "no-store"); return res.redirect(303, out.url); }
  const why = out.error === "already paid" ? T(es, "This quote was already paid. You do not need to pay again.", "Esta cotización ya se pagó. No necesitas pagar de nuevo.") : T(es, "The payment page could not be opened. Nothing was charged. Try again in a minute or contact us.", "No se pudo abrir la página de pago. No se cobró nada. Inténtalo en un minuto o contáctanos.");
  return send(res, await patientView(store, tok, es, why));
}

// ---------- team pages ----------
function intakeForm(sess, msg, found) {
  return page("New request", `${topBar(sess, S.shortName)}<h1>Register a request</h1>${msg ? `<p class="st bad">${esc(msg)}</p>` : ""}
${found ? `<p class="st warn">A recent folio has the same phone and service: <a href="${esc(found.url)}">${esc(found.ref)}</a>. Open it instead of creating a duplicate, or tick "create anyway".</p>` : ""}
<form method="post" action="/api/quote"><input type="hidden" name="action" value="intake"><input type="hidden" name="csrf" value="${esc(sess.csrf)}">
<label>Channel<select name="channel">${Object.entries(CHANNELS).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join("")}</select></label>
<label>Service<select name="service">${INTAKE_SERVICES.map(([k, s]) => `<option value="${k}">${esc(s.en)}</option>`).join("")}</select></label>
<label>Name<input name="name" maxlength="100" required autocomplete="off"></label>
<label>Phone (international)<input name="phone" maxlength="40" required inputmode="tel" autocomplete="off"></label>
<label>Email (optional)<input name="email" maxlength="120" type="email" autocomplete="off"></label>
<label>Hotel / address (optional)<input name="location" maxlength="200" autocomplete="off"></label>
<label>Preferred date (optional)<input name="date" type="date"></label>
<label>Language<select name="lang"><option value="en">English</option><option value="es">Español</option></select></label>
${found ? `<label style="display:flex;gap:8px"><input type="checkbox" name="force" value="1" style="width:auto"> Create anyway</label>` : ""}
<button type="submit">Create folio</button><p class="note">No symptoms, results or insurance details here. Clinical notes stay in the clinical record.</p></form>`);
}

async function findDuplicate(store, phone, service) {
  const digits = String(phone).replace(/\D/g, "");
  if (digits.length < 7) return null;
  const refs = await store.kv.range("idx:requests", 150).catch(() => []);
  const since = Date.now() - 14 * 86400000;
  for (const ref of refs) {
    const r = await loadRecord(store, ref).catch(() => null);
    if (!r || r.service !== service || Date.parse(r.createdAt) < since) continue;
    const who = unseal(store, r.sealed) || {};
    if (String(who.phone || "").replace(/\D/g, "").endsWith(digits.slice(-10))) return { ref, url: `/api/quote?ref=${ref}&sig=${folioSig(store, ref)}` };
  }
  return null;
}

function editor(sess, store, ref, rec, q, m, l, asks, msg) {
  const sig = folioSig(store, ref);
  const hidden = `<input type="hidden" name="ref" value="${esc(ref)}"><input type="hidden" name="sig" value="${esc(sig)}"><input type="hidden" name="csrf" value="${esc(sess.csrf)}">`;
  const v = Q.current(q);
  const svc = CATALOG.services[rec.service] || {};
  const pay = Q.eligible(rec.service) ? (Q.payOn() ? "online payment ON for this service" : "online payment OFF (QUOTE_PAY) — the patient can accept; collect by another authorized method") : "this service is never charged online (video, insurance, group IV, tests) or not enabled in QUOTE_PAY_SERVICES";
  const rows = (v ? v.lines : []).concat(Array(Math.max(0, 4 - (v ? v.lines.length : 0))).fill({ d: "", k: "own", q: 1, u: 0 }));
  const blank = rows.slice(0, Q.MAX_LINES).map((x, i) => `<div style="display:grid;grid-template-columns:1fr 90px 60px 90px;gap:6px"><input name="d${i + 1}" maxlength="80" placeholder="Description (no diagnosis)" value="${esc(x.d)}"><select name="k${i + 1}"><option value="own"${x.k === "own" ? " selected" : ""}>Clinic</option><option value="ext"${x.k === "ext" ? " selected" : ""}>External</option></select><input name="q${i + 1}" inputmode="numeric" value="${esc(x.q || 1)}"><input name="u${i + 1}" inputmode="decimal" placeholder="USD" value="${x.u ? (x.u / 100).toFixed(2) : ""}"></div>`).join("");
  const patientLink = v && ["approved", "accepted"].includes(v.status) ? `${SITE}/api/quote?t=${encodeURIComponent(Q.token(store, ref, v.v, Q.linkExp(v)))}${rec.lang === "es" ? "&lang=es" : ""}` : "";
  const waText = rec.lang === "es" ? `Hola, tu cotización ${ref} está lista. Enlace privado: ${patientLink}` : `Hi, your quote ${ref} is ready. Private link: ${patientLink}`;
  return page(`Quote ${ref}`, `${topBar(sess, S.shortName)}${msg ? `<p class="st ok">${esc(msg)}</p>` : ""}<h1>Quote · ${esc(ref)}</h1>
<p>${esc(svc.en || rec.service)} · source ${esc(CHANNELS[rec.source] || rec.source || "web")} · <a href="${esc(`/api/folio?ref=${ref}&sig=${sig}`)}">folio page</a></p>
<p class="note">${esc(pay)}</p>
<dl><dt>Already paid (booking)</dt><dd>${usd(m.bookingC)}</dd><dt>Paid by quote</dt><dd>${usd(m.quoteC)}</dd>${v ? `<dt>Version ${v.v}</dt><dd>${esc(v.status)} · clinic ${usd(v.ownC)} · external ${usd(v.extC)} · to pay ${usd(m.balanceC)} · valid until ${esc(v.validUntil)}</dd>` : ""}${l ? `<dt>Payment link</dt><dd>v${l.v} · ${usd(l.amountC)} · ${l.expiresAt > Date.now() / 1000 ? "open" : "expired"}</dd>` : ""}</dl>
${patientLink ? `<h2>Send to the patient</h2><p class="note">Private link (valid until ${esc(v.validUntil)}, max 7 days). Send it only to the patient's own phone or email.</p><pre style="white-space:pre-wrap;background:#fff;border:1px solid #d9e1ea;border-radius:8px;padding:10px;font-size:13px">${esc(patientLink)}</pre>
<a class="btn wa" href="https://wa.me/?text=${encodeURIComponent(waText)}" target="_blank" rel="noopener">Share by WhatsApp</a>` : ""}
${v && v.status === "draft" ? `<form method="post" action="/api/quote">${hidden}<input type="hidden" name="action" value="approve"><input type="hidden" name="v" value="${v.v}"><button type="submit">Approve version ${v.v}</button><p class="note">${Q.approvers().length ? "Only the addresses in QUOTE_APPROVERS can approve." : "Approval needs a team member other than the author."}</p></form>` : ""}
${v && ["draft", "approved", "accepted"].includes(v.status) ? `<form method="post" action="/api/quote">${hidden}<input type="hidden" name="action" value="cancel"><input type="hidden" name="v" value="${v.v}"><button type="submit" class="line">Cancel version ${v.v} (its link stops working)</button></form>` : ""}
<h2>${v ? "New version" : "Write the quote"}</h2>
<form method="post" action="/api/quote">${hidden}<input type="hidden" name="action" value="draft">
<p class="note">Clinic = charged by Cabo Walk-In Clinic. External = the laboratory, imaging center or other provider charges it directly: shown to the patient, never included in the online total. Do not repeat a consultation that is already paid: it is deducted anyway.</p>
${blank}
<label>Valid for (days, max 14)<input name="days" inputmode="numeric" value="7"></label>
<button type="submit">Save as draft${v ? ` (replaces v${v.v})` : ""}</button></form>
<h2>Patient actions</h2><ul>${asks.map((a) => `<li>${esc(cab(a.at))} · v${a.v} · ${a.kind === "accepted" ? "accepted" : "asked to clarify"}</li>`).join("") || "<li>None yet</li>"}${m.paid.map((p) => `<li>${esc(cab(p.at))} · v${p.v} · paid ${usd(p.cents)} (Stripe ${esc(String(p.sessionId).slice(-8))})</li>`).join("")}</ul>
<h2>Log</h2><ul>${((q && q.log) || []).map((h) => `<li>${esc(cab(h.at))} · ${esc(h.action)} · ${esc(S.shortName(h.by) || h.by)}</li>`).join("") || "<li>—</li>"}</ul>`);
}

async function team(req, res, store, b) {
  const sess = await S.getSession(req, store);
  const isNew = String(b.new || "") === "1" || b.action === "intake";
  const ref = String(b.ref || ""), sig = String(b.sig || "");
  if (!isNew && (!Q.FOLIO.test(ref) || !verifyFolioSig(store, ref, sig))) return send(res, page("Not found", "<p>Link not valid.</p>", 404));
  if (!sess) {
    const next = isNew ? "/api/quote?new=1" : `/api/quote?ref=${ref}&sig=${sig}`;
    return send(res, page("Sign-in required", `<h1>Team sign-in required</h1><p>Quote pages are only for signed-in team members.</p><a class="btn" href="/api/staff?next=${encodeURIComponent(next)}">Sign in</a>`, 401));
  }
  if (req.method === "POST" && !S.csrfOk(sess, b.csrf)) return send(res, page("Expired", "<p>This form expired. Reload the page and try again.</p>", 403));
  if (isNew) {
    if (req.method === "GET") return send(res, intakeForm(sess));
    const service = String(b.service || "");
    const channel = CHANNELS[b.channel] ? b.channel : "phone";
    const name = String(b.name || "").trim().slice(0, 100), phone = String(b.phone || "").trim().slice(0, 40);
    if (!INTAKE_SERVICES.some(([k]) => k === service) || !name || phone.replace(/\D/g, "").length < 7) return send(res, { ...intakeForm(sess, "Service, name and a valid phone are required."), code: 400 });
    if (b.force !== "1") { const found = await findDuplicate(store, phone, service); if (found) return send(res, { ...intakeForm(sess, "", found), code: 409 }); }
    const email = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(b.email || "").trim()) ? String(b.email).trim().slice(0, 120) : "";
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(b.date || "")) ? b.date : "";
    const nref = newFolio();
    const at = nowIso();
    await saveRecord(store, { ref: nref, service, group: (CATALOG.services[service] || {}).group, status: "received", source: channel, createdBy: sess.email, createdAt: at, updatedAt: at, lang: b.lang === "es" ? "es" : "en", sealed: seal(store, { name, phone, email, location: String(b.location || "").trim().slice(0, 200), date, time: "" }), history: [{ at, status: "received" }] });
    await store.kv.push("idx:requests", nref, 1000);
    res.setHeader("Cache-Control", "no-store");
    return res.redirect(303, `/api/quote?ref=${nref}&sig=${folioSig(store, nref)}`);
  }
  const rec = await loadRecord(store, ref).catch(() => null);
  if (!rec) return send(res, page("Not found", "<p>Folio not found or expired from the register.</p>", 404));
  let q = await Q.load(store, ref);
  let msg = "";
  if (req.method === "POST") {
    const act = String(b.action || "");
    const v = Q.current(q);
    if (act === "draft") {
      const parsed = Q.parseLines(b);
      if (parsed.error) return send(res, { ...editor(sess, store, ref, rec, q, await Q.money(store, ref, v), await Q.link(store, ref), await Q.asks(store, ref), "Not saved: " + parsed.error), code: 400 });
      const paidV = (await Q.paidList(store, ref)).some((p) => v && p.v === v.v);
      if (paidV && v.status !== "superseded") msg = `Version ${v.v} was already paid: the new version only charges the difference.`;
      q = await Q.createVersion(store, rec, parsed.lines, parseInt(b.days, 10), sess.email);
      msg = msg || `Draft v${Q.current(q).v} saved. It needs approval before the patient can see it.`;
    } else if (act === "approve") {
      if (!v || String(v.v) !== String(b.v) || v.status !== "draft") return send(res, page("Changed", "<p>This version changed. Reload the page.</p>", 409));
      if (!Q.canApprove(sess.email, v)) return send(res, page("Not allowed", "<p>You cannot approve this version (author or not in QUOTE_APPROVERS).</p>", 403));
      q = await Q.setVersionStatus(store, ref, v.v, "approved", sess.email, { approvedBy: sess.email, approvedAt: nowIso() });
      msg = `Version ${v.v} approved. Send the private link to the patient.`;
    } else if (act === "cancel") {
      if (!v || String(v.v) !== String(b.v)) return send(res, page("Changed", "<p>This version changed. Reload the page.</p>", 409));
      q = await Q.setVersionStatus(store, ref, v.v, "cancelled", sess.email, {});
      msg = `Version ${v.v} cancelled. Its link no longer works. Refunds, if any, are done in Stripe following the policy.`;
    } else return send(res, page("Unknown", "<p>Unknown action.</p>", 400));
  }
  const v = Q.current(q);
  return send(res, editor(sess, store, ref, rec, q, await Q.money(store, ref, v), await Q.link(store, ref), await Q.asks(store, ref), msg));
}

module.exports = async (req, res) => {
  if (!Q.on()) return send(res, page("Not available", "<p>Not available.</p>", 404));
  if (!["GET", "POST"].includes(req.method)) { res.setHeader("Allow", "GET, POST"); return send(res, page("Not allowed", "<p>Method not allowed.</p>", 405)); }
  const store = getStore();
  if (!store) return send(res, page("Unavailable", "<p>The request register is not configured.</p>", 503));
  const b = req.method === "POST" ? readBody(req) : query(req);
  if (b.t) return patient(req, res, store, b);
  return team(req, res, store, b);
};
