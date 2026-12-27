// GET /api/reconcile — daily safety net (Vercel Cron, authorised with CRON_SECRET).
//  1. Retries team notices that could not be delivered when the request arrived (persistent queue idx:notify-retry).
//  2. Sends one daily summary: KPIs (last day and last 30 days, test folios apart) plus folios with folios still "received" (unattended), payments started but not completed, orphan payments
//     (paid without a request) and disputes. Folios and statuses only: no names, phones or notes in the digest.
// Without the register it answers 503 so the failure is visible in Vercel logs.
const { getStore, loadRecord, unseal, saveRecord } = require("./_lib/store");
const SITE = process.env.SITE_URL || "https://www.cabowalkinclinic.com";
const { emailTeam, channelHealth, emailEvent, apiBase } = require("./_lib/notify");
const { folioUrl } = require("./_lib/folio");
const CATALOG = require("./_catalog.json");
const { kpis, kpiText, compareText, isTest } = require("./_lib/kpi");
const funnel = require("./_lib/funnel");

const DAY = 24 * 3600 * 1000;
const HOUR = 3600 * 1000;

// Read-only Stripe facts: account country/status and, for paid folios not yet verified, the session's real
// payment status, amount, fee and net (balance transaction). Never creates, changes or refunds anything.
async function stripeFacts(store) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return { account: "not configured" };
  const base = apiBase("STRIPE_API_BASE", "https://api.stripe.com");
  const get = async (p) => { const r = await fetch(base + p, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(10000) }); return { ok: r.ok, status: r.status, j: await r.json().catch(() => ({})) }; };
  const a = await get("/v1/account");
  const account = a.ok ? [`country ${a.j.country || "?"}`, a.j.business_type || "", `charges ${a.j.charges_enabled ? "enabled" : "disabled"}`, `payouts ${a.j.payouts_enabled ? "enabled" : "disabled"}`, a.j.default_currency ? `currency ${a.j.default_currency}` : "", a.j.business_profile && a.j.business_profile.mcc ? `MCC ${a.j.business_profile.mcc}` : ""].filter(Boolean).join(" · ") : `not readable (${a.status})`;
  const notes = [];
  if (a.ok && a.j.country === "MX") notes.push("Mexican Stripe account: telemedicine (video visits) must not be charged with Stripe.");
  for (const ref of [...new Set(await store.kv.range("idx:payments", 50))].slice(0, 20)) {
    const rec = await loadRecord(store, ref);
    if (!rec || !rec.pay || !rec.pay.sessionId || rec.pay.verifiedAt) continue;
    const r = await get(`/v1/checkout/sessions/${encodeURIComponent(rec.pay.sessionId)}?expand[]=payment_intent.latest_charge.balance_transaction`);
    if (!r.ok) { notes.push(`${ref}: Stripe session not readable (${r.status})`); continue; }
    const bt = r.j.payment_intent && r.j.payment_intent.latest_charge && r.j.payment_intent.latest_charge.balance_transaction;
    rec.pay.stripeStatus = r.j.payment_status || "";
    rec.pay.stripeAmountC = r.j.amount_total || 0;
    if (bt && typeof bt === "object") { rec.pay.feeC = bt.fee || 0; rec.pay.netC = bt.net || 0; rec.pay.netCurrency = bt.currency || ""; }
    rec.pay.verifiedAt = new Date().toISOString();
    await saveRecord(store, rec);
    const okAmt = rec.pay.stripeAmountC === rec.pay.cents && rec.pay.stripeStatus === "paid";
    notes.push(`${ref}: Stripe says ${rec.pay.stripeStatus} ${"$" + (rec.pay.stripeAmountC / 100).toFixed(2)}${rec.pay.feeC != null ? ` · fee ${"$" + (rec.pay.feeC / 100).toFixed(2)} · net ${(rec.pay.netC / 100).toFixed(2)} ${(rec.pay.netCurrency || "").toUpperCase()}` : ""}${okAmt ? "" : " · DOES NOT MATCH the register"}`);
  }
  return { account, notes };
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const auth = req.headers.authorization || "";
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) return res.status(401).send("unauthorized");
  const store = getStore();
  if (!store) { console.error("reconcile: register not configured"); return res.status(503).send("register not configured"); }

  // 1. notification retry queue
  let retried = 0, stillFailing = 0;
  const queue = await store.kv.range("idx:notify-retry", 200);
  for (const ref of [...new Set(queue)]) {
    const rec = await loadRecord(store, ref);
    if (!rec || !rec.notifyPending) continue;
    const d = unseal(store, rec.sealed);
    if (!d) { rec.notifyPending = false; rec.unreadable = true; await saveRecord(store, rec); continue; } // sealed with another environment's key: never send an empty notice
    const s = CATALOG.services[rec.service] || { en: rec.service };
    const ok = await emailTeam(`[${ref}] (retry) New request: ${s.en}`, [
      `Request ${ref} could not be notified when it arrived (${rec.createdAt}).`,
      `Service: ${s.en}`, `Preferred: ${[d.date, d.time].filter(Boolean).join(" ") || "-"}`,
      `Name: ${d.name || "-"}`, `Phone: ${d.phone || "-"}`, `Email: ${d.email || "-"}`, d.location ? `Location: ${d.location}` : "",
    ].filter(Boolean).join("\n"), `retry-${ref}`);
    if (ok) { rec.notifyPending = false; rec.notified = Object.assign({}, rec.notified, { email: true }); await saveRecord(store, rec); retried++; }
    else stillFailing++;
  }

  // 2. read-only checks: channels (nothing is sent) and Stripe facts for paid folios (amount, status, fee, net)
  const health = await channelHealth().catch(() => ({}));
  try { const lastCh = await store.kv.get("health:channels:last"); if (lastCh) health.lastRequest = JSON.parse(lastCh); } catch {}
  const stripe = await stripeFacts(store).catch(() => ({ account: "unreachable" }));
  health.stripe = stripe.account;
  try { await store.kv.set("health:last", JSON.stringify(health), 30 * 86400); } catch {}

  // 3. digest
  const now = Date.now();
  const refs = [...new Set(await store.kv.range("idx:requests", 300))];
  const unattended = [], abandoned = [], disputed = [], orphan = [], unreadable = [], all = [], seen = new Set();
  const delivery = {}; let evChecks = 0;
  const FINAL = ["delivered", "bounced", "complained", "failed"];
  for (const ref of refs) {
    const rec = await loadRecord(store, ref);
    if (!rec) continue;
    if (rec.unreadable) { unreadable.push(`${ref} · ${rec.service} · ${rec.createdAt.slice(0, 10)} (contact data sealed with another key: check the original team email)`); continue; }
    const d = rec.sealed ? unseal(store, rec.sealed) : null;
    seen.add(ref); all.push({ rec, name: d && d.name });
    // team email: what the provider says happened after accepting it (read-only, at most 20 checks per run)
    if (rec.emailId && now - Date.parse(rec.createdAt) < 7 * DAY) {
      if (!(rec.emailEvent && FINAL.includes(rec.emailEvent.state)) && evChecks < 20) {
        evChecks++;
        const state = await emailEvent(rec.emailId);
        if (state) { rec.emailEvent = { state, at: new Date().toISOString() }; try { await saveRecord(store, rec); } catch {} }
      }
      const st = (rec.emailEvent && rec.emailEvent.state) || "not checked";
      delivery[st] = (delivery[st] || 0) + 1;
    }
    if (isTest(rec, d && d.name)) continue; // labelled test folios never appear as pending work
    const age = now - Date.parse(rec.updatedAt || rec.createdAt);
    const att = rec.attention && rec.attention.state;
    if (!att && (rec.status === "received" || rec.status === "paid" || rec.status === "deposit_link_sent") && age > 2 * HOUR)
      unattended.push(`${ref} · ${rec.service} · ${rec.status} · requested ${(d && [d.date, d.time].filter(Boolean).join(" ")) || "-"} · received ${rec.createdAt.slice(0, 16)}Z · team email ${rec.emailEvent ? rec.emailEvent.state : rec.notified && rec.notified.email ? "accepted" : "NOT sent"}\n    ${folioUrl(store, ref)}`);
    if ((rec.status === "payment_pending" || rec.status === "payment_expired" || rec.status === "payment_failed") && age > HOUR) abandoned.push(`${ref} · ${rec.service} · ${rec.status}`);
    if (rec.status === "disputed") disputed.push(`${ref} · ${rec.service}`);
  }
  for (const ref of [...new Set(await store.kv.range("idx:payments", 300))]) {
    const rec = await loadRecord(store, ref);
    if (rec && rec.orphan) orphan.push(`${ref} · ${rec.service || "?"}`);
    if (rec && !seen.has(ref)) { seen.add(ref); all.push({ rec, name: "" }); }
  }
  const k1 = kpis(all, now, 1), k30 = kpis(all, now, 30);
  // V31 booking funnel: first-party daily counters (no personal data), shown only when FUNNEL=on
  const funnelLines = [];
  if (funnel.on()) {
    try {
      funnelLines.push("", "— Booking funnel (first-party counters: event, step and language only) —");
      for (const d of [1, 7, 28]) funnelLines.push(funnel.text(await funnel.totals(store, now, d), d, kpis(all, now, d)));
      funnelLines.push("Counts are button presses and screens shown, not people; requests and payments come from the register.");
    } catch { funnelLines.push("Booking funnel: counters not readable today."); }
  }
  const lines = [
    kpiText(k1), "", kpiText(k30), "", compareText(all, now, 7), "", compareText(all, now, 30),
    "Response time and completed services count only folios the team marks in the team inbox.",
    ...funnelLines,
    "",
    "— Channels (read-only check, nothing sent) —",
    `WhatsApp (UltraMsg): ${health.whatsapp ? [health.whatsapp.state, health.whatsapp.http ? "http " + health.whatsapp.http : "", health.whatsapp.reason || ""].filter(Boolean).join(" · ") : "-"}`,
    `Email (Resend): ${health.email ? `${health.email.recipients} recipient(s) at ${(health.email.recipientDomains || []).join(", ")} · from ${health.email.from} · reply-to ${health.email.replyTo} · domains ${Array.isArray(health.email.sendingDomains) ? health.email.sendingDomains.join(", ") : health.email.sendingDomains || "-"}` : "-"}`,
    `Team email delivery, last 7 days (provider events): ${Object.entries(delivery).map(([k, n]) => `${k} ${n}`).join(", ") || "no emails with a provider id"}`,
    `Last request: ${health.lastRequest ? `${health.lastRequest.ref} · email ${health.lastRequest.email} · WhatsApp ${health.lastRequest.whatsapp}` : "-"}`,
    `CRM: ${health.crm || "-"} · QuickTurno: ${health.agenda || "-"}`,
    `Stripe account: ${stripe.account}`,
    ...(stripe.notes || []),
    "",
    `Notices re-sent: ${retried}; still failing: ${stillFailing}`,
    "", `Requests not attended (> 2 h, still "received"): ${unattended.length}`, ...unattended,
    "", `Payments started but not completed: ${abandoned.length}`, ...abandoned,
    "", `Payments without an associated request: ${orphan.length}`, ...orphan,
    "", `Open disputes: ${disputed.length}`, ...disputed,
    ...(unreadable.length ? ["", `Folios whose contact data cannot be read here: ${unreadable.length}`, ...unreadable] : []),
    "", `Team inbox (sign-in required): ${SITE}/api/staff — assign a responsible, log the contact and mark each folio. This digest contains folios only.`,
  ];
  // Sent every day (V12 §19 daily operations summary); folios, counts and amounts only.
  const sent = await emailTeam(`Cabo Walk-In Clinic — daily summary: ${k1.requests} new, ${k1.paid} paid (${"$" + (k1.collectedC / 100).toFixed(2)}) · ${unattended.length} unattended, ${abandoned.length} unpaid, ${disputed.length} disputes`, lines.join("\n"), `digest-${new Date().toISOString().slice(0, 13)}`);
  console.log("reconcile", JSON.stringify({ requests30: k30.requests, paid30: k30.paid, unattended: unattended.length, whatsapp: health.whatsapp && health.whatsapp.state, email: !!sent }));
  return res.status(200).json({ ok: true, kpi: { day: k1, month: k30 }, retried, stillFailing, unattended: unattended.length, abandoned: abandoned.length, orphan: orphan.length, disputed: disputed.length, digestSent: sent });
};
