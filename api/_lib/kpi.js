// KPIs for the daily summary (V12 §19). Pure function over register records: no names, phones, notes or drips.
// Money rules: "collected" = what Stripe confirmed (pay.cents, i.e. the deposit when only a deposit was paid).
// "Booked value" = catalog price (or the server group quote) of paid folios. Balance = booked - collected.
// A request without a payment is never a sale. Test folios are counted apart and never mixed with real ones.
const CATALOG = require("../_catalog.json");

const DAY = 24 * 3600 * 1000;
const usd = c => "$" + (c / 100).toFixed(2);

function isTest(rec, name) {
  if (/^test/i.test(rec.service || "")) return true;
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
    individual: { n: 0, c: 0 }, group: { n: 0, c: 0 }, byService: {}, bySource: {}, unconverted: 0, groupQuotes: 0, groupQuotedC: 0, orphan: 0 };
  for (const { rec, name } of records) {
    const t = Date.parse(rec.createdAt || "");
    const paidAt = rec.pay && Date.parse(rec.pay.paidAt || "");
    if (!(t >= since) && !(paidAt >= since)) continue;
    if (isTest(rec, name)) { k.tests++; continue; }
    if (rec.orphan) k.orphan++;
    if (t >= since) {
      k.requests++;
      k.status[rec.status] = (k.status[rec.status] || 0) + 1;
      const src = (rec.src && rec.src.utm_source) || "direct/organic";
      k.bySource[src] = (k.bySource[src] || 0) + 1;
      if (["received", "payment_pending", "payment_expired", "payment_failed"].includes(rec.status)) k.unconverted++;
      if (rec.quote) { k.groupQuotes++; k.groupQuotedC += rec.quote.totalC || 0; }
    }
    if (rec.pay && rec.pay.cents && paidAt >= since) {
      const c = rec.pay.cents, booked = Math.max(bookedCents(rec), c);
      k.paid++; k.collectedC += c; k.bookedC += booked; k.balanceC += booked - c;
      const bucket = rec.service === "iv-group" ? k.group : k.individual; bucket.n++; bucket.c += c;
      const s = (CATALOG.services[rec.service] || {}).en || rec.service || "?";
      k.byService[s] = (k.byService[s] || 0) + c;
    }
    if (rec.status === "refunded") { k.refunds++; k.refundedC += rec.refundedCents || 0; }
    if (rec.status === "disputed") k.disputes++;
  }
  return k;
}

function kpiText(k) {
  const list = o => Object.entries(o).sort((a, b) => b[1] - a[1]);
  return [
    `— Last ${k.days} day(s) —`,
    `Requests: ${k.requests} (tests excluded: ${k.tests})`,
    `By status: ${list(k.status).map(([s, n]) => `${s} ${n}`).join(", ") || "-"}`,
    `Not converted (no payment / pending confirmation): ${k.unconverted}`,
    `Payments confirmed by Stripe: ${k.paid} · collected ${usd(k.collectedC)} · booked value ${usd(k.bookedC)} · balance to collect at service ${usd(k.balanceC)}`,
    `Average ticket (booked value per paid folio): ${k.paid ? usd(Math.round(k.bookedC / k.paid)) : "-"}`,
    `Individual: ${k.individual.n} paid (${usd(k.individual.c)}) · Group: ${k.group.n} deposits (${usd(k.group.c)}) · group quotes requested: ${k.groupQuotes} (${usd(k.groupQuotedC)})`,
    `Collected by service: ${list(k.byService).map(([s, c]) => `${s} ${usd(c)}`).join(", ") || "-"}`,
    `Refunds: ${k.refunds} (${usd(k.refundedC)}) · disputes: ${k.disputes} · payments without request: ${k.orphan}`,
    `Source: ${list(k.bySource).map(([s, n]) => `${s} ${n}`).join(", ") || "-"}`,
  ].join("\n");
}

module.exports = { kpis, kpiText, isTest };
