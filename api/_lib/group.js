// Group IV pricing (V12 owner policy). Single implementation used by /api/request (quote) and /api/group-deposit (charge).
// Rules come only from api/_catalog.json (groupIv): 6+ participants choosing eligible drips pay pricePerPerson each,
// any mix; NAD+ keeps its own catalog price and does not count toward the minimum; deposit = depositShare of the total.
// Amounts are integer cents. The browser never sends a price: only drip keys and quantities.
const CATALOG = require("../_catalog.json");
const G = CATALOG.groupIv;
const S = CATALOG.services;

const ALLOWED = new Set([...G.eligible, ...G.separatePrice]);

// items: { "iv-hydration": 4, "iv-glow": 3, "iv-nad": 1 } (strings or numbers). Unknown keys or bad quantities -> error.
function parseItems(raw) {
  let obj = raw;
  if (typeof raw === "string") {
    try { obj = JSON.parse(raw); } catch {
      obj = {};
      for (const part of raw.split(",")) { const [k, q] = part.split(":"); if (k) obj[k.trim()] = q; }
    }
  }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return { error: "items" };
  const items = {};
  for (const [k, v] of Object.entries(obj)) {
    if (!ALLOWED.has(k)) return { error: "items" };
    const q = Number(v);
    if (!Number.isInteger(q) || q < 0 || q > G.maxPeople) return { error: "items" };
    if (q > 0) items[k] = q;
  }
  return { items };
}

function quote(items) {
  let eligible = 0, separate = 0, totalC = 0, listC = 0;
  const lines = [];
  for (const k of [...G.eligible, ...G.separatePrice]) {
    const q = items[k] || 0;
    if (!q) continue;
    const isEligible = G.eligible.includes(k);
    if (isEligible) eligible += q; else separate += q;
    lines.push({ k, q, eligible: isEligible, listC: S[k].price * 100 });
    listC += q * S[k].price * 100;
  }
  const people = eligible + separate;
  const group = eligible >= G.minEligible;
  for (const l of lines) {
    l.unitC = group && l.eligible ? G.pricePerPerson * 100 : l.listC;
    l.subtotalC = l.unitC * l.q;
    totalC += l.subtotalC;
  }
  const depositC = Math.round(totalC * G.depositShare);
  return {
    group, people, eligible, separate, lines,
    totalC, listC, savingsC: listC - totalC, depositC, balanceC: totalC - depositC,
    perPersonC: G.pricePerPerson * 100, minEligible: G.minEligible, maxPeople: G.maxPeople,
    valid: people >= 1 && people <= G.maxPeople,
  };
}

const usd = (c) => "$" + (c / 100).toLocaleString("en-US", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });

function summary(q, lang) {
  const es = lang === "es";
  const rows = q.lines.map((l) => `${l.q} × ${S[l.k][es ? "es" : "en"]} @ ${usd(l.unitC)} = ${usd(l.subtotalC)}`);
  rows.push(
    `${es ? "Total" : "Total"}: ${usd(q.totalC)} USD (${es ? "impuestos incluidos" : "tax included"})`,
    `${es ? "Ahorro frente a precio individual" : "Savings vs. individual price"}: ${usd(q.savingsC)}`,
    `${es ? "Anticipo 50% (solo después de confirmar)" : "50% deposit (only after we confirm)"}: ${usd(q.depositC)}`,
    `${es ? "Saldo" : "Balance"}: ${usd(q.balanceC)}`,
  );
  return rows.join("\n");
}

module.exports = { G, parseItems, quote, summary, usd };

// Team-only confirmation link: HMAC of the folio with the register key (never sent to the client or analytics).
function sign(store, ref) {
  return require("crypto").createHmac("sha256", store.key).update("grp|" + ref).digest("hex").slice(0, 32);
}
function verifySig(store, ref, sig) {
  const a = Buffer.from(sign(store, ref)), b = Buffer.from(String(sig || ""));
  return a.length === b.length && require("crypto").timingSafeEqual(a, b);
}
module.exports.sign = sign;
module.exports.verifySig = verifySig;
