// V32: Service JSON-LD and breadcrumb names for service pages that had none. Everything it writes is already visible on
// the page: name, provider (#clinic), area served and, when the catalog publishes one, the price. Services by quote carry
// no Offer. /home-doctor/, the IV pages, the San José pages and the Spanish pages keep the Service block of their own generator or page.
// Idempotent: node tools/schema.mjs   (after landing.mjs / doctor.mjs, before chrome.mjs)
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENTITY } from './entity.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const S = JSON.parse(readFileSync(join(root, 'api/_catalog.json'), 'utf8')).services;
const ALL = ENTITY.areaServed, CSL = ['Cabo San Lucas'];

// path: [service name, serviceType, area, [catalog keys with a published price], language]
export const SERVICES = {
  '/walk-in-clinic-doctor-cabo-san-lucas/': ['Walk-in clinic visit in Cabo San Lucas', 'Walk-in medical consultation', CSL, ['clinic-consult'], 'en'],
  '/urgent-care-near-me-cabo-san-lucas/': ['Urgent care for non-emergencies in Cabo San Lucas', 'Urgent care for non-emergencies', ALL, ['clinic-consult', 'home-doctor'], 'en'],
  '/english-speaking-doctor-cabo-san-lucas/': ['English-speaking doctor in Cabo San Lucas', 'Medical consultation in English', ALL, ['clinic-consult', 'home-doctor', 'video-consult'], 'en'],
  '/video-doctor-consultation/': ['Video visit with a doctor in Cabo', 'Video medical consultation', ALL, ['video-consult'], 'en'],
};

// Breadcrumb names that still carried an old H1. They match what the page is called today.
export const CRUMBS = {
  '/home-doctor/': 'Home & Hotel Doctor in Cabo San Lucas',
  '/walk-in-clinic-doctor-cabo-san-lucas/': 'Walk-In Clinic in Cabo San Lucas',
  '/tourist-medical-clinic-cabo-san-lucas/': 'Tourist Medical Clinic in Cabo San Lucas',
  '/video-doctor-consultation/': 'Video Doctor Visit',
  '/insurance-billing-cabo/': 'Travel Insurance and Billing in Cabo',
  '/emergency-care-cabo/': 'Emergency in Cabo San Lucas',
};

export function serviceLd(path) {
  const [name, serviceType, areaServed, keys, lang] = SERVICES[path];
  const offers = keys.map((k) => ({ '@type': 'Offer', name: S[k][lang], price: String(S[k].price), priceCurrency: 'USD' }));
  return JSON.stringify({ '@context': 'https://schema.org', '@type': 'Service', name, serviceType, url: ENTITY.url.slice(0, -1) + path, inLanguage: lang, provider: { '@id': ENTITY.id }, areaServed, offers: offers.length === 1 ? offers[0] : offers });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  for (const path of new Set([...Object.keys(SERVICES), ...Object.keys(CRUMBS)])) {
    const f = join(root, path, 'index.html');
    const before = readFileSync(f, 'utf8');
    let h = before;
    if (CRUMBS[path]) h = h.replace(/("position": 2, "name": ")[^"]*"/, (_, a) => a + CRUMBS[path] + '"');
    if (SERVICES[path]) {
      const block = `<script type="application/ld+json">${serviceLd(path)}</script>`;
      const old = /<script type="application\/ld\+json">\{"@context":\s*"https:\/\/schema\.org",\s*"@type":\s*"Service"[\s\S]*?<\/script>/;
      h = old.test(h) ? h.replace(old, () => block) : h.replace('</head>', () => block + '\n</head>');
    }
    if (h !== before) { writeFileSync(f, h); console.log('schema', path); }
  }
}
