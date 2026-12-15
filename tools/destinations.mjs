// usage: node tools/destinations.mjs [path/to/destinos-revision.json]
// V28 (owner V6, 2026-12-14): builds the hotel / villa / zone directory used by Clara and the /home-doctor/ finder.
//  - api/_destinations.json: every candidate with its review flags. /api/destinations serves zones always, and hotels only
//    when `active` (owner-verified) in production; Preview and local runs also show candidates, marked "to confirm".
//  - the zone list (14 areas, no hotel names) is embedded in the booking script between the ZN markers, so a zone that is
//    quote-first (Costa Palmas / La Ribera, Los Cerritos / El Pescadero) is recognised even if the API is unreachable.
// Never mark a candidate active without the owner's written confirmation of access (V6: "no publicar candidatos no verificados").
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WIZARD } from './catalog.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'api/_destinations.json');
const src = process.argv[2] || join(root, '.private/v6-final/zip/V6/destinos-revision.json');

// search aliases (lower case, accents optional): only well-known short names, never a claim about the property
const ALIAS = {
  'cwc-003': ['me by melia'], 'cwc-011': ['riu'], 'cwc-012': ['riu'], 'cwc-013': ['riu'], 'cwc-027': ['waldorf'], 'cwc-028': ['solmar'],
  'cwc-039': ['nobu'], 'cwc-040': ['hard rock'], 'cwc-042': ['four seasons cabo del sol'], 'cwc-045': ['thompson'], 'cwc-071': ['one and only', 'oneandonly'],
  'cwc-086': ['jw marriott'], 'cwc-087': ['zadun', 'ritz carlton'], 'cwc-093': ['four seasons costa palmas', 'four seasons east cape'],
};
// zone search words (Spanish / English, accents optional); the area label itself is always searchable
const ZONE_ALIAS = {
  'Médano': ['medano beach', 'playa el medano', 'el medano'],
  'Cabo San Lucas · RIU': ['riu'],
  'Marina · Centro': ['downtown', 'cabo san lucas', 'marina cabo san lucas'],
  'Pedregal · Land’s End': ['lands end', 'el pedregal'],
  'Pacífico · Quivira': ['pacific side', 'quivira'],
  'Pacífico · Diamante': ['diamante'],
  'Corredor · Cabo del Sol': ['tourist corridor', 'corredor turistico', 'cabo del sol'],
  'Corredor · Santa María y Chileno': ['santa maria', 'chileno'],
  'Corredor · El Tule y El Dorado': ['el tule', 'el dorado', 'cabo real'],
  'Palmilla · Costa Azul': ['palmilla', 'costa azul'],
  'San José del Cabo': ['sjd', 'san jose', 'zona hotelera san jose'],
  'Puerto Los Cabos': ['la playita'],
  'Costa Palmas · La Ribera': ['east cape', 'la ribera', 'costa palmas'],
  'Los Cerritos · El Pescadero': ['cerritos', 'pescadero'],
};

export function build(list) {
  const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : { hotels: [] };
  const active = new Map(prev.hotels.map((h) => [h.id, h.active === true]));
  const zones = [];
  for (const x of list) if (!zones.find((z) => z.a === x.area)) zones.push({ a: x.area, q: 0, al: ZONE_ALIAS[x.area] || [] });
  for (const z of zones) z.q = list.filter((x) => x.area === z.a).every((x) => x.commercialMode === 'quote_first') ? 1 : 0;
  const hotels = list.map((x) => ({ id: x.id, n: x.displayName, a: x.area, q: x.commercialMode === 'quote_first' ? 1 : 0, al: ALIAS[x.id] || [],
    // active stays as the owner set it in api/_destinations.json (the review file always says false)
    active: active.get(x.id) === true }));
  return { note: 'V28 directory. hotels[].active = owner-verified access, shown in production. Candidates (active false) never appear in production.', zones, hotels };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const list = JSON.parse(readFileSync(src, 'utf8'));
  if (!Array.isArray(list) || list.length < 1) throw new Error('no destinations in ' + src);
  const data = build(list);
  writeFileSync(OUT, JSON.stringify(data, null, 1) + '\n');
  const f = join(root, WIZARD), js = readFileSync(f, 'utf8');
  const zn = JSON.stringify(data.zones);
  if (!/\/\*ZN\*\/[\s\S]*?\/\*\/ZN\*\//.test(js)) throw new Error('no ZN markers in ' + WIZARD);
  writeFileSync(f, js.replace(/\/\*ZN\*\/[\s\S]*?\/\*\/ZN\*\//, () => `/*ZN*/var ZN = ${zn};/*/ZN*/`));
  console.log(`destinations: ${data.hotels.length} candidates (${data.hotels.filter((h) => h.active).length} active), ${data.zones.length} zones (${data.zones.filter((z) => z.q).length} quote-first) -> api/_destinations.json, ${WIZARD}`);
}
