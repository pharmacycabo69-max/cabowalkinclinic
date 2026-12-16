// V2 Entrega 3 — partner (B2B) requests become ONE CRM task per property+contact, with an owner and a reminder.
// Dedupe key = hash of the normalized company + email domain: a second form from the same desk adds a touch, never a
// second task. Nothing is sent to anyone: drafts live in .private/. Partners never see patients; no commissions.
// Flag B2B_CRM (off in production). The contact's personal data stays sealed in the request folio, not here.
const crypto = require("crypto");
const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const KEEP = 400 * 86400;
const STAGES = ["new", "contacted", "meeting", "agreement_draft", "active", "paused", "closed"];
function b2bKey(company, email) {
  const dom = String(email || "").toLowerCase().split("@")[1] || "";
  return crypto.createHash("sha256").update(norm(company) + "|" + dom).digest("hex").slice(0, 24);
}
async function b2bUpsert(store, o, at = Date.now()) {
  const id = b2bKey(o.company, o.email), k = "b2b:" + id;
  const raw = await store.kv.get(k);
  const iso = new Date(at).toISOString();
  if (raw) {
    const t = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!t.refs.includes(o.ref)) t.refs.push(o.ref);
    t.touches = (t.touches || 1) + 1; t.lastAt = iso;
    await store.kv.set(k, JSON.stringify(t), KEEP);
    return { id, dup: true, task: t };
  }
  const t = { id, company: String(o.company || "").slice(0, 120), stage: "new", owner: process.env.B2B_OWNER ? "assigned" : "", refs: [o.ref], touches: 1,
    source: (o.src && o.src.utm_source) || "", createdAt: iso, lastAt: iso, dueAt: new Date(at + 24 * 3600e3).toISOString(),
    task: "Call the property within 1 business day; confirm guest access rules (coverage, access and partnership are separate)" };
  await store.kv.set(k, JSON.stringify(t), KEEP);
  await store.kv.push("idx:b2b", id, 500);
  return { id, dup: false, task: t };
}
async function b2bList(store) {
  const ids = [...new Set(await store.kv.range("idx:b2b", 200))];
  const out = [];
  for (const id of ids) { const r = await store.kv.get("b2b:" + id); if (r) out.push(typeof r === "string" ? JSON.parse(r) : r); }
  return out;
}
async function b2bSet(store, id, patch) {
  const r = await store.kv.get("b2b:" + id); if (!r) return null;
  const t = typeof r === "string" ? JSON.parse(r) : r;
  if (patch.stage && STAGES.includes(patch.stage)) t.stage = patch.stage;
  if (patch.owner !== undefined) t.owner = String(patch.owner).slice(0, 80);
  t.lastAt = new Date().toISOString();
  await store.kv.set("b2b:" + id, JSON.stringify(t), KEEP);
  return t;
}
module.exports = { b2bKey, b2bUpsert, b2bList, b2bSet, STAGES, norm };
