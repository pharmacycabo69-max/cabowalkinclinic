// Maps legacy WordPress shortlinks (/?p=ID) to today's equivalent page.
// Each legacy HTML file carries <link rel='shortlink' href='…/?p=ID'>; its own folder is the old URL.
// Old URL live → 308 there; old URL redirected → 308 to the redirect target; old URL gone (410) → 410.
// usage: node tools/wp-shortlinks.mjs [--apply]
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const vf = join(root, 'vercel.json');
const v = JSON.parse(readFileSync(vf, 'utf8'));
const red = new Map(v.redirects.filter(r => !r.has).map(r => [r.source, r.destination]));
const gone = new Set((v.rewrites || []).filter(r => r.destination === '/api/gone').map(r => r.source));
const skip = /^(\.|node_modules|docs|_drafts|tools|api|assets|images|wp-content|wp-includes|wp-json)$/;
const map = new Map();
const walk = (d) => { for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) { if (!skip.test(e)) walk(p); } else if (e === 'index.html') {
  const h = readFileSync(p, 'utf8'); const m = h.match(/rel=['"]shortlink['"] href=['"][^'"]*\?p=(\d+)['"]/);
  if (m) { const rel = '/' + relative(root, p).split(sep).slice(0, -1).join('/') + '/'; map.set(m[1], rel.replace(/^\/\/$/, '/')); } } } };
walk(root);
const out = [];
for (const [id, path] of map) {
  let dest = path, hops = 0;
  while (red.has(dest) && hops++ < 5) dest = red.get(dest);
  if (gone.has(dest) || gone.has(path)) out.push({ id, kind: 'gone', from: path });
  else if (dest === '/' ) out.push({ id, kind: 'home', from: path });
  else out.push({ id, kind: 'redirect', from: path, to: dest });
}
console.log(`shortlinks found: ${out.length}`); for (const o of out) console.log(o.id, o.kind, o.from, o.to || '');
if (process.argv.includes('--apply')) {
  v.redirects = v.redirects.filter(r => !(r.source === '/' && r.has && r.has[0].key === 'p'));
  v.rewrites = (v.rewrites || []).filter(r => !(r.source === '/' && r.has && r.has[0].key === 'p'));
  for (const o of out) {
    const has = [{ type: 'query', key: 'p', value: o.id }];
    if (o.kind === 'redirect') v.redirects.push({ source: '/', has, destination: o.to, permanent: true });
    if (o.kind === 'gone') v.rewrites.unshift({ source: '/', has, destination: '/api/gone' });
  }
  writeFileSync(vf, JSON.stringify(v, null, 2) + '\n');
  console.log('vercel.json updated');
}
