// usage: node tools/ivcards.mjs   (after changing tools/iv.data.mjs; tests fail if the wizard block drifts)
// V28.1: photo, and the reviewed one-line "best for" text of each drip, for the booking modal's IV catalog (EN/ES).
// Prices and names stay in the SV block (api/_catalog.json); no ingredient or outcome claims are added here.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DRIPS } from './iv.data.mjs';
import { FICHAS } from './drips.data.mjs';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const WIZARD = 'assets/book/book.v19.js';
export const ivcards = () => Object.fromEntries(Object.entries(DRIPS).map(([k, d]) => [k, { img: `/images/iv/photo/${d.photo}-480.webp`, en: d.en.best, es: d.es.best, u: FICHAS[k] ? FICHAS[k].url : '' }]));
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const f = join(root, WIZARD), js = readFileSync(f, 'utf8');
  if (!/\/\*IVC\*\/[\s\S]*?\/\*\/IVC\*\//.test(js)) throw new Error('no IVC markers in ' + WIZARD);
  writeFileSync(f, js.replace(/\/\*IVC\*\/[\s\S]*?\/\*\/IVC\*\//, () => `/*IVC*/var IVC = ${JSON.stringify(ivcards())};/*/IVC*/`));
  console.log('ivcards: ' + Object.keys(DRIPS).length + ' drips -> ' + WIZARD);
}
