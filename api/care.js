// /api/care — V2 prototype (owner package V2, 2026-12-15). One function, four doors:
//   ?m=portal   My Cabo Clinic: one-time invitation + email code -> private visit page (flag PORTAL)
//   ?m=console  internal care console for signed-in staff with a role (flag CONSOLE)
//   ?m=r&t=     partner QR: opaque, revocable token resolved here; every other parameter dropped (flag PARTNER_QR)
//   ?m=answer   Clara's answer to "which hospital do you work with?" (flag CARE_ANSWER; the name comes from env
//               CARE_HOSPITAL_NAME, never from the public repo or client JS)
// All flags are OFF in production (api/_lib/flags.js). Synthetic data only. No analytics, pixels or third-party assets in
// any private page (CSP default-src 'none'). Nothing here charges, refunds or messages anyone: patient messages are
// queued as unsent drafts ("outbox") until a channel is approved.
const crypto = require("crypto");
const CATALOG = require("./_catalog.json");
const DIR = require("./_destinations.json");
const { getStore, loadRecord, unseal } = require("./_lib/store");
const { kpis, isTest, funnel, ratio } = require("./_lib/kpi");
const { sendEmail } = require("./_lib/notify");
const S = require("./_lib/staff");
const C = require("./_lib/care");
const B2B = require("./_lib/b2b");
const CAP = require("./_lib/capacity");
const { flag } = require("./_lib/flags");
const { esc, usd, cab, page, send: send0, readBody, query } = require("./_lib/teamui");
// console demo (preview/local only): links keep the demo flag
let DEMO_LINK = "";
const send = (res, p, h) => send0(res, DEMO_LINK ? { ...p, html: p.html.split("/api/care?m=console").join("/api/care?m=console" + DEMO_LINK).split('<input type="hidden" name="m" value="console">').join('<input type="hidden" name="m" value="console"><input type="hidden" name="demo" value="1"><input type="hidden" name="role" value="' + DEMO_LINK.split("role=")[1] + '">').replace("<h1>", '<p class="st warn">DEMO · synthetic data, read-only · role: ' + DEMO_LINK.split("role=")[1] + ' · <a href="/api/care?m=console&amp;demo=1&amp;role=coordination">coordination</a> <a href="/api/care?m=console&amp;demo=1&amp;role=reception">reception</a> <a href="/api/care?m=console&amp;demo=1&amp;role=doctor">doctor</a> <a href="/api/care?m=console&amp;demo=1&amp;role=admin">admin</a></p><h1>') } : p, h);
function demoStore() {
  const m = new Map(), now = () => Date.now(), live = (k) => { const e = m.get(k); if (e && e.exp && e.exp < now()) { m.delete(k); return null; } return e; };
  const kv = {
    get: async (k) => (live(k) ? live(k).v : null), set: async (k, v, ttl) => { m.set(k, { v, exp: ttl ? now() + ttl * 1000 : 0 }); },
    setIfAbsent: async (k, v, ttl) => { if (live(k)) return false; m.set(k, { v, exp: now() + ttl * 1000 }); return true; },
    incr: async (k) => { const e = live(k); const n = (e ? +e.v : 0) + 1; m.set(k, { v: String(n), exp: 0 }); return n; },
    push: async (k, v, max) => { const e = live(k); const a = e ? e.v : []; a.unshift(v); m.set(k, { v: a.slice(0, max), exp: 0 }); },
    range: async (k, n) => { const e = live(k); return e ? e.v.slice(0, n) : []; }, take: async (k) => { const e = live(k); m.delete(k); return e ? e.v : null; }, del: async (k) => { m.delete(k); },
  };
  return { kv, key: crypto.createHash("sha256").update("demo-only").digest(), ttl: 86400 };
}
async function demoSeed(store, repo) {
  await seed(repo, "coord@example.test");
  const cs = await repo.cases(); const ids = [];
  for (let i = 0; i < cs.length; i++) { const c = cs[i]; await repo.kv.del("care:case:" + c.id); c.id = "case_demo" + String(i + 1).padStart(7, "0"); ids.push(c.id); await repo.putJ("care:case:" + c.id, c); }
  await repo.putJ("care:cases", ids);
  const a = cs.find((c) => c.folio === "CWC-SYN-1"); const d = C.addDoc(a, { kind: "receipt", title: "Itemized receipt (synthetic)", body: "synthetic" }); await repo.putJ("care:case:" + a.id, a);
  await B2B.b2bUpsert(store, { ref: "CWC-SYN-B1", company: "Hotel Example Cabo (synthetic)", email: "desk@example.test", src: { utm_source: "partner" } });
  await B2B.b2bUpsert(store, { ref: "CWC-SYN-B2", company: "Villa Rentals Example (synthetic)", email: "ops@example.test" });
  const E = CAP.engine(store), day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mazatlan" }).format(new Date());
  const h1 = await E.hold(day, "16:00", "home-doctor", { zone: "Médano" }); if (h1.ok) await E.confirm(day, h1.booking.id);
  await E.hold(day, "16:00", "iv-hydration", { zone: "San José del Cabo" });
  const { saveRecord: sr, nowIso: ni } = require("./_lib/store");
  const src = ["organic/google", "organic/google", "gbp_book", "direct", "ai/chatgpt.com", "partner"];
  for (let i = 0; i < src.length; i++) { const ref = "CWC-DEMO-" + "ABCDEF"[i] + "AAA"; await sr(store, { ref, service: i % 2 ? "iv-hydration" : "home-doctor", status: i < 4 ? "paid" : "received", createdAt: new Date(Date.now() - i * 86400e3).toISOString(), updatedAt: ni(), src: { utm_source: src[i] }, ...(i < 4 ? { pay: { cents: i % 2 ? 15900 : 18900, paidAt: new Date(Date.now() - i * 86400e3).toISOString() } } : {}), attention: i < 3 ? { state: i ? "completed" : "confirmed", firstAt: new Date(Date.now() - i * 86400e3 + (20 + i * 15) * 60e3).toISOString() } : undefined }); await store.kv.push("idx:requests", ref, 1000); }
  void d;
}

const PROD = process.env.VERCEL_ENV === "production";
const LOCAL = !process.env.VERCEL; // simulators (on-screen codes, synthetic seed, simulated payments) exist only on a local machine
const SIM = LOCAL && !PROD && process.env.CARE_SIM === "1"; // local only: code delivery is SIMULATED and shown on screen, labelled
const PCOOKIE = "__Host-cwc_pt", PSESS = 2 * 3600, INV_S = 72 * 3600, CODE_S = 10 * 60;
const rnd = (n = 24) => crypto.randomBytes(n).toString("base64url");
const svcName = (k, es) => { const s = CATALOG.services[k]; return s ? (es && s.es) || s.en || k : k; };
const T = (es, en, sp) => (es ? sp : en);
const SOS = (es) => `<p class="st bad" role="note">${T(es, "Emergency? Call <a href=\"tel:911\">911</a> now. No sign-in, form or payment is needed.", "¿Emergencia? Llama al <a href=\"tel:911\">911</a> ahora. No necesitas cuenta, formulario ni pago.")}</p>`;

function cookies(req) { return S.cookies(req); }
function roleOf(email) {
  const map = String(process.env.STAFF_ROLES || "").split(",").map((x) => x.trim().split(":")).filter((x) => x.length === 2);
  const hit = map.find(([e]) => e.toLowerCase() === String(email).toLowerCase());
  return hit && C.ROLES[hit[1]] ? hit[1] : ""; // deny by default: no role, no console
}
const can = (role, what) => role === "coordination" ? what !== "docs_release" && what !== "money_admin" : (C.ROLES[role] || []).includes(what) || (role === "doctor" && what === "case_logistics");

// ---------------- patient session ----------------
async function patientSession(req, repo) {
  const sid = cookies(req)[PCOOKIE];
  if (!sid || !/^[\w-]{20,80}$/.test(sid)) return null;
  const s = await repo.getJ("care:ps:" + C.h(sid));
  if (!s || Date.parse(s.exp) < Date.now()) return null;
  const idn = await repo.identity(s.identityId);
  if (!idn || (idn.sessV || 0) !== s.v) return null; // "end all sessions" revokes every open one
  return { ...s, sid, identity: idn };
}

// ---------------- rendering shared by portal, demo and console ----------------
function money(c, es) {
  const k = CATALOG.services[c.service] || {}, serviceC = typeof k.price === "number" ? Math.round(k.price * 100) : 0;
  const p = C.patientShare(c, serviceC), cov = C.clinicCovered(c);
  let h = `<dl><dt>${T(es, "Service price", "Precio del servicio")}</dt><dd>${serviceC ? usd(serviceC) : T(es, "By quote", "Con cotización")}</dd>`;
  if (cov.covered) h += `<dt>${T(es, "Insurer (verified, clinic only)", "Aseguradora (verificado, solo clínica)")}</dt><dd>${usd(p.insurerC)}</dd><dt>${T(es, "Your share", "Tu parte")}</dt><dd>${usd(p.patientC)}</dd>`;
  h += `<dt>${T(es, "Paid", "Pagado")}</dt><dd>${usd(c.money.paidC)}</dd>`;
  for (const r of c.money.refunds) h += `<dt>${T(es, "Refund", "Reembolso")}</dt><dd>${usd(r.cents)} · ${r.state === "processed" ? T(es, "processed", "procesado") : T(es, "being processed", "en trámite")}</dd>`;
  const net = c.money.paidC - c.money.refundedC, due = c.appt.state === "cancelled" ? 0 : cov.covered ? p.dueC : Math.max(0, serviceC - net);
  if (serviceC) h += `<dt>${T(es, "Balance due", "Saldo pendiente")}</dt><dd>${usd(due)}</dd>`;
  return h + "</dl>";
}
function stateLabel(kind, v, es) {
  const L = {
    appt: { requested: ["Requested, pending confirmation", "Solicitada, pendiente de confirmación"], confirmed: ["Confirmed", "Confirmada"], in_service: ["In progress", "En curso"], completed: ["Completed", "Completada"], cancelled: ["Cancelled", "Cancelada"], waiting_provider: ["Waiting for the team", "En espera del equipo"] },
    access: { not_needed: ["Not needed (clinic)", "No aplica (clínica)"], unknown: ["Access needs confirmation", "Acceso por confirmar"], needs_confirmation: ["Access needs confirmation", "Acceso por confirmar"], allowed: ["Access confirmed for this visit", "Acceso confirmado para esta visita"], denied: ["Unable to enter", "No fue posible entrar"], expired: ["Access confirmation expired", "La confirmación de acceso venció"] },
  };
  const x = (L[kind] || {})[v]; return x ? x[es ? 1 : 0] : v;
}
function caseHtml(c, es, o = {}) {
  const ns = C.nextStep(c);
  let h = `<h2>${esc(svcName(c.service, es))}${c.folio ? ` · <small>${esc(c.folio)}</small>` : ""}</h2>`;
  h += `<p class="st warn"><b>${esc(es ? ns.es : ns.en)}</b></p>`;
  h += `<dl><dt>${T(es, "Appointment", "Cita")}</dt><dd>${esc(stateLabel("appt", c.appt.state, es))}${c.appt.at ? " · " + esc(cab(c.appt.at)) + " " + T(es, "(Cabo time)", "(hora de Cabo)") : ""}</dd>`;
  if (c.place) h += `<dt>${T(es, "Your stay", "Tu estancia")}</dt><dd>${esc(c.place)}</dd>`;
  h += `<dt>${T(es, "Hotel access", "Acceso al hotel")}</dt><dd>${esc(stateLabel("access", c.access.state, es))}</dd>`;
  h += `<dt>${T(es, "Insurance", "Seguro")}</dt><dd>${esc(C.insuranceLabel(c, es ? "es" : "en"))}</dd></dl>`;
  if (c.insurance.scope && c.insurance.scope.provider === "hospital") h += `<p class="note">${T(es, "Your insurer's authorization covers the hospital only. It does not cover our visit.", "La autorización de tu aseguradora cubre solo al hospital. No cubre nuestra visita.")}</p>`;
  h += `<h2>${T(es, "Payments", "Pagos")}</h2>` + money(c, es);
  if (c.alternatives && c.access.state === "denied") h += `<p class="note">${T(es, "Options we can offer: a visit at our clinic in downtown Cabo San Lucas, or a video visit. Nothing is booked until you choose.", "Opciones que podemos ofrecerte: consulta en nuestra clínica del centro de Cabo San Lucas o videoconsulta. No se agenda nada hasta que elijas.")}</p>`;
  const hp = c.hospital;
  if (hp.state !== "none") {
    h += `<h2>${T(es, "Hospital care (billed by the hospital)", "Atención hospitalaria (la factura el hospital)")}</h2><dl>`;
    h += `<dt>${T(es, "Proposed facility", "Centro propuesto")}</dt><dd>${esc(hp.provider || "")}</dd><dt>${T(es, "Why", "Motivo")}</dt><dd>${esc(hp.reason || "")}</dd>`;
    h += `<dt>${T(es, "Who bills", "Quién factura")}</dt><dd>${T(es, "The hospital, separately from our clinic", "El hospital, aparte de nuestra clínica")}</dd>`;
    if (hp.estimate) h += `<dt>${T(es, "Estimate", "Estimado")}</dt><dd>${esc(hp.estimate)}</dd>`;
    h += `<dt>${T(es, "Coverage", "Cobertura")}</dt><dd>${esc(hp.coverage === "pending" ? T(es, "Pending verification", "Pendiente de verificación") : hp.coverage)}</dd>`;
    if (hp.pending && hp.pending.length) h += `<dt>${T(es, "Pending", "Pendiente")}</dt><dd>${hp.pending.map(esc).join(", ")}</dd>`;
    h += `<dt>${T(es, "Status", "Estado")}</dt><dd>${esc({ proposed: T(es, "Waiting for your decision", "Esperando tu decisión"), pending_acceptance: T(es, "You agreed · waiting for the hospital to accept", "Aceptaste · esperando que el hospital acepte"), accepted: T(es, "Hospital accepted", "El hospital aceptó"), declined: T(es, "Hospital declined · we'll propose options", "El hospital no aceptó · te proponemos opciones"), patient_chose_other: T(es, "You chose another facility · we'll help with it", "Elegiste otro centro · te ayudamos con él"), closed: T(es, "Closed", "Cerrado") }[hp.state] || hp.state)}</dd></dl>`;
    if (hp.state === "proposed" && o.choose) h += `<form method="post" action="/api/care?m=portal"><input type="hidden" name="action" value="choose"><input type="hidden" name="c" value="${esc(c.id)}"><input type="hidden" name="csrf" value="${esc(o.csrf)}">
<p class="note">${T(es, "You decide. You can agree, or choose another facility; we will help either way.", "Tú decides. Puedes aceptar o elegir otro centro; te ayudamos en ambos casos.")}</p>
<button name="choice" value="accept" type="submit">${T(es, "I agree to this referral", "Acepto esta derivación")}</button>
<label>${T(es, "Another facility (optional)", "Otro centro (opcional)")}<input name="other" maxlength="80"></label><button class="line" name="choice" value="other" type="submit">${T(es, "I prefer another facility", "Prefiero otro centro")}</button></form>`;
  }
  if (o.noDocs) return h; // reception: logistics only, no documents
  const docs = C.visibleDocs(c);
  h += `<h2>${T(es, "Documents", "Documentos")}</h2>` + (docs.length ? `<ul>${docs.map((d) => `<li>${o.docLink ? `<a href="${o.docLink(d)}">${esc(d.title)}</a>` : esc(d.title)} · v${d.version}</li>`).join("")}</ul>` : `<p class="note">${T(es, "Documents appear here after a doctor releases them.", "Los documentos aparecen aquí cuando un médico los libera.")}</p>`);
  return h;
}
function portalShell(es, body, top) {
  return page("My Cabo Clinic", `<h1>My Cabo Clinic</h1><p class="note">Cabo Walk-In Clinic · ${T(es, "private area", "área privada")}</p>${top || ""}${SOS(es)}${body}
<h2>${T(es, "Contact the team", "Contactar al equipo")}</h2><p><a class="btn wa" href="https://wa.me/5216242261023">WhatsApp</a><a class="btn line" href="tel:+526242261023">${T(es, "Call", "Llamar")} +52 624 226 1023</a></p>
<p class="note">${T(es, "Please do not send symptoms or results by chat. This private area has no analytics or advertising tags. Your session ends after 2 hours.", "No envíes síntomas ni resultados por chat. Esta área privada no tiene analítica ni etiquetas de publicidad. Tu sesión termina a las 2 horas.")}</p>`);
}

// ---------------- portal ----------------
async function portal(req, res, store, repo) {
  const q = query(req), es = q.lang === "es";
  if (req.method === "GET" && q.demo && !PROD) return send(res, demo(q.demo, es));
  if (!store) return send(res, withCode(portalShell(es, `<p>${T(es, "The private area is not available right now. Please contact the team.", "El área privada no está disponible ahora. Contacta al equipo.")}</p>`, ""), 503));
  const ses = await patientSession(req, repo);
  if (req.method === "POST") {
    const b = readBody(req);
    if (b.action === "start") return portalStart(res, repo, b);
    if (b.action === "verify") return portalVerify(res, repo, b);
    if (!ses || b.csrf !== ses.csrf) return send(res, withCode(portalShell(es, `<p>${T(es, "Your session ended. Open your invitation link again.", "Tu sesión terminó. Abre otra vez tu enlace de invitación.")}</p>`), 403));
    if (b.action === "logout") { await repo.kv.del("care:ps:" + C.h(ses.sid)); return send(res, portalShell(es, `<p>${T(es, "Signed out.", "Sesión cerrada.")}</p>`), { "Set-Cookie": `${PCOOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` }); }
    if (b.action === "followup" || b.action === "pay_pref") {
      const c = await repo.getCase(String(b.c || ""));
      if (!c || c.org !== C.ORG || !C.canSee(ses.identity, c.patientId, await repo.perms())) return notFound(res, es);
      if (b.action === "followup") { c.followup = { at: new Date().toISOString() }; c.log.push({ at: new Date().toISOString(), what: "patient asked for follow-up" }); }
      else if (["self", "docs", "verify"].includes(b.pref)) { c.payPref = b.pref; c.log.push({ at: new Date().toISOString(), what: "payment preference " + b.pref }); if (b.pref === "verify" && c.insurance.state === "none") c.insurance = { state: "requested" }; }
      await repo.saveCase(c); await repo.audit({ actor: "patient:" + ses.identity.id, action: b.action, res: c.id, result: "ok" });
      res.setHeader("Location", "/api/care?m=portal&c=" + c.id + "&ok=1"); return res.status(303).end();
    }
    if (b.action === "choose") {
      const c = await repo.getCase(String(b.c || ""));
      if (!c || c.org !== C.ORG || !C.canSee(ses.identity, c.patientId, await repo.perms())) return notFound(res, es);
      C.patientChoice(c, b.choice === "accept" ? "accept" : "other", b.other); await repo.saveCase(c);
      await repo.audit({ actor: "patient:" + ses.identity.id, action: "hospital_choice:" + c.hospital.state, res: c.id, result: "ok" });
      res.setHeader("Location", "/api/care?m=portal&c=" + c.id); return res.status(303).end();
    }
  }
  if (q.i && !ses) return send(res, portalShell(es, `<form method="post" action="/api/care?m=portal"><input type="hidden" name="action" value="start"><input type="hidden" name="i" value="${esc(String(q.i).slice(0, 64))}">
<label>${T(es, "The email address your invitation was sent to", "El correo al que llegó tu invitación")}<input name="email" type="email" autocomplete="email" required maxlength="120"></label>
<button type="submit">${T(es, "Send me a one-time code", "Envíame un código de un solo uso")}</button><p class="note">${T(es, "The invitation works once. Knowing a folio number never gives access.", "La invitación funciona una sola vez. Conocer un folio nunca da acceso.")}</p></form>`));
  if (!ses) return send(res, portalShell(es, `<p>${T(es, "To see your visit, open the private invitation link the team gave you. There is no public sign-up.", "Para ver tu visita, abre el enlace privado de invitación que te dio el equipo. No hay registro público.")}</p>`));
  const perms = await repo.perms(), mine = [];
  for (const c of await repo.cases()) if (c.org === C.ORG && C.canSee(ses.identity, c.patientId, perms)) mine.push(c);
  const top = `<form class="top" method="post" action="/api/care?m=portal"><span>${T(es, "Signed in", "Sesión iniciada")}</span><input type="hidden" name="action" value="logout"><input type="hidden" name="csrf" value="${esc(ses.csrf)}"><button type="submit">${T(es, "Sign out", "Salir")}</button></form>`;
  if (q.c) {
    const c = mine.find((x) => x.id === q.c);
    if (!c) { await repo.audit({ actor: "patient:" + ses.identity.id, action: "view_case", res: String(q.c).slice(0, 40), result: "denied" }); return notFound(res, es); }
    if (q.d) {
      const d = C.visibleDocs(c).find((x) => x.id === q.d);
      if (!d) return notFound(res, es);
      await repo.audit({ actor: "patient:" + ses.identity.id, action: "view_doc", res: d.id, result: "ok" });
      return send(res, portalShell(es, `<h2>${esc(d.title)} · v${d.version}</h2><div class="q" style="white-space:pre-wrap">${esc(d.body)}</div><p><a href="/api/care?m=portal&c=${c.id}">${T(es, "Back", "Volver")}</a></p>`, top));
    }
    await repo.audit({ actor: "patient:" + ses.identity.id, action: "view_case", res: c.id, result: "ok" });
    const PF = (action, inner) => `<form method="post" action="/api/care?m=portal"><input type="hidden" name="action" value="${action}"><input type="hidden" name="c" value="${esc(c.id)}"><input type="hidden" name="csrf" value="${esc(ses.csrf)}">${inner}</form>`;
    const extra = (q.ok ? `<p class="st ok" role="status">${T(es, "Received. Your coordinator will contact you.", "Recibido. Tu coordinador te contactará.")}</p>` : "") +
      `<h2>${T(es, "How would you like to pay?", "¿Cómo quieres pagar?")}</h2>` + PF("pay_pref", `<p class="note">${T(es, "Insurance is subject to verification. Do not upload policies here: the team asks for documents through a private channel.", "El seguro está sujeto a verificación. No subas pólizas aquí: el equipo pide los documentos por un canal privado.")}</p><button class="line" name="pref" value="self" type="submit">${T(es, "I pay myself and want receipts", "Pago yo y quiero recibos")}</button><button class="line" name="pref" value="verify" type="submit">${T(es, "Please verify my insurance", "Verifiquen mi seguro")}</button>`) +
      `<h2>${T(es, "Need anything else?", "¿Necesitas algo más?")}</h2>` + PF("followup", `<button type="submit">${T(es, "Request a follow-up", "Pedir seguimiento")}</button>`);
    return send(res, portalShell(es, caseHtml(c, es, { choose: true, csrf: ses.csrf, docLink: (d) => `/api/care?m=portal&c=${c.id}&d=${d.id}` }) + extra + `<p><a href="/api/care?m=portal">${T(es, "All my visits", "Todas mis visitas")}</a></p>`, top));
  }
  return send(res, portalShell(es, mine.length ? mine.map((c) => `<a class="q" href="/api/care?m=portal&c=${c.id}"><b>${esc(svcName(c.service, es))}</b><small>${esc((es ? C.nextStep(c).es : C.nextStep(c).en))}</small></a>`).join("") : `<p class="note">${T(es, "No visits are shared with you yet. If you are a parent, guardian or representative, the team must validate your role first.", "Aún no hay visitas compartidas contigo. Si eres madre, padre, tutor o representante, el equipo debe validar primero tu rol.")}</p>`, top));
}
function withCode(p, code) { return { ...p, code }; }
function notFound(res, es) { return send(res, withCode(portalShell(es, `<p>${T(es, "Not found.", "No encontrado.")}</p>`), 404)); }

async function portalStart(res, repo, b) {
  const tok = String(b.i || ""), email = String(b.email || "").trim().toLowerCase();
  const generic = portalShell(false, `<p>If the invitation and the email match, we sent a code. It works once, for 10 minutes.</p><form method="post" action="/api/care?m=portal"><input type="hidden" name="action" value="verify"><input type="hidden" name="i" value="${esc(tok.slice(0, 64))}"><label>Code<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></label><button type="submit">Verify</button></form>`);
  if (!/^[\w-]{20,64}$/.test(tok)) return send(res, generic);
  const n = await repo.kv.incr("care:rl:" + C.h(tok), 3600); if (n > 5) return send(res, generic);
  const inv = await repo.getJ("care:inv:" + C.h(tok));
  if (!inv || Date.parse(inv.exp) < Date.now() || inv.emailH !== C.h(email)) return send(res, generic);
  const code = String(crypto.randomInt(0, 1e6)).padStart(6, "0");
  await repo.kv.set("care:code:" + C.h(tok), JSON.stringify({ codeH: C.h(code + tok), tries: 0 }), CODE_S);
  let shown = "";
  if (SIM) { shown = `<p class="st warn">SIMULATED delivery (preview/local only, not sent): code <b>${code}</b></p>`; }
  else if (PROD) await sendEmail(email, "Your My Cabo Clinic code", `Your one-time code: ${code}\nIt works once, for 10 minutes. If you did not ask for it, ignore this email.`, null, "care-code-" + C.h(tok).slice(0, 16)).catch(() => {});
  return send(res, { ...generic, html: generic.html.replace("<p>If the invitation", () => shown + "<p>If the invitation") });
}
async function portalVerify(res, repo, b) {
  const tok = String(b.i || ""), code = String(b.code || "").replace(/\D/g, "");
  const bad = () => send(res, withCode(portalShell(false, `<p>That code did not work. Open your invitation link again to get a new one.</p>`), 403));
  if (!/^[\w-]{20,64}$/.test(tok)) return bad();
  const raw = await repo.getJ("care:code:" + C.h(tok)); if (!raw) return bad();
  if (raw.tries >= 5 || raw.codeH !== C.h(code + tok)) { raw.tries++; await repo.kv.set("care:code:" + C.h(tok), JSON.stringify(raw), CODE_S); await repo.audit({ actor: "invite", action: "verify", res: "inv", result: "denied" }); return bad(); }
  const invRaw = await repo.kv.take("care:inv:" + C.h(tok)); // one-time: consumed here
  await repo.kv.del("care:code:" + C.h(tok));
  if (!invRaw) return bad();
  const inv = typeof invRaw === "string" ? JSON.parse(invRaw) : invRaw;
  if (Date.parse(inv.exp) < Date.now()) return bad();
  let idn = await repo.identityByEmail(inv.email);
  if (!idn) { idn = { id: C.rid("idn"), emailH: inv.emailH, email: inv.email, sessV: 0, createdAt: new Date().toISOString() }; await repo.saveIdentity(idn); }
  const perms = await repo.perms();
  if (!perms.some((p) => p.identityId === idn.id && p.patientId === inv.patientId && !p.revoked)) {
    perms.push({ id: C.rid("perm"), identityId: idn.id, patientId: inv.patientId, role: inv.role || "holder", basisVerified: inv.role === "representative" ? false : undefined, revoked: false, exp: inv.permExp || "", at: new Date().toISOString() });
    await repo.savePerms(perms);
  }
  const sid = rnd(), csrf = rnd(18);
  await repo.putJ("care:ps:" + C.h(sid), { identityId: idn.id, csrf, v: idn.sessV || 0, lang: inv.lang || "en", exp: new Date(Date.now() + PSESS * 1000).toISOString() });
  await repo.audit({ actor: "patient:" + idn.id, action: "sign_in", res: "invite", result: "ok" });
  res.setHeader("Set-Cookie", `${PCOOKIE}=${sid}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${PSESS}`);
  res.setHeader("Location", "/api/care?m=portal" + (inv.lang === "es" ? "&lang=es" : "")); return res.status(303).end();
}

// stateless demo for phone review on preview (synthetic, nothing stored, never in production)
function demoCase(kind, es) {
  const c = C.newCase({ patientId: "pat_demo", service: kind === "iv" ? "iv-hydration" : "home-doctor", mobile: true, place: kind === "sjd" ? "Hyatt Ziva Los Cabos" : "Grand Velas Los Cabos", at: new Date(Date.now() + 5 * 3600e3).toISOString(), folio: "CWC-DEMO-01" });
  c.id = "case_demo"; c.owner = "coordination";
  if (kind === "paid" || kind === "partial" || kind === "denied") C.recordPayment(c, { ref: "pi_demo", cents: 18900 });
  if (kind === "partial") { c.access.state = "allowed"; c.appt.state = "completed"; c.insurance = { state: "authorized_partial", scope: { provider: "clinic" }, authorizedC: 10000 }; c.money.paidC = 0; c.money.payments = []; }
  if (kind === "hospital") { c.access.state = "allowed"; c.appt.state = "completed"; c.insurance = { state: "authorized_full", scope: { provider: "hospital" } }; C.proposeHospital(c, { provider: es ? "[Nombre del hospital, visible solo para el paciente]" : "[Hospital name shown to the patient only]", reason: es ? "Estudios de imagen y valoración de especialista" : "Imaging and specialist assessment", estimate: es ? "Lo fija el hospital" : "Set by the hospital", pending: [es ? "Aprobación de la aseguradora para el hospital" : "Insurer approval for the hospital"] }, "dr"); }
  if (kind === "denied") C.accessDenied(c, "reception");
  if (kind === "docs") { c.access.state = "allowed"; c.appt.state = "completed"; const d = C.addDoc(c, { kind: "receipt", title: "Itemized receipt (synthetic)", body: "SYNTHETIC DEMO — no real patient." }); C.releaseDoc(c, d.id, "dr"); C.addDoc(c, { kind: "note", title: "Not released yet", body: "hidden" }); }
  return c;
}
function demo(kind, es) {
  const kinds = ["access", "paid", "denied", "partial", "hospital", "docs"];
  const k = kinds.includes(kind) ? kind : "access", c = demoCase(k, es);
  const nav = `<p class="st warn">DEMO · ${T(es, "synthetic data, nothing is saved", "datos sintéticos, no se guarda nada")}</p><p class="tabs">${kinds.map((x) => `<a href="/api/care?m=portal&demo=${x}${es ? "&lang=es" : ""}">${x}</a>`).join(" ")} · <a href="/api/care?m=portal&demo=${k}${es ? "" : "&lang=es"}">${es ? "EN" : "ES"}</a></p>`;
  return portalShell(es, caseHtml(c, es, { choose: k === "hospital", csrf: "demo" }), nav);
}

// ---------------- console ----------------
async function consoleView(req, res, store, repo, demo) {
  const q = query(req);
  if (demo && req.method === "POST") return send(res, page("Demo", "<h1>Demo (read-only)</h1><p>Synthetic data: actions are disabled here. They work in the real console.</p>"));
  const sess = demo ? demo.sess : await S.getSession(req, store);
  if (!sess) { res.setHeader("Location", "/api/staff?next=" + encodeURIComponent("/api/care?m=console")); return res.status(303).end(); }
  const role = demo ? demo.role : roleOf(sess.email);
  if (!role) return send(res, page("Care console", `<h1>Care console</h1><p>Your address has no console role yet. An administrator assigns roles (env STAFF_ROLES). Access is denied by default.</p>`, 403));
  const actor = "staff:" + S.shortName(sess.email);
  const back = (p) => { res.setHeader("Location", "/api/care?m=console" + (p || "")); return res.status(303).end(); };
  if (req.method === "POST") {
    const b = readBody(req);
    if (!S.csrfOk(sess, b.csrf)) return send(res, page("Care console", "<p>Session check failed. Reload the page.</p>", 403));
    const c = b.c ? await repo.getCase(String(b.c)) : null;
    if (b.c && (!c || c.org !== C.ORG)) return send(res, page("Care console", "<p>Not found.</p>", 404));
    const log = (what) => repo.audit({ actor, action: what, res: c ? c.id : "-", result: "ok" });
    switch (b.action) {
      case "seed": if (PROD || !LOCAL) break; await seed(repo, sess.email); await log("seed_synthetic"); return back();
      case "owner": c.owner = String(b.owner || "").slice(0, 80); c.backup = String(b.backup || "").slice(0, 80); if (b.due) c.dueAt = new Date(b.due).toISOString(); c.log.push({ at: new Date().toISOString(), what: "owner " + c.owner, by: actor }); await repo.saveCase(c); await log("owner"); return back("&c=" + c.id);
      case "access": if (!C.ACCESS.includes(b.state)) break; if (b.state === "denied") C.accessDenied(c, actor); else c.access = { state: b.state, at: new Date().toISOString(), by: actor }; await repo.saveCase(c); await log("access:" + b.state); await outbox(repo, c, "access_" + b.state); return back("&c=" + c.id);
      case "appt": if (!C.APPT.includes(b.state)) break; c.appt.state = b.state; await repo.saveCase(c); await log("appt:" + b.state); return back("&c=" + c.id);
      case "propose": if (!can(role, "handoff") && role !== "doctor") break; C.proposeHospital(c, { provider: b.provider, reason: b.reason, estimate: b.estimate, pending: String(b.pending || "").split(",").map((x) => x.trim()).filter(Boolean), responseDueAt: b.due ? new Date(b.due).toISOString() : new Date(Date.now() + 2 * 3600e3).toISOString() }, actor); await repo.saveCase(c); await log("hospital_proposed"); await outbox(repo, c, "hospital_proposal"); return back("&c=" + c.id);
      case "doc": { const d = C.addDoc(c, { kind: b.kind || "note", title: String(b.title || "Document").slice(0, 80), body: String(b.body || "").slice(0, 4000) }); await repo.saveCase(c); await log("doc_added:" + d.id); return back("&c=" + c.id); }
      case "correct": { if (!can(role, "docs_release")) break; const n2 = C.correctDoc(c, b.d, String(b.body || "").slice(0, 4000), actor); if (!n2) break; await repo.saveCase(c); await log("doc_corrected:" + b.d + "->" + n2.id); return back("&c=" + c.id); } // V2: the old version is superseded (no longer visible), the new one is released with version + 1
      case "release": if (!can(role, "docs_release")) break; C.releaseDoc(c, b.d, actor); await repo.saveCase(c); await log("doc_released:" + b.d); return back("&c=" + c.id);
      case "invite": {
        const email = String(b.email || "").trim().toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) break;
        const tok = rnd(); await repo.putJ("care:inv:" + C.h(tok), { patientId: c.patientId, email, emailH: C.h(email), role: b.role === "representative" ? "representative" : "holder", lang: b.lang === "es" ? "es" : "en", exp: new Date(Date.now() + INV_S * 1000).toISOString() });
        await log("invite_created"); await outbox(repo, c, "invite");
        return send(res, page("Invitation", `<h1>Invitation created</h1><p class="note">Not sent: there is no approved patient channel yet. Give this one-time link to the patient in person or through an approved channel. It expires in 72 h.</p><div class="q" style="word-break:break-all">${esc((process.env.SITE_URL || "") + "/api/care?m=portal&i=" + tok)}</div><p><a href="/api/care?m=console&c=${c.id}">Back to the case</a></p>`));
      }
      case "verify_rep": { const perms = await repo.perms(); const p = perms.find((x) => x.id === b.p); if (p && p.role === "representative") { p.basisVerified = true; p.verifiedBy = actor; await repo.savePerms(perms); await log("representative_verified"); } return back("&c=" + (c ? c.id : "")); }
      case "revoke": { const perms = await repo.perms(); const p = perms.find((x) => x.id === b.p); if (p) { p.revoked = true; p.revokedAt = new Date().toISOString(); await repo.savePerms(perms); const idn = await repo.identity(p.identityId); if (idn) { idn.sessV = (idn.sessV || 0) + 1; await repo.saveIdentity(idn); } await log("access_revoked"); } return back("&c=" + (c ? c.id : "")); }
      case "pay_sim": if (PROD || !LOCAL) break; C.recordPayment(c, { ref: String(b.ref || "pi_sim_" + rnd(4)), cents: Math.round(+b.usd * 100) || 0 }); await repo.saveCase(c); await log("payment_simulated"); return back("&c=" + c.id);
      case "handoff": { const all = (await repo.cases()).filter((x) => x.org === C.ORG); const sh = C.startHandoff(all, b.from || actor, String(b.to || "").slice(0, 80)); await repo.putJ("care:shift:" + sh.id, sh); await repo.kv.push("care:shifts", sh.id, 100); await log("handoff_started"); return back("&v=shift"); }
      case "accept": { const sh = await repo.getJ("care:shift:" + b.sh); if (!sh) break; const all = await repo.cases(); C.acceptHandoff(sh, b.c, all); const cc = all.find((x) => x.id === b.c); if (cc) await repo.saveCase(cc); await repo.putJ("care:shift:" + sh.id, sh); await log("handoff_accepted"); return back("&v=shift"); }
      case "cap_cfg": { if (!flag("CAPACITY") || role !== "admin") break; let cfg; try { cfg = JSON.parse(String(b.cfg || "")); } catch (e) { cfg = null; } const r2 = await CAP.engine(store).setConfig(cfg, actor); await log("capacity_config:" + (r2.ok ? "saved" : "rejected")); if (!r2.ok) return send(res, page("Capacity", nav + "<h1>Settings not saved</h1><ul>" + r2.errors.map((x) => "<li>" + esc(x) + "</li>").join("") + "</ul>", 400)); return back("&v=cap"); }
      case "cap_hold": { if (!flag("CAPACITY")) break; const r2 = await CAP.engine(store).hold(String(b.date), String(b.time), String(b.service), { zone: b.zone, place: b.place, people: b.people }); await log("capacity_hold:" + (r2.ok ? "ok" : "refused")); if (!r2.ok) return send(res, page("Capacity", nav + `<p class="st bad">Not available: ${esc(r2.why)}</p><p><a href="/api/care?m=console&v=cap&date=${esc(b.date)}">Back</a></p>`, 409)); return back("&v=cap&date=" + encodeURIComponent(b.date)); }
      case "cap_set": { if (!flag("CAPACITY")) break; const e2 = CAP.engine(store); const r2 = b.op === "confirm" ? await e2.confirm(String(b.date), String(b.id)) : await e2.release(String(b.date), String(b.id)); await log("capacity_" + b.op); return back("&v=cap&date=" + encodeURIComponent(b.date)); }
      case "b2b": if (!can(role, "handoff")) break; await B2B.b2bSet(store, String(b.id), { stage: b.stage, owner: b.owner }); await log("b2b_update"); return back("&v=b2b");
      case "qr": { if (!flag("PARTNER_QR")) break; const place = DIR.hotels.find((x) => x.id === b.place); if (!place) break; const tok = rnd(9); await repo.putJ("qr:" + C.h(tok), { place: place.id, label: String(b.label || "").slice(0, 60), rev: false, at: new Date().toISOString() }); await repo.kv.push("qr:list", tok, 300); await log("qr_created"); return back("&v=b2b"); }
      case "qr_revoke": { const r = await repo.getJ("qr:" + C.h(String(b.t))); if (r) { r.rev = true; await repo.putJ("qr:" + C.h(String(b.t)), r); await log("qr_revoked"); } return back("&v=b2b"); }
    }
    return send(res, page("Care console", "<p>That action is not allowed for your role.</p>", 403));
  }
  const all = (await repo.cases()).filter((c) => c.org === C.ORG);
  for (const c of all) { const e = C.escalate(c); if (e) { await repo.saveCase(c); await repo.audit({ actor: "system", action: "escalated", res: c.id, result: e.to }); } }
  const nav = `<div class="top"><span>Signed in as <b>${esc(S.shortName(sess.email))}</b> · role <b>${esc(role)}</b></span><span class="tabs"><a href="/api/care?m=console">Board</a><a href="/api/care?m=console&v=shift">Shift</a><a href="/api/care?m=console&v=b2b">Partners</a><a href="/api/care?m=console&v=dash">Dashboard</a><a href="/api/care?m=console&v=audit">Audit</a>${flag("CAPACITY") ? '<a href="/api/care?m=console&v=cap">Capacity</a>' : ""}</span></div>`;
  const F = (action, inner, extra = "") => `<form method="post" action="/api/care?m=console"${extra}><input type="hidden" name="action" value="${action}"><input type="hidden" name="csrf" value="${esc(sess.csrf)}">${inner}</form>`;
  if (q.c) {
    const c = all.find((x) => x.id === q.c); if (!c) return send(res, page("Care console", nav + "<p>Not found.</p>", 404));
    const pat = await repo.patient(c.patientId), perms = (await repo.perms()).filter((p) => p.patientId === c.patientId);
    await repo.audit({ actor, action: "view_case", res: c.id, result: "ok" });
    const H = (n, v) => `<input type="hidden" name="${n}" value="${esc(v)}">`;
    let h = nav + `<h1>${esc(can(role, "case") || role === "coordination" ? (pat && pat.name) || "Patient" : "Patient " + c.patientId.slice(-4))}${pat && pat.synthetic ? " · SYNTHETIC" : ""}</h1>`;
    h += `<p class="note">Owner: <b>${esc(c.owner || "none")}</b> · backup ${esc(c.backup || "none")} · next: ${esc(C.todo(c))}${c.dueAt ? " · due " + esc(cab(c.dueAt)) : ""}${C.overdue(c) ? ' <span class="st bad">OVERDUE</span>' : ""}${c.followup ? ' <span class="st warn">Patient asked for follow-up</span>' : ""}${c.payPref ? " · payment: " + esc(c.payPref) : ""}</p>`;
    h += caseHtml(c, false, { noDocs: role === "reception" });
    if (role !== "reception") h += `<h2>Documents (staff)</h2><ul>${c.docs.map((d) => `<li>${esc(d.title)} · v${d.version} · ${esc(d.status)}${d.status === "in_review" && can(role, "docs_release") ? F("release", H("c", c.id) + H("d", d.id) + '<button class="line" type="submit">Release to patient</button>') : ""}${d.status === "released" && can(role, "docs_release") ? F("correct", H("c", c.id) + H("d", d.id) + '<label>Corrected text (synthetic only)<input name="body" maxlength="400" required></label><button class="line" type="submit">Publish corrected version</button>') : ""}</li>`).join("") || "<li>None</li>"}</ul>` + F("doc", H("c", c.id) + `<label>Title<input name="title" maxlength="80" required></label><label>Text (synthetic only)<input name="body" maxlength="400"></label><button class="line" type="submit">Add document (in review)</button>`);
    h += `<h2>Work</h2>` + F("owner", H("c", c.id) + `<label>Owner<input name="owner" value="${esc(c.owner)}" maxlength="80"></label><label>Backup<input name="backup" value="${esc(c.backup)}" maxlength="80"></label><label>Due<input name="due" type="datetime-local"></label><button type="submit">Save owner and due time</button>`);
    h += F("access", H("c", c.id) + `<label>Hotel access<select name="state">${C.ACCESS.map((s) => `<option value="${s}"${s === c.access.state ? " selected" : ""}>${esc(stateLabel("access", s))}</option>`).join("")}</select></label><button class="line" type="submit">Set access</button>`);
    h += F("appt", H("c", c.id) + `<label>Appointment<select name="state">${C.APPT.map((s) => `<option${s === c.appt.state ? " selected" : ""}>${s}</option>`).join("")}</select></label><button class="line" type="submit">Set appointment</button>`);
    if (role !== "reception") h += F("propose", H("c", c.id) + `<label>Receiving facility (shown to this patient only)<input name="provider" maxlength="80"></label><label>Reason<input name="reason" maxlength="120"></label><label>Estimate (as given by the facility)<input name="estimate" maxlength="80"></label><label>Pending items (comma separated)<input name="pending" maxlength="160"></label><label>Response due<input name="due" type="datetime-local"></label><button class="line" type="submit">Propose referral to patient</button>`);
    if (!PROD && LOCAL) h += F("pay_sim", H("c", c.id) + `<label>Simulated payment USD (no Stripe)<input name="usd" inputmode="decimal" value="189"></label><label>Event id (repeat it to test duplicates)<input name="ref" value="pi_sim_1"></label><button class="line" type="submit">Record simulated payment</button>`);
    h += `<h2>Portal access</h2><ul>${perms.map((p) => `<li>${esc(p.role)}${p.role === "representative" ? (p.basisVerified ? " · verified" : " · NOT verified (no access)") : ""}${p.revoked ? " · revoked" : ""}${!p.revoked ? F("revoke", H("c", c.id) + H("p", p.id) + '<button class="line" type="submit">Revoke and end sessions</button>') : ""}${p.role === "representative" && !p.basisVerified && !p.revoked ? F("verify_rep", H("c", c.id) + H("p", p.id) + '<button class="line" type="submit">Representation verified</button>') : ""}</li>`).join("") || "<li>No one</li>"}</ul>`;
    h += F("invite", H("c", c.id) + `<label>Patient or representative email<input name="email" type="email" required maxlength="120"></label><label>Role<select name="role"><option value="holder">Patient (holder)</option><option value="representative">Representative (needs validation)</option></select></label><label>Language<select name="lang"><option>en</option><option>es</option></select></label><button class="line" type="submit">Create one-time invitation</button>`);
    h += `<h2>Case log</h2><ul>${c.log.slice(-10).map((l) => `<li>${esc(cab(l.at))} · ${esc(l.what)}${l.by ? " · " + esc(l.by) : ""}</li>`).join("") || "<li>-</li>"}</ul>`;
    return send(res, page("Case", h));
  }
  if (q.v === "shift") {
    const ids = await repo.kv.range("care:shifts", 10), shifts = [];
    for (const id of ids) { const s = await repo.getJ("care:shift:" + id); if (s) shifts.push(s); }
    let h = nav + `<h1>Shift handoff</h1>` + F("handoff", `<label>From (current owner)<input name="from" maxlength="80" required></label><label>To (next owner)<input name="to" maxlength="80" required></label><button type="submit">Start handoff</button>`);
    for (const s of shifts) h += `<h2>${esc(s.from)} → ${esc(s.to)} · ${s.pending.length ? `<span class="st bad">${s.pending.length} pending</span>` : '<span class="st ok">all accepted</span>'}</h2><ul>${s.pending.map((cid) => { const c = all.find((x) => x.id === cid); return `<li>${esc(c ? svcName(c.service) + " · " + C.todo(c) : cid)}${c && C.overdue(c) ? ' <span class="st bad">OVERDUE</span>' : ""}${F("accept", `<input type="hidden" name="sh" value="${esc(s.id)}"><input type="hidden" name="c" value="${esc(cid)}"><button class="line" type="submit">Accept</button>`)}</li>`; }).join("")}</ul>`;
    return send(res, page("Shift", h));
  }
  if (q.v === "b2b") {
    const list = await B2B.b2bList(store), qrs = [];
    for (const t of await repo.kv.range("qr:list", 50)) { const r = await repo.getJ("qr:" + C.h(t)); if (r) qrs.push({ t, ...r, n: +(await repo.kv.get("qr:n:" + C.h(t))) || 0 }); }
    let h = nav + `<h1>Partners (B2B)</h1><p class="note">Coverage, access and partnership are separate. Partners never see patients. No commissions. Nothing here sends a message.</p>`;
    h += list.map((t) => `<div class="q${t.owner ? "" : " late"}"><b>${esc(t.company)}</b><small>${esc(t.stage)} · owner ${esc(t.owner || "none")} · ${t.touches} form(s) · due ${esc(cab(t.dueAt))}</small>${F("b2b", `<input type="hidden" name="id" value="${esc(t.id)}"><select name="stage">${B2B.STAGES.map((s) => `<option${s === t.stage ? " selected" : ""}>${s}</option>`).join("")}</select><input name="owner" value="${esc(t.owner)}" placeholder="Owner"><button class="line" type="submit">Save</button>`)}</div>`).join("") || "<p>No partner requests.</p>";
    h += `<h2>Partner QR links</h2>` + (flag("PARTNER_QR") ? F("qr", `<label>Property<select name="place">${DIR.hotels.map((x) => `<option value="${esc(x.id)}">${esc(x.n)}</option>`).join("")}</select></label><label>Label (internal)<input name="label" maxlength="60"></label><button class="line" type="submit">Create QR link</button>`) : "<p class=\"note\">Flag PARTNER_QR is off.</p>");
    h += `<ul>${qrs.map((r) => `<li>${esc((DIR.hotels.find((x) => x.id === r.place) || {}).n || r.place)} · ${esc(r.label)} · ${r.n} scans · ${r.rev ? "revoked" : esc("/r/" + r.t)}${r.rev ? "" : F("qr_revoke", `<input type="hidden" name="t" value="${esc(r.t)}"><button class="line" type="submit">Revoke</button>`)}</li>`).join("")}</ul>`;
    return send(res, page("Partners", h));
  }
  if (q.v === "cap" && flag("CAPACITY")) {
    const e2 = CAP.engine(store), cfg = await e2.config(), date = /^\d{4}-\d{2}-\d{2}$/.test(q.date || "") ? q.date : new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mazatlan" }).format(new Date());
    const svcK = q.s && (cfg.services[q.s] || /^iv-/.test(q.s)) ? q.s : "home-doctor", zone = q.zone || "default", place = q.place === "clinic" ? "clinic" : "stay";
    const slots = await e2.availability(date, svcK, { zone, place, people: q.people });
    const bks = (await e2.day(date)).filter((x) => x.status === "confirmed" || x.exp > Date.now()), who = (id) => (cfg.staff.find((x) => x.id === id) || {}).label || id;
    let h = nav + `<h1>Capacity (development)</h1><p class="note">Not connected to public booking: guests still choose a preferred time that the team confirms. Durations, staff, hours and travel are admin settings.</p>`;
    h += `<form method="get" action="/api/care"><input type="hidden" name="m" value="console"><input type="hidden" name="v" value="cap"><label>Date<input name="date" type="date" value="${esc(date)}"></label><label>Service<select name="s">${["home-doctor", "clinic-consult", "video-consult", "nursing", "iv-hydration", "iv-nad", "iv-group"].map((k) => `<option${k === svcK ? " selected" : ""}>${k}</option>`).join("")}</select></label><label>Where<select name="place"><option value="stay">Hotel, villa or home</option><option value="clinic"${place === "clinic" ? " selected" : ""}>Clinic</option></select></label><label>Area (travel)<select name="zone">${Object.keys(cfg.travel).map((z) => `<option${z === zone ? " selected" : ""}>${esc(z)}</option>`).join("")}</select></label><label>People (group IV)<input name="people" inputmode="numeric" value="${esc(q.people || "6")}"></label><button class="line" type="submit">Show free times</button></form>`;
    h += `<h2>Free start times · ${esc(svcK)} · ${slots.length}</h2><p>${slots.map(esc).join(" · ") || "None"}</p>`;
    if (slots.length) h += F("cap_hold", `<input type="hidden" name="date" value="${esc(date)}"><input type="hidden" name="service" value="${esc(svcK)}"><input type="hidden" name="zone" value="${esc(zone)}"><input type="hidden" name="place" value="${esc(place)}"><input type="hidden" name="people" value="${esc(q.people || "6")}"><label>Time<select name="time">${slots.map((t) => `<option>${t}</option>`).join("")}</select></label><button type="submit">Hold for ${CAP.HOLD_MIN} minutes</button>`);
    h += `<h2>Bookings on ${esc(date)}</h2><ul>${bks.map((x) => `<li>${esc(x.time)} · ${esc(x.service)} · ${x.staff.map(who).map(esc).join(", ")}${x.room ? " · " + esc(x.room) : ""} · blocked ${CAP.fmt(x.a)}–${CAP.fmt(x.b)} · <b>${x.status === "hold" ? "hold until " + esc(cab(new Date(x.exp).toISOString())) : "confirmed"}</b>${F("cap_set", `<input type="hidden" name="date" value="${esc(date)}"><input type="hidden" name="id" value="${esc(x.id)}">${x.status === "hold" ? '<button class="line" name="op" value="confirm" type="submit">Confirm</button>' : ""}<button class="line" name="op" value="release" type="submit">Release</button>`)}</li>`).join("") || "<li>None</li>"}</ul>`;
    h += role === "admin" ? `<h2>Settings (admin)</h2>` + F("cap_cfg", `<label>Staff, hours, rooms, durations and travel (JSON)<textarea name="cfg" rows="18" style="width:100%;font:13px monospace">${esc(JSON.stringify({ step: cfg.step, staff: cfg.staff, hours: cfg.hours, rooms: cfg.rooms, services: cfg.services, travel: cfg.travel }, null, 1))}</textarea></label><button type="submit">Save settings</button>`) : `<p class="note">Only an administrator changes staff, hours and durations.</p>`;
    return send(res, page("Capacity", h));
  }
  if (q.v === "dash") { if (!["director", "admin", "coordination", "finance"].includes(role)) return send(res, page("Dashboard", nav + "<p>Not allowed for your role.</p>", 403)); return send(res, page("Dashboard", nav + dashboard(all, await B2B.b2bList(store)) + await channels(store))); }
  if (q.v === "audit") { if (!["director", "admin", "coordination"].includes(role)) return send(res, page("Audit", nav + "<p>Not allowed for your role.</p>", 403)); return send(res, page("Audit", nav + `<h1>Audit (append-only)</h1><ul>${(await repo.auditLog(80)).map((a) => `<li>${esc(cab(a.t))} · ${esc(a.actor)} · ${esc(a.action)} · ${esc(a.res)} · ${esc(a.result)}</li>`).join("")}</ul>`)); }
  // board
  let h = nav + `<h1>Care board</h1>`;
  if (!PROD && LOCAL) h += F("seed", `<button class="line" type="submit">Load synthetic demo cases</button>`) ;
  for (const [col, label] of C.COLUMNS) {
    const cs = all.filter((c) => C.column(c) === col).sort((a, b) => (a.dueAt || "9").localeCompare(b.dueAt || "9"));
    h += `<h2>${esc(label)} · ${cs.length}</h2>` + cs.map((c) => `<a class="q${C.overdue(c) || !c.owner ? " late" : ""}" href="/api/care?m=console&c=${c.id}"><b>${esc(svcName(c.service))} · ${esc(c.place || c.zone || "clinic")}</b><small>${esc(C.todo(c))} · owner ${esc(c.owner || "none")}${c.dueAt ? " · due " + esc(cab(c.dueAt)) : ""}${C.overdue(c) ? " · OVERDUE" : ""}</small></a>`).join("");
  }
  return send(res, page("Care board", h));
}
async function outbox(repo, c, kind) { await repo.kv.push("care:outbox", JSON.stringify({ at: new Date().toISOString(), case: c.id, kind, state: "draft_not_sent" }), 500); }

function dashboard(all, b2b) {
  const n = (f) => all.filter(f).length, sum = (f) => all.reduce((a, c) => a + f(c), 0);
  const rows = [
    ["Open cases", n((c) => !["completed", "cancelled"].includes(c.appt.state))], ["Without owner", n((c) => !c.owner)], ["Overdue", n((c) => C.overdue(c))],
    ["Waiting for hotel access", n((c) => ["needs_confirmation", "unknown"].includes(c.access.state))], ["Access denied", n((c) => c.access.state === "denied")],
    ["Referrals proposed / pending hospital / accepted", `${n((c) => c.hospital.state === "proposed")} / ${n((c) => c.hospital.state === "pending_acceptance")} / ${n((c) => c.hospital.state === "accepted")}`],
    ["Patient chose another facility", n((c) => c.hospital.state === "patient_chose_other")],
    ["Insurance pending / authorized / denied", `${n((c) => ["requested", "info_needed", "pending"].includes(c.insurance.state))} / ${n((c) => /^authorized/.test(c.insurance.state))} / ${n((c) => c.insurance.state === "denied")}`],
    ["Collected (cases)", usd(sum((c) => c.money.paidC))], ["Refunds", usd(sum((c) => c.money.refundedC))],
    ["Partner requests (new / active)", `${b2b.filter((t) => t.stage === "new").length} / ${b2b.filter((t) => t.stage === "active").length}`],
  ];
  return `<h1>Executive dashboard</h1><p class="note">Aggregates only: no names, folios or clinical data. Booking and payment KPIs from Stripe stay in the daily summary email. Prototype data is synthetic.</p><dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`;
}

// weekly panel by channel from the first-party register (same source as the daily summary). Ad spend is not read
// from any ad platform here: CAC and margin say N/D until spend and direct costs are provided internally.
async function channels(store, now = Date.now()) {
  const refs = [...new Set([...(await store.kv.range("idx:requests", 1000)), ...(await store.kv.range("idx:payments", 1000))])];
  const recs = [];
  for (const ref of refs) { const rec = await loadRecord(store, ref).catch(() => null); if (!rec) continue; let name = ""; try { name = (rec.sealed && unseal(store, rec.sealed) || {}).name || ""; } catch (e) {} recs.push({ rec, name }); }
  const pct = (a, p) => { if (!a.length) return "N/D"; const x = [...a].sort((m, n) => m - n)[Math.min(a.length - 1, Math.floor(p * a.length))]; return x < 3600e3 ? Math.round(x / 60e3) + " min" : (x / 3600e3).toFixed(1) + " h"; };
  let h = "<h2>Weekly panel by channel</h2><p class=\"note\">Service date and payment date are counted apart; tips are excluded; test folios are excluded. Spend, CAC and margin are N/D: no ad-platform data is read here.</p>";
  const F = funnel(recs, now, 4), cell = (v) => `<td>${v}</td>`;
  h += `<h2>Funnel by week and channel (last 4 weeks)</h2><p class="note">One folio = one row entry, counted once at the furthest state reached. Visits, booking start, summary and contact clicks (call/WhatsApp) are N/D here: they are not stored on the server and are never estimated. Walk-in patients without a folio are not counted. Quotes and insurance checks are listed apart and are never sales. USD service money only; tips excluded.</p><table><tr><th>Week</th><th>Channel</th><th>Visits</th><th>Booking start</th><th>Summary</th><th>Payment attempt</th><th>Paid (Stripe-confirmed)</th><th>Appointment confirmed</th><th>Service done</th><th>Requests (no payment)</th><th>Quotes</th><th>Insurance checks</th><th>Paid / attempt</th></tr>${F.map((r) => "<tr>" + [esc(r.week), esc(r.channel), "N/D", "N/D", "N/D", r.attempt, r.paid + " · " + usd(r.paidC), r.confirmed, r.done, r.request, r.quote, r.insurance, ratio(r.paid, r.attempt)].map(cell).join("") + "</tr>").join("") || '<tr><td colspan="13">No folios in these weeks</td></tr>'}</table>`;
  for (const days of [7, 28]) {
    const k = kpis(recs, now, days), src = [...new Set([...Object.keys(k.bySource), ...Object.keys(k.paidBySource)])].sort();
    h += `<h2>Last ${days} days</h2><dl><dt>Requests</dt><dd>${k.requests}</dd><dt>Paid (Stripe-confirmed)</dt><dd>${k.paid} · ${usd(k.collectedC)}</dd><dt>Refunds</dt><dd>${k.refunds} · ${usd(k.refundedC)}</dd><dt>Net collected</dt><dd>${usd(k.collectedC - k.refundedC)}</dd><dt>Completed / cancelled / no-show</dt><dd>${k.attention.completed || 0} / ${k.attention.cancelled || 0} / ${k.attention.no_show || 0}</dd><dt>First response p50 / p90</dt><dd>${pct(k.responseMs, 0.5)} / ${pct(k.responseMs, 0.9)}</dd><dt>No response logged</dt><dd>${k.unattended}</dd><dt>Spend · CAC · margin</dt><dd>N/D</dd></dl>`;
    h += `<ul>${src.map((x) => `<li>${esc(x)}: ${k.bySource[x] || 0} request${(k.bySource[x] || 0) === 1 ? "" : "s"} · ${k.paidBySource[x] || 0} paid</li>`).join("") || "<li>No requests</li>"}</ul>`;
  }
  return h;
}

async function seed(repo, email) {
  if ((await repo.cases()).some((c) => /^CWC-SYN-/.test(c.folio))) return; // once
  const mk = async (o, name) => { const p = { id: C.rid("pat"), name, synthetic: true }; await repo.savePatient(p); const c = C.newCase({ ...o, patientId: p.id }); await repo.saveCase(c); return c; };
  const a = await mk({ service: "home-doctor", mobile: true, place: "Pueblo Bonito Rosé", folio: "CWC-SYN-1", at: new Date(Date.now() + 3 * 3600e3).toISOString(), dueAt: new Date(Date.now() - 600e3).toISOString() }, "SYNTHETIC Alex Demo");
  const b = await mk({ service: "iv-hydration", mobile: true, place: "RIU Santa Fe", folio: "CWC-SYN-2" }, "SYNTHETIC Blair Demo"); b.owner = S.shortName(email); C.recordPayment(b, { ref: "pi_syn_2", cents: 15900 }); await repo.saveCase(b);
  const c = await mk({ service: "clinic-consult", folio: "CWC-SYN-3" }, "SYNTHETIC Casey Demo"); c.owner = S.shortName(email); c.appt.state = "completed"; c.insurance = { state: "authorized_partial", scope: { provider: "clinic" }, authorizedC: 5000 }; C.proposeHospital(c, { provider: "Synthetic Hospital", reason: "Specialist assessment", pending: ["Insurer approval for the hospital"], responseDueAt: new Date(Date.now() - 60e3).toISOString() }, "seed"); await repo.saveCase(c);
  void a;
}

// ---------------- partner QR + Clara answer ----------------
async function qr(req, res, repo) {
  res.setHeader("Cache-Control", "no-store"); res.setHeader("Referrer-Policy", "no-referrer"); res.setHeader("X-Robots-Tag", "noindex");
  const t = String(query(req).t || "");
  let to = "/home-doctor/";
  if (flag("PARTNER_QR") && repo && /^[\w-]{8,40}$/.test(t)) {
    const r = await repo.getJ("qr:" + C.h(t));
    if (r && !r.rev && DIR.hotels.some((x) => x.id === r.place)) { to = "/home-doctor/#stay=" + r.place; await repo.kv.incr("qr:n:" + C.h(t), 400 * 86400); }
  }
  res.setHeader("Location", to); return res.status(302).end(); // invalid or revoked: the generic page, no attribution
}
function answer(req, res) {
  res.setHeader("Cache-Control", "no-store"); res.setHeader("X-Robots-Tag", "noindex");
  const es = query(req).lang === "es", name = String(process.env.CARE_HOSPITAL_NAME || "").slice(0, 80);
  const generic = T(es, "When hospital care is needed, our Care Coordination team works with licensed hospitals and specialists in Los Cabos. Before you agree, we tell you which facility, why, who bills and what is pending; you choose. In an emergency call 911 first.", "Cuando se necesita atención hospitalaria, nuestro equipo de Coordinación médica trabaja con hospitales y especialistas con licencia en Los Cabos. Antes de que aceptes te decimos qué centro, por qué, quién factura y qué queda pendiente; tú eliges. En una emergencia llama primero al 911.");
  const named = name && flag("CARE_ANSWER") ? T(es, `We coordinate directly with ${name} when a patient needs hospital care. The hospital bills its own services, and you can choose another facility. In an emergency call 911 first.`, `Coordinamos directamente con ${name} cuando un paciente necesita atención hospitalaria. El hospital factura sus propios servicios y puedes elegir otro centro. En una emergencia llama primero al 911.`) : "";
  return res.status(200).json({ ok: true, text: named || generic, named: !!named });
}

async function handler(req, res) {
  const m = String(query(req).m || "");
  const store = getStore(), repo = store ? C.repo(store) : null;
  if (m === "answer") return answer(req, res);
  if (m === "r") return qr(req, res, repo);
  if (m === "portal") { if (!flag("PORTAL")) return send(res, page("My Cabo Clinic", "<h1>My Cabo Clinic</h1><p>Coming soon.</p>", 404)); return portal(req, res, store, repo); }
  DEMO_LINK = "";
  if (m === "console" && query(req).demo && !PROD && flag("CONSOLE")) { const roleD = C.ROLES[query(req).role] ? query(req).role : "coordination"; const st = demoStore(), rp = C.repo(st); await demoSeed(st, rp); DEMO_LINK = "&amp;demo=1&amp;role=" + roleD; try { return await consoleView(req, res, st, rp, { sess: { email: "demo@example.test", csrf: "demo" }, role: roleD }); } finally { DEMO_LINK = ""; } }
  if (m === "console") { if (!flag("CONSOLE")) return send(res, page("Care console", "<p>Not available.</p>", 404)); if (!store) return send(res, page("Care console", "<p>Register not configured.</p>", 503)); return consoleView(req, res, store, repo); }
  return send(res, page("Not found", "<p>Not found.</p>", 404));
}
module.exports = handler;
module.exports.demoCase = demoCase;
module.exports.roleOf = roleOf;
