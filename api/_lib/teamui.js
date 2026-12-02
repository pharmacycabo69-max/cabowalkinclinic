// Shared markup for team-only pages (/api/staff, /api/folio): noindex, no-store, no referrer, no third-party assets.
const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const usd = (c) => "$" + (c / 100).toFixed(2);
const cab = (iso) => { try { return new Intl.DateTimeFormat("en-US", { timeZone: "America/Mazatlan", dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)); } catch { return iso || ""; } };
const mins = (ms) => ms < 3600e3 ? `${Math.max(0, Math.round(ms / 60e3))} min` : ms < 48 * 3600e3 ? `${(ms / 3600e3).toFixed(1)} h` : `${Math.round(ms / 86400e3)} d`;

const CSS = `body{font:16px/1.5 system-ui,sans-serif;margin:0;background:#f5f7fa;color:#0b2a4a}main{max-width:760px;margin:0 auto;padding:18px 16px 40px}h1{font-size:21px;margin:0 0 4px}h2{font-size:17px;margin:22px 0 6px}
dl{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;background:#fff;border:1px solid #d9e1ea;border-radius:10px;padding:12px;margin:0}dt{color:#51606f}dd{margin:0;font-weight:600}
ul{background:#fff;border:1px solid #d9e1ea;border-radius:10px;padding:10px 10px 10px 28px;margin:0;font-size:14px}.st{display:inline-block;border-radius:999px;padding:2px 10px;font-size:13px;background:#e8eef5}.ok{background:#e3f4e8;color:#1b6b38}.bad{background:#fdecea;color:#a12622}.warn{background:#fff4e0;color:#7a4b00}
form{background:#fff;border:1px solid #d9e1ea;border-radius:10px;padding:12px;margin:0 0 10px}select,input{font:inherit;font-size:16px;width:100%;box-sizing:border-box;padding:10px;border:1px solid #c5d0dc;border-radius:8px;margin:4px 0 10px}
button,.btn{display:block;width:100%;box-sizing:border-box;text-align:center;font-size:17px;padding:13px;border-radius:10px;border:0;background:#0b2a4a;color:#fff;text-decoration:none;margin:8px 0;cursor:pointer}.wa{background:#1f8f4e}.line{background:#fff;color:#0b2a4a;border:1px solid #c5d0dc}.note{font-size:13px;color:#51606f}
.top{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:14px;margin:0 0 12px}.top form{border:0;padding:0;margin:0;background:none}.top button{width:auto;padding:6px 12px;font-size:14px;margin:0}
.q{display:block;background:#fff;border:1px solid #d9e1ea;border-radius:10px;padding:10px 12px;margin:0 0 8px;color:inherit;text-decoration:none}.q b{font-size:15px}.q small{display:block;color:#51606f}.late{border-left:5px solid #c62828}.tabs a{margin-right:12px}`;

function page(title, body, code = 200) {
  return { code, html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>${esc(title)}</title><style>${CSS}</style></head><body><main>${body}</main></body></html>` };
}
function send(res, p, extraHeaders = {}) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  for (const [k, v] of Object.entries(extraHeaders)) res.setHeader(k, v);
  return res.status(p.code).send(p.html);
}
function readBody(req) {
  let b = req.body || {};
  if (typeof b === "string") b = Object.fromEntries(new URLSearchParams(b));
  return b;
}
const query = (req) => req.query || Object.fromEntries(new URL(req.url || "/", "http://x").searchParams);
const topBar = (sess, short) => `<div class="top"><span>Signed in as <b>${esc(short(sess.email))}</b> · <a href="/api/staff">Team inbox</a></span><form method="post" action="/api/staff"><input type="hidden" name="action" value="logout"><input type="hidden" name="csrf" value="${esc(sess.csrf)}"><button type="submit" class="line">Sign out</button></form></div>`;

module.exports = { esc, usd, cab, mins, page, send, readBody, query, topBar };
