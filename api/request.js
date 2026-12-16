// POST /api/request — booking requests, quotes, insurance checks and partnership requests (V6 §12, §14).
// Nothing is charged here. Each request gets an opaque folio, is stored in the persistent register (when configured)
// and is sent to the team (email, CRM webhook, internal WhatsApp). The answer says "received" ONLY if it was stored or
// at least one team channel accepted it; otherwise the page offers WhatsApp/phone and says it was not registered.
// No clinical data is requested; access notes are sealed and only go to the team email. Nothing goes to analytics or ads.
const crypto = require("crypto");
const CATALOG = require("./_catalog.json");
const { getStore, seal, newFolio, saveRecord, loadRecord, setStatus, nowIso } = require("./_lib/store");
const { emailTeamDetail, emailClient, toCrm, whatsappSend } = require("./_lib/notify");
const { folioUrl } = require("./_lib/folio");
const GROUP = require("./_lib/group");
const { flag } = require("./_lib/flags");
const { b2bUpsert } = require("./_lib/b2b");
const SITE = process.env.SITE_URL || "https://www.cabowalkinclinic.com";

const WA = CATALOG.business.whatsapp;
const DUP_WINDOW_S = 15 * 60;
const RATE_PER_HOUR = 8;

const clean = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n);

function cabToday() {
  const p = {};
  new Intl.DateTimeFormat("en-US", { timeZone: "America/Mazatlan", year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(new Date()).forEach((x) => { p[x.type] = x.value; });
  return `${p.year}-${p.month}-${p.day}`;
}
function addDays(isoDate, n) {
  const d = new Date(isoDate + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
}

function validate(b) {
  const e = {};
  const service = clean(b.service, 40);
  const s = Object.prototype.hasOwnProperty.call(CATALOG.services, service) ? CATALOG.services[service] : null;
  if (!s || service === "test-pago") e.service = "unknown";
  const lang = b.lang === "es" ? "es" : "en";
  const name = clean(b.name, 100);
  const phone = clean(b.phone, 40);
  const email = clean(b.email, 120);
  const location = clean(b.location, 200);
  const date = clean(b.date, 10);
  const time = clean(b.time, 5);
  if (name.length < 2) e.name = "required";
  if (phone.replace(/\D/g, "").length < 7) e.phone = "invalid";
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) e.email = "invalid";
  // V12 group IV: drip keys + quantities only; the server prices them from the catalog
  let items = null, quote = null, setting = "";
  if (service === "iv-group") {
    setting = clean(b.setting, 10);
    if (!GROUP.G.settings.includes(setting)) e.setting = "invalid";
    const p = GROUP.parseItems(b.items);
    if (p.error) e.items = "invalid";
    else {
      items = p.items; quote = GROUP.quote(items);
      if (!quote.valid) e.items = "invalid";
      else if (!quote.group) e.items = "min_group";
    }
    if (!date) e.date = "required";
  }
  if (s && s.kind === "mobile" && !location && !(service === "iv-group" && setting === "clinic")) e.location = "required";
  if (date) {
    const today = cabToday();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today || date > addDays(today, 120)) e.date = "invalid";
  }
  if (time && !/^(ASAP|\d{2}:\d{2})$/.test(time)) e.time = "invalid";
  if (s && s.kind === "b2b" && !clean(b.company, 120)) e.company = "required";
  return {
    errors: e,
    data: {
      service, s, lang, name, phone, email, location, date, time,
      notes: clean(b.notes, 500),
      company: clean(b.company, 120),
      role: clean(b.role, 80),
      insurer: clean(b.insurer, 80),
      people: quote ? quote.people : Math.max(0, Math.min(50, parseInt(b.people, 10) || 0)),
      items, quote, setting,
      src: { utm_source: clean(b.utm_source, 60), utm_campaign: clean(b.utm_campaign, 120), entry: process.env.LANDING_STATS === "on" && /^\/[a-z0-9\/-]{0,99}$/.test(String(b.entry || "")) ? String(b.entry) : "", domain: "cabowalkinclinic.com" },
    },
  };
}

function waLink(lang, ref, label) {
  const t = lang === "es" ? `Hola, envié la solicitud ${ref} (${label}).` : `Hi, I sent request ${ref} (${label}).`;
  return `https://wa.me/${WA}?text=${encodeURIComponent(t)}`;
}

function teamText(ref, d, label, intent) {
  const when = [d.date, d.time === "ASAP" ? "earliest available" : d.time].filter(Boolean).join(" ") || "not specified";
  const lines = [
    `New request ${ref}: ${label}`,
    intent === "pay" ? `Status: the patient is opening the card payment page. A separate "Paid booking" email confirms the payment; if it never arrives, call the patient.` : `Status: received — pending confirmation (nothing charged)`,
    `Preferred: ${when} (Cabo time)`,
    `Name: ${d.name}`,
    `Phone / WhatsApp: ${d.phone}  https://wa.me/${d.phone.replace(/\D/g, "")}`,
    `Email: ${d.email || "-"}`,
  ];
  if (d.location) lines.push(`Location: ${d.location}`);
  if (d.company) lines.push(`Company: ${d.company}${d.role ? " (" + d.role + ")" : ""}`);
  if (d.insurer) lines.push(`Insurer (as typed): ${d.insurer}`);
  if (d.people) lines.push(`People: ${d.people}`);
  if (d.src && (d.src.utm_source || d.src.utm_campaign)) lines.push(`Source: ${[d.src.utm_source, d.src.utm_campaign].filter(Boolean).join(" / ")}`);
  if (d.notes) lines.push(`Access / business notes: ${d.notes}`);
  if (d.quote) {
    lines.push("", `GROUP IV QUOTE (${d.setting}, ${d.quote.people} people)`, GROUP.summary(d.quote, "en"));
    if (d.sameDay) lines.push(`Other group requests for this date: ${d.sameDay} — check team capacity.`);
    lines.push("Before charging: confirm venue access, staff, supplies, location and capacity. Each participant needs an individual medical assessment before any IV.");
    if (d.confirmUrl) lines.push(`Team only — confirm and create the 50% deposit link: ${d.confirmUrl}`);
    else lines.push("Deposit link: not available (register not configured). Quote manually.");
  }
  lines.push(`Language: ${d.lang.toUpperCase()}`, `Amount: ${d.quote ? "group quote above (nothing paid yet)" : d.s.price ? "$" + d.s.price + " USD tax incl." + (intent === "pay" ? (CATALOG.depositShare === 1 ? " · full price being paid online by card, nothing to collect at the service" : " · deposit being paid online, balance at the service") : " · nothing paid yet") : "by quote · nothing paid yet"}`);
  if (d.folioUrl) lines.push(`Team only (sign-in required) — folio status, payments and attention: ${d.folioUrl}`);
  lines.push("", "Next: assign a responsible, contact the patient, confirm availability and log each step in the folio link. Do not reply with clinical details by email.");
  return lines.join("\n");
}

function clientText(ref, d, label) {
  if (d.quote) {
    const es = d.lang === "es";
    return (es
      ? `Recibimos tu solicitud de grupo ${ref}: ${label}, ${d.quote.people} personas, ${d.date}.
Estado: recibida, pendiente de confirmación. No se ha cobrado nada.

Cotización estimada:
${GROUP.summary(d.quote, "es")}

Antes de cobrar confirmamos acceso al lugar, personal, materiales y capacidad. Después te enviamos un enlace seguro para el anticipo del 50%, con el total y el saldo. La valoración médica individual se hace el día del servicio, antes de cada suero; el médico puede decidir que un suero no es adecuado para alguien. No garantizamos el acceso a ningún hotel; si el lugar niega el acceso y no podemos prestar el servicio, se reembolsa lo pagado por el servicio no prestado.
WhatsApp: +52 624 226 1023 (responde por WhatsApp; este correo no recibe respuestas)

Cabo Walk-In Clinic`
      : `We received your group request ${ref}: ${label}, ${d.quote.people} people, ${d.date}.
Status: received, pending confirmation. Nothing has been charged.

Estimated quote:
${GROUP.summary(d.quote, "en")}

Before any charge we confirm venue access, staff, supplies and capacity. Then we send a secure link for the 50% deposit, showing the total and the balance. The individual medical assessment happens on the day of the service, before each IV; the physician may decide an IV is not appropriate for someone. We cannot guarantee access to any hotel; if the venue denies access and we cannot provide the service, the amount paid for the service not provided is refunded.
WhatsApp: +52 624 226 1023 (please reply on WhatsApp; this email address does not receive replies)

Cabo Walk-In Clinic`);
  }
  return d.lang === "es"
    ? `Recibimos tu solicitud ${ref}: ${label}.\nEstado: recibida, pendiente de confirmación. Todavía no está confirmada ni se ha cobrado nada.\nTe contactaremos por WhatsApp o teléfono para confirmar disponibilidad.\nWhatsApp: +52 624 226 1023 (responde por WhatsApp; este correo no recibe respuestas)\nSi es una emergencia, llama al 911.\n\nCabo Walk-In Clinic`
    : `We received your request ${ref}: ${label}.\nStatus: received, pending confirmation. It is not confirmed yet and nothing has been charged.\nWe will contact you by WhatsApp or phone to confirm availability.\nWhatsApp: +52 624 226 1023 (please reply on WhatsApp; this email address does not receive replies)\nIf this is an emergency, call 911.\n\nCabo Walk-In Clinic`;
}

async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ ok: false, error: "method" }); }
  let b = req.body || {};
  if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = {}; } }
  if (b.website) return res.status(400).json({ ok: false, error: "rejected" }); // honeypot field, hidden from people

  const { errors, data } = validate(b);
  if (Object.keys(errors).length) return res.status(400).json({ ok: false, errors });
  const label = data.s[data.lang] || data.s.en;
  // intent "pay": the visitor is about to open the card deposit page; the folio links the payment to this request
  const intent = b.intent === "pay" && (data.s.payment === "deposit" || data.s.payment === "optional") ? "pay" : "request";
  const store = getStore();

  // rate limit and duplicate protection (only possible with the register)
  const ipHash = crypto.createHash("sha256").update(String(req.headers["x-forwarded-for"] || "").split(",")[0] + "|cwc").digest("hex").slice(0, 16);
  const dupHash = crypto.createHash("sha256").update([data.phone.replace(/\D/g, ""), data.service, data.date].join("|")).digest("hex").slice(0, 24);
  let ref = newFolio();
  if (store) {
    try {
      const n = await store.kv.incr(`rl:${ipHash}:${new Date().toISOString().slice(0, 13)}`, 3600);
      if (n > RATE_PER_HOUR) return res.status(429).json({ ok: false, error: "rate" });
      const fresh = await store.kv.setIfAbsent(`dup:${dupHash}`, ref, DUP_WINDOW_S);
      if (!fresh) {
        const prev = await store.kv.get(`dup:${dupHash}`);
        if (prev) {
          const old = await loadRecord(store, prev).catch(() => null);
          return res.status(200).json({ ok: true, ref: prev, duplicate: true, saved: true, delivered: !!(old && !old.notifyPending), status: "received_pending_confirmation", whatsapp: waLink(data.lang, prev, label) });
        }
      }
    } catch { /* store down: continue without it, the email is still sent */ }
  }

  const rec = {
    ref, service: data.service, group: data.s.group, status: intent === "pay" ? "payment_pending" : "received", createdAt: nowIso(), updatedAt: nowIso(), lang: data.lang,
    src: data.src, notified: { email: false, crm: false, whatsapp: false },
    ...(data.quote ? { quote: { people: data.quote.people, eligible: data.quote.eligible, separate: data.quote.separate, totalC: data.quote.totalC, depositC: data.quote.depositC, balanceC: data.quote.balanceC, setting: data.setting, date: data.date, validUntil: [addDays(cabToday(), CATALOG.groupIv.quoteValidDays), data.date].sort()[0] } } : {}), history: [{ at: nowIso(), status: intent === "pay" ? "payment_pending" : "received" }],
  };
  let saved = false;
  if (store) {
    try {
      rec.sealed = seal(store, { name: data.name, phone: data.phone, email: data.email, location: data.location, notes: data.notes, company: data.company, role: data.role, insurer: data.insurer, people: data.people, date: data.date, time: data.time, items: data.items, setting: data.setting });
      await saveRecord(store, rec);
      await store.kv.push("idx:requests", ref, 1000);
      saved = true;
      if (data.quote) {
        const others = await store.kv.range(`grp:date:${data.date}`, 50).catch(() => []);
        data.sameDay = others.length;
        await store.kv.push(`grp:date:${data.date}`, ref, 50);
        await store.kv.push("idx:groups", ref, 500);
        data.confirmUrl = `${SITE}/api/group-deposit?ref=${ref}&sig=${GROUP.sign(store, ref)}`;
      }
      data.folioUrl = folioUrl(store, ref);
      if (data.s && data.s.kind === "b2b" && flag("B2B_CRM")) await b2bUpsert(store, { ref, company: data.company, email: data.email, src: data.src }).catch(() => console.error("b2b crm failed"));
    } catch { console.error("request store failed"); }
  }

  const subject = `[${ref}] ${intent === "pay" ? "Card payment started" : "New request"}: ${data.s.en}${data.date ? " — " + data.date : ""}`;
  const [mailR, crm, waR] = await Promise.all([
    emailTeamDetail(subject, teamText(ref, data, data.s.en, intent), `req-${ref}`),
    toCrm({ type: "request", ref, service: data.service, service_name: data.s.en, status: intent === "pay" ? "payment_pending" : "received", date: data.date, time: data.time, lang: data.lang, name: data.name, phone: data.phone, email: data.email, location: data.location, company: data.company, source: "cabowalkinclinic" }, `req-${ref}`),
    intent === "pay" ? Promise.resolve({ ok: false, reason: "not used for card payments (Stripe webhook notifies)" }) : whatsappSend(`🩺 New request ${ref}: ${data.s.en}${data.date ? " · " + data.date + " " + data.time : ""}. Details in the team email.`),
  ]);
  const mail = !!mailR.ok, wa = !!waR.ok;
  const evidence = { email: mail ? `accepted by provider${mailR.id ? " (id " + mailR.id.slice(0, 8) + "…)" : ""}` : "refused or not configured", whatsapp: wa ? "accepted by provider" : waR.reason || "failed" };
  const delivered = mail || crm || wa;
  if (saved) {
    try { await setStatus(store, ref, intent === "pay" ? "payment_pending" : "received", { notified: { email: mail, crm, whatsapp: wa }, notifyPending: !delivered, notifyEvidence: evidence, emailId: mailR.id || "" }); } catch {}
    if (!delivered) { try { await store.kv.push("idx:notify-retry", ref, 500); } catch {} }
    // channel evidence for the daily summary (reason text only: no tokens, numbers or patient data)
    try { await store.kv.set("health:channels:last", JSON.stringify({ at: nowIso(), ref, email: evidence.email, whatsapp: evidence.whatsapp, crm: crm ? "accepted" : "not configured or failed" }), 30 * 86400); } catch {}
  }
  if (!saved && !delivered) {
    console.error("request not registered: no store and no channel");
    return res.status(503).json({ ok: false, error: "not_registered", whatsapp: `https://wa.me/${WA}` });
  }
  if (data.email && intent === "request") await emailClient(data.email, data.lang === "es" ? `Solicitud ${ref} recibida — Cabo Walk-In Clinic` : `Request ${ref} received — Cabo Walk-In Clinic`, clientText(ref, data, label), `ack-${ref}`).catch(() => {});
  const q = data.quote ? { people: data.quote.people, totalC: data.quote.totalC, depositC: data.quote.depositC, balanceC: data.quote.balanceC, savingsC: data.quote.savingsC } : undefined;
  return res.status(200).json({ ok: true, ref, saved, delivered, duplicate: false, quote: q, status: intent === "pay" ? "payment_pending" : "received_pending_confirmation", whatsapp: waLink(data.lang, ref, label) });
}

module.exports = handler;
module.exports._validate = validate;
