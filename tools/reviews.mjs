// V23: Google reviews, one set for the two homes and the two hotel-doctor pages. Imported by home.mjs and doctor.mjs.
// Only reviews read on the public Maps listing on 2026-12-10, all 5 stars. No dates: the listing only shows approximate ones.
// Spanish pages show Google's own translation and say so. Excerpts are shortened with an ellipsis, never reworded.
import { readFileSync } from 'node:fs';
const MAPS = 'https://maps.app.goo.gl/6KLir6R7JC4PyAMd6', RATING = '4.8', COUNT = 46; // test.mjs checks both
const R = {
  rachael: { who: 'Rachael R.', en: ['House call', 'Saw Dr. Kevin in our home (for a reasonable price). What a great experience! Was incredibly kind, helpful and patient!'], es: ['Visita a domicilio', 'El Dr. Kevin nos visitó en casa (a un precio razonable). ¡Fue una experiencia fantástica! Fue increíblemente amable, atento y paciente.'] },
  estefany: { who: 'Estefany N.', en: ['Clinic visit', 'The medical team was kind, attentive, and thorough throughout my visit. They made me feel comfortable, explained everything clearly&hellip;'], es: ['Consulta en clínica', 'El equipo médico fue amable, atento y minucioso durante toda mi visita. Me hicieron sentir cómoda, me explicaron todo con claridad&hellip;'] },
  sandy: { who: 'Sandy T.', en: ['IV therapy', 'It was very easy to book an IV appointment the day before, and the location was just a short distance from the cruise port.'], es: ['Suero IV', 'Fue muy fácil reservar una cita para la terapia intravenosa el día anterior, y la ubicación estaba muy cerca del puerto.'] },
  valeria: { who: 'Valeria L.', en: ['', '&hellip;the facilities were clean, and they made me feel completely at ease. I really appreciated the care they provided and how patiently they explained everything.'], es: ['', '&hellip;las instalaciones estaban limpias y me hicieron sentir en confianza. Me gustó mucho la atención que brindan y la forma en que explican todo con paciencia.'] },
  guille: { who: 'Guille N.', en: ['', 'Great customer service, fair prices, and excellent attention to detail. I will definitely come back on my next trip to Los Cabos.'], es: ['', 'Excelente atención al cliente, precios justos y gran atención al detalle. Sin duda volveré en mi próximo viaje a Los Cabos.'] },
};
const T = {
  en: { h: 'What patients say', n: `${COUNT} Google reviews`, go: 'Read reviews on Google', list: 'Google reviews. Swipe or use the arrow keys to see more.', prev: 'Previous review', next: 'Next review', src: 'Google review', stars: '5 out of 5 stars', of: 'of', tr: '' },
  es: { h: 'Lo que dicen los pacientes', n: `${COUNT} reseñas en Google`, go: 'Leer reseñas en Google', list: 'Reseñas de Google. Desliza o usa las flechas del teclado para ver más.', prev: 'Reseña anterior', next: 'Reseña siguiente', src: 'Reseña de Google', stars: '5 de 5 estrellas', of: 'de', tr: 'Las reseñas se escribieron en inglés; mostramos la traducción de Google.' },
};
const G = '<svg class="rvx-go" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>';
const ARROW = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const CSS = readFileSync(new URL('./reviews.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n').trim();
// keys: which reviews, in order. cls: section class. Keeps id="reviews" so existing anchors work.
export function reviews(lang, keys, cls = 'sec') {
  const t = T[lang];
  const card = (k) => { const r = R[k], [tag, text] = r[lang]; return `<li><figure><span class="rvx-st" role="img" aria-label="${t.stars}">&#9733;&#9733;&#9733;&#9733;&#9733;</span><blockquote>&ldquo;${text}&rdquo;</blockquote><figcaption><b>${r.who}</b><span>${t.src}${tag ? ` &middot; ${tag}` : ''}</span></figcaption></figure></li>`; };
  return `<section id="reviews" class="${cls} rvx" aria-labelledby="rv-t"><style>${CSS}</style><div class="wrap">
<div class="rvx-h"><div><h2 id="rv-t">${t.h}</h2><p class="rvx-s"><b>${RATING} &#9733;</b><span>${t.n}</span></p></div><a class="rvx-g" href="${MAPS}" target="_blank" rel="noopener">${G}${t.go}</a></div>
<ul class="rvx-l" id="rvx-l" tabindex="0" aria-label="${t.list}">${keys.map(card).join('')}</ul>
<div class="rvx-n" hidden><button type="button" data-rv="-1" aria-controls="rvx-l" aria-label="${t.prev}">${ARROW('m15 5-7 7 7 7')}</button><span data-rvp data-of="${t.of}" aria-live="polite">1 ${t.of} ${keys.length}</span><button type="button" data-rv="1" aria-controls="rvx-l" aria-label="${t.next}">${ARROW('m9 5 7 7-7 7')}</button></div>
${t.tr ? `<p class="rvx-t">${t.tr}</p>\n` : ''}</div><script src="/assets/shared/reviews.v1.js" defer></script></section>`;
}
