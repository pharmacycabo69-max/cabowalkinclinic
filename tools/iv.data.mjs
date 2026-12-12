// IV catalog copy (V12). Prices, names and group rules come from api/_catalog.json; this file holds only descriptions.
// Rules: no ingredients or infusion times until the medical team approves them; no cure, prevention or cosmetic claims;
// glutathione: true ONLY after the medical team confirms in writing that the formula contains it (V20: none confirmed).
// desc: one sentence that tells this drip apart. comp: only what the clinic already states (compare table).
// Photos (V25, owner 2026-12-11): branded illustrations (AI), shown with an "Illustration" label. They show an IV bag with the
// drip name, not our clinic, team or a real formula. The V21 Unsplash photos stay in images/iv/photo/ for cached pages.
export const DRIPS = {
  'iv-hydration': { cat: 'hydration', photo: 'brand/hydration', img: '/images/iv/photo/brand/hydration-960.webp', w: 960, h: 960,
    en: { best: 'Sun, heat or a long beach day', desc: 'IV fluids and electrolytes after sun, heat or a long beach day.', comp: 'IV fluids and electrolytes', alt: 'Illustration: Hydration IV IV bag with the Cabo Walk-In Clinic label, on a terrace facing the Arch' },
    es: { best: 'Sol, calor o un día largo de playa', desc: 'Líquidos y electrolitos después del sol, el calor o un día largo de playa.', comp: 'Líquidos y electrolitos', alt: 'Ilustración: bolsa de suero Hidratación con la etiqueta de Cabo Walk-In Clinic, en una terraza frente al Arco' } },
  'iv-recovery': { cat: 'hydration', photo: 'brand/recovery', img: '/images/iv/photo/brand/recovery-960.webp', w: 960, h: 960,
    en: { best: 'The morning after a celebration', desc: 'Rehydration for the morning after a celebration.', comp: 'IV fluids, for rehydration', alt: 'Illustration: Hangover Recovery IV bag with the Cabo Walk-In Clinic label, on a terrace facing the Arch' },
    es: { best: 'La mañana después de una celebración', desc: 'Rehidratación para la mañana después de una celebración.', comp: 'Líquidos, para rehidratar', alt: 'Ilustración: bolsa de suero Recuperación con la etiqueta de Cabo Walk-In Clinic, en una terraza frente al Arco' } },
  'iv-immune': { cat: 'wellness', photo: 'brand/immune', img: '/images/iv/photo/brand/immune-960.webp', w: 960, h: 960,
    en: { best: 'Feeling run-down on your trip', desc: 'A vitamin drip for when you feel run-down. It does not prevent or treat infections.', comp: 'Vitamins', alt: 'Illustration: Immune Support IV bag with the Cabo Walk-In Clinic label, on a terrace facing the Arch' },
    es: { best: 'Si te sientes cansado durante el viaje', desc: 'Suero de vitaminas para cuando te sientes cansado. No previene ni trata infecciones.', comp: 'Vitaminas', alt: 'Ilustración: bolsa de suero Apoyo inmune con la etiqueta de Cabo Walk-In Clinic, en una terraza frente al Arco' } },
  'iv-postflight': { cat: 'travel', photo: 'brand/post-flight', img: '/images/iv/photo/brand/post-flight-960.webp', w: 960, h: 960,
    en: { best: 'Arriving after a long flight', desc: 'Rehydration for the day you land after a long flight.', comp: 'IV fluids, for rehydration', alt: 'Illustration: Post-Flight Recovery IV bag with the Cabo Walk-In Clinic label, on a terrace facing the Arch' },
    es: { best: 'Al llegar de un vuelo largo', desc: 'Rehidratación para el día que llegas de un vuelo largo.', comp: 'Líquidos, para rehidratar', alt: 'Ilustración: bolsa de suero Post-vuelo con la etiqueta de Cabo Walk-In Clinic, en una terraza frente al Arco' } },
  'iv-glow': { cat: 'wellness', glutathione: false, photo: 'brand/glow', img: '/images/iv/photo/brand/glow-960.webp', w: 960, h: 960,
    en: { best: 'Spa and self-care days', desc: 'A vitamin drip for a spa or rest day. No cosmetic results are promised.', comp: 'Vitamins', alt: 'Illustration: Beauty Glow IV bag with the Cabo Walk-In Clinic label, on a terrace facing the Arch' },
    es: { best: 'Días de spa y descanso', desc: 'Suero de vitaminas para un día de spa o descanso. No prometemos resultados estéticos.', comp: 'Vitaminas', alt: 'Ilustración: bolsa de suero Glow con la etiqueta de Cabo Walk-In Clinic, en una terraza frente al Arco' } },
  'iv-athletic': { cat: 'travel', photo: 'brand/athletic', img: '/images/iv/photo/brand/athletic-960.webp', w: 960, h: 960,
    en: { best: 'After golf, hiking or a workout', desc: 'IV fluids and electrolytes after golf, hiking or a workout.', comp: 'IV fluids and electrolytes', alt: 'Illustration: Athletic Recovery IV bag with the Cabo Walk-In Clinic label, on a terrace facing the Arch' },
    es: { best: 'Después de golf, caminata o ejercicio', desc: 'Líquidos y electrolitos después de golf, caminata o ejercicio.', comp: 'Líquidos y electrolitos', alt: 'Ilustración: bolsa de suero Recuperación deportiva con la etiqueta de Cabo Walk-In Clinic, en una terraza frente al Arco' } },
  'iv-total-wellness': { cat: 'wellness', photo: 'brand/total-wellness', img: '/images/iv/photo/brand/total-wellness-960.webp', w: 960, h: 960,
    en: { best: 'A general wellness drip', desc: 'A wellness drip whose formula the physician confirms for you.', comp: 'Confirmed by the physician', alt: 'Illustration: Total Wellness IV bag with the Cabo Walk-In Clinic label, on a terrace facing the Arch' },
    es: { best: 'Un suero de bienestar general', desc: 'Suero de bienestar con una fórmula que el médico confirma para ti.', comp: 'La confirma el médico', alt: 'Ilustración: bolsa de suero Total Wellness con la etiqueta de Cabo Walk-In Clinic, en una terraza frente al Arco' } },
  'iv-nad': { cat: 'advanced', photo: 'brand/nad', img: '/images/iv/photo/brand/nad-960.webp', w: 960, h: 960,
    en: { best: 'After a medical screening', desc: 'An NAD+ infusion, given only after a medical screening.', comp: 'NAD+', alt: 'Illustration: NAD+ IV bag with the Cabo Walk-In Clinic label, on a terrace facing the Arch' },
    es: { best: 'Tras valoración médica', desc: 'Infusión de NAD+, solo después de una valoración médica.', comp: 'NAD+', alt: 'Ilustración: bolsa de suero NAD+ con la etiqueta de Cabo Walk-In Clinic, en una terraza frente al Arco' } },
};

export const UI = {
  en: {
    cats: { all: 'All drips', hydration: 'Hydration & recovery', wellness: 'Wellness', travel: 'Travel & active', advanced: 'NAD+' },
    settings: { clinic: 'At our clinic', hotel: 'Hotel room', villa: 'Private villa', yacht: 'Yacht' },
    search: 'Search drips', searchPh: 'e.g. hydration, flight, NAD+', where: 'Where', people: 'People', minus: 'One person less', plus: 'One person more',
    illus: 'Illustration', from: 'per person', each: 'each', groupPrice: 'Group price', groupOff: 'Not part of group pricing',
    details: 'View details', hide: 'Hide details', book: 'Book now', bookGroup: 'Book for the group', compare: 'Compare', compareN: 'Compare selected', clear: 'Clear',
    best: 'Often chosen for', screen: 'Ingredients and infusion time are confirmed by the physician at your screening. Your choice is a preference; the medical team decides what is appropriate.',
    none: 'No drips match your search.', sumTitle: 'Your estimate', indiv: 'Individual price', total: 'Total', save: 'You save', dep: '50% deposit after we confirm', bal: 'Balance',
    needMore: 'Add {n} more with eligible drips to unlock $119 per person.', unlocked: 'Group price unlocked: $119 per person (NAD+ excluded).',
    tax: 'USD, tax included. A single drip is paid in full when you book, with a 100% refund if you cancel at least 24 hours before, if the venue denies access or if we cannot attend you. For groups, nothing is charged until we confirm.', cmpTitle: 'Compare drips', close: 'Close', cmpMax: 'You can compare up to 3 drips.',
    rows: { price: 'Price', comp: 'What is in it', where: 'Where', screen: 'Medical screening', group: 'Groups of 6+', best: 'Often chosen for' }, yes: '$119', no: 'No group price', everywhere: 'Your hotel, villa or home, or our clinic', scrAll: 'Always, before the drip', same: 'These drips have the same published ingredients. Choose by the reason for your visit; the medical team confirms it with you.',
    grpPage: '/group-iv-therapy-los-cabos/', bookPage: '/book/',
  },
  es: {
    cats: { all: 'Todos', hydration: 'Hidratación y recuperación', wellness: 'Bienestar', travel: 'Viaje y actividad', advanced: 'NAD+' },
    settings: { clinic: 'En la clínica', hotel: 'Habitación de hotel', villa: 'Villa privada', yacht: 'Yate' },
    search: 'Buscar sueros', searchPh: 'ej. hidratación, vuelo, NAD+', where: 'Dónde', people: 'Personas', minus: 'Una persona menos', plus: 'Una persona más',
    illus: 'Ilustración', from: 'por persona', each: 'c/u', groupPrice: 'Precio de grupo', groupOff: 'No participa en precio de grupo',
    details: 'Ver detalles', hide: 'Ocultar detalles', book: 'Reservar', bookGroup: 'Reservar para el grupo', compare: 'Comparar', compareN: 'Comparar selección', clear: 'Limpiar',
    best: 'Se elige para', screen: 'Los ingredientes y la duración los confirma el médico en tu valoración. Tu elección es una preferencia; el equipo médico decide lo adecuado.',
    none: 'Ningún suero coincide con tu búsqueda.', sumTitle: 'Tu estimado', indiv: 'Precio individual', total: 'Total', save: 'Ahorras', dep: 'Anticipo 50% después de confirmar', bal: 'Saldo',
    needMore: 'Agrega {n} más con sueros elegibles para obtener $119 por persona.', unlocked: 'Precio de grupo activo: $119 por persona (sin NAD+).',
    tax: 'USD, impuestos incluidos. Un suero individual se paga completo al reservar, con reembolso del 100% si cancelas con 24 horas o más, si el lugar niega el acceso o si no podemos atenderte. En grupos no se cobra nada hasta confirmar.', cmpTitle: 'Comparar sueros', close: 'Cerrar', cmpMax: 'Puedes comparar hasta 3 sueros.',
    rows: { price: 'Precio', comp: 'Qué contiene', where: 'Dónde', screen: 'Valoración médica', group: 'Grupos de 6+', best: 'Se elige para' }, yes: '$119', no: 'Sin precio de grupo', everywhere: 'Tu hotel, villa o casa, o la clínica', scrAll: 'Siempre, antes del suero', same: 'Estos sueros tienen los mismos ingredientes publicados. Elige según el motivo; el equipo médico lo confirma contigo.',
    grpPage: '/es/sueros-iv-para-grupos-cabo/', bookPage: '/es/reservar/',
  },
};
