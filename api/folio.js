// /api/folio — team-only view of one folio (V12.1 §2, V12.2 P0).
// Access needs BOTH the signed folio link (team emails / team inbox) AND a signed-in staff session (/api/staff).
//   GET  ?ref&sig                       -> request, money (booked / Stripe-confirmed / refunded / balance), notifications, history
//   POST ref,sig,csrf,action=state      -> attention state (contacted, confirmed, completed, cancelled, ...)
//        ref,sig,csrf,action=assign     -> responsible team member (authorized addresses only)
//        ref,sig,csrf,action=contact    -> contact log: channel + outcome (no free text)
//        ref,sig,csrf,action=portal_off -> removes patient portal access to this folio and ends that email's portal sessions
// Every change is logged with the signed-in staff address. Nothing here charges, refunds or messages the patient,
// and the payment status ("paid", "refunded") is never overwritten. No clinical details are stored.
const CATALOG = require("./_catalog.json");
const { getStore, unseal, loadRecord, saveRecord, nowIso } = require("./_lib/store");
const { verifyFolioSig, ATTENTION, CONTACT } = require("./_lib/folio");
const S = require("./_lib/staff");
const { esc, usd, cab, mins, page, send, readBody, query, topBar } = require("./_lib/teamui");
const { _money: money } = require("./staff");
const PT = require("./_lib/portal");

const FOLIO = /^CWC-[2-9A-Z]{4}-[2-9A-Z]{4}$/;
const logText = (h) => h.action === "assign" ? "responsible: " + (S.shortName(h.value) || "nobody")
  : h.action === "contact" ? "contact: " + h.value
  : ATTENTION[h.state || h.value] || h.state || h.value;

function view(rec, who, ref, sig, sess, msg, pt) {
  const s = CATALOG.services[rec.service] || { en: rec.service };
  const m = money(rec);
  const a = rec.attention || {};
  const n = rec.notified || {};
  const ev = rec.notifyEvidence || {};
  const chan = (label, ok, extra) => `<li>${label}: <span class="st ${ok ? "ok" : "bad"}">${ok ? "accepted" : "not delivered"}</span>${extra ? " · " + esc(extra) : ""}</li>`;
  const resp = a.firstAt ? mins(Date.parse(a.firstAt) - Date.parse(rec.createdAt)) : "";
  const phone = String(who.phone || "").replace(/\D/g, "");
  const hidden = `<input type="hidden" name="ref" value="${esc(ref)}"><input type="hidden" name="sig" value="${esc(sig)}"><input type="hidden" name="csrf" value="${esc(sess.csrf)}">`;
  const opts = (o, cur) => Object.entries(o).map(([k, v]) => `<option value="${k}"${cur === k ? " selected" : ""}>${esc(v)}</option>`).join("");
  return `${topBar(sess, S.shortName)}${msg ? `<p class="st ok">${esc(msg)}</p>` : ""}
<h1>${esc(ref)} · ${esc(s.en)}</h1>
<p><span class="st">${esc(rec.status)}</span> ${a.state ? `<span class="st ok">${esc(ATTENTION[a.state] || a.state)}</span>` : `<span class="st bad">No response yet</span>`} ${rec.assignee ? `<span class="st">Responsible: ${esc(S.shortName(rec.assignee))}</span>` : `<span class="st warn">No one responsible</span>`}</p>
<h2>Request</h2>
<dl><dt>Received</dt><dd>${esc(cab(rec.createdAt))} (Cabo)</dd>
<dt>Requested</dt><dd>${esc([who.date, who.time].filter(Boolean).join(" ") || "-")}</dd>
<dt>Name</dt><dd>${esc(who.name || "-")}</dd>
<dt>Phone</dt><dd>${esc(who.phone || "-")}</dd>
<dt>Email</dt><dd>${esc(who.email || "-")}</dd>
${who.location ? `<dt>Location</dt><dd>${esc(who.location)}</dd>` : ""}
<dt>Source</dt><dd>${esc((rec.src && rec.src.utm_source) || "direct")}</dd>
<dt>Language</dt><dd>${esc((rec.lang || "en").toUpperCase())}</dd></dl>
${rec.unreadable ? `<p class="st bad">Contact data was sealed with another environment's key: use the original team email.</p>` : ""}
${phone ? `<a class="btn wa" href="https://wa.me/${phone}" target="_blank" rel="noopener noreferrer">WhatsApp the patient</a>` : ""}
<h2>Money</h2>
<dl><dt>Booked value</dt><dd>${m.bookedC ? usd(m.bookedC) : "quote"}</dd>
<dt>Collected (Stripe confirmed)</dt><dd>${m.paidC ? usd(m.paidC) + " · " + esc(cab(rec.pay.paidAt)) : "nothing"}</dd>
${m.refundedC ? `<dt>Refunded</dt><dd class="bad">${usd(m.refundedC)}</dd><dt>Net received</dt><dd>${usd(m.netC)}</dd>` : ""}
${m.paidC && !m.refundedC ? `<dt>Balance at service</dt><dd>${usd(m.balanceC)}</dd>` : ""}
${rec.pay && rec.pay.feeC != null ? `<dt>Stripe fee / net</dt><dd>${(rec.pay.feeC / 100).toFixed(2)} / ${(rec.pay.netC / 100).toFixed(2)} ${esc((rec.pay.netCurrency || "").toUpperCase())}</dd>` : ""}
${rec.pay && rec.pay.stripeStatus ? `<dt>Stripe check</dt><dd>${esc(rec.pay.stripeStatus)} ${usd(rec.pay.stripeAmountC || 0)}</dd>` : ""}
${rec.depositLink ? `<dt>Deposit link</dt><dd>${usd(rec.depositLink.amountC)} · expires ${esc(cab(new Date(rec.depositLink.expiresAt * 1000).toISOString()))}</dd>` : ""}
${rec.extraPayments && rec.extraPayments.length ? `<dt>Extra payments</dt><dd class="bad">${rec.extraPayments.length} — check for refund</dd>` : ""}</dl>
${rec.quote ? `<p class="note">Group quote: ${rec.quote.people} people · total ${usd(rec.quote.totalC)} · deposit ${usd(rec.quote.depositC)} · valid until ${esc(rec.quote.validUntil)}</p>` : ""}
<h2>Notifications</h2>
<ul>${chan("Team email", n.email, [ev.email, rec.emailEvent ? "provider event: " + rec.emailEvent.state : ""].filter(Boolean).join(" · "))}${chan("Team WhatsApp", n.whatsapp, ev.whatsapp)}${chan("CRM", n.crm, n.crm ? "" : "not configured")}</ul>
<h2>Work on this folio</h2>
${resp ? `<p class="note">First team action ${esc(resp)} after the request.</p>` : ""}
<form method="post" action="/api/folio">${hidden}<input type="hidden" name="action" value="assign">
<label>Responsible<select name="assignee"><option value="">Nobody yet</option>${S.staffEmails().map((e) => `<option value="${esc(e)}"${rec.assignee === e ? " selected" : ""}>${esc(S.shortName(e))}</option>`).join("")}</select></label>
<button type="submit">Save responsible</button></form>
<form method="post" action="/api/folio">${hidden}<input type="hidden" name="action" value="contact">
<label>Contact with the patient<select name="channel" required>${opts(CONTACT.channel, "whatsapp")}</select></label>
<label>Result<select name="outcome" required>${opts(CONTACT.outcome, "reached")}</select></label>
<button type="submit">Log contact</button></form>
<form method="post" action="/api/folio">${hidden}<input type="hidden" name="action" value="state">
<label>State<select name="state" required><option value="">Choose…</option>${opts(ATTENTION, a.state)}</select></label>
<button type="submit">Save state</button>
<p class="note">Saving never charges, refunds or messages the patient. Do not write clinical details anywhere.</p></form>
${rec.service === "iv-group" && rec.quote ? `<p class="note">Group deposit: use the "confirm and create the 50% deposit link" link in the team email.</p>` : ""}
${pt ? `<h2>Patient portal</h2>${pt.asks.length ? `<ul>${pt.asks.map((a) => `<li>${esc(cab(a.at))} · <b>${a.kind === "cancel" ? "patient asks to CANCEL" : "patient asks for a call back"}</b></li>`).join("")}</ul>` : `<p class="note">No requests from the portal.</p>`}
${!pt.linked ? `<p class="note">Not in the portal (no email at booking, or booked before the portal was on).</p>` : pt.off ? `<p><span class="st bad">Portal access removed</span></p>` : `<form method="post" action="/api/folio">${hidden}<input type="hidden" name="action" value="portal_off"><button type="submit" class="line">Remove portal access to this folio</button><p class="note">Use it if the email is wrong or someone else should not see this booking. It also signs that email out of the portal. It cannot be undone from here.</p></form>`}` : ""}
<h2>History</h2>
<ul>${(rec.history || []).map((h) => `<li>${esc(cab(h.at))} · ${esc(h.status)}</li>`).join("")}${(rec.attentionLog || []).map((h) => `<li>${esc(cab(h.at))} · ${esc(logText(h))} · ${esc(S.shortName(h.by) || h.by)}</li>`).join("")}</ul>`;
}

module.exports = async (req, res) => {
  if (!["GET", "POST"].includes(req.method)) { res.setHeader("Allow", "GET, POST"); return send(res, page("Not allowed", "<p>Method not allowed.</p>", 405)); }
  const store = getStore();
  if (!store) return send(res, page("Unavailable", "<p>The request register is not configured.</p>", 503));
  const b = req.method === "POST" ? readBody(req) : query(req);
  const ref = String(b.ref || ""), sig = String(b.sig || "");
  if (!FOLIO.test(ref) || !verifyFolioSig(store, ref, sig)) return send(res, page("Not found", "<p>Link not valid.</p>", 404));
  const sess = await S.getSession(req, store);
  if (!sess) {
    const next = `/api/folio?ref=${ref}&sig=${sig}`;
    return send(res, page("Sign-in required", `<h1>Team sign-in required</h1><p>Folio pages are only for signed-in team members. Knowing the link is not enough.</p><a class="btn" href="/api/staff?next=${encodeURIComponent(next)}">Sign in</a>`, 401));
  }
  const rec = await loadRecord(store, ref).catch(() => null);
  if (!rec) return send(res, page("Not found", "<p>Folio not found or expired from the register.</p>", 404));
  const who = (!rec.unreadable && rec.sealed && unseal(store, rec.sealed)) || {};
  let msg = "";
  if (req.method === "POST") {
    if (!S.csrfOk(sess, b.csrf)) return send(res, page("Expired", "<p>This form expired. Reload the folio and try again.</p>", 403));
    const at = nowIso(), by = sess.email, act = String(b.action || "state");
    if (act === "portal_off") { // own keys only: the booking record is not rewritten
      if (!PT.on()) return send(res, page("Not allowed", "<p>The patient portal is off.</p>", 400));
      await PT.revoke(store, ref, by);
      return send(res, page(ref, view(rec, who, ref, sig, sess, "Portal access removed.", await portalInfo(store, ref))));
    }
    let entry;
    if (act === "state") {
      const state = String(b.state || "");
      if (!ATTENTION[state]) return send(res, page("Incomplete", "<p class='st bad'>Choose a state.</p>", 400));
      rec.attention = { state, by, at, firstAt: (rec.attention && rec.attention.firstAt) || at };
      entry = { at, by, action: "state", state };
    } else if (act === "assign") {
      const to = String(b.assignee || "").trim().toLowerCase();
      if (to && !S.isStaff(to)) return send(res, page("Not allowed", "<p>Only authorized team members can be responsible.</p>", 400));
      rec.assignee = to; // internal only: not a response to the patient
      entry = { at, by, action: "assign", value: to };
    } else if (act === "contact") {
      const ch = String(b.channel || ""), out = String(b.outcome || "");
      if (!CONTACT.channel[ch] || !CONTACT.outcome[out]) return send(res, page("Incomplete", "<p class='st bad'>Choose how and the result.</p>", 400));
      rec.contacts = (rec.contacts || []).concat({ at, by, channel: ch, outcome: out }).slice(-30);
      // a first contact counts as the first response; it never replaces a later state such as "confirmed"
      if (!rec.attention || !rec.attention.state) rec.attention = { state: "contacted", by, at, firstAt: (rec.attention && rec.attention.firstAt) || at };
      entry = { at, by, action: "contact", value: `${CONTACT.channel[ch]} · ${CONTACT.outcome[out]}` };
    } else return send(res, page("Not allowed", "<p>Unknown action.</p>", 400));
    rec.attentionLog = (rec.attentionLog || []).concat(entry).slice(-60);
    rec.updatedAt = at;
    await saveRecord(store, rec);
    msg = "Saved.";
  }
  return send(res, page(ref, view(rec, who, ref, sig, sess, msg, await portalInfo(store, ref))));
};
async function portalInfo(store, ref) {
  if (!PT.on() || !store.kv.smembers) return null;
  return { asks: await PT.asks(store, ref), linked: !!(await store.kv.get("pt:ref:" + ref).catch(() => null)), off: await PT.isOff(store, ref) };
}
module.exports._money = money;
