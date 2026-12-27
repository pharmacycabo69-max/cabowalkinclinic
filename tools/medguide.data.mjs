// V31 Gate C: medical guide A–Z catalog (versioned). Owner plan V31 §5 (2026-12-26).
// The hub (/medical-guide/, /es/guia-medica/) lists ONLY topics whose destination page already exists and names the
// topic in its visible text (`proof`, checked by tools/medguide.mjs and the tests). Every other topic stays in the
// backlog: no page, no link, no invented content. Topic names are navigation, not diagnoses or recommendations.
// The topic -> page mapping is PENDING MEDICAL REVIEW: the hub stays noindex, out of the sitemap and unlinked
// until the owner approves it (HUB_APPROVED) and a physician has reviewed the mapping (MAPPING_REVIEW).
// After any change: node tools/medguide.mjs, then node tools/test.mjs. Export: node tools/medguide.mjs --csv
export const VERSION = '2026-12-26';
export const HUB_APPROVED = false; // owner approval to index the hub (then: sitemap, footer/menu links)
export const MAPPING_REVIEW = null; // { name, cedula, date } of the physician who reviewed the topic -> page mapping

// destination pages (EN, ES). ES null = no Spanish page yet: the ES hub links the English page with an "EN" tag.
export const DEST = {
  fever: ['/fever-treatment-cabo-san-lucas/', null],
  food: ['/food-poisoning-doctor-cabo/', null],
  ear: ['/sinus-infection-treatment-cabo/', null],
  uti: ['/uti-treatment-cabo-san-lucas/', null],
  sun: ['/sunburn-heat-exhaustion-treatment-cabo/', null],
  emerg: ['/emergency-care-cabo/', null], // "What our clinic can see" and "What needs 911 or a hospital"
  hang: ['/hangover-iv-drip-cabo-san-lucas/', null], // never the ES IV catalog: a symptom does not lead to an IV sale
  postop: ['/post-op-nursing-care-cabo/', null],
  xray: ['/radiology-x-ray-cabo-san-lucas/', null],
  lab: ['/lab-tests/', null],
};

// categories from the V31 plan; a category appears in the hub only when it has at least one listed topic
export const CATS = {
  dig: ['Stomach & digestion', 'Estómago y digestión'],
  resp: ['Fever, cough & throat', 'Fiebre, tos y garganta'],
  ent: ['Ears, eyes & sinuses', 'Oídos, ojos y senos paranasales'],
  uri: ['Urinary', 'Vías urinarias'],
  skin: ['Skin', 'Piel'],
  inj: ['Injuries', 'Lesiones'],
  heat: ['Travel, sun & heat', 'Viaje, sol y calor'],
  kids: ['Children', 'Niños'],
  chronic: ['Long-term conditions', 'Enfermedades crónicas'],
  women: ["Women's health", 'Salud de la mujer'],
  er: ['Emergencies: call 911', 'Emergencias: llama al 911'],
  svc: ['Tests & follow-up', 'Estudios y seguimiento'],
};

// scope: clinic = outpatient evaluation (clinic, hotel, video when suitable) · assess = needs an exam first, may need
// tests or referral · referral = coordination/referral only · er = emergency (911 or hospital first) · svc = a service
// [id, EN title, ES title, cat, scope, dest|null, proof (regex on the destination's visible text)|null, priority, synonyms EN/ES]
const T = [
  // ---- listed (destination exists and names the topic)
  ['food-poisoning', 'Food poisoning', 'Intoxicación alimentaria', 'dig', 'clinic', 'food', /food poisoning/i, 'P1', 'foodborne illness bad food comida en mal estado me cayó mal'],
  ['stomach-bug', 'Stomach bug (gastroenteritis)', 'Gastroenteritis (infección estomacal)', 'dig', 'clinic', 'food', /stomach bug/i, 'P1', 'stomach flu gastro infección estomacal'],
  ['travelers-diarrhea', "Traveler's diarrhea", 'Diarrea del viajero', 'dig', 'clinic', 'food', /diarrh/i, 'P1', 'diarrhoea montezuma turista'],
  ['vomiting', 'Vomiting', 'Vómito', 'dig', 'clinic', 'food', /vomit/i, 'P1', 'throwing up vomitar'],
  ['dehydration', 'Dehydration', 'Deshidratación', 'heat', 'clinic', 'sun', /dehydration/i, 'P1', 'dehydrated deshidratado'],
  ['fever', 'Fever', 'Fiebre', 'resp', 'clinic', 'fever', /\bfever\b/i, 'P1', 'high temperature temperatura calentura'],
  ['cough', 'Cough', 'Tos', 'resp', 'clinic', 'fever', /\bcough/i, 'P1', 'coughing toser'],
  ['sore-throat', 'Sore throat', 'Dolor de garganta', 'resp', 'clinic', 'fever', /sore throat/i, 'P1', 'throat pain pharyngitis tonsillitis faringitis amigdalitis'],
  ['cold', 'Cold', 'Resfriado', 'resp', 'clinic', 'fever', /\bcolds\b/i, 'P2', 'common cold runny nose resfrío catarro'],
  ['ear-pain', 'Ear pain', 'Dolor de oído', 'ent', 'clinic', 'ear', /ear pain/i, 'P1', 'earache ear infection otitis infección de oído'],
  ['swimmers-ear', "Swimmer's ear", 'Oído de nadador', 'ent', 'clinic', 'ear', /swimm/i, 'P1', 'otitis externa water in ear agua en el oído'],
  ['blocked-ears', 'Blocked ears after a flight or dive', 'Oídos tapados después de volar o bucear', 'ent', 'clinic', 'ear', /blocked after a flight/i, 'P2', 'airplane ears diving avión buceo'],
  ['sinus', 'Sinus infection (sinusitis)', 'Sinusitis', 'ent', 'clinic', 'ear', /sinus/i, 'P1', 'sinus pressure congestion congestión nasal'],
  ['uti', 'Urinary tract infection (UTI)', 'Infección de vías urinarias', 'uri', 'clinic', 'uti', /urinary tract infection/i, 'P1', 'bladder infection cystitis cistitis'],
  ['burning-urination', 'Burning when urinating', 'Ardor al orinar', 'uri', 'clinic', 'uti', /burn/i, 'P2', 'painful urination dolor al orinar'],
  ['sunburn', 'Sunburn', 'Quemadura solar', 'skin', 'clinic', 'sun', /sunburn/i, 'P1', 'sun burn quemado por el sol'],
  ['heat-exhaustion', 'Heat exhaustion', 'Agotamiento por calor', 'heat', 'clinic', 'sun', /heat exhaustion/i, 'P1', 'overheating too much sun calor excesivo'],
  ['rash', 'Rash or mild allergic reaction', 'Sarpullido o alergia leve', 'skin', 'clinic', 'emerg', /rashes and mild allergic reactions/i, 'P2', 'hives urticaria skin rash ronchas'],
  ['skin-infection', 'Skin infection', 'Infección de la piel', 'skin', 'assess', 'emerg', /skin infections/i, 'P2', 'infected wound red skin herida infectada'],
  ['minor-cuts', 'Minor cuts', 'Cortes menores', 'inj', 'clinic', 'emerg', /minor cuts/i, 'P1', 'laceration small wound herida pequeña'],
  ['sprains', 'Sprains and minor injuries', 'Esguinces y lesiones menores', 'inj', 'assess', 'emerg', /sprains/i, 'P1', 'twisted ankle strain torcedura tobillo'],
  ['fever-children', 'Fever in children', 'Fiebre en niños', 'kids', 'assess', 'fever', /young child/i, 'P2', 'pediatric fever baby kid bebé fiebre infantil'],
  ['ear-children', 'Ear pain in children', 'Dolor de oído en niños', 'kids', 'assess', 'ear', /children with ear pain/i, 'P2', 'kid earache pediatric otitis'],
  ['hangover', 'Feeling unwell after a night out', 'Malestar después de una noche de fiesta', 'heat', 'clinic', 'hang', /night out/i, 'P3', 'hangover resaca cruda'],
  ['heat-stroke', 'Heat stroke', 'Golpe de calor', 'er', 'er', 'sun', /heat stroke/i, 'P1', 'heatstroke insolación grave'],
  ['chest-pain', 'Chest pain', 'Dolor en el pecho', 'er', 'er', 'emerg', /chest pain/i, 'P1', 'heart attack infarto dolor torácico'],
  ['stroke-signs', 'Stroke symptoms', 'Síntomas de derrame cerebral', 'er', 'er', 'emerg', /stroke symptoms/i, 'P1', 'stroke face drooping ictus embolia'],
  ['breathing', 'Severe shortness of breath', 'Falta de aire grave', 'er', 'er', 'emerg', /shortness of breath/i, 'P1', 'trouble breathing dificultad para respirar asthma attack'],
  ['anaphylaxis', 'Severe allergic reaction (anaphylaxis)', 'Reacción alérgica grave (anafilaxia)', 'er', 'er', 'emerg', /anaphylaxis/i, 'P1', 'allergic shock swelling throat choque alérgico'],
  ['serious-injury', 'Serious injury, bad fall or head injury', 'Lesión grave, caída fuerte o golpe en la cabeza', 'er', 'er', 'emerg', /head injuries/i, 'P1', 'fracture accident trauma fractura accidente'],
  ['pregnancy-complications', 'Pregnancy complications', 'Complicaciones del embarazo', 'women', 'er', 'emerg', /pregnancy complications/i, 'P2', 'pregnant bleeding embarazada sangrado'],
  ['x-ray', 'X-ray (coordination)', 'Rayos X (coordinación)', 'svc', 'svc', 'xray', /x-ray/i, 'P2', 'radiography radiografía'],
  ['lab-tests', 'Lab tests (quote)', 'Análisis de laboratorio (cotización)', 'svc', 'svc', 'lab', /lab/i, 'P2', 'blood test laboratory análisis de sangre'],
  ['post-op', 'Care after surgery', 'Cuidados después de una cirugía', 'svc', 'svc', 'postop', /post-op/i, 'P3', 'post-operative nursing posoperatorio enfermería'],
  // ---- backlog (no page yet: not listed; needs demand data, a written page and medical review)
  ['abdominal-pain', 'Abdominal pain', 'Dolor abdominal', 'dig', 'assess', null, null, 'P1', 'stomach pain dolor de estómago'],
  ['acid-reflux', 'Acid reflux (GERD)', 'Reflujo', 'dig', 'clinic', null, null, 'P3', 'heartburn gastritis acidez'],
  ['indigestion', 'Indigestion', 'Indigestión', 'dig', 'clinic', null, null, 'P3', ''],
  ['constipation', 'Constipation', 'Estreñimiento', 'dig', 'clinic', null, null, 'P3', ''],
  ['nausea', 'Nausea', 'Náuseas', 'dig', 'clinic', null, null, 'P2', 'queasy ganas de vomitar'],
  ['dengue', 'Dengue', 'Dengue', 'resp', 'assess', null, null, 'P1', 'mosquito fever fiebre por mosquito'],
  ['flu', 'Flu (influenza)', 'Gripe (influenza)', 'resp', 'assess', null, null, 'P2', ''],
  ['covid', 'COVID-19', 'COVID-19', 'resp', 'assess', null, null, 'P3', ''],
  ['bronchitis', 'Bronchitis', 'Bronquitis', 'resp', 'assess', null, null, 'P3', ''],
  ['pneumonia', 'Pneumonia (assessment and referral)', 'Neumonía (valoración y derivación)', 'resp', 'referral', null, null, 'P3', ''],
  ['asthma', 'Asthma', 'Asma', 'resp', 'assess', null, null, 'P3', 'wheezing sibilancias'],
  ['allergies', 'Allergies', 'Alergias', 'resp', 'clinic', null, null, 'P3', ''],
  ['conjunctivitis', 'Pink eye (conjunctivitis)', 'Conjuntivitis', 'ent', 'clinic', null, null, 'P2', 'eye irritation irritación ocular'],
  ['earwax', 'Earwax blockage', 'Tapón de cerumen', 'ent', 'clinic', null, null, 'P3', ''],
  ['nosebleed', 'Nosebleeds', 'Sangrado nasal', 'ent', 'clinic', null, null, 'P3', ''],
  ['kidney-stones', 'Kidney stones (evaluation and referral)', 'Cálculos renales (valoración y derivación)', 'uri', 'referral', null, null, 'P3', ''],
  ['insect-bites', 'Insect bites and stings', 'Picaduras de insectos', 'skin', 'clinic', null, null, 'P1', 'mosquito bee wasp abeja avispa'],
  ['jellyfish', 'Jellyfish stings', 'Picadura de medusa', 'skin', 'clinic', null, null, 'P2', 'agua mala'],
  ['animal-bites', 'Animal bites', 'Mordeduras de animales', 'inj', 'assess', null, null, 'P2', 'dog bite mordida de perro'],
  ['burns', 'Burns', 'Quemaduras', 'inj', 'assess', null, null, 'P2', ''],
  ['back-pain', 'Back pain', 'Dolor de espalda', 'inj', 'clinic', null, null, 'P3', 'lower back lumbar'],
  ['headache', 'Headache or migraine', 'Dolor de cabeza o migraña', 'resp', 'assess', null, null, 'P1', 'cefalea'],
  ['dizziness', 'Dizziness or vertigo', 'Mareo o vértigo', 'resp', 'assess', null, null, 'P2', ''],
  ['motion-sickness', 'Motion sickness', 'Mareo por movimiento', 'heat', 'clinic', null, null, 'P3', 'seasick boat mareo en barco'],
  ['blood-pressure', 'Blood pressure concerns', 'Presión arterial', 'chronic', 'assess', null, null, 'P3', 'hypertension hipertensión'],
  ['diabetes', 'Diabetes-related concerns', 'Diabetes', 'chronic', 'assess', null, null, 'P3', ''],
  ['gout', 'Gout', 'Gota', 'chronic', 'assess', null, null, 'P3', ''],
  ['yeast-infection', 'Yeast infection (medical assessment)', 'Candidiasis (valoración)', 'women', 'assess', null, null, 'P3', ''],
  ['dental-pain', 'Toothache (referral)', 'Dolor dental (derivación)', 'svc', 'referral', null, null, 'P3', 'dentist dentista'],
  ['leg-swelling', 'Leg swelling', 'Hinchazón de pierna', 'er', 'assess', null, null, 'P3', ''],
  // Q, X (as a disease) and Z: no forced topics. Zika only with clinician review and current public-health sources.
];

export const TOPICS = T.map(([id, en, es, cat, scope, dest, proof, prio, syn]) => ({ id, en, es, cat, scope, dest, proof, prio, syn, listed: !!dest }));
