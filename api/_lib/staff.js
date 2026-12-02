// Staff authorization (V12.2 P0). Knowing a folio URL is not enough: team pages need a signed-in staff session.
// Sign-in is passwordless: an authorized address (STAFF_EMAILS, else the team NOTIFY_EMAIL list) receives a one-time
// link (15 min). Tokens and session ids are stored only as SHA-256 hashes; the session cookie is __Host-, HttpOnly,
// Secure, SameSite=Lax, 12 h. Every write needs a CSRF token bound to the session. Nothing here is sent to analytics.
const crypto = require("crypto");

const COOKIE = "__Host-cwc_staff";
const SESSION_S = 12 * 3600;
const TOKEN_S = 15 * 60;
const h = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
const rnd = () => crypto.randomBytes(32).toString("base64url");

function staffEmails() {
  const src = process.env.STAFF_EMAILS || process.env.NOTIFY_EMAIL || "";
  return src.split(",").map((s) => s.trim().toLowerCase()).filter((s) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s));
}
const isStaff = (email) => staffEmails().includes(String(email || "").trim().toLowerCase());
// shown in team pages and logs instead of the full address
const shortName = (email) => String(email || "").split("@")[0].slice(0, 30);

function cookies(req) {
  const out = {};
  String((req.headers && req.headers.cookie) || "").split(";").forEach((p) => { const i = p.indexOf("="); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return out;
}

async function createLoginToken(store, email, next) {
  const t = rnd();
  await store.kv.set("staff:login:" + h(t), JSON.stringify({ email: email.toLowerCase(), next: safeNext(next) }), TOKEN_S);
  return t;
}
// one-time: the token is deleted when used
async function useLoginToken(store, t) {
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(String(t || ""))) return null;
  const raw = await store.kv.take("staff:login:" + h(t));
  if (!raw) return null;
  try { const o = JSON.parse(raw); return isStaff(o.email) ? o : null; } catch { return null; }
}
async function createSession(store, email) {
  const sid = rnd();
  await store.kv.set("staff:sess:" + h(sid), JSON.stringify({ email, at: new Date().toISOString() }), SESSION_S);
  return { sid, cookie: `${COOKIE}=${sid}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_S}` };
}
async function getSession(req, store) {
  const sid = cookies(req)[COOKIE];
  if (!sid || !/^[A-Za-z0-9_-]{20,80}$/.test(sid)) return null;
  const raw = await store.kv.get("staff:sess:" + h(sid)).catch(() => null);
  if (!raw) return null;
  try { const o = JSON.parse(raw); return isStaff(o.email) ? { email: o.email, sid, csrf: csrfFor(store, sid) } : null; } catch { return null; }
}
async function endSession(req, store) {
  const sid = cookies(req)[COOKIE];
  if (sid) await store.kv.del("staff:sess:" + h(sid)).catch(() => {});
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}
const csrfFor = (store, sid) => crypto.createHmac("sha256", store.key).update("csrf|" + sid).digest("hex").slice(0, 40);
function csrfOk(sess, token) {
  const a = Buffer.from(sess.csrf), b = Buffer.from(String(token || ""));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
// only internal team pages are valid destinations after sign-in
function safeNext(n) {
  const s = String(n || "");
  return /^\/api\/((folio|group-deposit)\?ref=CWC-[2-9A-Z]{4}-[2-9A-Z]{4}&sig=[0-9a-f]{32}|staff)$/.test(s) ? s : "/api/staff";
}

module.exports = { COOKIE, staffEmails, isStaff, shortName, cookies, createLoginToken, useLoginToken, createSession, getSession, endSession, csrfOk, safeNext, SESSION_S, TOKEN_S };
