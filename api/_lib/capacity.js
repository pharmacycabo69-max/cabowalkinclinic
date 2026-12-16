// V2 T07 (owner, 2026-12-15) — availability and capacity engine, DEVELOPMENT ONLY (flag CAPACITY, off in production).
// Until availability is synchronized with the real agenda, the public booking keeps "preferred time, confirmed by the
// team": nothing here is called by the wizard or by checkout.
//
// Model: each booking holds specific people (doctor / nurse) and, at the clinic, a room or IV chair, for the service
// duration plus travel out and back for visits at a hotel, villa or home. One doctor's booking never blocks the clinic:
// the engine looks for any other free person with working hours that cover the whole block. Holds expire (15 min) and
// writes are serialized per day with a short lock, so two requests for the last place cannot both win.
// Durations, staff, hours and travel times are ADMIN SETTINGS (defaults below are placeholders to be set by the owner,
// never published as service durations).
const LOCK_S = 5, HOLD_MIN = 15, KEEP = 120 * 86400;

const DEFAULT = {
  step: 15, // minutes between start times
  staff: [
    { id: "dr1", role: "doctor", label: "Doctor 1" },
    { id: "dr2", role: "doctor", label: "Doctor 2" },
    { id: "rn1", role: "nurse", label: "Nurse 1" },
    { id: "rn2", role: "nurse", label: "Nurse 2" },
  ],
  // working hours per person and weekday (0 = Sunday), Cabo local time; "*" applies to anyone not listed
  hours: { "*": { 0: [["09:00", "23:00"]], 1: [["09:00", "23:00"]], 2: [["09:00", "23:00"]], 3: [["09:00", "23:00"]], 4: [["09:00", "23:00"]], 5: [["09:00", "23:00"]], 6: [["09:00", "23:00"]] } },
  rooms: { consult: 2, ivChair: 3 }, // clinic resources
  // minutes; needs = people per role; room only at the clinic; mobile = travel applies when at the guest's place
  services: {
    "clinic-consult": { dur: 30, needs: { doctor: 1 }, room: "consult" },
    "video-consult": { dur: 20, needs: { doctor: 1 } },
    "home-doctor": { dur: 45, needs: { doctor: 1 }, mobile: true },
    "nursing": { dur: 60, needs: { nurse: 1 }, mobile: true },
    "iv": { dur: 60, needs: { nurse: 1 }, room: "ivChair", mobile: true }, // every individual IV (iv-*)
    "iv-nad": { dur: 120, needs: { nurse: 1 }, room: "ivChair", mobile: true },
    "iv-group": { dur: 60, perPerson: 10, nursePer: 4, needs: { doctor: 1 }, mobile: true }, // nurses = ceil(people / nursePer)
  },
  travel: { default: 30, "Médano": 15, "Marina · Centro": 15, "San José del Cabo": 45, "Costa Palmas · La Ribera": 90, "Los Cerritos · El Pescadero": 90 },
};

const toMin = (hhmm) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm)); return m ? +m[1] * 60 + +m[2] : NaN; };
const fmt = (n) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
const weekday = (date) => new Date(date + "T12:00:00Z").getUTCDay();

function validate(cfg) {
  const e = [];
  if (!cfg || typeof cfg !== "object") return ["config must be an object"];
  if (!Array.isArray(cfg.staff) || !cfg.staff.length) e.push("staff: at least one person");
  const ids = new Set();
  for (const s of cfg.staff || []) { if (!/^[a-z0-9_-]{2,20}$/.test(s.id || "")) e.push("staff id: " + s.id); if (ids.has(s.id)) e.push("duplicate staff id " + s.id); ids.add(s.id); if (!["doctor", "nurse"].includes(s.role)) e.push("role: " + s.role); }
  for (const [who, days] of Object.entries(cfg.hours || {})) for (const [d, ranges] of Object.entries(days)) for (const [a, b] of ranges) if (!(toMin(a) < toMin(b)) || toMin(b) > 24 * 60 || !(+d >= 0 && +d <= 6)) e.push(`hours ${who} ${d}: ${a}-${b}`);
  for (const [k, s] of Object.entries(cfg.services || {})) if (!(s.dur > 0 && s.dur <= 600)) e.push("duration " + k);
  if (!(cfg.step >= 5 && cfg.step <= 60)) e.push("step");
  return e;
}
function serviceRule(cfg, key) { return cfg.services[key] || (/^iv-/.test(key) && key !== "iv-group" ? cfg.services.iv : null); }
function need(cfg, key, o = {}) {
  const r = serviceRule(cfg, key); if (!r) return null;
  const n = { ...r.needs }; let dur = r.dur;
  if (key === "iv-group") { const p = Math.max(6, +o.people || 6); n.nurse = Math.ceil(p / (r.nursePer || 4)); dur = r.dur + Math.ceil(p / n.nurse) * (r.perPerson || 10); }
  const atPlace = r.mobile && o.place !== "clinic";
  const travel = atPlace ? (cfg.travel[o.zone] != null ? cfg.travel[o.zone] : cfg.travel.default) : 0;
  return { needs: n, dur, travel, room: atPlace ? null : r.room || null };
}
function worksDuring(cfg, staffId, date, a, b) {
  const h = (cfg.hours[staffId] || cfg.hours["*"] || {})[weekday(date)] || [];
  return h.some(([s, e]) => toMin(s) <= a && b <= toMin(e));
}
const live = (bk, now) => bk.status === "confirmed" || (bk.status === "hold" && bk.exp > now);
const overlaps = (x, a, b) => x.a < b && a < x.b;

// try to assign people (and a room) for [start - travel, start + dur + travel]
function assign(cfg, day, date, key, start, o, now) {
  const nd = need(cfg, key, o); if (!nd) return { ok: false, why: "unknown service" };
  const a = start - nd.travel, b = start + nd.dur + nd.travel, act = day.filter((x) => live(x, now));
  if (a < 0 || b > 24 * 60) return { ok: false, why: "outside the day" };
  const staff = [];
  for (const [role, count] of Object.entries(nd.needs)) {
    const free = cfg.staff.filter((s) => s.role === role && worksDuring(cfg, s.id, date, a, b) && !act.some((x) => x.staff.includes(s.id) && overlaps(x, a, b)));
    if (free.length < count) return { ok: false, why: `no ${role} free`, freeOf: { [role]: free.length } };
    staff.push(...free.slice(0, count).map((s) => s.id));
  }
  if (nd.room) { const used = act.filter((x) => x.room === nd.room && overlaps(x, start, start + nd.dur)).length; if (used >= (cfg.rooms[nd.room] || 0)) return { ok: false, why: "no " + nd.room + " free" }; }
  return { ok: true, a, b, staff, room: nd.room, travel: nd.travel, dur: nd.dur };
}

function engine(store, opts = {}) {
  const kv = store.kv, nowFn = opts.now || (() => Date.now());
  const getJ = async (k) => { const v = await kv.get(k); return v ? (typeof v === "string" ? JSON.parse(v) : v) : null; };
  async function config() { return (await getJ("cap:config")) || DEFAULT; }
  async function setConfig(cfg, by) { const e = validate(cfg); if (e.length) return { ok: false, errors: e }; await kv.set("cap:config", JSON.stringify({ ...cfg, updatedBy: by, updatedAt: new Date().toISOString() }), KEEP); return { ok: true }; }
  const dayKey = (date) => "cap:day:" + date;
  async function day(date) { return (await getJ(dayKey(date))) || []; }
  async function withLock(date, fn) {
    for (let i = 0; i < 40; i++) {
      if (await kv.setIfAbsent("cap:lock:" + date, "1", LOCK_S)) { try { return await fn(); } finally { await kv.del("cap:lock:" + date); } }
      await new Promise((r) => setTimeout(r, 25 + Math.random() * 50));
    }
    return { ok: false, why: "busy, try again" };
  }
  // free start times for a service on a date (and how many people of the limiting role are still free)
  async function availability(date, key, o = {}) {
    const cfg = await config(), d = await day(date), now = nowFn(), out = [];
    for (let t = 0; t < 24 * 60; t += cfg.step) { const r = assign(cfg, d, date, key, t, o, now); if (r.ok) out.push(fmt(t)); }
    return out;
  }
  async function hold(date, time, key, o = {}) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(toMin(time))) return { ok: false, why: "bad date or time" };
    return withLock(date, async () => {
      const cfg = await config(), now = nowFn(), d = (await day(date)).filter((x) => live(x, now)); // expired holds are dropped here
      const r = assign(cfg, d, date, key, toMin(time), o, now);
      if (!r.ok) return r;
      const bk = { id: "bk_" + require("crypto").randomBytes(6).toString("hex"), service: key, time, a: r.a, b: r.b, staff: r.staff, room: r.room, status: "hold", exp: now + HOLD_MIN * 60e3, ref: o.ref || "" };
      d.push(bk); await kv.set(dayKey(date), JSON.stringify(d), KEEP);
      return { ok: true, booking: bk, travel: r.travel, dur: r.dur };
    });
  }
  async function setStatus(date, id, status) {
    return withLock(date, async () => {
      const now = nowFn(), d = (await day(date)).filter((x) => live(x, now)), bk = d.find((x) => x.id === id);
      if (!bk) return { ok: false, why: "not found or expired" };
      if (status === "released") d.splice(d.indexOf(bk), 1); else bk.status = status;
      await kv.set(dayKey(date), JSON.stringify(d), KEEP);
      return { ok: true, booking: bk };
    });
  }
  return { config, setConfig, day, availability, hold, confirm: (date, id) => setStatus(date, id, "confirmed"), release: (date, id) => setStatus(date, id, "released") };
}

module.exports = { DEFAULT, validate, need, assign, engine, toMin, fmt, HOLD_MIN };
