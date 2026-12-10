// IV catalog copy (V12). Prices, names and group rules come from api/_catalog.json; this file holds only descriptions.
// Rules: no ingredients or infusion times until the medical team approves them; no cure, prevention or cosmetic claims;
// glutathione: true ONLY after the medical team confirms in writing that the formula contains it (V20: none confirmed).
// the choice is a preference, confirmed at the medical screening. Images are illustrations (not real patients or staff).
export const DRIPS = {
  'iv-hydration': { cat: 'hydration', img: '/images/iv/hydration.webp', w: 1024, h: 1024,
    en: { best: 'Sun, heat or a long beach day', desc: 'IV fluids with electrolytes for travelers who feel dehydrated. The nurse checks your vital signs first.' },
    es: { best: 'Sol, calor o un día largo de playa', desc: 'Suero con electrolitos para viajeros que se sienten deshidratados. Primero revisamos tus signos vitales.' } },
  'iv-recovery': { cat: 'hydration', img: '/images/iv/hangover.webp', w: 1600, h: 1120,
    en: { best: 'The morning after a celebration', desc: 'A rehydration drip many guests choose after a late night or a stomach upset. It is not a cure; if you feel very unwell, see a doctor.' },
    es: { best: 'La mañana después de una celebración', desc: 'Suero de rehidratación que muchos huéspedes eligen después de una desvelada o un malestar estomacal. No es una cura; si te sientes muy mal, consulta a un médico.' } },
  'iv-immune': { cat: 'wellness', img: '/images/iv/immune-boost.webp', w: 1600, h: 1120,
    en: { best: 'Feeling run-down on your trip', desc: 'A vitamin drip some travelers choose while on vacation. It does not prevent or treat infections.' },
    es: { best: 'Si te sientes cansado durante el viaje', desc: 'Suero con vitaminas que algunos viajeros eligen en sus vacaciones. No previene ni trata infecciones.' } },
  'iv-postflight': { cat: 'travel', img: '/images/iv/post-flight.webp', w: 1024, h: 1024,
    en: { best: 'Arriving after a long flight', desc: 'Rehydration for visitors who arrive tired and dry after travel.' },
    es: { best: 'Al llegar de un vuelo largo', desc: 'Rehidratación para visitantes que llegan cansados y deshidratados después del viaje.' } },
  'iv-glow': { cat: 'wellness', glutathione: false, img: '/images/iv/custom-drip.webp', w: 1024, h: 1024,
    en: { best: 'Spa and self-care days', desc: 'A vitamin wellness drip for relaxing days. No cosmetic results are promised.' },
    es: { best: 'Días de spa y descanso', desc: 'Suero de bienestar con vitaminas para días de descanso. No prometemos resultados estéticos.' } },
  'iv-athletic': { cat: 'travel', img: '/images/iv/athletic-recovery.webp', w: 1600, h: 1120,
    en: { best: 'After golf, fishing, hiking or a workout', desc: 'Fluids and electrolytes after physical activity in the Cabo heat.' },
    es: { best: 'Después de golf, pesca, caminata o ejercicio', desc: 'Líquidos y electrolitos después de actividad física con el calor de Cabo.' } },
  'iv-total-wellness': { cat: 'wellness', img: '/images/iv/mega-myers.webp', w: 1600, h: 1120,
    en: { best: 'Our most complete wellness drip', desc: 'Our broadest wellness formula. The physician confirms the formula, and whether it suits you, at the screening.' },
    es: { best: 'Nuestro suero de bienestar más completo', desc: 'Nuestra fórmula de bienestar más amplia. El médico confirma la fórmula, y si es adecuada para ti, en la valoración.' } },
  'iv-nad': { cat: 'advanced', img: '/images/iv/nad-plus.webp', w: 1600, h: 1120,
    en: { best: 'After a medical screening', desc: 'NAD+ infusion, given only after a medical screening. It keeps its own price in groups.' },
    es: { best: 'Tras valoración médica', desc: 'Infusión de NAD+, solo después de una valoración médica. Conserva su precio en grupos.' } },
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
    rows: { price: 'Individual price', group: 'Group price (6+)', best: 'Often chosen for', where: 'Where' }, yes: '$119', no: 'Not eligible', everywhere: 'Clinic, hotel, villa or yacht',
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
    rows: { price: 'Precio individual', group: 'Precio de grupo (6+)', best: 'Se elige para', where: 'Dónde' }, yes: '$119', no: 'No participa', everywhere: 'Clínica, hotel, villa o yate',
    grpPage: '/es/sueros-iv-para-grupos-cabo/', bookPage: '/es/reservar/',
  },
};
