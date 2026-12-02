// /api/folio — team-only view of one folio (V12.1 §2, §6). Reached only from the signed link in team emails.
//   GET  ?ref&sig -> request, amounts (quote / Stripe-confirmed payment / balance), notification evidence, history.
//   POST ref,sig,state,by -> records the team's attention state (confirmed, completed, cancelled, no-show, not suitable,
//        test). It never changes the payment status and never charges, refunds or messages anyone.
// Contact data is shown to the team as in the team email. No clinical details are stored here.
const CATALOG = require("./_catalog.json");
const { getStore, unseal, loadRecord, saveRecord, nowIso } = require("./_lib/store");
const { verifyFolioSig, ATTENTION } = require("./_lib/folio");
const GROUP = require("./_lib/group");

const SITE = process.env.SITE_URL || "https://www.cabowalkinclinic.com";
const FOLIO = /^CWC-[2-9A-Z]{4}-[2-9A-Z]{4}$/;
const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const usd = (c) => "$" + (c / 100).toFixed(2);
const cab = (iso) => { try { return new Intl.DateTimeFormat("en-US", { timeZone: "America/Mazatlan", dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)); } catch { return iso || ""; } };
const mins = (ms) => ms < 3600e3 ? `${Math.round(ms / 60e3)} min` : `${(ms / 3600e3).toFixed(1)} h`;

function page(title, body, code = 200) {
  return { code, html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(title)}</title>
<style>body{font:16px/1.5 system-ui,sans-serif;margin:0;background:#f5f7fa;color:#0b2a4a}main{max-width:600px;margin:0 auto;padding:18px 16px 40px}h1{font-size:21px;margin:0 0 4px}h2{font-size:17px;margin:22px 0 6px}dl{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;background:#fff;border:1px solid #d9e1ea;border-radius:10px;padding:12px;margin:0}dt{color:#51606f}dd{margin:0;font-weight:600}ul{background:#fff;border:1px solid #d9e1ea;border-radius:10px;padding:10px 10px 10px 28px;margin:0;font-size:14px}.st{display:inline-block;border-radius:999px;padding:2px 10px;font-size:13px;background:#e8eef5}.ok{background:#e3f4e8;color:#1b6b38}.bad{background:#fdecea;color:#a12622}form{background:#fff;border:1px solid #d9e1ea;border-radius:10px;padding:12px}select,input{font:inherit;font-size:16px;width:100%;box-sizing:border-box;padding:10px;border:1px solid #c5d0dc;border-radius:8px;margin:4px 0 10px}button,.btn{display:block;width:100%;box-sizing:border-box;text-align:center;font-size:17px;padding:13px;border-radius:10px;border:0;background:#0b2a4a;color:#fff;text-decoration:none;margin:8px 0}.wa{background:#1f8f4e}.note{font-size:13px;color:#51606f}</style></head>
<body><main>${body}</main></body></html>` };
}
function send(res, p) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  return res.status(p.code).send(p.html);
}
function readBody(req) {
  let b = req.body || {};
  if (typeof b === "string") b = Object.fromEntries(new URLSearchParams(b));
  return b;
}

function money(rec) {
  const s = CATALOG.services[rec.service] || {};
  const bookedC = rec.quote && rec.quote.totalC ? rec.quote.totalC : typeof s.price === "number" ? Math.round(s.price * 100) : 0;
  const paidC = (rec.pay && rec.pay.cents) || 0;
  const refundedC = rec.refundedCents || 0;
  return { bookedC, paidC, refundedC, balanceC: bookedC && paidC ? Math.max(0, bookedC - paidC) : 0 };
}

function view(rec, who, ref, sig, msg) {
  const s = CATALOG.services[rec.service] || { en: rec.service };
  const m = money(rec);
  const a = rec.attention || {};
  const n = rec.notified || {};
  const ev = rec.notifyEvidence || {};
  const chan = (label, ok, extra) => `<li>${label}: <span class="st ${ok ? "ok" : "bad"}">${ok ? "accepted" : "not delivered"}</span>${extra ? " · " + esc(extra) : ""}</li>`;
  const resp = a.firstAt ? mins(Date.parse(a.firstAt) - Date.parse(rec.createdAt)) : "";
  const phone = String(who.phone || "").replace(/\D/g, "");
  return `${msg ? `<p class="st ok">${esc(msg)}</p>` : ""}
<h1>${esc(ref)} · ${esc(s.en)}</h1>
<p><span class="st">${esc(rec.status)}</span> ${a.state ? `<span class="st ok">${esc(ATTENTION[a.state] || a.state)}${a.by ? " · " + esc(a.by) : ""}</span>` : `<span class="st bad">Not attended yet</span>`}</p>
<h2>Request</h2>
<dl><dt>Received</dt><dd>${esc(cab(rec.createdAt))} (Cabo)</dd>
<dt>Requested</dt><dd>${esc([who.date, who.time].filter(Boolean).join(" ") || "-")}</dd>
<dt>Name</dt><dd>${esc(who.name || "-")}</dd>
<dt>Phone</dt><dd>${esc(who.phone || "-")}</dd>
<dt>Email</dt><dd>${esc(who.email || "-")}</dd>
${who.location ? `<dt>Location</dt><dd>${esc(who.location)}</dd>` : ""}
<dt>Source</dt><dd>${esc((rec.src && rec.src.utm_source) || "direct/organic")}</dd>
<dt>Language</dt><dd>${esc((rec.lang || "en").toUpperCase())}</dd></dl>
${phone ? `<a class="btn wa" href="https://wa.me/${phone}" target="_blank" rel="noopener">WhatsApp the patient</a>` : ""}
<h2>Money</h2>
<dl><dt>Booked value</dt><dd>${m.bookedC ? usd(m.bookedC) : "quote"}</dd>
<dt>Collected (Stripe confirmed)</dt><dd>${m.paidC ? usd(m.paidC) + " · " + esc(cab(rec.pay.paidAt)) : "nothing"}</dd>
${m.paidC ? `<dt>Balance at service</dt><dd>${usd(m.balanceC)}</dd>` : ""}
${m.refundedC ? `<dt>Refunded</dt><dd>${usd(m.refundedC)}</dd>` : ""}
${rec.pay && rec.pay.feeC != null ? `<dt>Stripe fee / net</dt><dd>${(rec.pay.feeC / 100).toFixed(2)} / ${(rec.pay.netC / 100).toFixed(2)} ${esc((rec.pay.netCurrency || "").toUpperCase())}</dd>` : ""}
${rec.pay && rec.pay.stripeStatus ? `<dt>Stripe check</dt><dd>${esc(rec.pay.stripeStatus)} ${usd(rec.pay.stripeAmountC || 0)}</dd>` : ""}
${rec.depositLink ? `<dt>Deposit link</dt><dd>${usd(rec.depositLink.amountC)} · expires ${esc(cab(new Date(rec.depositLink.expiresAt * 1000).toISOString()))}</dd>` : ""}
${rec.extraPayments && rec.extraPayments.length ? `<dt>Extra payments</dt><dd class="bad">${rec.extraPayments.length} — check for refund</dd>` : ""}</dl>
${rec.quote ? `<p class="note">Group quote: ${rec.quote.people} people · total ${usd(rec.quote.totalC)} · deposit ${usd(rec.quote.depositC)} · valid until ${esc(rec.quote.validUntil)}</p>` : ""}
<h2>Notifications</h2>
<ul>${chan("Team email", n.email, [ev.email, rec.emailEvent ? "provider event: " + rec.emailEvent.state : ""].filter(Boolean).join(" · "))}${chan("Team WhatsApp", n.whatsapp, ev.whatsapp)}${chan("CRM", n.crm, n.crm ? "" : "not configured")}</ul>
<h2>Attention</h2>
${resp ? `<p class="note">First team action ${esc(resp)} after the request.</p>` : ""}
<form method="post" action="/api/folio"><input type="hidden" name="ref" value="${esc(ref)}"><input type="hidden" name="sig" value="${esc(sig)}">
<label>New state<select name="state" required><option value="">Choose…</option>${Object.entries(ATTENTION).map(([k, v]) => `<option value="${k}"${a.state === k ? " selected" : ""}>${esc(v)}</option>`).join("")}</select></label>
<label>Your initials<input name="by" maxlength="20" autocomplete="off" required value="${esc(a.by || "")}"></label>
<button type="submit">Save state</button>
<p class="note">Saving a state never charges, refunds or messages the patient. Do not write clinical details here.</p></form>
${rec.service === "iv-group" && rec.quote ? `<p class="note">Group deposit: use the "confirm and create the 50% deposit link" link in the team email.</p>` : ""}
<h2>History</h2>
<ul>${(rec.history || []).map((h) => `<li>${esc(cab(h.at))} · ${esc(h.status)}</li>`).join("")}${(rec.attentionLog || []).map((h) => `<li>${esc(cab(h.at))} · ${esc(ATTENTION[h.state] || h.state)} · ${esc(h.by)}</li>`).join("")}</ul>`;
}

module.exports = async (req, res) => {
  if (!["GET", "POST"].includes(req.method)) { res.setHeader("Allow", "GET, POST"); return send(res, page("Not allowed", "<p>Method not allowed.</p>", 405)); }
  const store = getStore();
  if (!store) return send(res, page("Unavailable", "<p>The request register is not configured.</p>", 503));
  const b = req.method === "POST" ? readBody(req) : (req.query || Object.fromEntries(new URL(req.url, "http://x").searchParams));
  const ref = String(b.ref || ""), sig = String(b.sig || "");
  if (!FOLIO.test(ref) || !verifyFolioSig(store, ref, sig)) return send(res, page("Not found", "<p>Link not valid.</p>", 404));
  const rec = await loadRecord(store, ref).catch(() => null);
  if (!rec) return send(res, page("Not found", "<p>Folio not found or expired from the register.</p>", 404));
  const who = (rec.sealed && unseal(store, rec.sealed)) || {};
  let msg = "";
  if (req.method === "POST") {
    const state = String(b.state || ""), by = String(b.by || "").replace(/[^\p{L}\p{N} .\-]/gu, "").trim().slice(0, 20);
    if (!ATTENTION[state] || !by) return send(res, page("Incomplete", view(rec, who, ref, sig, "") + "<p class='st bad'>Choose a state and write your initials.</p>", 400));
    const at = nowIso();
    rec.attention = { state, by, at, firstAt: (rec.attention && rec.attention.firstAt) || at };
    rec.attentionLog = (rec.attentionLog || []).concat({ at, state, by }).slice(-30);
    rec.updatedAt = at;
    await saveRecord(store, rec);
    msg = "Saved.";
  }
  return send(res, page(`${ref}`, view(rec, who, ref, sig, msg)));
};
module.exports._money = money;
