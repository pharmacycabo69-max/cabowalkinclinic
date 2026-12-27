// POST /api/funnel — V31 first-party booking funnel counter (see api/_lib/funnel.js). Off unless FUNNEL=on.
// Stores nothing about the visitor: no IP, no cookie, no folio, no service, no text. Always answers 204 so the
// page never waits or shows an error; invalid events, other sites and known crawlers are ignored.
const { getStore } = require("./_lib/store");
const funnel = require("./_lib/funnel");

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|pagespeed|monitor/i;

function sameSite(req) {
  const o = String(req.headers.origin || req.headers.referer || "");
  let h = "";
  try { h = new URL(o).hostname; } catch { return false; }
  if (/(^|\.|-)cabowalkinclinic([.-]|$)/.test(h)) return true;
  return !process.env.VERCEL && (h === "localhost" || h === "127.0.0.1"); // local tests only
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).end(); }
  if (!funnel.on() || !sameSite(req) || BOT.test(String(req.headers["user-agent"] || ""))) return res.status(204).end();
  let b = req.body || {};
  if (typeof b === "string") { if (b.length > 300) return res.status(204).end(); try { b = JSON.parse(b); } catch { b = {}; } }
  const store = getStore();
  if (!store) return res.status(204).end();
  try { await funnel.record(store, b); } catch (e) { console.error("funnel: store unavailable"); }
  return res.status(204).end();
};
