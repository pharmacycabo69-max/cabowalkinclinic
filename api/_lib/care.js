// V2 (owner, 2026-12-15) — My Cabo Clinic and the care console: one case model with INDEPENDENT states.
// A successful payment never confirms the appointment; receiving a request never confirms a hospital; an insurer that
// authorizes the hospital does not authorize the clinic. Every record carries org "cwc" (brand isolation) and a random id;
// nobody gets access by knowing a folio. Clinical content stays in the clinical record: the portal only shows documents a
// professional released. Prototype on synthetic data: flags PORTAL / CONSOLE are off in production (api/_lib/flags.js).
const crypto = require("crypto");
const { seal, unseal } = require("./store");

const ORG = "cwc";
const KEEP = 400 * 86400; // prototype retention for care data; the real retention policy needs medical/legal review
const rid = (p) => p + "_" + crypto.randomBytes(9).toString("base64url");
const h = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
const now = () => new Date().toISOString();

// ---------- states (each one moves on its own) ----------
const APPT = ["requested", "confirmed", "in_service", "completed", "cancelled", "waiting_provider"];
const ACCESS = ["not_needed", "unknown", "needs_confirmation", "allowed", "denied", "expired"];
const HOSP = ["none", "proposed", "pending_acceptance", "accepted", "declined", "patient_chose_other", "closed"];
const INS = ["none", "requested", "info_needed", "pending", "authorized_full", "authorized_partial", "denied", "expired", "claimed", "settled"];
const DOC = ["pending", "in_review", "released", "superseded", "revoked"];
const COLUMNS = [ // internal console board, ordered by next action and due time
  ["unowned", "No owner"], ["access", "Waiting for access"], ["to_confirm", "To confirm"], ["authorized", "Authorized"],
  ["in_service", "In service"], ["results", "Pending results"], ["closing", "Closing"],
];
const ROLES = { doctor: ["case", "docs_release"], reception: ["case_logistics"], coordination: ["case_logistics", "handoff"], finance: ["money"], insurance: ["insurance"], director: ["aggregates"], admin: [] };

function newCase(o) {
  return {
    id: rid("case"), org: ORG, folio: o.folio || "", service: o.service || "", createdAt: now(), updatedAt: now(),
    patientId: o.patientId, zone: o.zone || "", place: o.place || "", // place = property name only, never the room
    appt: { state: "requested", at: o.at || "", tz: "America/Mazatlan" },
    access: { state: o.mobile ? "needs_confirmation" : "not_needed" },
    hospital: { state: "none" },
    insurance: { state: "none" },
    money: { currency: "USD", paidC: 0, refundedC: 0, refunds: [], payments: [] },
    owner: "", backup: "", nextAction: "Assign an owner", dueAt: o.dueAt || "", docs: [], log: [],
  };
}

// one line for the patient: the dominant next step, only from facts
function nextStep(c) {
  if (c.appt.state === "cancelled") return { key: "cancelled", en: "This visit was cancelled.", es: "Esta visita se canceló." };
  if (c.hospital.state === "proposed" || c.hospital.state === "pending_acceptance") return { key: "hospital", en: "Your coordinator will confirm the next step with you. The hospital sets its own fees.", es: "Tu coordinador confirmará contigo el siguiente paso. El hospital fija sus propias tarifas." };
  if (c.access.state === "needs_confirmation" || c.access.state === "unknown") return { key: "access", en: "Next step · We’re confirming access with your hotel", es: "Siguiente paso · Estamos confirmando el acceso con tu hotel" };
  if (c.access.state === "denied") return { key: "denied", en: "Your hotel did not allow the visit. We’ll offer you the clinic or a video visit, and refund what was not provided.", es: "Tu hotel no permitió la visita. Te ofrecemos la clínica o una videoconsulta y reembolsamos lo no prestado." };
  if (c.appt.state === "requested" || c.appt.state === "waiting_provider") return { key: "requested", en: "Request received. We’ll confirm your preferred time.", es: "Solicitud recibida. Confirmaremos el horario que prefieres." };
  if (c.appt.state === "confirmed") return { key: "confirmed", en: "Visit confirmed", es: "Visita confirmada" };
  if (c.docs.some((d) => d.status === "released")) return { key: "docs", en: "Your documents are ready", es: "Tus documentos están listos" };
  return { key: "done", en: "Visit completed", es: "Visita completada" };
}

// a payment is money, not an appointment (T03)
function recordPayment(c, p) {
  if (c.money.payments.some((x) => x.ref === p.ref)) return { dup: true }; // duplicate event: one entry only (T05)
  c.money.payments.push({ ref: p.ref, cents: p.cents, at: p.at || now() });
  c.money.paidC += p.cents;
  c.updatedAt = now();
  return { dup: false };
}

// the hotel refuses access (T04): alternatives offered, one refund of what was not provided, never a second booking
function accessDenied(c, by) {
  c.access = { state: "denied", at: now(), by };
  c.appt.state = "cancelled";
  const notProvided = c.money.paidC - c.money.refundedC;
  if (notProvided > 0 && !c.money.refunds.some((r) => r.reason === "access_denied")) {
    c.money.refunds.push({ reason: "access_denied", cents: notProvided, state: "to_process", at: now() });
    c.money.refundedC += notProvided;
  }
  c.alternatives = ["clinic-consult", "video-consult"]; // offered, never booked automatically
  c.nextAction = "Offer clinic or video; process the refund in Stripe"; c.owner = c.owner || by;
  return c;
}

// insurance (T12-T14, T44): scope is per provider; the clinic never inherits a hospital authorization
function clinicCovered(c) {
  const i = c.insurance;
  if (!["authorized_full", "authorized_partial"].includes(i.state)) return { covered: false, insurerC: 0 };
  if (!i.scope || i.scope.provider !== "clinic") return { covered: false, insurerC: 0 };
  return { covered: true, insurerC: i.authorizedC || 0 };
}
function patientShare(c, serviceC) {
  const { insurerC } = clinicCovered(c);
  const owed = Math.max(0, serviceC - insurerC);
  return { serviceC, insurerC, patientC: owed, alreadyPaidC: c.money.paidC - c.money.refundedC, dueC: Math.max(0, owed - (c.money.paidC - c.money.refundedC)) };
}
function insuranceLabel(c, lang) {
  const s = c.insurance.state, es = lang === "es";
  if (s === "none") return es ? "Sin seguro en este caso" : "No insurance on this case";
  if (["requested", "info_needed", "pending"].includes(s)) return es ? "Verificación pendiente. No hay pago directo confirmado." : "Verification pending. No direct billing is confirmed.";
  if (s === "authorized_partial") return es ? "Autorización parcial verificada" : "Partial authorization verified";
  if (s === "authorized_full") return es ? "Autorización verificada" : "Authorization verified";
  if (s === "denied") return es ? "No autorizado por la aseguradora" : "Not authorized by the insurer";
  return s;
}

// hospital handoff (T15, T35, T36): the patient sees the proposal before agreeing and chooses
function proposeHospital(c, p, by) {
  c.hospital = { state: "proposed", provider: p.provider, reason: p.reason, billing: "Billed by the hospital", estimate: p.estimate || "", coverage: p.coverage || "pending", pending: p.pending || [], proposedBy: by, at: now(), responseDueAt: p.responseDueAt || "" };
  c.nextAction = "Patient decides on the proposal"; return c;
}
function patientChoice(c, choice, other) {
  if (!["proposed"].includes(c.hospital.state)) return c;
  if (choice === "accept") { c.hospital.state = "pending_acceptance"; c.hospital.choice = "accepted proposal"; c.nextAction = "Send to the receiving hospital and wait for acceptance"; }
  else { c.hospital.state = "patient_chose_other"; c.hospital.choice = "other facility"; c.hospital.other = String(other || "").slice(0, 80); c.nextAction = "Help with the facility the patient chose"; }
  c.hospital.choiceAt = now(); return c;
}
function hospitalOverdue(c, at = Date.now()) {
  return c.hospital.state === "pending_acceptance" && c.hospital.responseDueAt && Date.parse(c.hospital.responseDueAt) < at;
}
function escalate(c, at = Date.now()) {
  if (!hospitalOverdue(c, at) || c.hospital.escalatedAt) return null; // once
  const to = c.backup || "medical-director";
  c.hospital.escalatedAt = now(); c.log.push({ at: now(), what: "escalated", to }); c.nextAction = "No answer from the hospital: backup and medical director notified";
  return { to, keepOwner: c.owner };
}

// documents: only released versions reach the patient; a correction supersedes and revokes the old one (history kept)
function addDoc(c, d) { const doc = { id: rid("doc"), kind: d.kind, title: d.title, version: 1, status: "in_review", body: d.body, at: now() }; c.docs.push(doc); return doc; }
function releaseDoc(c, id, by) { const d = c.docs.find((x) => x.id === id); if (!d || d.status !== "in_review") return null; d.status = "released"; d.releasedBy = by; d.releasedAt = now(); return d; }
function correctDoc(c, id, body, by) {
  const old = c.docs.find((x) => x.id === id); if (!old || old.status !== "released") return null;
  old.status = "superseded"; old.revokedAt = now();
  const n = { id: rid("doc"), kind: old.kind, title: old.title, version: old.version + 1, status: "released", body, supersedes: old.id, releasedBy: by, releasedAt: now(), at: now() };
  c.docs.push(n); return n;
}
const visibleDocs = (c) => c.docs.filter((d) => d.status === "released");

// the team's next action, derived from the states (never a stale free-text field)
function todo(c) {
  if (!c.owner) return "Assign an owner";
  if (c.followup && !c.followup.doneAt) return "Patient asked for follow-up: call back";
  if (c.hospital.state === "pending_acceptance" && c.hospital.escalatedAt) return "No answer from the hospital: backup and medical director notified";
  if (c.hospital.state === "proposed") return "Patient decides on the referral proposal";
  if (c.hospital.state === "pending_acceptance") return "Wait for the receiving hospital to accept";
  if (c.hospital.state === "patient_chose_other") return "Help with the facility the patient chose";
  if (c.access.state === "denied") return "Offer clinic or video; process the refund in Stripe";
  if (c.access.state === "needs_confirmation" || c.access.state === "unknown") return "Confirm access with the property";
  if (c.appt.state === "requested" || c.appt.state === "waiting_provider") return "Confirm the time with the patient";
  if (c.appt.state === "confirmed") return "Visit confirmed: prepare the team";
  if (c.docs.some((d) => d.status === "in_review")) return "Doctor reviews and releases documents";
  return "Close the case";
}
// board column for the console
function column(c) {
  if (!c.owner) return "unowned";
  if (["proposed", "pending_acceptance"].includes(c.hospital.state)) return "to_confirm";
  if (c.access.state === "needs_confirmation" || c.access.state === "unknown") return "access";
  if (c.appt.state === "requested" || c.appt.state === "waiting_provider") return "to_confirm";
  if (c.appt.state === "confirmed") return "authorized";
  if (c.appt.state === "in_service") return "in_service";
  if (c.docs.some((d) => d.status === "in_review")) return "results";
  return "closing";
}
const overdue = (c, at = Date.now()) => !!c.dueAt && Date.parse(c.dueAt) < at && !["completed", "cancelled"].includes(c.appt.state);

// shift handoff (T46): the next owner must accept every open case before the handoff closes
function startHandoff(cases, from, to) { return { id: rid("shift"), from, to, at: now(), pending: cases.filter((c) => c.owner === from && !["completed", "cancelled"].includes(c.appt.state)).map((c) => c.id), accepted: [] }; }
function acceptHandoff(sh, caseId, cases) {
  if (!sh.pending.includes(caseId)) return sh;
  sh.pending = sh.pending.filter((x) => x !== caseId); sh.accepted.push(caseId);
  const c = cases.find((x) => x.id === caseId); if (c) { c.owner = sh.to; c.log.push({ at: now(), what: "handoff accepted", by: sh.to }); }
  return sh;
}

// permissions (T17-T21): default deny. A holder sees their own released records; a representative needs a verified basis.
function canSee(identity, patientId, perms, at = Date.now()) {
  return perms.some((p) => p.identityId === identity.id && p.patientId === patientId && !p.revoked && (!p.exp || Date.parse(p.exp) > at) &&
    (p.role === "holder" || (p.role === "representative" && p.basisVerified === true)));
}

// ---------- storage (Upstash or local memory). Patient names are sealed; no clinical text outside released docs ----------
function repo(store) {
  const kv = store.kv;
  const getJ = async (k) => { const v = await kv.get(k); return v ? (typeof v === "string" ? JSON.parse(v) : v) : null; };
  const putJ = (k, v) => kv.set(k, JSON.stringify(v), KEEP);
  return {
    async saveCase(c) { c.updatedAt = now(); await putJ("care:case:" + c.id, c); const ids = (await getJ("care:cases")) || []; if (!ids.includes(c.id)) { ids.unshift(c.id); await putJ("care:cases", ids.slice(0, 500)); } },
    async getCase(id) { return /^case_[\w-]{12}$/.test(id) ? getJ("care:case:" + id) : null; },
    async cases() { const ids = (await getJ("care:cases")) || []; return (await Promise.all(ids.map((i) => getJ("care:case:" + i)))).filter(Boolean); },
    async savePatient(p) { await putJ("care:pat:" + p.id, { id: p.id, org: ORG, nameS: seal(store, { name: p.name }), minor: !!p.minor, synthetic: !!p.synthetic }); },
    async patient(id) { const p = await getJ("care:pat:" + id); if (!p) return null; let name = ""; try { name = unseal(store, p.nameS).name; } catch (e) {} return { ...p, name }; },
    async perms() { return (await getJ("care:perms")) || []; },
    async savePerms(a) { await putJ("care:perms", a); },
    async identity(id) { return getJ("care:id:" + id); },
    async identityByEmail(email) { const id = await kv.get("care:idx:" + h(String(email).toLowerCase())); return id ? getJ("care:id:" + id) : null; },
    async saveIdentity(i) { await putJ("care:id:" + i.id, i); if (i.emailH) await kv.set("care:idx:" + i.emailH, i.id, KEEP); },
    async audit(e) { await kv.push("care:audit", JSON.stringify({ t: now(), actor: e.actor, action: e.action, res: e.res, result: e.result }), 5000); },
    async auditLog(n = 50) { return (await kv.range("care:audit", n)).map((x) => (typeof x === "string" ? JSON.parse(x) : x)); },
    getJ, putJ, kv,
  };
}

module.exports = {
  ORG, APPT, ACCESS, HOSP, INS, DOC, COLUMNS, ROLES, rid, h, newCase, nextStep, recordPayment, accessDenied, clinicCovered, patientShare,
  insuranceLabel, proposeHospital, patientChoice, hospitalOverdue, escalate, addDoc, releaseDoc, correctDoc, visibleDocs, column, overdue,
  startHandoff, acceptHandoff, todo, canSee, repo,
};
