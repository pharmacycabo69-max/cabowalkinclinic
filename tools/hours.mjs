// One-off (2026-11-29): clinic hours change from 9:00-17:00 to 9:00-23:00 daily (owner instruction).
// After-hours window becomes 23:00-09:00, by appointment. Renames changed JS assets (immutable cache).
// usage: node tools/hours.mjs
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, copyFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const R = [
  ['Mo-Su 09:00-17:00', 'Mo-Su 09:00-23:00'],
  ['"closes": "17:00"', '"closes": "23:00"'],
  ['9:00 AM &ndash; 5:00 PM', '9:00 AM &ndash; 11:00 PM'], ['9:00 AM – 5:00 PM', '9:00 AM – 11:00 PM'],
  ['9 AM &ndash; 5 PM', '9 AM &ndash; 11 PM'], ['9 AM – 5 PM', '9 AM – 11 PM'], ['9 AM&ndash;5 PM', '9 AM&ndash;11 PM'],
  ['9 AM to 5 PM', '9 AM to 11 PM'], ['9 AM and 5 PM', '9 AM and 11 PM'], ['9 AM a 5 PM', '9 AM a 11 PM'],
  ['9:00 a 17:00', '9:00 a 23:00'], ['9:00&ndash;17:00', '9:00&ndash;23:00'], ['9:00-17:00', '9:00-23:00'], ['9:00–17:00', '9:00–23:00'],
  ['5 PM &ndash; 8 AM', '11 PM &ndash; 9 AM'], ['5 PM to 8 AM', '11 PM to 9 AM'], ['5 PM&ndash;8 AM', '11 PM&ndash;9 AM'],
  ['5 PM \\u2013 8 AM', '11 PM \\u2013 9 AM'], ['5 PM – 8 AM', '11 PM – 9 AM'],
  ['17:00 a 08:00', '23:00 a 09:00'], ['17:00-08:00', '23:00-09:00'], ['17:00&ndash;08:00', '23:00&ndash;09:00'], ['17:00–08:00', '23:00–09:00'],
  ['hasta las 5 PM', 'hasta las 11 PM'], ['until 5 PM', 'until 11 PM'], ['open=m>=540&&m<1020', 'open=m>=540&&m<1380'],
  ['var HOURS = [9, 10, 11, 12, 13, 14, 15, 16];', 'var HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];'],
  ['"clinicHours": { "open": 9, "close": 17, "days": "daily" }', '"clinicHours": { "open": 9, "close": 23, "days": "daily" }'],
];
const ASSETS = [['assets/shared/site.v3.js', 'assets/shared/site.v4.js'], ['assets/book/book.v10.js', 'assets/book/book.v11.js']];
for (const [a, b] of ASSETS) if (!existsSync(join(root, b))) copyFileSync(join(root, a), join(root, b));
const REF = [['/assets/shared/site.v3.js', '/assets/shared/site.v4.js'], ['/assets/book/book.v10.js', '/assets/book/book.v11.js'], ["'assets/book/book.v10.js'", "'assets/book/book.v11.js'"]];

const skip = /^(\.|node_modules|docs|_drafts|images|wp-content|wp-includes|wp-json)$/;
const files = [];
const walk = (d) => { for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) { if (!skip.test(e)) walk(p); } else if (/\.(html|js|mjs|json)$/.test(e) && !/assets[\\/](shared[\\/]site\.v3|book[\\/]book\.v(7|8|9|10))\.js$/.test(p) && !/tools[\\/]hours\.mjs$/.test(p)) files.push(p); } };
walk(root);
let changed = 0;
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  let s = src;
  for (const [a, b] of R) s = s.split(a).join(b);
  for (const [a, b] of REF) s = s.split(a).join(b);
  if (s !== src) { writeFileSync(f, s); changed++; }
}
console.log(`hours updated in ${changed} files`);
