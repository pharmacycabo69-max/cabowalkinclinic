// Quote-to-pay (owner prompt 2026-12-29): the team writes a versioned quote for a folio (lab, X-ray, nursing...),
// an authorized member approves it, the patient opens a private signed link, accepts and pays ONLY the clinic's own
// items. Third-party items are shown apart and never charged here. Off unless env QUOTES=on; creating a Stripe link
// also needs QUOTE_PAY=on (otherwise the patient can accept and the team collects by another authorized method).
//
// Storage (never rewrites the booking record):
//   q:<ref>       quote versions, written only by staff actions
//   qlink:<ref>   the one payable Stripe link (version, amount, session, expiry)
//   qpaid:<ref>   list of verified payments (written only by the signed Stripe webhook)
//   qask:<ref>    list of patient actions (accepted / asked to clarify), max 20
//   qrl:<ref>     patient actions per day (rate limit)
// The link token is bound to folio + version + expiry and signed with the register key: a folio alone opens nothing,
// a new version or expiry kills older links.
const crypto = require("crypto");
const CATALOG = require("../_catalog.json");
const { loadRecord, nowIso } = require("./store");

const on = () => process.env.QUOTES === "on";
const payOn = () => process.env.QUOTE_PAY === "on";
const FOLIO = /^CWC-[2-9A-Z]{4}-[2-9A-Z]{4}$/;
const MAX_LINES = 12;
const MAX_UNIT_C = 500000; // 5,000 USD per line: anything above is a typo or needs another process
const MAX_DAYS = 14;
const LINK_DAYS = 7;
const TTL = 120 * 86400;
const NEVER = new Set(["video-consult", "insurance-check", "iv-group", "partner"]);

// Services a quote may be charged for. Default lab, X-ray, nursing; env QUOTE_PAY_SERVICES can widen or narrow it.
// Video (telemedicine, prohibited for Mexican Stripe accounts), insurance checks, group IV (own deposit flow),
// partner leads and test services are never eligible, whatever the env says.
function eligible(service) {
  const s = Object.prototype.hasOwnProperty.call(CATALOG.services, service) ? CATALOG.services[service] : null;
  if (!s || NEVER.has(service) || /^test/.test(service) || s.group === "test") return false;
  if (!["quote", "deposit"].includes(s.payment)) return false;
  const list = String(process.env.QUOTE_PAY_SERVICES || "lab,xray,nursing").split(",").map((x) => x.trim()).filter(Boolean);
  return list.includes(service);
}

function approvers() {
  return String(process.env.QUOTE_APPROVERS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
}
// Without QUOTE_APPROVERS any signed-in team member may approve, but never the version they wrote themselves.
function canApprove(email, version) {
  const e = String(email || "").toLowerCase();
  const list = approvers();
  if (list.length) return list.includes(e);
  return !!e && e !== String(version.createdBy || "").toLowerCase();
}

const cabToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mazatlan" }).format(new Date());
function addDays(day, n) { const d = new Date(day + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

// Lines come from the staff form: d1..d12 description, k1.. own|ext, q1.. quantity, u1.. unit USD
function parseLines(b) {
  const lines = [];
  for (let i = 1; i <= MAX_LINES; i++) {
    const d = String(b["d" + i] || "").replace(/\s+/g, " ").trim().slice(0, 80);
    const uRaw = String(b["u" + i] || "").replace(/[^0-9.]/g, "");
    if (!d && !uRaw) continue;
    const q = Math.max(1, Math.min(20, parseInt(b["q" + i], 10) || 1));
    const u = Math.round(Number(uRaw) * 100);
    const k = b["k" + i] === "ext" ? "ext" : "own";
    if (!d) return { error: `Line ${i}: description missing` };
    if (!Number.isFinite(u) || u < 0 || u > MAX_UNIT_C) return { error: `Line ${i}: price must be between 0 and 5,000 USD` };
    lines.push({ d, k, q, u });
  }
  if (!lines.length) return { error: "Add at least one line" };
  if (!lines.some((l) => l.k === "own" && l.u > 0)) return { error: "Add at least one priced clinic item" };
  return { lines };
}
const totals = (lines) => ({
  ownC: lines.filter((l) => l.k === "own").reduce((a, l) => a + l.q * l.u, 0),
  extC: lines.filter((l) => l.k === "ext").reduce((a, l) => a + l.q * l.u, 0),
});

async function load(store, ref) {
  const raw = await store.kv.get("q:" + ref).catch(() => null);
  try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}
async function save(store, q) { await store.kv.set("q:" + q.ref, JSON.stringify(q), TTL); }
const current = (q) => (q && q.versions.length ? q.versions[q.versions.length - 1] : null);

async function paidList(store, ref) {
  const xs = await store.kv.range("qpaid:" + ref, 20).catch(() => []);
  return xs.map((x) => { try { return JSON.parse(x); } catch { return null; } }).filter(Boolean);
}
async function link(store, ref) {
  const raw = await store.kv.get("qlink:" + ref).catch(() => null);
  try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}
async function asks(store, ref) {
  const xs = await store.kv.range("qask:" + ref, 20).catch(() => []);
  return xs.map((x) => { try { return JSON.parse(x); } catch { return null; } }).filter(Boolean);
}

// Money already received for this folio: the booking payment (if not refunded) plus quote payments. A quote that
// includes the consultation never charges it twice: the balance is own items minus what was already paid.
async function money(store, ref, version) {
  const rec = await loadRecord(store, ref).catch(() => null);
  const bookingC = rec && rec.pay && rec.status !== "refunded" ? Math.max(0, rec.pay.cents || 0) : 0;
  const paid = await paidList(store, ref);
  const quoteC = paid.reduce((a, p) => a + (p.cents || 0), 0);
  const ownC = version ? version.ownC : 0;
  return { bookingC, quoteC, creditC: bookingC + quoteC, balanceC: Math.max(0, ownC - bookingC - quoteC), paid, rec };
}

async function createVersion(store, rec, lines, validDays, by) {
  const ref = rec.ref;
  const q = (await load(store, ref)) || { ref, service: rec.service, versions: [], createdAt: nowIso() };
  const prev = current(q);
  if (prev && prev.status !== "superseded" && prev.status !== "cancelled") prev.status = "superseded";
  const t = totals(lines);
  const v = { v: (prev ? prev.v : 0) + 1, lines, ...t, validUntil: addDays(cabToday(), Math.max(1, Math.min(MAX_DAYS, validDays || 7))), status: "draft", createdBy: by, createdAt: nowIso() };
  q.versions.push(v);
  q.versions = q.versions.slice(-10);
  q.log = (q.log || []).concat({ at: nowIso(), by, action: `v${v.v} drafted` }).slice(-40);
  await save(store, q);
  return q;
}

async function setVersionStatus(store, ref, vnum, status, by, extra) {
  const q = await load(store, ref);
  const v = current(q);
  if (!v || v.v !== vnum) return null;
  v.status = status;
  Object.assign(v, extra || {});
  q.log = (q.log || []).concat({ at: nowIso(), by, action: `v${v.v} ${status}` }).slice(-40);
  await save(store, q);
  return q;
}

// Patient link token: ref.v.exp.sig (sig = HMAC with the register key)
function token(store, ref, v, exp) {
  const sig = crypto.createHmac("sha256", store.key).update(`qt|${ref}|${v}|${exp}`).digest("base64url").slice(0, 32);
  return `${ref}.${v}.${exp}.${sig}`;
}
function linkExp(version) {
  const end = Math.floor(new Date(version.validUntil + "T23:59:59-07:00").getTime() / 1000);
  return Math.min(end, Math.floor(Date.now() / 1000) + LINK_DAYS * 86400);
}
function readToken(store, t) {
  const m = String(t || "").match(/^(CWC-[2-9A-Z]{4}-[2-9A-Z]{4})\.(\d{1,3})\.(\d{10})\.([\w-]{32})$/);
  if (!m) return null;
  const [, ref, v, exp, sig] = m;
  const want = Buffer.from(token(store, ref, +v, +exp).split(".").pop());
  const got = Buffer.from(sig);
  if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return null;
  return { ref, v: +v, exp: +exp, expired: +exp < Date.now() / 1000 };
}

async function addAsk(store, ref, kind, v) {
  const n = await store.kv.incr(`qrl:${ref}:${cabToday()}`, 86400);
  if (n > 6) return false;
  await store.kv.push("qask:" + ref, JSON.stringify({ at: nowIso(), kind, v }), 20);
  return true;
}

// Webhook side: record a verified Stripe payment for a quote (signed event, metadata.option === "quote").
// Returns { dup, mismatch, expectedC } so the webhook can alert the team. Never charges, refunds or messages anyone.
async function recordPaid(store, session) {
  const m = session.metadata || {};
  const ref = m.folio || session.client_reference_id || "";
  const v = parseInt(m.quote_v, 10) || 0;
  const cents = session.amount_total || 0;
  const paid = await paidList(store, ref);
  if (paid.some((p) => p.sessionId === session.id)) return { ref, v, cents, already: true };
  const sameVersion = paid.filter((p) => p.v === v);
  const l = await link(store, ref);
  const expectedC = l && l.sessionId === session.id ? l.amountC : null;
  await store.kv.push("qpaid:" + ref, JSON.stringify({ v, sessionId: session.id, paymentIntent: session.payment_intent || "", cents, currency: session.currency || "usd", at: nowIso() }), 20);
  if (session.payment_intent) await store.kv.set(`pi:${session.payment_intent}`, ref, 400 * 86400).catch(() => {});
  await store.kv.push("idx:payments", ref, 1000).catch(() => {});
  return { ref, v, cents, dup: sameVersion.length > 0, mismatch: expectedC != null && expectedC !== cents, expectedC };
}

module.exports = { on, payOn, FOLIO, eligible, approvers, canApprove, parseLines, totals, load, save, current, paidList, link, asks, money, createVersion, setVersionStatus, token, linkExp, readToken, addAsk, recordPaid, cabToday, MAX_LINES };
