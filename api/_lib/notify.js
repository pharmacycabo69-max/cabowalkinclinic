// Team notifications through the channels that already exist (no new CRM):
//  - email with Resend (RESEND_API_KEY, NOTIFY_EMAIL, NOTIFY_FROM) — the main operational channel;
//  - CRM / concierge bot by signed webhook (REQUEST_WEBHOOK_URL, REQUEST_WEBHOOK_SECRET), same contract as cvupharmacy;
//  - QuickTurno agenda for confirmed payments (TURNO_WEBHOOK_URL, WEB_PAYMENT_SECRET, TURNO_ORG_SLUG);
//  - internal WhatsApp through UltraMsg (ULTRAMSG_INSTANCE, ULTRAMSG_TOKEN, NOTIFY_WHATSAPP): minimal text only.
// Every function returns true only when the destination accepted the message. No personal data is written to logs.
const crypto = require("crypto");

// Local tests may point Resend/Stripe to a fake server on this machine; never on Vercel.
function apiBase(name, real) {
  const v = process.env[name];
  if (v && !process.env.VERCEL && /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(v)) return v;
  return real;
}

const team = () => (process.env.NOTIFY_EMAIL || "").split(",").map((s) => s.trim()).filter(Boolean);
const canEmail = () => !!(process.env.RESEND_API_KEY && team().length);

// Last provider answers (no secrets, no personal data): read by /api/request and /api/reconcile to keep evidence of
// what each channel really said. "accepted" = the provider API took the message; delivery is checked later.
const last = { email: null, whatsapp: null };

// Reply-To for client emails: an attended mailbox (NOTIFY_REPLY_TO). Without it, client emails point to WhatsApp.
const replyTo = () => (process.env.NOTIFY_REPLY_TO || "").split(",").map((s) => s.trim()).filter(Boolean);

async function sendEmail(to, subject, text, html, idem, opts = {}) {
  if (!process.env.RESEND_API_KEY || !to.length) { last.email = { at: new Date().toISOString(), ok: false, reason: "not configured" }; return { ok: false, id: "" }; }
  try {
    const rt = opts.replyTo ? replyTo() : [];
    const r = await fetch(`${apiBase("RESEND_API_BASE", "https://api.resend.com")}/emails`, {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json", ...(idem ? { "idempotency-key": String(idem).slice(0, 256) } : {}) },
      body: JSON.stringify({ from: process.env.NOTIFY_FROM || "Cabo Walk-In Clinic <onboarding@resend.dev>", to, subject, text, ...(html ? { html } : {}), ...(rt.length ? { reply_to: rt } : {}) }),
      signal: AbortSignal.timeout(8000),
    });
    let j = {}; try { j = await r.json(); } catch {}
    const reason = r.ok ? "accepted" : String((j && (j.name || j.message)) || "").slice(0, 80);
    if (!r.ok) console.error("email failed", r.status, reason);
    last.email = { at: new Date().toISOString(), ok: r.ok, http: r.status, id: (j && j.id) || "", reason };
    return { ok: r.ok, id: (j && j.id) || "" };
  } catch {
    console.error("email failed: network");
    last.email = { at: new Date().toISOString(), ok: false, reason: "network" };
    return { ok: false, id: "" };
  }
}
const email = async (to, subject, text, html, idem, opts) => (await sendEmail(to, subject, text, html, idem, opts)).ok;

const emailTeam = (subject, text, idem, html) => email(team(), subject, text, html, idem);
const emailClient = (to, subject, text, idem) => email([to], subject, text, null, idem, { replyTo: true });

async function toCrm(payload, idem) {
  const url = process.env.REQUEST_WEBHOOK_URL;
  if (!url) return false;
  const body = JSON.stringify(payload);
  const headers = { "content-type": "application/json", "idempotency-key": idem };
  if (process.env.REQUEST_WEBHOOK_SECRET) headers["x-cwc-signature"] = "sha256=" + crypto.createHmac("sha256", process.env.REQUEST_WEBHOOK_SECRET).update(body).digest("hex");
  try {
    const r = await fetch(url, { method: "POST", headers, body, signal: AbortSignal.timeout(8000) });
    if (!r.ok) console.error("crm forward failed", r.status);
    return r.ok;
  } catch {
    console.error("crm forward failed: network");
    return false;
  }
}

const agendaConfigured = () => !!(process.env.TURNO_WEBHOOK_URL && process.env.WEB_PAYMENT_SECRET);

async function toAgenda(payload) {
  if (!agendaConfigured()) return false;
  try {
    const r = await fetch(process.env.TURNO_WEBHOOK_URL, {
      method: "POST",
      headers: { "content-type": "application/json", "x-webhook-secret": process.env.WEB_PAYMENT_SECRET },
      body: JSON.stringify({ org_slug: process.env.TURNO_ORG_SLUG || "cabo-pharmacy", source: "cabowalkinclinic", ...payload }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) console.error("turno forward failed", r.status);
    return r.ok;
  } catch {
    console.error("turno forward failed: network");
    return false;
  }
}

// Minimal WhatsApp to the team: folio, service, date. Never names of conditions, notes or results.
async function whatsappSend(text) {
  const instance = process.env.ULTRAMSG_INSTANCE, token = process.env.ULTRAMSG_TOKEN;
  const numbers = (process.env.NOTIFY_WHATSAPP || "").split(",").map((s) => s.replace(/\D/g, "")).filter(Boolean);
  if (!instance || !token || !numbers.length) { last.whatsapp = { at: new Date().toISOString(), ok: false, reason: "not configured" }; return last.whatsapp; }
  const res = await Promise.all(numbers.map(async (n) => {
    try {
      const r = await fetch(`${apiBase("ULTRAMSG_API_BASE", "https://api.ultramsg.com")}/${instance}/messages/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token, to: `${n}@c.us`, body: text }).toString(),
        signal: AbortSignal.timeout(8000),
      });
      let j = {}; try { j = await r.json(); } catch {}
      // UltraMsg can answer HTTP 200 with {"error": ...} when it refuses a message: only "sent"/id counts as accepted.
      const ok = r.ok && (j.sent === "true" || j.sent === true || !!j.id);
      return { ok, http: r.status, reason: ok ? "accepted" : providerReason(j) };
    } catch (e) { return { ok: false, http: 0, reason: (e && e.name) === "TimeoutError" ? "timeout" : "network" }; }
  }));
  const ok = res.some((x) => x.ok);
  last.whatsapp = { at: new Date().toISOString(), ok, http: (res[0] || {}).http || 0, reason: ok ? "accepted" : (res[0] || {}).reason || "unknown" };
  if (!ok) console.error("whatsapp notify failed:", last.whatsapp.http, last.whatsapp.reason);
  return Object.assign({}, last.whatsapp);
}
const whatsappTeam = async (text) => (await whatsappSend(text)).ok;
const emailTeamDetail = (subject, text, idem, html) => sendEmail(team(), subject, text, html, idem);


// Provider error text without tokens, ids or phone numbers.
function providerReason(j) {
  let e = j && (j.error !== undefined ? j.error : j.message);
  if (Array.isArray(e)) e = e.map((x) => (x && typeof x === "object" ? Object.values(x).join(" ") : x)).join("; ");
  else if (e && typeof e === "object") e = Object.values(e).join(" ");
  return String(e || "no error text").replace(/[A-Za-z0-9]{16,}/g, "…").replace(/\d{6,}/g, "…").slice(0, 140);
}

// Read-only channel checks for the daily summary. Nothing is sent to anyone.
async function channelHealth() {
  const out = { at: new Date().toISOString() };
  const inst = process.env.ULTRAMSG_INSTANCE, tok = process.env.ULTRAMSG_TOKEN;
  if (!inst || !tok) out.whatsapp = { state: "not configured" };
  else {
    try {
      const r = await fetch(`${apiBase("ULTRAMSG_API_BASE", "https://api.ultramsg.com")}/${inst}/instance/status?token=${encodeURIComponent(tok)}`, { signal: AbortSignal.timeout(8000) });
      let j = {}; try { j = await r.json(); } catch {}
      const a = j && j.status && j.status.accountStatus;
      out.whatsapp = a ? { state: [a.status, a.substatus].filter(Boolean).join("/"), http: r.status } : { state: "error", http: r.status, reason: providerReason(j) };
    } catch { out.whatsapp = { state: "unreachable" }; }
    out.whatsapp.recipients = (process.env.NOTIFY_WHATSAPP || "").split(",").filter((x) => x.replace(/\D/g, "")).length;
  }
  const to = team();
  out.email = { recipients: to.length, recipientDomains: [...new Set(to.map((a) => a.split("@")[1] || "?"))], from: (process.env.NOTIFY_FROM || "onboarding@resend.dev").replace(/^.*</, "").replace(/>$/, ""), replyTo: replyTo().length ? "set" : "not set" };
  if (process.env.RESEND_API_KEY) {
    try {
      const r = await fetch(`${apiBase("RESEND_API_BASE", "https://api.resend.com")}/domains`, { headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}` }, signal: AbortSignal.timeout(8000) });
      let j = {}; try { j = await r.json(); } catch {}
      out.email.sendingDomains = r.ok ? (j.data || []).map((d) => `${d.name}: ${d.status}`) : `not readable with this key (${r.status})`;
    } catch { out.email.sendingDomains = "unreachable"; }
  }
  out.crm = process.env.REQUEST_WEBHOOK_URL ? "configured" : "not configured (REQUEST_WEBHOOK_URL missing)";
  out.agenda = agendaConfigured() ? "configured (QuickTurno, paid bookings)" : "not configured";
  return out;
}

// Delivery status of an email sent earlier (Resend GET /emails/:id -> last_event). Needs a key with read access.
async function emailEvent(id) {
  if (!id || !process.env.RESEND_API_KEY) return "";
  try {
    const r = await fetch(`${apiBase("RESEND_API_BASE", "https://api.resend.com")}/emails/${encodeURIComponent(id)}`, { headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}` }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return r.status === 401 || r.status === 403 ? "not readable with this key" : `http ${r.status}`;
    const j = await r.json();
    return j.last_event || "unknown";
  } catch { return "unreachable"; }
}

module.exports = { last, sendEmail, whatsappSend, emailTeamDetail, channelHealth, emailEvent, providerReason, apiBase, canEmail, emailTeam, emailClient, toCrm, toAgenda, agendaConfigured, whatsappTeam };
