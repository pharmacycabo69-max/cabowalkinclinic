// Patient portal, Stage 1 (V31 Gate D, owner 2026-12-26): a patient sees the status of their own requests and payments.
// Off unless env PORTAL=on. No documents, no clinical text, no location, nothing sent to analytics or ads.
//
// Identity = control of the email given at booking (wizard or Stripe). The email itself is never stored here: every key
// uses an HMAC of it made with the register key. A folio is never a password and never opens anything by itself.
// Every portal key is its own record or an atomic set, so a sign-in can never undo a revocation and the portal never
// rewrites the booking record (Gate D findings D1, D2, D5). Keys (prefix cwc:):
//   pt:em:<eh>      set of folios booked with that email (SADD)       pt:ref:<folio>  email hash of the folio
//   pt:off:<folio>  team removed portal access for that folio         pt:v:<eh>       session version (sign out everywhere)
//   pt:login:<h>    one-time link, 15 min                             pt:sess:<h>     session, 2 h
//   pt:ask:<folio>  patient requests (call back / cancel)             pt:audit        append-only access log (hashes, no email)
const crypto = require("crypto");

const COOKIE = "__Host-cwc_pt";
const SESSION_S = 2 * 3600;
const TOKEN_S = 15 * 60;
const FOLIO = /^CWC-[2-9A-Z]{4}-[2-9A-Z]{4}$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const ASKS = ["callback", "cancel"];

const on = () => process.env.PORTAL === "on";
const h = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
const rnd = () => crypto.randomBytes(32).toString("base64url");
const normEmail = (e) => String(e || "").trim().toLowerCase().slice(0, 120);
const emailKey = (store, email) => crypto.createHmac("sha256", store.key).update("pt|" + normEmail(email)).digest("hex").slice(0, 40);
const csrfFor = (store, sid) => crypto.createHmac("sha256", store.key).update("ptcsrf|" + sid).digest("hex").slice(0, 40);

function cookies(req) {
  const out = {};
  String((req.headers && req.headers.cookie) || "").split(";").forEach((p) => { const i = p.indexOf("="); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return out;
}
async function audit(store, who, action, ref, result) {
  await store.kv.push("pt:audit", JSON.stringify({ t: new Date().toISOString(), who: String(who || "").slice(0, 40), action, ref: ref || "-", result }), 2000).catch(() => {});
}

// Called after a booking or payment is stored. Never throws, never blocks the booking.
async function link(store, email, ref) {
  try {
    if (!on() || !store || !store.kv.sadd || !FOLIO.test(String(ref || "")) || !EMAIL.test(normEmail(email))) return false;
    const eh = emailKey(store, email);
    // a folio binds to the FIRST email given for it (the booking form); a later, different email cannot claim it
    const bound = (await store.kv.setIfAbsent("pt:ref:" + ref, eh, store.ttl)) || (await store.kv.get("pt:ref:" + ref)) === eh;
    if (!bound) return false;
    await store.kv.sadd("pt:em:" + eh, ref, store.ttl);
    return true;
  } catch { return false; }
}
const refsFor = async (store, eh) => ((await store.kv.smembers("pt:em:" + eh).catch(() => [])) || []).filter((r) => FOLIO.test(r));
const isOff = async (store, ref) => !!(await store.kv.get("pt:off:" + ref).catch(() => null));
// the folio belongs to this session's email AND the team has not removed portal access
async function owns(store, eh, ref) {
  if (!FOLIO.test(String(ref || ""))) return false;
  if (!(await refsFor(store, eh)).includes(ref)) return false;
  if ((await store.kv.get("pt:ref:" + ref).catch(() => null)) !== eh) return false;
  return !(await isOff(store, ref));
}
async function hasBooking(store, eh) {
  for (const r of await refsFor(store, eh)) if (!(await isOff(store, r))) return true;
  return false;
}

async function createLogin(store, eh, lang) {
  const t = rnd();
  await store.kv.set("pt:login:" + h(t), JSON.stringify({ eh, lang: lang === "es" ? "es" : "en" }), TOKEN_S);
  return t;
}
async function useLogin(store, t) { // one-time: the token is deleted when used
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(String(t || ""))) return null;
  const raw = await store.kv.take("pt:login:" + h(t));
  try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}
const version = async (store, eh) => +(await store.kv.get("pt:v:" + eh).catch(() => 0)) || 0;
async function createSession(store, o) {
  const sid = rnd();
  await store.kv.set("pt:sess:" + h(sid), JSON.stringify({ eh: o.eh, lang: o.lang, v: await version(store, o.eh), at: new Date().toISOString() }), SESSION_S);
  return { sid, cookie: `${COOKIE}=${sid}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_S}` };
}
async function getSession(req, store) {
  const sid = cookies(req)[COOKIE];
  if (!sid || !/^[A-Za-z0-9_-]{20,80}$/.test(sid)) return null;
  let s = null; try { s = JSON.parse((await store.kv.get("pt:sess:" + h(sid))) || "null"); } catch {}
  if (!s || !s.eh) return null;
  if ((s.v || 0) !== (await version(store, s.eh))) return null; // "sign out everywhere" or a team revocation ended it
  return { eh: s.eh, lang: s.lang || "en", sid, csrf: csrfFor(store, sid) };
}
async function endSession(req, store) {
  const sid = cookies(req)[COOKIE];
  if (sid && /^[A-Za-z0-9_-]{20,80}$/.test(sid)) await store.kv.del("pt:sess:" + h(sid)).catch(() => {});
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}
const endAll = (store, eh) => store.kv.incr("pt:v:" + eh, 30 * 86400);
function csrfOk(sess, token) {
  const a = Buffer.from(sess.csrf), b = Buffer.from(String(token || ""));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// team action (folio page): remove portal access for one folio and end the open sessions of that email
async function revoke(store, ref, by) {
  await store.kv.set("pt:off:" + ref, JSON.stringify({ at: new Date().toISOString(), by }), store.ttl);
  const eh = await store.kv.get("pt:ref:" + ref).catch(() => null);
  if (eh) await endAll(store, eh);
  await audit(store, "staff:" + String(by || "").split("@")[0], "revoke", ref, "ok");
}
async function asks(store, ref) {
  return ((await store.kv.range("pt:ask:" + ref, 20).catch(() => [])) || []).map((x) => { try { return typeof x === "string" ? JSON.parse(x) : x; } catch { return null; } }).filter(Boolean);
}
async function addAsk(store, ref, kind) {
  if (!ASKS.includes(kind)) return false;
  const n = await store.kv.incr("pt:askrl:" + ref, 86400).catch(() => 99);
  if (n > 3) return false; // at most 3 requests per folio per day
  await store.kv.push("pt:ask:" + ref, JSON.stringify({ at: new Date().toISOString(), kind }), 20);
  return true;
}

module.exports = { COOKIE, SESSION_S, TOKEN_S, FOLIO, EMAIL, ASKS, on, h, normEmail, emailKey, cookies, audit, link, refsFor, isOff, owns, hasBooking, createLogin, useLogin, createSession, getSession, endSession, endAll, csrfOk, revoke, asks, addAsk };
