// GET /api/destinations — hotel / villa / zone directory for Clara and the /home-doctor/ finder (V28, owner V6).
// Zones are always listed. Hotels marked `req` (a real place where guests can request a visit) are searchable everywhere and
// carry p:1 ("access confirmed after your request"); `active` hotels (access verified by the owner) carry v:1. Preview and
// local runs list every candidate. Nothing here is personal data; no query is logged.
const DATA = require("./_destinations.json");
const { flag } = require("./_lib/flags");

module.exports = (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("X-Robots-Tag", "noindex");
  if (req.method !== "GET") { res.setHeader("Cache-Control", "no-store"); return res.status(405).end("{}"); }
  const prod = process.env.VERCEL_ENV === "production";
  const hotels = DATA.hotels
    .filter((h) => h.active === true || h.req === true || !prod)
    .map((h) => ({ id: h.id, n: h.n, a: h.a, q: h.q, al: h.al, pr: h.pr, ...(h.active === true ? { v: 1 } : { p: 1 }) }));
  res.setHeader("Cache-Control", prod ? "public, max-age=300, s-maxage=3600" : "no-store");
  return res.status(200).end(JSON.stringify({ zones: DATA.zones, hotels, stay: flag("STAY") }));
};
