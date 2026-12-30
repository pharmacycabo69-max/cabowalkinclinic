// /api/pay-status — what the /thanks/ page shows after Stripe (V28, owner prompt V6 §8 / V5 §5).
// A visit to /thanks/ is NOT proof of payment. The page asks this endpoint, which answers from the register that only
// the signed Stripe webhook writes to:
//   GET ?ref=CWC-XXXX-XXXX&sid=cs_...   -> { state: "paid" | "pending" | "unknown" }
// "paid" only when the webhook stored a payment for that folio from that exact Checkout Session. The session id is a
// long random value that only the payer's browser receives from Stripe (success_url {CHECKOUT_SESSION_ID}), so this
// cannot be used to look up arbitrary folios. No name, phone, amount, service or clinical detail is ever returned.
// Read-only: it never charges, refunds, notifies or changes a record. Cache-Control: no-store.
const { getStore, loadRecord } = require("./_lib/store");

const FOLIO = /^CWC-[2-9A-Z]{4}-[2-9A-Z]{4}$/;
const SID = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (req.method !== "GET") return res.status(405).end(JSON.stringify({ state: "unknown" }));
  const u = new URL(req.url, "https://x");
  const ref = String(u.searchParams.get("ref") || "");
  const sid = String(u.searchParams.get("sid") || "");
  if (!FOLIO.test(ref) || !SID.test(sid)) return res.status(400).end(JSON.stringify({ state: "unknown" }));
  const store = getStore();
  if (!store) return res.status(200).end(JSON.stringify({ state: "unknown" }));
  try {
    // light per-folio limit: the page polls a few times; anything beyond that is not a person waiting
    if ((await store.kv.incr(`ps:${ref}`, 3600)) > 60) return res.status(429).end(JSON.stringify({ state: "unknown" }));
    const rec = await loadRecord(store, ref);
    // the webhook stores rec.pay only after a verified "paid" session; a later refund does not undo that it was paid
    let state = rec && rec.pay && rec.pay.sessionId === sid ? "paid" : rec ? "pending" : "unknown";
    // approved-quote payments (api/quote.js) are kept apart in qpaid:<ref>, also written only by the signed webhook
    if (rec && state !== "paid") { const qp = await store.kv.range("qpaid:" + ref, 20).catch(() => []); if (qp.some((x) => { try { return JSON.parse(x).sessionId === sid; } catch { return false; } })) state = "paid"; }
    return res.status(200).end(JSON.stringify({ state }));
  } catch {
    return res.status(200).end(JSON.stringify({ state: "unknown" }));
  }
};
