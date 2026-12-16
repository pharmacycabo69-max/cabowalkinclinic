// V2 feature flags (owner V2, 2026-12-15): every new payment, portal, insurance, hospital, B2B and Clara change ships
// OFF in production and ON in preview/local for review. Turn one on in production only after the owner approves that
// module: set env FLAG_<NAME>=on (or off to force it off anywhere). Names are documented, values never logged.
const DEF = {
  PORTAL: [false, true],          // My Cabo Clinic patient portal (/api/portal)
  CONSOLE: [false, true],         // internal care console (/api/console)
  CARE_ANSWER: [false, true],     // Clara answers "which hospital do you work with?" by name
  B2B_CRM: [false, true],         // partner form -> CRM task with owner and dedupe
  PARTNER_QR: [false, true],      // revocable partner QR links (/api/r)
  CAPACITY: [false, true],       // T07 availability/capacity engine in the console (never used by public booking)
  STAY: [false, true],           // V2 hotel stay bar + "where are you staying?" booking step (book.v20.js asks /api/destinations on the production host)
  STAFF_MFA: [false, false],      // staff second factor (authenticator code) after the email link; test only until approved
  NO_TIP: [false, false],         // variant: no tip line at checkout
  CONFIRM_FIRST: [false, false],  // variant: mobile services confirm availability before any charge
};
function flag(name) {
  const v = String(process.env["FLAG_" + name] || "").toLowerCase();
  if (v === "on" || v === "1" || v === "true") return true;
  if (v === "off" || v === "0" || v === "false") return false;
  const d = DEF[name]; if (!d) return false;
  return process.env.VERCEL_ENV === "production" ? d[0] : d[1];
}
module.exports = { flag, NAMES: Object.keys(DEF) };
