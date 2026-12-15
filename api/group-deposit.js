// /api/group-deposit — team-only page to confirm a group IV request and create its 50% deposit link (V12 §4, §6).
// Needs the signed link from the team email (HMAC of the folio with the register key) AND a signed-in staff session
// (/api/staff, V12.2); the POST also needs the session's CSRF token. The confirming staff address is recorded.
//   GET  ?ref&sig  -> shows the stored quote and a confirmation checklist (no side effects)
//   POST ref,sig + all checklist boxes -> re-prices the stored drips from the catalog, creates ONE Stripe Checkout
//        session for the deposit (idempotent per folio and amount) and shows the link to send to the client.
// Rules: deposit only after access, staff, supplies and capacity are confirmed; never twice for a paid folio; never
// after the quote expired or the service date passed; amounts only from api/_catalog.json; no drip names, notes or
// symptoms go to Stripe (the line item says "Group IV therapy"). Kill switch: GROUP_DEPOSIT=off.
const crypto = require("crypto");
const CATALOG = require("./_catalog.json");
const { getStore, unseal, loadRecord, setStatus, nowIso } = require("./_lib/store");
const { apiBase, emailClient } = require("./_lib/notify");
const GROUP = require("./_lib/group");
const S = require("./_lib/staff");

const SITE = process.env.SITE_URL || "https://www.cabowalkinclinic.com";
const FOLIO = /^CWC-[2-9A-Z]{4}-[2-9A-Z]{4}$/;
const CHECKS = ["access", "staff", "supplies", "capacity"];
const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function cabToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mazatlan" }).format(new Date());
}

function page(title, body, code = 200) {
  return {
    code,
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(title)}</title>
<style>body{font:16px/1.5 system-ui,sans-serif;margin:0;background:#f5f7fa;color:#0b2a4a}main{max-width:560px;margin:0 auto;padding:20px 16px}h1{font-size:22px}pre{white-space:pre-wrap;background:#fff;border:1px solid #d9e1ea;border-radius:8px;padding:12px;font-size:14px}label{display:flex;gap:10px;align-items:flex-start;margin:10px 0}input[type=checkbox]{width:22px;height:22px;flex:none}button,.btn{display:block;width:100%;box-sizing:border-box;text-align:center;font-size:17px;padding:14px;border-radius:10px;border:0;background:#0b2a4a;color:#fff;text-decoration:none;margin:12px 0}.wa{background:#1f8f4e}.note{font-size:14px;color:#51606f}.warn{background:#fff4e5;border:1px solid #f0c58a;border-radius:8px;padding:10px}</style></head>
<body><main>${body}</main></body></html>`,
  };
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

function waClient(phone, lang, ref, url, depositC) {
  const t = lang === "es"
    ? `Hola, confirmamos tu reserva de grupo ${ref}. Anticipo del 50%: ${GROUP.usd(depositC)} USD. Enlace seguro de pago: ${url}`
    : `Hi, we confirmed your group booking ${ref}. 50% deposit: ${GROUP.usd(depositC)} USD. Secure payment link: ${url}`;
  return `https://wa.me/${String(phone || "").replace(/\D/g, "")}?text=${encodeURIComponent(t)}`;
}

function linkView(rec, who, q) {
  const l = rec.depositLink;
  return `<h1>Deposit link ready · ${esc(rec.ref)}</h1>
<pre>${esc(GROUP.summary(q, "en"))}</pre>
<p>Send this link to <b>${esc(who.name || "the client")}</b>. It expires ${esc(new Date(l.expiresAt * 1000).toISOString().slice(0, 16).replace("T", " "))} UTC.</p>
<pre>${esc(l.url)}</pre>
${who.phone ? `<a class="btn wa" href="${esc(waClient(who.phone, rec.lang, rec.ref, l.url, q.depositC))}" target="_blank" rel="noopener">Send by WhatsApp</a>` : ""}
<p class="note">When the client pays, the usual "Paid booking" email arrives (Stripe webhook). Refund through Stripe if the venue denies access and the service is not provided.</p>`;
}

module.exports = async (req, res) => {
  const store = getStore();
  const b = req.method === "POST" ? readBody(req) : (req.query || Object.fromEntries(new URL(req.url, "http://x").searchParams));
  const ref = String(b.ref || "");
  if (!["GET", "POST"].includes(req.method)) { res.setHeader("Allow", "GET, POST"); return send(res, page("Not allowed", "<p>Method not allowed.</p>", 405)); }
  if (!store) return send(res, page("Unavailable", "<p>The request register is not configured. Quote this group manually.</p>", 503));
  if (!FOLIO.test(ref) || !GROUP.verifySig(store, ref, b.sig)) return send(res, page("Not found", "<p>Link not valid.</p>", 404));
  const sess = await S.getSession(req, store);
  if (!sess) return send(res, page("Sign-in required", `<h1>Team sign-in required</h1><p>Group deposit pages are only for signed-in team members.</p><a class="btn" href="/api/staff?next=${encodeURIComponent(`/api/group-deposit?ref=${ref}&sig=${b.sig}`)}">Sign in</a>`, 401));
  if (req.method === "POST" && !S.csrfOk(sess, b.csrf)) return send(res, page("Expired", "<p>This form expired. Reload the page and try again.</p>", 403));
  const rec = await loadRecord(store, ref).catch(() => null);
  if (!rec || rec.service !== "iv-group" || !rec.quote) return send(res, page("Not found", "<p>Group request not found or expired.</p>", 404));
  const who = unseal(store, rec.sealed) || {};
  const parsed = GROUP.parseItems(who.items || {});
  const q = parsed.error ? null : GROUP.quote(parsed.items);
  if (!q || !q.group) return send(res, page("Check quote", "<p>The stored drips no longer qualify for the group price. Quote manually.</p>", 409));
  const today = cabToday();
  const expired = rec.quote.validUntil < today || (who.date && who.date < today);
  const head = `<h1>Group IV · ${esc(ref)}</h1>
<p><b>${esc(who.name || "")}</b> · ${esc(who.phone || "")}<br>${esc(rec.quote.setting)} · ${esc(who.location || "clinic")} · ${esc(who.date || "")} ${esc(who.time || "")}</p>
<pre>${esc(GROUP.summary(q, "en"))}</pre>`;

  if (rec.status === "paid") return send(res, page("Paid", `${head}<p class="warn">This deposit is already paid. Do not send another link.</p>`));
  if (process.env.GROUP_DEPOSIT === "off") return send(res, page("Paused", `${head}<p class="warn">Online group deposits are paused (GROUP_DEPOSIT=off). Collect the deposit by another authorized method.</p>`));
  const live = rec.depositLink && rec.depositLink.amountC === q.depositC && rec.depositLink.expiresAt > Date.now() / 1000 + 300;
  if (live) return send(res, page("Deposit link", linkView(rec, who, q)));
  if (expired) return send(res, page("Expired", `${head}<p class="warn">This quote expired (valid until ${esc(rec.quote.validUntil)}). Ask the client to send a new request.</p>`));

  if (req.method === "GET") {
    return send(res, page("Confirm group", `${head}
<form method="post" action="/api/group-deposit">
<input type="hidden" name="ref" value="${esc(ref)}"><input type="hidden" name="sig" value="${esc(b.sig)}"><input type="hidden" name="csrf" value="${esc(sess.csrf)}">
<p>Confirm before creating the 50% deposit link:</p>
<label><input type="checkbox" name="access" value="1" required> Venue access confirmed with the hotel, villa or yacht (not guaranteed by us)</label>
<label><input type="checkbox" name="staff" value="1" required> Medical staff available for this date and time</label>
<label><input type="checkbox" name="supplies" value="1" required> Supplies for every drip in the quote</label>
<label><input type="checkbox" name="capacity" value="1" required> Capacity checked against other bookings that day</label>
<button type="submit">Create deposit link · ${esc(GROUP.usd(q.depositC))} USD</button>
<p class="note">Each participant still needs an individual medical assessment before any IV.</p>
</form>`));
  }

  if (!CHECKS.every((c) => b[c] === "1" || b[c] === "on")) return send(res, page("Incomplete", `${head}<p class="warn">Tick all four confirmations first.</p>`, 400));
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return send(res, page("Unavailable", `${head}<p class="warn">Card payments are not configured.</p>`, 503));

  // Only one payable link per folio: a previous session that is still open is expired at Stripe first.
  const prev = rec.depositLink && rec.depositLink.sessionId;
  if (prev && rec.depositLink.expiresAt > Date.now() / 1000) {
    try {
      const x = await fetch(`${apiBase("STRIPE_API_BASE", "https://api.stripe.com")}/v1/checkout/sessions/${encodeURIComponent(prev)}/expire`, { method: "POST", headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(10000) });
      const xj = await x.json().catch(() => ({}));
      if (!x.ok && !(xj.error && /status of complete|already expired|is not open/i.test(xj.error.message || ""))) {
        console.error("group deposit: could not expire previous session", x.status);
        return send(res, page("Check payment", `${head}<p class="warn">The previous deposit link could not be cancelled at Stripe. Check Stripe before sending a new link.</p>`, 409));
      }
      if (xj.status === "complete" || /status of complete/i.test((xj.error && xj.error.message) || "")) return send(res, page("Paid", `${head}<p class="warn">The previous link was already paid. Do not send another link.</p>`));
    } catch { return send(res, page("Check payment", `${head}<p class="warn">Could not reach Stripe to cancel the previous link. Try again.</p>`, 502)); }
  }
  const expiresAt = Math.floor(Date.now() / 1000) + 23 * 3600; // Stripe maximum is 24 h
  const p = new URLSearchParams({
    mode: "payment",
    client_reference_id: ref,
    expires_at: String(expiresAt),
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(q.depositC),
    "line_items[0][price_data][product_data][name]": `Deposit — Group IV therapy (${q.people} people)`,
    "line_items[0][price_data][product_data][description]": `50% deposit of ${GROUP.usd(q.totalC)} USD, tax included. Balance as confirmed for the booking. Folio ${ref}.`,
    "payment_intent_data[description]": `Deposit — Group IV therapy (total ${GROUP.usd(q.totalC)} USD) — ${ref}`,
    locale: rec.lang === "es" ? "es" : "en",
    success_url: `${SITE}/thanks/?ref=${encodeURIComponent(ref)}&sid={CHECKOUT_SESSION_ID}${rec.lang === "es" ? "&lang=es" : ""}`,
    cancel_url: `${SITE}${rec.lang === "es" ? "/es/sueros-iv-para-grupos-cabo/" : "/group-iv-therapy-los-cabos/"}`,
  });
  const meta = { option: "iv-group", folio: ref, service_name: `Group IV therapy (${q.people} people)`, service_total_usd: String(q.totalC / 100), booking_date: who.date || "", booking_time: who.time || "", location: who.location || rec.quote.setting };
  for (const [k, v] of Object.entries(meta)) { if (!v) continue; p.set(`metadata[${k}]`, v); p.set(`payment_intent_data[metadata][${k}]`, v); }
  if (who.email) p.set("customer_email", who.email);
  try {
    const r = await fetch(`${apiBase("STRIPE_API_BASE", "https://api.stripe.com")}/v1/checkout/sessions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/x-www-form-urlencoded",
        // same folio + amount within the same 23-hour window = the same session (double click, refresh, two staff)
        "Idempotency-Key": "cwc-grp-" + crypto.createHash("sha256").update(`${ref}|${q.depositC}|${Math.floor(Date.now() / (23 * 3600000))}`).digest("hex").slice(0, 36),
      },
      body: p,
      signal: AbortSignal.timeout(10000),
    });
    const data = await r.json();
    if (!r.ok || !data.url) { console.error("group deposit: Stripe error", r.status, data && data.error && data.error.type); return send(res, page("Stripe error", `${head}<p class="warn">Stripe did not create the link. Try again or collect the deposit another way.</p>`, 502)); }
    const updated = await setStatus(store, ref, "deposit_link_sent", { confirmedAt: nowIso(), confirmedBy: sess.email, confirmChecks: CHECKS, depositLink: { url: data.url, sessionId: data.id || "", amountC: q.depositC, totalC: q.totalC, expiresAt: data.expires_at || expiresAt, previous: prev || "" } });
    if (who.email) {
      const es = rec.lang === "es";
      await emailClient(who.email, es ? `Anticipo de tu reserva de grupo ${ref}` : `Deposit for your group booking ${ref}`,
        (es ? `Confirmamos disponibilidad para tu grupo (${q.people} personas, ${who.date}).\n\n${GROUP.summary(q, "es")}\n\nTotal ${GROUP.usd(q.totalC)} USD · anticipo hoy ${GROUP.usd(q.depositC)} USD · saldo ${GROUP.usd(q.balanceC)} USD el día del servicio.\nEnlace seguro para el anticipo del 50%: ${data.url}\nEl enlace vence en 23 horas.\nLa valoración médica individual se hace el día del servicio, antes de cada suero. Si el lugar niega el acceso y no podemos prestar el servicio, devolvemos lo pagado por el servicio no prestado.\n\nCabo Walk-In Clinic · WhatsApp +52 624 226 1023 (responde por WhatsApp)`
            : `We confirmed availability for your group (${q.people} people, ${who.date}).\n\n${GROUP.summary(q, "en")}\n\nTotal ${GROUP.usd(q.totalC)} USD · deposit today ${GROUP.usd(q.depositC)} USD · balance ${GROUP.usd(q.balanceC)} USD on the day of the service.\nSecure link for the 50% deposit: ${data.url}\nThe link expires in 23 hours.\nThe individual medical assessment happens on the day of the service, before each IV. If the venue denies access and we cannot provide the service, we refund what was paid for the service not provided.\n\nCabo Walk-In Clinic · WhatsApp +52 624 226 1023 (please reply on WhatsApp)`),
        `grp-link-${ref}-${q.depositC}`).catch(() => {});
    }
    return send(res, page("Deposit link", linkView(updated || rec, who, q)));
  } catch (e) {
    console.error("group deposit failed", e && e.name);
    return send(res, page("Error", `${head}<p class="warn">Could not reach Stripe. Try again in a minute.</p>`, 502));
  }
};
