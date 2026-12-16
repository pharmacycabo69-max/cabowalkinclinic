// V2 staff MFA: time-based one-time codes (RFC 6238, SHA-1, 6 digits, 30 s), the standard used by authenticator apps.
// No message is ever sent: the code comes from the staff member's own authenticator app. No dependencies.
const crypto = require("crypto");
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function b32encode(buf) {
  let bits = 0, val = 0, out = "";
  for (const b of buf) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31];
  return out;
}
function b32decode(s) {
  const clean = String(s || "").toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0, val = 0; const out = [];
  for (const ch of clean) { val = (val << 5) | B32.indexOf(ch); bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(out);
}
const newSecret = () => b32encode(crypto.randomBytes(20));
const stepOf = (ms = Date.now()) => Math.floor(ms / 1000 / 30);
function codeAt(secret, step) {
  const msg = Buffer.alloc(8); msg.writeUInt32BE(Math.floor(step / 2 ** 32), 0); msg.writeUInt32BE(step >>> 0, 4);
  const hm = crypto.createHmac("sha1", b32decode(secret)).update(msg).digest();
  const o = hm[hm.length - 1] & 15;
  return String(((hm.readUInt32BE(o) & 0x7fffffff) % 1e6)).padStart(6, "0");
}
// returns the matching step (current one, or one step before/after for clock drift) or -1
function verify(secret, code, ms = Date.now()) {
  const c = String(code || "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(c)) return -1;
  const s = stepOf(ms);
  for (const d of [0, -1, 1]) {
    const a = Buffer.from(codeAt(secret, s + d)), b = Buffer.from(c);
    if (crypto.timingSafeEqual(a, b)) return s + d;
  }
  return -1;
}
const uri = (secret, email) => `otpauth://totp/${encodeURIComponent("Cabo Walk-In Clinic team:" + email)}?secret=${secret}&issuer=${encodeURIComponent("Cabo Walk-In Clinic team")}&digits=6&period=30`;
module.exports = { newSecret, codeAt, verify, stepOf, uri, b32encode, b32decode };
