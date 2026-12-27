// /api/staff — team sign-in and team inbox (V12.2 P0).
//   GET            signed in -> inbox of folios (needs response / in progress / closed); else the sign-in form
//   GET  ?t=token  sign-in link from the email -> a button (POST action=redeem) -> session cookie -> inbox or folio
//   POST action=login  email   -> if authorized, emails a one-time link (same answer either way; rate limited)
//   POST action=logout csrf    -> ends the session
// The inbox never charges, refunds or messages patients. No clinical details are stored or shown.
const CATALOG = require("./_catalog.json");
const { getStore, unseal, loadRecord } = require("./_lib/store");
const { sendEmail } = require("./_lib/notify");
const { folioUrl, ATTENTION, OPEN_STATES, CLOSED_STATES } = require("./_lib/folio");
const S = require("./_lib/staff");
const { esc, usd, cab, mins, page, send, readBody, query, topBar } = require("./_lib/teamui");
const { isTest } = require("./_lib/kpi");
const PT = require("./_lib/portal");

const SITE = process.env.SITE_URL || "https://www.cabowalkinclinic.com";

const loginForm = (msg, next) => page("Staff sign-in", `<h1>Cabo Walk-In Clinic · team</h1>
${msg ? `<p class="st ok">${esc(msg)}</p>` : ""}
<form method="post" action="/api/staff"><input type="hidden" name="action" value="login"><input type="hidden" name="next" value="${esc(S.safeNext(next))}">
<label>Your team email<input name="email" type="email" autocomplete="email" required maxlength="120"></label>
<button type="submit">Email me a sign-in link</button>
<p class="note">Only authorized team addresses receive a link. It works once, for 15 minutes. The session lasts 12 hours on this device.</p></form>`);

function money(rec) {
  const s = CATALOG.services[rec.service] || {};
  const bookedC = rec.quote && rec.quote.totalC ? rec.quote.totalC : typeof s.price === "number" ? Math.round(s.price * 100) : 0;
  const paidC = (rec.pay && rec.pay.cents) || 0, refundedC = rec.refundedCents || 0;
  return { bookedC, paidC, refundedC, netC: paidC - refundedC, balanceC: bookedC && paidC && !refundedC ? Math.max(0, bookedC - paidC) : 0 };
}

async function inbox(store, sess, view) {
  const now = Date.now();
  const refs = [...new Set([...(await store.kv.range("idx:requests", 150)), ...(await store.kv.range("idx:payments", 150))])];
  const rows = [];
  for (const ref of refs) {
    const rec = await loadRecord(store, ref).catch(() => null);
    if (!rec) continue;
    const who = rec.unreadable ? {} : (rec.sealed && unseal(store, rec.sealed)) || {};
    const st = (rec.attention && rec.attention.state) || "";
    const test = isTest(rec, who.name);
    const closed = test || CLOSED_STATES.includes(st) || rec.status === "refunded" || rec.status === "payment_expired" || rec.status === "payment_failed";
    const bucket = closed ? "closed" : st && OPEN_STATES.includes(st) ? "progress" : "new";
    const asked = PT.on() && store.kv.smembers ? (await PT.asks(store, ref))[0] : null; // newest patient-portal request
    rows.push({ ref, rec, who, st, test, bucket, age: now - Date.parse(rec.createdAt), asked });
  }
  rows.sort((a, b) => Date.parse(b.rec.createdAt) - Date.parse(a.rec.createdAt));
  const count = (b) => rows.filter((r) => r.bucket === b).length;
  const shown = rows.filter((r) => (view === "all" ? true : view === "closed" ? r.bucket === "closed" : r.bucket !== "closed"));
  const item = (r) => {
    const s = CATALOG.services[r.rec.service] || { en: r.rec.service };
    const m = money(r.rec);
    const late = r.bucket === "new" && r.age > 2 * 3600e3;
    const flags = [
      r.bucket === "new" ? `<span class="st ${late ? "bad" : "warn"}">no response yet · ${mins(r.age)}</span>` : `<span class="st ${r.bucket === "closed" ? "" : "ok"}">${esc(ATTENTION[r.st] || (r.test ? "test" : r.rec.status))}</span>`,
      `<span class="st">${esc(r.rec.status)}</span>`,
      r.rec.assignee ? `<span class="st">→ ${esc(S.shortName(r.rec.assignee))}</span>` : "",
      m.paidC ? `<span class="st ok">paid ${usd(m.paidC)}${m.refundedC ? " · refunded " + usd(m.refundedC) : m.balanceC ? " · balance " + usd(m.balanceC) : ""}</span>` : "",
      r.rec.unreadable ? `<span class="st bad">contact sealed with another key</span>` : "",
      r.asked && r.bucket !== "closed" ? `<span class="st bad">portal: ${r.asked.kind === "cancel" ? "asks to cancel" : "asks for a call back"} · ${mins(now - Date.parse(r.asked.at))}</span>` : "",
    ].filter(Boolean).join(" ");
    return `<a class="q${late ? " late" : ""}" href="${esc(folioUrl(store, r.ref))}"><b>${esc(r.ref)} · ${esc(s.en)}</b><small>${esc((r.who.name || "").split(" ")[0] || "-")} · requested ${esc([r.who.date, r.who.time].filter(Boolean).join(" ") || "-")} · received ${esc(cab(r.rec.createdAt))}</small>${flags}</a>`;
  };
  return page("Team inbox", `${topBar(sess, S.shortName)}<h1>Team inbox</h1>
<p class="tabs"><a href="/api/staff">Open (${count("new") + count("progress")})</a><a href="/api/staff?view=closed">Closed (${count("closed")})</a><a href="/api/staff?view=all">All (${rows.length})</a></p>
<p class="note">Needs response: ${count("new")} · in progress: ${count("progress")}. Red = no team action after 2 hours. A request is not a sale until Stripe confirms a payment or the service is completed.</p>
${shown.map(item).join("") || "<p>Nothing here.</p>"}`);
}

module.exports = async (req, res) => {
  if (!["GET", "POST"].includes(req.method)) { res.setHeader("Allow", "GET, POST"); return send(res, page("Not allowed", "<p>Method not allowed.</p>", 405)); }
  const store = getStore();
  if (!store || !store.kv.take) return send(res, page("Unavailable", "<p>The request register is not configured.</p>", 503));
  if (!S.staffEmails().length) return send(res, page("Unavailable", "<p>No team addresses are configured.</p>", 503));

  if (req.method === "POST") {
    const b = readBody(req);
    if (b.action === "logout") {
      const sess = await S.getSession(req, store);
      if (sess && !S.csrfOk(sess, b.csrf)) return send(res, page("Not allowed", "<p>Expired form. Reload the page.</p>", 403));
      return send(res, loginForm("Signed out.", ""), { "Set-Cookie": await S.endSession(req, store) });
    }
    if (b.action === "login") {
      const email = String(b.email || "").trim().toLowerCase().slice(0, 120);
      const same = loginForm("If this address is authorized, a sign-in link is on its way. Check the inbox (and spam).", b.next);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return send(res, loginForm("Write a valid email address.", b.next));
      const tries = await store.kv.incr("staff:rl:" + require("crypto").createHash("sha256").update(email).digest("hex").slice(0, 24), 3600).catch(() => 99);
      if (tries > 5 || !S.isStaff(email)) return send(res, same); // same answer: no way to probe which addresses are staff
      const t = await S.createLoginToken(store, email, b.next);
      const link = `${SITE}/api/staff?t=${t}`;
      await sendEmail([email], "Cabo Walk-In Clinic — team sign-in link", `Sign-in link for the team pages (works once, for 15 minutes):\n${link}\n\nIf you did not ask for it, ignore this email.`, "", `staff-login-${t.slice(0, 16)}`);
      return send(res, same);
    }
    if (b.action === "redeem") return redeem(req, res, store, b.t);
    return send(res, page("Not allowed", "<p>Unknown action.</p>", 400));
  }

  const q = query(req);
  // the emailed link only shows a button: mail scanners that open links cannot use up the one-time token
  if (q.t) return send(res, page("Staff sign-in", `<h1>Cabo Walk-In Clinic · team</h1><form method="post" action="/api/staff"><input type="hidden" name="action" value="redeem"><input type="hidden" name="t" value="${esc(String(q.t).slice(0, 80))}"><button type="submit">Sign in on this device</button><p class="note">The session lasts 12 hours. Use Sign out on shared devices.</p></form>`));
  const sess = await S.getSession(req, store);
  if (!sess) return send(res, loginForm("", q.next));
  return send(res, await inbox(store, sess, String(q.view || "open")));
};
async function redeem(req, res, store, t) {
  const o = await S.useLoginToken(store, t);
  if (!o) return send(res, loginForm("This link is not valid or was already used. Ask for a new one.", ""));
  const s = await S.createSession(store, o.email);
  res.setHeader("Set-Cookie", s.cookie);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Location", S.safeNext(o.next));
  return res.status(303).send("");
}
module.exports._money = money;
