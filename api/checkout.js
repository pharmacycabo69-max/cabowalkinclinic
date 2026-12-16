// POST /api/checkout  (form field: option; optional ref = folio from /api/request)
// Creates a Stripe Checkout Session for the card payment of a clinic service and redirects to Stripe.
// Amounts come only from _catalog.json (server side); the browser sends the service key, never a price.
// V6 rules:
//  - only services whose catalog payment is "deposit" or "optional" can be charged online;
//  - video consultations are NOT charged with Stripe (telemedicine is listed as prohibited for Mexico): they go to the
//    request flow instead;
//  - the share is CATALOG.depositShare: 100% since 2026-12-07 (owner: pay in full at booking, 100% refund if we cannot
//    attend). Group IV keeps its own 50% deposit (api/group-deposit.js);
//  - every session carries an opaque folio (client_reference_id + metadata) and a Stripe idempotency key, expires in
//    60 minutes, and never includes notes, symptoms or ad identifiers.
// Requires env STRIPE_SECRET_KEY. Without it (or on any Stripe error) the visitor is sent to WhatsApp, as before.
const CATALOG = require("./_catalog.json");
const { getStore, seal, unseal, newFolio, loadRecord, saveRecord, setStatus, nowIso } = require("./_lib/store");
const { apiBase } = require("./_lib/notify");
const { flag } = require("./_lib/flags");
const DIR = require("./_destinations.json");

const SITE = process.env.SITE_URL || "https://www.cabowalkinclinic.com";
const clean = (v, n = 200) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const FOLIO = /^CWC-[2-9A-Z]{4}-[2-9A-Z]{4}$/;

const WA_FALLBACK = "https://wa.me/" + CATALOG.business.whatsapp + "?text=" +
  encodeURIComponent("Hi, I'd like to book a service at Cabo Walk-In Clinic");

function chargeable(key) {
  const s = Object.prototype.hasOwnProperty.call(CATALOG.services, key) ? CATALOG.services[key] : null;
  if (!s || !(s.price > 0)) return null;
  if (s.payment === "deposit" || s.payment === "optional") return s;
  return null;
}

// Optional tip (owner, 2026-12-06): 0/10/15/20 % of the service price (15 % pre-selected in the wizard) or a custom
// amount, charged as a separate line in the same card payment. Computed here from the catalog price; capped at 100 %.
const TIP_PCTS = [0, 10, 15, 20];
function tipCents(b, price) {
  const raw = clean(b.tip, 3);
  const pct = Number(raw);
  if (raw !== "" && TIP_PCTS.includes(pct)) return Math.round(price * pct);
  const usd = Number(clean(b.tip_usd, 10).replace(/[^0-9.]/g, ""));
  if (usd > 0 && Number.isFinite(usd)) return Math.min(Math.round(usd * 100), Math.round(price * 100));
  return 0;
}

// V2: the place chosen in the wizard is re-checked here. Quote-first zones (Cerritos, Costa Palmas...) are never charged
// online: travel, price and time are confirmed first. Unknown or free-text places are reviewed by the team as before.
function quoteFirst(b) {
  const id = clean(b.dest_id, 40), area = clean(b.dest_area, 80);
  const h = id ? DIR.hotels.find((x) => x.id === id) : null;
  if (h && h.q) return true;
  if (clean(b.dest_out, 2) === "1") return true; // V2: "somewhere else" outside the known areas: quote before any charge
  const a = h ? h.a : area;
  const z = a ? DIR.zones.find((x) => x.a === a) : null;
  if (a && !z) return true; // V2: an area the server does not know never gets an automatic price
  return !!(z && z.q);
}

function share() {
  return CATALOG.depositShare;
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).send("Method not allowed");
  }
  const b = req.body || {};
  const key = clean(b.option, 40);
  const known = Object.prototype.hasOwnProperty.call(CATALOG.services, key);
  if (!known) return res.status(400).send("Unknown service option");
  const option = chargeable(key);
  // known service that is not paid online (video, quotes): send the visitor to the request flow, never to Stripe
  if (!option) return res.redirect(303, `${SITE}/book/?service=${encodeURIComponent(key)}`);
  // quote-first place, or the owner's "confirm availability before any charge" variant for mobile services (flag, off)
  if (option.kind === "mobile" && (quoteFirst(b) || flag("CONFIRM_FIRST"))) return res.redirect(303, `${SITE}/book/?service=${encodeURIComponent(key)}&confirm=1`);

  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) {
    console.error("STRIPE_SECRET_KEY is not set");
    return res.redirect(303, WA_FALLBACK);
  }

  const part = share();
  const amount = Math.round(option.price * 100 * part); // cents, server side only
  const isFull = part === 1;
  const tipC = flag("NO_TIP") ? 0 : tipCents(b, option.price); // variant without tip (flag, off)
  const date = /^\d{4}-\d{2}-\d{2}$/.test(clean(b.date, 10)) ? clean(b.date, 10) : "";
  const time = /^(ASAP|\d{2}:\d{2})$/.test(clean(b.time, 5)) ? clean(b.time, 5) : "";
  const email = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean(b.email)) ? clean(b.email) : "";

  // folio: reuse the one created by /api/request, or create one now
  const store = getStore();
  let ref = FOLIO.test(clean(b.ref, 20)) ? clean(b.ref, 20) : "";
  let sealedLoc = false; // V2: true only once the place (it may carry a room or home address) is stored sealed in the register
  if (store) {
    try {
      const rec = ref ? await loadRecord(store, ref) : null;
      if (!rec || rec.service !== key) {
        ref = newFolio();
        // name and phone stay in our sealed register (the team email reads them from here), never in Stripe
        const contact = { name: clean(b.name, 100), phone: clean(b.phone, 40), email, location: clean(b.location), date, time };
        await saveRecord(store, { ref, service: key, group: option.group, status: "payment_pending", createdAt: nowIso(), updatedAt: nowIso(), lang: b.lang === "es" ? "es" : "en", ...(contact.name || contact.phone || contact.location ? { sealed: seal(store, contact) } : {}), history: [{ at: nowIso(), status: "payment_pending" }] });
        await store.kv.push("idx:requests", ref, 1000);
        sealedLoc = !!contact.location;
      } else {
        const loc = clean(b.location);
        if (loc) {
          const prev = (rec.sealed && unseal(store, rec.sealed)) || {};
          if (prev.location !== loc) { rec.sealed = seal(store, { ...prev, location: loc }); await saveRecord(store, rec); }
          sealedLoc = true;
        }
        await setStatus(store, ref, "payment_pending");
      }
    } catch { console.error("checkout: register unavailable"); }
  }
  if (!ref) ref = newFolio();
  // V2 (annex B): a visit at the patient's place is never charged unless its place is stored sealed in our register.
  // Without the register (or without a place) it becomes a request a person coordinates: no charge without a record.
  if (option.kind === "mobile" && !sealedLoc) { console.error("checkout: mobile visit without a sealed place -> request"); return res.redirect(303, `${SITE}/book/?service=${encodeURIComponent(key)}&confirm=1`); }

  const details = {
    folio: ref,
    service_name: option.en,
    service_total_usd: String(option.price),
    tip_usd: tipC ? (tipC / 100).toFixed(2) : "",
    booking_date: date,
    booking_time: time,
    // the customer's name and phone, notes, symptoms and ad click identifiers are NOT sent to Stripe (V6 §13, §21;
    // owner 2026-12-07): the team reads name and phone from the sealed register by folio
  };
  const label = isFull ? "Payment" : "Deposit";
  const p = new URLSearchParams({
    mode: "payment",
    locale: b.lang === "es" ? "es" : "en",
    client_reference_id: ref,
    // bucketed so an identical resubmit within 10 minutes produces the identical request (idempotency below)
    expires_at: String(Math.floor(Date.now() / 600000) * 600 + 70 * 60),
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(amount),
    "line_items[0][price_data][product_data][name]": `${label} — ${option.en}`,
    "line_items[0][price_data][product_data][description]": isFull
      ? `Full price $${option.price} USD, tax included. If we cannot attend you, we refund 100%. Folio ${ref}.`
      : `50% deposit of $${option.price} USD. The remaining balance is paid after the service. Folio ${ref}.`,
    "payment_intent_data[description]": `${label} — ${option.en} (total $${option.price} USD)${tipC ? ` + tip $${(tipC / 100).toFixed(2)}` : ""} — ${ref}`,
    "payment_intent_data[metadata][option]": key,
    "payment_intent_data[metadata][total_usd]": String(option.price),
    "metadata[option]": key,
    success_url: `${SITE}/thanks/?ref=${encodeURIComponent(ref)}&sid={CHECKOUT_SESSION_ID}${b.lang === "es" ? "&lang=es" : ""}`,
    // back to the booking, restored at the review step (book.v16.js), instead of an empty service page
    cancel_url: `${SITE}${b.lang === "es" ? "/es/reservar/" : "/book/"}?service=${encodeURIComponent(key)}&cancelled=1`,
  });
  if (tipC > 0) {
    p.set("line_items[1][quantity]", "1");
    p.set("line_items[1][price_data][currency]", "usd");
    p.set("line_items[1][price_data][unit_amount]", String(tipC));
    p.set("line_items[1][price_data][product_data][name]", "Tip for the care team (optional)");
    p.set("line_items[1][price_data][product_data][description]", "Voluntary tip. It does not change the price of the service.");
  }
  // the wizard already has the phone: asking again on Stripe is one more field for nothing
  if (!clean(b.phone, 40)) p.set("phone_number_collection[enabled]", "true");
  if (email) p.set("customer_email", email);
  for (const [k, v] of Object.entries(details)) {
    if (!v) continue;
    p.set(`metadata[${k}]`, v);
    p.set(`payment_intent_data[metadata][${k}]`, v);
  }
  // V2: the place is never collected by Stripe (no custom field); the webhook still reads it from old sessions

  try {
    const r = await fetch(`${apiBase("STRIPE_API_BASE", "https://api.stripe.com")}/v1/checkout/sessions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/x-www-form-urlencoded",
        // identical request (double click, refresh) = same session; any changed field = a new session
        "Idempotency-Key": "cwc-" + require("crypto").createHash("sha256").update(p.toString()).digest("hex").slice(0, 40),
      },
      body: p,
      signal: AbortSignal.timeout(10000),
    });
    const data = await r.json();
    if (!r.ok || !data.url) {
      console.error("Stripe error", r.status, data && data.error && data.error.type);
      return res.redirect(303, WA_FALLBACK);
    }
    return res.redirect(303, data.url);
  } catch (err) {
    console.error("Checkout failed", err && err.name);
    return res.redirect(303, WA_FALLBACK);
  }
};
module.exports._chargeable = chargeable;
