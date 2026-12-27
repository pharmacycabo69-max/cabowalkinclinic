// V29 (local SEO): one source for the clinic's identity (name, address, phone, hours, map pin, service area) and a
// read-only check that every live page says the same thing, visibly and in JSON-LD.
// The identity itself comes from maps.mjs (CLINIC); this file adds the structured parts the pages publish.
// Nothing here writes to Google Business Profile, Bing Places or Apple: those panels are edited by the owner.
// usage: node tools/entity.mjs          (prints problems per page; exit 1 if any)
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CLINIC } from './maps.mjs';

const SITE = 'https://www.cabowalkinclinic.com';
export const ENTITY = Object.freeze({
  id: SITE + '/#clinic', websiteId: SITE + '/#website', url: SITE + '/',
  name: CLINIC.name, telephone: CLINIC.phone, whatsapp: '5216243186477',
  helpline: '+526242261023', // emergencies and complaints, footer only (owner, 2026-12-26)
  address: Object.freeze({ streetAddress: 'Francisco I. Madero S/N, Centro', postalCode: '23450', addressLocality: 'Cabo San Lucas', addressRegion: 'Baja California Sur', addressCountry: 'MX' }),
  lat: CLINIC.lat, lng: CLINIC.lng, openingHours: 'Mo-Su ' + CLINIC.opens + '-' + CLINIC.closes,
  opens: CLINIC.opens, closes: CLINIC.closes, placeId: CLINIC.placeId,
  // service area as published (owner V15: San José del Cabo with the same priority); no invented branches or addresses
  areaServed: Object.freeze(['Cabo San Lucas', 'San José del Cabo', 'Tourist Corridor, Los Cabos']),
});

// Other businesses whose names, phones or reviews must never appear on this site (owner brief V29; V9 Ads history).
const OTHER_BRANDS = /\b(CMC|RMC|CVU)\s+Pharmacy\b|\bPharmacy\s+Doctors\b|pharmacydoctors\.com|cabopharmacy|cvupharmacy|rmcpharmacy|cmcpharmacycabo/i;

const blocks = (h) => [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const nodes = (o, out = []) => { if (Array.isArray(o)) o.forEach((x) => nodes(x, out)); else if (o && typeof o === 'object') { out.push(o); Object.values(o).forEach((x) => nodes(x, out)); } return out; };
const types = (n) => [].concat(n['@type'] || []);

// Sitemap paths whose page file does not exist (a listed URL that would answer 404).
export function missingSitemapPages(root) {
  const paths = [...readFileSync(join(root, 'sitemap.xml'), 'utf8').matchAll(/<loc>https:\/\/www\.cabowalkinclinic\.com([^<]*)<\/loc>/g)].map((m) => m[1]);
  return { paths, missing: paths.filter((p) => !existsSync(join(root, p, 'index.html'))) };
}

// Returns a list of problems for one page (empty = consistent).
export function checkEntity(html) {
  const bad = [];
  const all = [];
  const roots = []; // top-level nodes of each block (and of an @graph): these need their own provider
  for (const b of blocks(html)) { try { const j = JSON.parse(b); all.push(...nodes(j)); for (const r of [].concat(j)) roots.push(...(r && r['@graph'] ? [].concat(r['@graph']) : [r])); } catch { bad.push('JSON-LD does not parse'); } }
  // V30: a Service published on its own must name the clinic as provider (nested ones inside the clinic's catalog inherit it)
  for (const r of roots) if (types(r).includes('Service') && !(r.provider && r.provider['@id'])) bad.push('Service "' + (r.name || '?') + '" without provider');
  const clinics = all.filter((n) => types(n).includes('MedicalClinic'));
  if (clinics.length !== 1) bad.push('expected one MedicalClinic node, found ' + clinics.length);
  for (const c of clinics) {
    const a = c.address || {}, g = c.geo || {};
    if (c['@id'] !== ENTITY.id) bad.push('clinic @id ' + c['@id']);
    if (c.name !== ENTITY.name) bad.push('clinic name ' + c.name);
    if (c.telephone !== ENTITY.telephone) bad.push('clinic telephone ' + c.telephone);
    for (const k of Object.keys(ENTITY.address)) if (a[k] !== ENTITY.address[k]) bad.push('address.' + k + ' ' + a[k]);
    if (g.latitude !== ENTITY.lat || g.longitude !== ENTITY.lng) bad.push('geo ' + g.latitude + ',' + g.longitude);
    if (c.openingHours !== ENTITY.openingHours) bad.push('openingHours ' + c.openingHours);
    if (c.openingHoursSpecification) for (const s of [].concat(c.openingHoursSpecification)) if (s.opens !== ENTITY.opens || s.closes !== ENTITY.closes || [].concat(s.dayOfWeek).length !== 7) bad.push('openingHoursSpecification ' + s.opens + '-' + s.closes);
    if (!String(c.hasMap || '').includes(ENTITY.placeId)) bad.push('hasMap without the Place ID');
    const areas = [].concat(c.areaServed || []).map((x) => (typeof x === 'string' ? x : x.name));
    if (areas.join('|') !== ENTITY.areaServed.join('|')) bad.push('areaServed ' + areas.join('|'));
    for (const k of ['aggregateRating', 'review']) if (c[k]) bad.push('self-published ' + k);
  }
  for (const n of all) if (n.provider && n.provider['@id'] && n.provider['@id'] !== ENTITY.id) bad.push('Service provider ' + n.provider['@id']);
  for (const n of all.filter((x) => types(x).includes('WebSite'))) if (n['@id'] !== ENTITY.websiteId || n.url !== ENTITY.url || n.name !== ENTITY.name || (n.publisher || {})['@id'] !== ENTITY.id) bad.push('WebSite node differs from the entity');
  for (const m of html.matchAll(/href="tel:([^"]*)"/g)) if (m[1] !== ENTITY.telephone && m[1] !== ENTITY.helpline && m[1] !== '911') bad.push('tel link ' + m[1]);
  for (const m of html.matchAll(/href="https:\/\/(?:wa\.me|api\.whatsapp\.com\/send\?phone=)\/?(\d+)/g)) if (m[1] !== ENTITY.whatsapp) bad.push('WhatsApp link ' + m[1]);
  if (OTHER_BRANDS.test(html)) bad.push('names another business (' + html.match(OTHER_BRANDS)[0] + ')');
  return bad;
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
  const { paths, missing } = missingSitemapPages(root);
  let n = 0;
  for (const p of missing) { n++; console.log(p, '\n  listed in sitemap.xml but there is no page file'); }
  for (const p of paths) { if (missing.includes(p)) continue; const b = checkEntity(readFileSync(join(root, p, 'index.html'), 'utf8')); if (b.length) { n++; console.log(p, '\n  ' + b.join('\n  ')); } }
  console.log(paths.length + ' sitemap pages, ' + n + ' with entity problems (' + missing.length + ' missing)');
  process.exit(n ? 1 : 0);
}
