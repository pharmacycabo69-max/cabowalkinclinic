// KPIs for the daily summary (V12 §19). Pure function over register records: no names, phones, notes or drips.
// Money rules: "collected" = what Stripe confirmed (pay.cents, i.e. the deposit when only a deposit was paid).
// "Booked value" = catalog price (or the server group quote) of paid folios. Balance = booked - collected.
// A request without a payment is never a sale. Test folios are counted apart and never mixed with real ones.
const CATALOG = require("../_catalog.json");

const DAY = 24 * 3600 * 1000;
const usd = c => "$" + (c / 100).toFixed(2);

function isTest(rec, name) {
  if (/^test/i.test(rec.service || "")) return true;
  if (rec.attention && rec.attention.state === "test") return true;
  if (rec.src && /test/i.test(`${rec.src.utm_source || ""} ${rec.src.utm_campaign || ""}`)) return true;
  return /\b(prueba|test)\b|no atender/i.test(name || "");
}

function bookedCents(rec) {
  if (rec.quote && rec.quote.totalC) return rec.quote.totalC;
  const s = CATALOG.services[rec.service];
  return s && typeof s.price === "number" ? Math.round(s.price * 100) : 0;
}

// records: [{ rec, name }] — name only used to recognise test folios, never output.
function kpis(records, now, days) {
  const since = now - days * DAY;
  const k = { days, requests: 0, tests: 0, status: {}, paid: 0, collectedC: 0, bookedC: 0, balanceC: 0, refundedC: 0, refunds: 0, disputes: 0,
    individual: { n: 0, c: 0 }, group: { n: 0, c: 0 }, byService: {}, bySource: {}, paidBySource: {}, byEntry: {}, paidByEntry: {}, byProduct: {}, paidByProduct: {}, unconverted: 0, groupQuotes: 0, groupQuotedC: 0, orphan: 0,
    tipsC: 0, tips: 0, fees: {}, attention: {}, byStaff: {}, responseMs: [], unattended: 0, extraPayments: 0 };
  for (const { rec, name } of records) {
    const t = Date.parse(rec.createdAt || "");
    const paidAt = rec.pay && Date.parse(rec.pay.paidAt || "");
    if (!(t >= since && t <= now) && !(paidAt >= since && paidAt <= now)) continue; // window [now - days, now]
    if (isTest(rec, name)) { k.tests++; continue; }
    if (rec.orphan) k.orphan++;
    if (t >= since && t <= now) {
      k.requests++;
      k.status[rec.status] = (k.status[rec.status] || 0) + 1;
      const src = (rec.src && rec.src.utm_source) || "direct"; // V13.1: organic/<engine>, ai/<host>, referral/<host> come from track.v5 (referrer class only)
      k.bySource[src] = (k.bySource[src] || 0) + 1;
      if (rec.pay && rec.pay.cents) k.paidBySource[src] = (k.paidBySource[src] || 0) + 1; // V13: requests of this window that have a Stripe-confirmed payment
      // V20: landing page of the visit and product (first-party register only; nothing here goes to analytics or ads)
      const entry = (rec.src && rec.src.entry) || "unknown", prod = (CATALOG.services[rec.service] || {}).en || rec.service || "?", isPaid = !!(rec.pay && rec.pay.cents);
      k.byEntry[entry] = (k.byEntry[entry] || 0) + 1; k.byProduct[prod] = (k.byProduct[prod] || 0) + 1;
      if (isPaid) { k.paidByEntry[entry] = (k.paidByEntry[entry] || 0) + 1; k.paidByProduct[prod] = (k.paidByProduct[prod] || 0) + 1; }
      if (["received", "payment_pending", "payment_expired", "payment_failed"].includes(rec.status)) k.unconverted++;
      if (rec.quote) { k.groupQuotes++; k.groupQuotedC += rec.quote.totalC || 0; }
      const a = rec.attention;
      if (a && a.state) { k.attention[a.state] = (k.attention[a.state] || 0) + 1; if (a.by) { const who = String(a.by).split("@")[0]; k.byStaff[who] = (k.byStaff[who] || 0) + 1; } }
      else if (!rec.orphan) k.unattended++;
      if (a && a.firstAt) k.responseMs.push(Date.parse(a.firstAt) - t);
    }
    if (rec.pay && rec.pay.cents && paidAt >= since && paidAt <= now) {
      const c = rec.pay.cents, booked = Math.max(bookedCents(rec), c);
      k.paid++; k.collectedC += c; k.bookedC += booked; k.balanceC += booked - c;
      if (rec.pay.tipC) { k.tips++; k.tipsC += rec.pay.tipC; } // tips are reported apart, never as service revenue
      if (rec.pay.feeC != null) { const cur = (rec.pay.netCurrency || "usd").toUpperCase(); const x = k.fees[cur] || (k.fees[cur] = { n: 0, fee: 0, net: 0 }); x.n++; x.fee += rec.pay.feeC; x.net += rec.pay.netC; }
      if (rec.extraPayments) k.extraPayments += rec.extraPayments.length;
      const bucket = rec.service === "iv-group" ? k.group : k.individual; bucket.n++; bucket.c += c;
      const s = (CATALOG.services[rec.service] || {}).en || rec.service || "?";
      k.byService[s] = (k.byService[s] || 0) + c;
    }
    if (rec.status === "refunded") { k.refunds++; k.refundedC += rec.refundedCents || 0; }
    if (rec.status === "disputed") k.disputes++;
  }
  return k;
}

const median = (a) => { if (!a.length) return null; const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
const dur = (ms) => ms == null ? "not measured yet (no folio marked by the team)" : ms < 3600e3 ? `${Math.round(ms / 60e3)} min` : `${(ms / 3600e3).toFixed(1)} h`;

// V13.1: requests and Stripe-confirmed payments for every source starting with a prefix
const grp = (k, p) => { let n = 0, paid = 0; for (const [s, v] of Object.entries(k.bySource)) if (s.startsWith(p)) { n += v; paid += k.paidBySource[s] || 0; } return `${n} request(s), ${paid} paid`; };

function kpiText(k) {
  const list = o => Object.entries(o).sort((a, b) => b[1] - a[1]);
  return [
    `— Last ${k.days} day(s) —`,
    `Requests: ${k.requests} (tests excluded: ${k.tests})`,
    `By status: ${list(k.status).map(([s, n]) => `${s} ${n}`).join(", ") || "-"}`,
    `Not converted (no payment / pending confirmation): ${k.unconverted}`,
    `Payments confirmed by Stripe: ${k.paid} · collected ${usd(k.collectedC)} · booked value ${usd(k.bookedC)} · balance to collect at service ${usd(k.balanceC)}`,
    `Tips for the team (apart from service revenue): ${k.tips} · ${usd(k.tipsC)}`,
    `Average ticket (booked value per paid folio): ${k.paid ? usd(Math.round(k.bookedC / k.paid)) : "-"}`,
    `Individual: ${k.individual.n} paid (${usd(k.individual.c)}) · Group: ${k.group.n} deposits (${usd(k.group.c)}) · group quotes requested: ${k.groupQuotes} (${usd(k.groupQuotedC)})`,
    `Collected by service: ${list(k.byService).map(([s, c]) => `${s} ${usd(c)}`).join(", ") || "-"}`,
    `Stripe fees (settlement currency): ${Object.keys(k.fees).length ? Object.entries(k.fees).map(([c, x]) => `${x.n} payment(s): fee ${(x.fee / 100).toFixed(2)} ${c}, net ${(x.net / 100).toFixed(2)} ${c}`).join("; ") : "not available yet"}`,
    `Refunds: ${k.refunds} (${usd(k.refundedC)}) · disputes: ${k.disputes} · payments without request: ${k.orphan} · duplicate payments: ${k.extraPayments}`,
    `Team attention: ${list(k.attention).map(([s, n]) => `${s} ${n}`).join(", ") || "none marked"} · not attended yet: ${k.unattended}`,
    `Median first response: ${dur(median(k.responseMs))} · by staff: ${list(k.byStaff).map(([s, n]) => `${s} ${n}`).join(", ") || "-"}`,
    `Source: ${list(k.bySource).map(([s, n]) => `${s} ${n}`).join(", ") || "-"}`,
    `Organic search (organic/*): ${grp(k, "organic/")} · AI assistants (ai/*): ${grp(k, "ai/")} · referrals (referral/*): ${grp(k, "referral/")}`,
    `Landing page (paid/requests): ${list(k.byEntry).filter(([s]) => s !== "unknown").slice(0, 12).map(([s, n]) => `${s} ${k.paidByEntry[s] || 0}/${n}`).join(", ") || "-"}`,
    `Product (paid/requests): ${list(k.byProduct).map(([s, n]) => `${s} ${k.paidByProduct[s] || 0}/${n}`).join(", ") || "-"}`,
    `Conversion by source (requests with a Stripe-confirmed payment): ${list(k.bySource).map(([s, n]) => `${s} ${k.paidBySource[s] || 0}/${n} (${Math.round(100 * (k.paidBySource[s] || 0) / n)}%)`).join(", ") || "-"} · clinic visits are paid at the clinic, so mark them "completed" to count them`,
  ].join("\n");
}

// V12.2: this period against the previous one of the same length (weekly 7 vs 7, monthly 30 vs 30)
function compareText(records, now, days) {
  const a = kpis(records, now, days), b = kpis(records, now - days * DAY, days);
  const net = (x) => x.collectedC - x.refundedC;
  const row = (label, f, money) => { const x = f(a), y = f(b), d = x - y; return `${label} ${money ? usd(x) : x} (previous ${money ? usd(y) : y}, ${d === 0 ? "same" : (d > 0 ? "+" : "-") + (money ? usd(Math.abs(d)) : Math.abs(d))})`; };
  return [`— Last ${days} days vs the ${days} days before —`,
    [row("Requests", (x) => x.requests), row("Stripe-confirmed payments", (x) => x.paid), row("Collected", (x) => x.collectedC, true), row("Refunded", (x) => x.refundedC, true), row("Net collected", net, true)].join(" · "),
    [row("Group quotes", (x) => x.groupQuotes), row("Completed services (marked)", (x) => x.attention.completed || 0), row("Not attended", (x) => x.unattended)].join(" · ")].join("\n");
}

// V2 funnel by channel and week (first-party register only). Each folio is counted once, at the furthest state it
// reached, and in the week it was created; money is USD service money (tips excluded), never summed with MXN. States the
// server cannot see (visits, booking start, summary, contact clicks, walk-ins without a folio) are N/D, never estimated.
const QUOTE = new Set(Object.entries(CATALOG.services).filter(([, v]) => v.payment === "quote" || v.payment === "group").map(([k]) => k)); // from the catalog
function weekOf(ms) { const d = new Date(ms); const day = (d.getUTCDay() + 6) % 7; d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() - day); return d.toISOString().slice(0, 10); }
function funnel(records, now, weeks = 4) {
  const since = Date.parse(weekOf(now)) - (weeks - 1) * 7 * DAY, rows = {};
  for (const { rec, name } of records) {
    const t = Date.parse(rec.createdAt || ""); if (!(t >= since && t <= now) || isTest(rec, name)) continue;
    const wk = weekOf(t), ch = (rec.src && rec.src.utm_source) || "direct", key = wk + "|" + ch;
    const r = rows[key] || (rows[key] = { week: wk, channel: ch, quote: 0, insurance: 0, request: 0, attempt: 0, paid: 0, paidC: 0, confirmed: 0, done: 0 });
    const a = (rec.attention && rec.attention.state) || "", paid = !!(rec.pay && rec.pay.cents);
    if (rec.service === "insurance-check") r.insurance++;
    else if (QUOTE.has(rec.service) || rec.quote || rec.quoteFirst) r.quote++;
    else if (rec.status === "received") r.request++;
    else r.attempt++;
    if (paid) { r.paid++; r.paidC += rec.pay.cents; }
    if (a === "confirmed" || a === "completed" || (rec.agenda && rec.agenda.state === "done")) r.confirmed++;
    if (a === "completed") r.done++;
  }
  return Object.values(rows).sort((x, y) => (y.week + x.channel).localeCompare(x.week + y.channel));
}
const ratio = (a, b) => (b ? Math.round((100 * a) / b) + " %" : "N/D");
module.exports = { kpis, kpiText, compareText, isTest, funnel, weekOf, ratio };
