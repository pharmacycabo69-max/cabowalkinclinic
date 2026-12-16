// /api/staff — team sign-in and team inbox (V12.2 P0).
//   GET            signed in -> inbox of folios (needs response / in progress / closed); else the sign-in form
//   GET  ?t=token  sign-in link from the email -> a button (POST action=redeem) -> session cookie -> inbox or folio
//   POST action=login  email   -> if authorized, emails a one-time link (same answer either way; rate limited)
//   POST action=logout csrf    -> ends the session
// The inbox never charges, refunds or messages patients. No clinical details are stored or shown.
const CATALOG = require("./_catalog.json");
const { getStore, seal, unseal, loadRecord } = require("./_lib/store");
const TOTP = require("./_lib/totp");
const { flag } = require("./_lib/flags");
const crypto = require("crypto");
const { sendEmail } = require("./_lib/notify");
const { folioUrl, ATTENTION, OPEN_STATES, CLOSED_STATES } = require("./_lib/folio");
const S = require("./_lib/staff");
const { esc, usd, cab, mins, page, send, readBody, query, topBar } = require("./_lib/teamui");
const { isTest } = require("./_lib/kpi");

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
    rows.push({ ref, rec, who, st, test, bucket, age: now - Date.parse(rec.createdAt) });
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
    if (b.action === "mfa") return mfaCheck(req, res, store, b);
    return send(res, page("Not allowed", "<p>Unknown action.</p>", 400));
  }

  const q = query(req);
  // the emailed link only shows a button: mail scanners that open links cannot use up the one-time token
  if (q.t) return send(res, page("Staff sign-in", `<h1>Cabo Walk-In Clinic · team</h1><form method="post" action="/api/staff"><input type="hidden" name="action" value="redeem"><input type="hidden" name="t" value="${esc(String(q.t).slice(0, 80))}"><button type="submit">Sign in on this device</button><p class="note">The session lasts 12 hours. Use Sign out on shared devices.</p></form>`));
  const sess = await S.getSession(req, store);
  if (!sess) return send(res, loginForm("", q.next));
  return send(res, await inbox(store, sess, String(q.view || "open")));
};
// V2 staff MFA (flag STAFF_MFA, off by default and in production): after the email link, the code from the staff
// member's authenticator app. First time: the secret is shown once to add it to the app and is saved (sealed) only
// after a correct code. 5 wrong codes end the attempt; a code is accepted once. Local test only: CARE_SIM=1 shows the
// current code on screen, labelled as simulated. Nothing is ever sent by message.
const hh = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
const MFA_SIM = !process.env.VERCEL && process.env.VERCEL_ENV !== "production" && process.env.CARE_SIM === "1";
function mfaPage(p, pre, msg) {
  const enrol = pre.pending ? `<p>First sign-in with two-step verification. Add this key to your authenticator app (Google Authenticator, Microsoft Authenticator, 1Password...), then type the 6-digit code it shows.</p><p><code>${esc(pre.pending.replace(/(.{4})/g, "$1 ").trim())}</code></p><p class="note">The key is shown only now. Do not share it or save it in chats or documents.</p>` : "<p>Type the 6-digit code from your authenticator app.</p>";
  const sim = MFA_SIM ? `<p class="st bad">SIMULATED (local test only): current code ${TOTP.codeAt(pre.pending || pre.secret, TOTP.stepOf())}</p>` : "";
  return page("Two-step verification", `<h1>Cabo Walk-In Clinic · team</h1>${msg ? `<p class="st bad">${esc(msg)}</p>` : ""}${enrol}${sim}<form method="post" action="/api/staff"><input type="hidden" name="action" value="mfa"><input type="hidden" name="p" value="${esc(p)}"><label>Code<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" maxlength="7" required></label><button type="submit">Verify</button></form>`);
}
async function mfaStart(res, store, o) {
  const p = require("crypto").randomBytes(24).toString("base64url");
  const saved = await store.kv.get("staff:mfa:" + hh(o.email)).catch(() => null);
  const sec = saved ? unseal(store, saved) : null;
  const pre = { email: o.email, next: o.next, tries: 0, secret: sec && sec.s, pending: sec && sec.s ? "" : TOTP.newSecret() };
  await store.kv.set("staff:pre:" + hh(p), seal(store, pre), 600);
  return send(res, mfaPage(p, pre, ""));
}
async function mfaCheck(req, res, store, b) {
  const p = String(b.p || "");
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(p)) return send(res, loginForm("Sign-in expired. Ask for a new link.", ""));
  const raw = await store.kv.get("staff:pre:" + hh(p)).catch(() => null);
  const pre = raw ? unseal(store, raw) : null;
  if (!pre || !S.isStaff(pre.email)) return send(res, loginForm("Sign-in expired. Ask for a new link.", ""));
  const step = TOTP.verify(pre.pending || pre.secret, b.code);
  const lastK = "staff:mfa:last:" + hh(pre.email), last = +(await store.kv.get(lastK).catch(() => 0)) || 0;
  if (step < 0 || step <= last) {
    pre.tries++;
    if (pre.tries >= 5) { await store.kv.del("staff:pre:" + hh(p)).catch(() => {}); return send(res, loginForm("Too many wrong codes. Ask for a new sign-in link.", "")); }
    await store.kv.set("staff:pre:" + hh(p), seal(store, pre), 600);
    return send(res, mfaPage(p, pre, step > 0 && step <= last ? "That code was already used. Wait for the next one." : "Wrong code. Try again."));
  }
  await store.kv.del("staff:pre:" + hh(p)).catch(() => {});
  await store.kv.set(lastK, String(step), 3600);
  if (pre.pending) await store.kv.set("staff:mfa:" + hh(pre.email), seal(store, { s: pre.pending, at: new Date().toISOString() }), 5 * 365 * 86400);
  return startSession(res, store, pre);
}
async function redeem(req, res, store, t) {
  const o = await S.useLoginToken(store, t);
  if (!o) return send(res, loginForm("This link is not valid or was already used. Ask for a new one.", ""));
  if (flag("STAFF_MFA")) return mfaStart(res, store, o);
  return startSession(res, store, o);
}
async function startSession(res, store, o) {
  const s = await S.createSession(store, o.email);
  res.setHeader("Set-Cookie", s.cookie);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Location", S.safeNext(o.next));
  return res.status(303).send("");
}
module.exports._money = money;
