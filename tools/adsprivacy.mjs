// V30.1 Google Ads privacy (owner, 2026-12-18). Rewrites the inline Ads tag snippet on every page and points pages to
// assets/shared/track.v7.js (v6 kept for cached pages). What Google Ads may receive from the site:
//   - page_location / page_referrer: this site's path ONLY for commercial pages on the allowlist below (home, service
//     and booking pages); symptom, condition, nursing, lab, imaging, insurance and any new page report "/". Query keeps
//     only gclid/gbraid/wbraid/utm_*. Other sites' referrers keep only their origin.
//   - page_title: always "Cabo Walk-In Clinic" (titles of symptom pages name health conditions).
//   - events from track.v7.js: page_path filtered the same way; never the service, symptoms, WhatsApp text or folio.
// Idempotent: node tools/adsprivacy.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const ALLOW = '^\\/(es\\/)?$|^\\/(home-doctor|iv-therapy|group-iv-therapy-los-cabos|iv-therapy-san-jose-del-cabo|walk-in-clinic-doctor-cabo-san-lucas|english-speaking-doctor-cabo-san-lucas|english-speaking-doctor-san-jose-del-cabo|urgent-care-near-me-cabo-san-lucas|tourist-medical-clinic-cabo-san-lucas|video-doctor-consultation|medical-concierge-cabo|hotel-concierge-medical-partnerships|book|thanks|contact|about|es\\/(clinica-medica-cabo-san-lucas|medico-a-domicilio-cabo-san-lucas|medico-a-domicilio-san-jose-del-cabo|sueros-iv-cabo|sueros-iv-para-grupos-cabo|sueros-iv-san-jose-del-cabo|videoconsulta-medica|reservar|contacto))\\/$';
export const SNIPPET = `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());function cwcP(p){return /${ALLOW}/.test(p)?p:'/'}function cwcU(u){try{var x=new URL(u),k=new URLSearchParams();if(!/(^|\\.|-)cabowalkinclinic([.-]|$)/.test(x.hostname))return x.origin+'/';x.searchParams.forEach(function(v,n){if(/^(gclid|gbraid|wbraid|utm_[a-z]+)$/.test(n))k.append(n,v)});var q=k.toString();return x.origin+cwcP(x.pathname)+(q?'?'+q:'')}catch(e){return ''}}gtag('set',{page_title:'Cabo Walk-In Clinic',page_location:cwcU(location.href),page_referrer:cwcU(document.referrer)});gtag('config','AW-16881895258');</script>`;
const OLD = /<script>window\.dataLayer=window\.dataLayer\|\|\[\];function gtag\(\)\{dataLayer\.push\(arguments\);\}gtag\('js',new Date\(\)\);(?:function cwcP[\s\S]*?\})?function cwcU[\s\S]*?gtag\('config','AW-16881895258'\);<\/script>/;

const walk = (d, rel = '') => readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  if (e.isDirectory()) return /^(\.git|\.private|\.claude|node_modules|_drafts|docs|tools)$/.test(e.name) ? [] : walk(join(d, e.name), rel + e.name + '/');
  return e.name.endsWith('.html') ? [rel + e.name] : [];
});

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let n = 0, t = 0;
  for (const f of walk(root)) {
    const p = join(root, f); const h = readFileSync(p, 'utf8'); if (!/\/assets\/shared\/track\.v[678]\.js/.test(h)) continue; // served pages only (legacy files redirect)
    let o = h.replace(OLD, () => SNIPPET);
    o = o.replace(/\/assets\/shared\/track\.v[67]\.js/g, '/assets/shared/track.v8.js');
    if (o !== h) { writeFileSync(p, o); n++; if (o.includes(SNIPPET)) t++; }
  }
  console.log(`adsprivacy: ${n} files updated (${t} with the new snippet)`);
}
