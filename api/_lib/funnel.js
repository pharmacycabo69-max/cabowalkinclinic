// V31 first-party booking funnel (owner approval 2026-12-26). Aggregated daily counters ONLY: no IP, no cookie,
// no folio, no service, no free text. The browser may report a fixed list of events (see EVENTS); anything else is
// ignored. Requests and payments are NOT counted here: they come from the register (kpi.js), which is signed and
// reconciled. Kill switch / opt-in: env FUNNEL=on (off by default). Counters expire after 120 days.
const TTL = 120 * 86400;
const LANGS = ["en", "es"];
// event -> allowed sub-values
const EVENTS = {
  open: ["page", "modal"], // wizard shown: on /book/ (page) or as a window from any page (modal)
  step: ["1", "2", "3", "4"], // 1 service, 2 date & time, 3 contact details, 4 review
  error: ["name", "phone", "email", "location"], // which field failed validation (never its value)
  submit: ["pay", "request", "whatsapp"], // the button the visitor pressed on the last step
};
const on = () => process.env.FUNNEL === "on";

// calendar day in Los Cabos (America/Mazatlan, UTC-7, no DST)
function day(ts) { return new Date(ts - 7 * 3600 * 1000).toISOString().slice(0, 10); }

function clean(b) {
  if (!b || typeof b !== "object") return null;
  const e = String(b.e || ""), s = String(b.s || ""), l = String(b.l || "");
  if (!EVENTS[e] || !EVENTS[e].includes(s) || !LANGS.includes(l)) return null;
  return { e, s, l };
}

const keyOf = (d, x) => `funnel:${d}:${x.e}:${x.s}:${x.l}`;

async function record(store, body, now = Date.now()) {
  const x = clean(body);
  if (!x) return false;
  await store.kv.incr(keyOf(day(now), x), TTL);
  return true;
}

function allKeys(d) {
  const out = [];
  for (const e of Object.keys(EVENTS)) for (const s of EVENTS[e]) for (const l of LANGS) out.push({ k: keyOf(d, { e, s, l }), e, s, l });
  return out;
}

// totals for the last `days` calendar days (today included): { "open:page": n, "step:2": n, ... , byLang: { en, es } }
async function totals(store, now, days) {
  const t = { byLang: { en: 0, es: 0 } };
  for (let i = 0; i < days; i++) {
    const ks = allKeys(day(now - i * 86400 * 1000));
    const vals = store.kv.mget ? await store.kv.mget(ks.map((x) => x.k)) : await Promise.all(ks.map((x) => store.kv.get(x.k)));
    ks.forEach((x, j) => {
      const n = +(vals[j] || 0);
      if (!n) return;
      t[`${x.e}:${x.s}`] = (t[`${x.e}:${x.s}`] || 0) + n;
      if (x.e === "open") t.byLang[x.l] += n;
    });
  }
  return t;
}

const pct = (a, b) => (b ? `${Math.round((100 * a) / b)} %` : "N/D");

function text(t, days, reg) {
  const g = (k) => t[k] || 0;
  const opened = g("open:page") + g("open:modal");
  const lines = [
    `Last ${days} day(s): booking opened ${opened} (page ${g("open:page")}, window ${g("open:modal")}; EN ${t.byLang.en}, ES ${t.byLang.es})`,
    `  step 1 service ${g("step:1")} · step 2 date & time ${g("step:2")} · step 3 contact ${g("step:3")} · step 4 review ${g("step:4")} (${pct(g("step:4"), opened)} of opened)`,
    `  pressed: pay ${g("submit:pay")} · request ${g("submit:request")} · WhatsApp ${g("submit:whatsapp")} · field errors: name ${g("error:name")}, phone ${g("error:phone")}, email ${g("error:email")}, location ${g("error:location")}`,
  ];
  if (reg) lines.push(`  register (signed, test folios apart): ${reg.requests} request(s) · ${reg.paid} paid`);
  return lines.join("\n");
}

module.exports = { EVENTS, on, day, clean, record, totals, text, TTL };
