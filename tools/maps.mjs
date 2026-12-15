// V28 (owner prompt V6 §7): one source for the clinic's Google Maps links, chosen by what the link says it does.
// Adapted from the owner's maps-clinica.mjs. Nothing here writes to Google Business Profile.
//   directions -> Google Maps route to the place (Place ID)       "Get directions", "Cómo llegar", the address
//   listing    -> the Maps listing (Place ID): reviews, photos     "View on Google Maps", "Read reviews", rating
//   review     -> "write a review" (only where a link says so)
// The pin, name and Place ID never change here. The short link maps.app.goo.gl/6KLir6R7JC4PyAMd6 resolves to the same
// place; it is replaced only inside links of this site, never used to rename anything.
// UTM tags (gbp_web, gbp_book) are for the links typed INTO the Google profile by its administrator, never for internal links.
export const CLINIC = Object.freeze({
  name: 'Cabo Walk-In Clinic', placeId: 'ChIJJxfywoZLr4YR04qw_ptwW-A', phone: '+526242261023', timeZone: 'America/Mazatlan',
  address: 'Francisco I. Madero S/N, Centro, 23450 Cabo San Lucas, B.C.S., México', plusCode: 'V3MP+4M Cabo San Lucas',
  lat: 22.8827602, lng: -109.9133287, opens: '09:00', closes: '23:00',
});
const url = (base, values) => base + '?' + new URLSearchParams(values).toString();
const site = (path, utm_campaign) => url('https://www.cabowalkinclinic.com/' + path, { utm_source: 'google', utm_medium: 'organic', utm_campaign });
export const MAPS = Object.freeze({
  directions: url('https://www.google.com/maps/dir/', { api: 1, destination: CLINIC.name, destination_place_id: CLINIC.placeId }),
  listing: url('https://www.google.com/maps/search/', { api: 1, query: CLINIC.name, query_place_id: CLINIC.placeId }),
  review: url('https://search.google.com/local/writereview', { placeid: CLINIC.placeId }),
  // for the Google profile administrator only (website and booking fields of the listing)
  gbpWebsite: site('', 'gbp_web'), gbpBook: site('book/', 'gbp_book'),
});
export const SHORT = 'https://maps.app.goo.gl/6KLir6R7JC4PyAMd6';
const attr = (u) => u.replace(/&/g, '&amp;');
const DIRECTIONS = /directions|c(ó|&oacute;)mo llegar|ruta|route|ub-addr|Francisco I\. Madero/i;
const WRITE = /write a review|escribir (una )?rese(ñ|&ntilde;)a|deja(r)? (una )?rese(ñ|&ntilde;)a/i;

// Rewrites every <a href="SHORT"> by intent, plus the JSON-LD hasMap and the old +521 phone format in JSON-LD.
export function fixMaps(html) {
  let out = html.replace(/<a\b([^>]*?)href="https:\/\/maps\.app\.goo\.gl\/6KLir6R7JC4PyAMd6"([^>]*)>([\s\S]*?)<\/a>/g, (m, a, b, inner) => {
    const said = (a + b + ' ' + inner.replace(/<svg[\s\S]*?<\/svg>/g, ''));
    const to = WRITE.test(said) ? MAPS.review : DIRECTIONS.test(said) ? MAPS.directions : MAPS.listing;
    return `<a${a}href="${attr(to)}"${b}>${inner}</a>`;
  });
  out = out.replace(/"hasMap": "https:\/\/maps\.app\.goo\.gl\/6KLir6R7JC4PyAMd6"/g, () => `"hasMap": "${MAPS.listing}"`);
  out = out.replace(/"telephone": "\+5216242261023"/g, () => `"telephone": "${CLINIC.phone}"`);
  return out;
}

// Clinic hours only (not a doctor's availability). An exception for a date replaces the usual hours; null = closed.
export function scheduledHours(date = new Date(), exceptions = {}) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: CLINIC.timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date).map((v) => [v.type, v.value]));
  const day = p.year + '-' + p.month + '-' + p.day, time = p.hour + ':' + p.minute;
  const interval = Object.hasOwn(exceptions, day) ? exceptions[day] : [CLINIC.opens, CLINIC.closes];
  if (interval === null) return { day, time, inHours: false, interval: null };
  if (!Array.isArray(interval) || interval.length !== 2 || !interval.every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)) || interval[0] >= interval[1]) return { day, time, inHours: null, interval: null };
  return { day, time, inHours: time >= interval[0] && time < interval[1], interval };
}
