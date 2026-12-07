// Classifies legacy (old WordPress) URLs that Google still knows and that answer 404 today.
//  - GONE (410): pharmacy / prescription / medication content and services this clinic does not offer.
//  - REDIRECT (308): only when a live page offers the same service or answers the same question.
//  - anything else stays 404.
// usage: node tools/legacy-urls.mjs <status-file> [--apply]   (status file lines: "<code> <path>")
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const [file, flag] = process.argv.slice(2);

export const GONE = /pharm|antibiotic|otc-medic|medicine-labels|medicine-guide|medicine-without|pain-reliever|generic-vs-brand|prescription|refill|medication|\bmri\b|mri-|dental|vaccin|first-aid|covid|allergy-test|std-blood|beauty-glow|rejuvenation|bathing|meal-prep|parkinson|dementia|hospice|end-of-life|palliative|repatriation|evacuation|air-ambulance|pregnancy|private-hospital|best-hospital|hospital-near|emergency-room|hypertension|diabetes-care|exploring-local-clinics-market/;

const RULES = [
  [/^\/iv-therapy\/hangover\//, '/hangover-iv-drip-cabo-san-lucas/'],
  [/^\/iv-therapy\/.+/, '/iv-therapy/'],
  [/^\/video-doctor-consultation\/.+/, '/video-doctor-consultation/'],
  [/contact-us/, '/contact/'],
  [/x-ray|imaging/, '/radiology-x-ray-cabo-san-lucas/'],
  [/lab-test|blood-test|blood-sugar|lipid|liver-function|anemia/, '/lab-tests/'],
  [/insurance|geoblue|cigna|aetna|blue-cross|world-nomads|invoice|usd-pricing|manulife|provincial|pre-authorization/, '/insurance-billing-cabo/'],
  [/ambulance|medical-transport/, '/ambulance-medical-transport-cabo/'],
  [/(^|[-/])iv(-|\/)|iv-fluids|iv-drip|myers|(^|[-/])nad(-|\/)/, '/iv-therapy/'],
  [/house-call|home-doctor|home-visit|doctor-house|mobile-doctor|concierge-doctor|medical-visits-at-home|in-home-health|medical-home-visits|mobile-healthcare|vacation-health/, '/home-doctor/'],
  [/senior|caregiver|home-care|respite|mobility|home-safety|independent|geriatric/, '/geriatric-care/'],
  [/nurse/, '/nurse-care/'],
  [/24-7|247|after-hours|weekend|holiday/, '/after-hours-weekend-doctor-cabo/'],
  [/emergency|urgent-medical-help|local-emergency/, '/emergency-care-cabo/'],
  [/english|speak-english/, '/english-speaking-doctor-cabo-san-lucas/'],
  [/food-poisoning|diarrhea/, '/food-poisoning-doctor-cabo/'],
  [/fever|sore-throat|cough/, '/fever-treatment-cabo-san-lucas/'],
  [/sinus|ear-infection|swimmers-ear/, '/sinus-infection-treatment-cabo/'],
  [/uti-|urinary/, '/uti-treatment-cabo-san-lucas/'],
  [/sunburn|heat-exhaustion|heat-stroke|dehydration-doctor/, '/sunburn-heat-exhaustion-treatment-cabo/'],
  [/tourist|travel|snowbird|jetlag|big-night/, '/tourist-medical-clinic-cabo-san-lucas/'],
  [/walk-in|urgent-care|find-urgent|clinic|consultation|family-medicine|medical-services|doctor-cabo-marina|doctor-pedregal|doctor-quivira|checkup|wellness-exam|preventive|certificate|treatment|illnesses|medical-issues|healthcare|safe-to-see-a-doctor|health-tips|vertigo|rash|irritation|allerg|back-pain|migraine/, '/walk-in-clinic-doctor-cabo-san-lucas/'],
];

export function classify(path) {
  if (GONE.test(path)) return { kind: 'gone' };
  for (const [re, to] of RULES) if (re.test(path)) return { kind: 'redirect', to };
  return { kind: 'keep404' };
}

if (file) {
  const lines = readFileSync(file, 'utf8').trim().split(/\r?\n/).map(l => l.split(' ')).filter(([c]) => c === '404').map(([, p]) => p);
  const out = { gone: [], redirect: [], keep404: [] };
  for (const p of lines) { const c = classify(p); out[c.kind].push(c.to ? [p, c.to] : p); }
  console.log(`404s: ${lines.length} → gone ${out.gone.length}, redirect ${out.redirect.length}, keep 404 ${out.keep404.length}`);
  if (flag === '--print') console.log(JSON.stringify(out, null, 1));
  if (flag === '--apply') {
    const vf = join(root, 'vercel.json');
    const v = JSON.parse(readFileSync(vf, 'utf8'));
    const have = new Set(v.redirects.map(r => r.source));
    for (const [p, to] of out.redirect) if (!have.has(p)) v.redirects.push({ source: p, destination: to, permanent: true });
    const rw = v.rewrites || [];
    const haveRw = new Set(rw.map(r => r.source));
    for (const p of out.gone) if (!haveRw.has(p)) rw.push({ source: p, destination: '/api/gone' });
    v.rewrites = rw;
    writeFileSync(vf, JSON.stringify(v, null, 2) + '\n');
    console.log(`vercel.json: ${v.redirects.length} redirects, ${v.rewrites.length} rewrites`);
  }
}
