// Team-only folio links (V12.1). The link carries an HMAC of the folio made with the register key: it reveals no secret
// and only works for that folio. It is sent only in team emails, never to clients or analytics.
const crypto = require("crypto");
const SITE = process.env.SITE_URL || "https://www.cabowalkinclinic.com";

function folioSig(store, ref) {
  return crypto.createHmac("sha256", store.key).update("fol|" + ref).digest("hex").slice(0, 32);
}
function verifyFolioSig(store, ref, sig) {
  const a = Buffer.from(folioSig(store, ref)), b = Buffer.from(String(sig || ""));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const folioUrl = (store, ref) => `${SITE}/api/folio?ref=${encodeURIComponent(ref)}&sig=${folioSig(store, ref)}`;

// Attention states the team sets from the folio page. Separate from the payment status (never overwrites "paid").
const ATTENTION = {
  contacted: "Patient contacted",
  confirmed: "Availability confirmed with the patient",
  completed: "Service completed",
  cancelled: "Cancelled",
  no_show: "No-show",
  not_suitable: "Not suitable after medical assessment",
  not_concluded: "Not concluded (no reply or declined)",
  test: "Test or duplicate (excluded from KPIs)",
};
const OPEN_STATES = ["contacted", "confirmed"];
const CLOSED_STATES = ["completed", "cancelled", "no_show", "not_suitable", "not_concluded", "test"];
// how the team reached the patient (no free text: clinical details never go here)
const CONTACT = { channel: { whatsapp: "WhatsApp", phone: "Phone", email: "Email", in_person: "In person" }, outcome: { reached: "Reached", no_answer: "No answer", left_message: "Left a message" } };

module.exports = { folioSig, verifyFolioSig, folioUrl, ATTENTION, OPEN_STATES, CLOSED_STATES, CONTACT };
