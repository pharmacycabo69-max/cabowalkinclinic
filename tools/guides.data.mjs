// Medical Travel Guide. tools/guides.mjs publishes a guide only when a named physician is in its REVIEW list; the rest go to
// _drafts/guides/, which is never deployed. Any change to the clinical text needs a new review.
// p = prices from api/_catalog.json (never type a price here). Sources are official pages; "checked" is when they were read.
export const CHECKED = '2026-12-22';
const SRC = {
  medicare: ['Medicare.gov: Travel outside the U.S.', 'https://www.medicare.gov/coverage/travel-outside-the-u.s.'],
  embassy: ['U.S. Embassy in Mexico: Information for hospitalized U.S. citizens (PDF)', 'https://gpa-mprod-mwp.s3.amazonaws.com/uploads/sites/15/2021/04/Information-for-Hospitalized-U.S.-Citizens-in-Mexico-1.pdf'],
  cdcCare: ['CDC Travelers’ Health: Getting health care abroad', 'https://wwwnc.cdc.gov/travel/page/getting-health-care-abroad'],
  cdcIns: ['CDC Travelers’ Health: Travel insurance', 'https://wwwnc.cdc.gov/travel/page/insurance'],
  canIns: ['Government of Canada: Travel insurance', 'https://travel.gc.ca/travelling/documents/travel-insurance'],
  canMx: ['Government of Canada: Travel advice for Mexico', 'https://travel.gc.ca/destinations/mexico'],
};
const RED = '<ul><li>Chest pain or pressure, or trouble breathing</li><li>Signs of a stroke: face drooping, arm weakness, trouble speaking</li><li>Fainting, a seizure or new confusion</li><li>Severe bleeding or a serious injury</li><li>A severe allergic reaction</li><li>Heat illness with confusion or collapse</li></ul>';
const HOME = '<a href="/home-doctor/">', END = '</a>';

export const guides = (p) => [
  {
    slug: 'what-to-do-if-you-get-sick-in-cabo', keyword: 'what to do if you get sick in Cabo', review: 'full',
    title: 'What to Do If You Get Sick in Cabo San Lucas', h1: 'What to do if you get sick in Cabo',
    desc: 'Sick on vacation in Cabo? When to call 911, when a clinic, hotel visit or video call is enough, what each costs in USD, and what to have ready.',
    lead: 'Start with one question: could this be an emergency? If yes, call 911. If not, you have three ordinary ways to see a doctor in Los Cabos, and you can compare them in a minute.',
    sections: [
      ['First: is it an emergency?', `<p>Call 911, Mexico&rsquo;s emergency number, or go to the nearest hospital for any of these:</p>${RED}<p>This list is not complete. If you are not sure, treat it as an emergency. You do not need to call a clinic, book anything or pay first.</p>`],
      ['If it is not an emergency: three ways to see a doctor', `<table class="gd-t"><thead><tr><th>Option</th><th>Fits when</th><th>Our price</th></tr></thead><tbody><tr><td><a href="/walk-in-clinic-doctor-cabo-san-lucas/">Walk-in clinic</a>, downtown Cabo San Lucas</td><td>You can travel, and want to be examined today without an appointment</td><td>$${p.clinic}</td></tr><tr><td>${HOME}Doctor at your hotel${END}, villa or home</td><td>You feel too unwell to go out. The property must allow it</td><td>$${p.home}</td></tr><tr><td><a href="/video-doctor-consultation/">Video visit</a></td><td>You have a question or mild symptoms</td><td>$${p.video}</td></tr></tbody></table><p>Prices are in US dollars with tax included. Medicines, tests and X-rays are extra and quoted first. The clinic is open 9 AM to 11 PM every day; visits between 11 PM and 9 AM are by appointment, confirmed by a doctor.</p><p>Not sure which one fits? <a href="https://urgentcare.mx/">Pick what is wrong and see where to go</a>.</p>`],
      ['What to have ready', '<ul><li>Where you are staying, with your room or unit number</li><li>When it started and what has changed since</li><li>The medicines you take and your allergies, or photos of the labels</li><li>Any long-term condition, recent surgery or pregnancy</li><li>Your photo ID and the assistance number on your travel insurance</li></ul><p>Tell the symptoms to the doctor. Do not type them into a public form.</p>'],
      ['What to tell your hotel', '<p>The front desk can call 911 and guide an ambulance in. If you want an outside doctor, tell the front desk that you are expecting one: some properties ask for authorization, and some do not admit outside providers.</p>'],
      ['After you see the doctor', '<p>Keep the itemized invoice, any prescription and any test results. Ask what should make you come back, and what should make you go to a hospital. If you have a flight soon, tell the doctor the date.</p>'],
    ],
    faqs: [
      ['What number do I call in an emergency in Cabo?', '911. It is Mexico’s emergency number.'],
      ['Can I see a doctor in Cabo without an appointment?', `Yes. Our clinic on Francisco I. Madero in downtown Cabo San Lucas takes walk-ins from 9 AM to 11 PM every day. A visit is $${p.clinic} USD, tax included.`],
      ['What if I am staying in San José del Cabo?', `A doctor can visit your hotel, condo or home there for $${p.home} USD, subject to access and availability. Our clinic is in Cabo San Lucas.`],
    ],
    links: [['Medical emergency in Cabo: call 911 first', '/emergency-care-cabo/'], ['Doctor in San José del Cabo', '/english-speaking-doctor-san-jose-del-cabo/']],
    sources: ['cdcCare', 'canMx'],
    check: ['The red-flag list: complete and correct wording?', 'Is a video visit an acceptable option as described?'],
  },
  {
    slug: 'urgent-care-vs-hospital-cabo', keyword: 'urgent care vs hospital in Cabo', review: 'full',
    title: 'Urgent Care vs Hospital in Cabo: Where Should You Go?', h1: 'Urgent care or hospital in Cabo: how to choose',
    desc: 'Urgent care or a hospital in Cabo San Lucas? What each one is for, which symptoms need 911, how payment differs and what to bring with you.',
    lead: 'A walk-in clinic sees everyday problems. A hospital treats emergencies, admits patients and operates. Choosing the wrong one costs time, so here is how they differ.',
    sections: [
      ['Go to a hospital or call 911', `${RED}<p>Do not stop at a clinic on the way. This list is not complete: when in doubt, choose the hospital.</p>`],
      ['What a walk-in clinic is for', '<p>Problems that are not life-threatening but should not wait until you are home:</p><ul><li><a href="/fever-treatment-cabo-san-lucas/">Fever, cough or sore throat</a></li><li><a href="/food-poisoning-doctor-cabo/">A stomach bug without warning signs</a></li><li><a href="/sinus-infection-treatment-cabo/">Ear or sinus pain</a></li><li><a href="/uti-treatment-cabo-san-lucas/">Urinary symptoms</a></li><li>Minor cuts and sprains</li></ul><p>The doctor may still send you to a hospital after examining you.</p>'],
      ['How they differ', `<table class="gd-t"><thead><tr><th></th><th>Our walk-in clinic</th><th>Hospital emergency department</th></tr></thead><tbody><tr><td>Life-threatening problems</td><td>No</td><td>Yes</td></tr><tr><td>Hours</td><td>9 AM &ndash; 11 PM daily</td><td>Ask the hospital, or call 911</td></tr><tr><td>Overnight stay or surgery</td><td>No</td><td>Yes, depending on the hospital</td></tr><tr><td>X-ray and lab tests</td><td>Coordinated with outside providers, by quote</td><td>Depends on the hospital</td></tr><tr><td>Price</td><td>$${p.clinic} USD per visit, tax included; extras quoted first</td><td>Set by each hospital. Ask for an estimate when it is safe to do so</td></tr></tbody></table>`],
      ['Paying at a hospital', '<p>The U.S. Embassy says hospitals in Mexico usually ask for payment up front, even when you have insurance, and that insurers often reimburse you later. The Government of Canada gives similar advice about private facilities. Call your insurer&rsquo;s assistance line as early as you can. In an emergency, get care first.</p>'],
      ['If you start at a clinic and need a hospital', '<p>The doctor tells you, explains why, and we help coordinate the next step with a licensed hospital or ambulance provider. You and your family choose the hospital. Our clinic does not own a hospital or an ambulance.</p>'],
    ],
    faqs: [
      ['Is urgent care in Cabo the same as an emergency room?', 'No. Our clinic sees non-emergency problems. For a life-threatening problem, call 911 or go to a hospital.'],
      ['Does your clinic admit patients overnight?', 'No. If you need to be admitted, you need a hospital.'],
      ['Can a doctor at my hotel replace a hospital?', 'No. A house call is for problems that are not emergencies.'],
    ],
    links: [['Urgent care in Cabo San Lucas', '/urgent-care-near-me-cabo-san-lucas/'], ['Ambulance and medical transport', '/ambulance-medical-transport-cabo/']],
    sources: ['embassy', 'canMx'],
    check: ['The red-flag list and the clinic list', 'Which injuries the clinic really treats (sutures, splints)', 'Hospital column of the table'],
  },
  {
    slug: 'doctor-visit-cost-cabo', keyword: 'how much does a doctor cost in Cabo', review: 'light',
    title: 'How Much Does a Doctor Cost in Cabo? Prices in USD', h1: 'How much does a doctor cost in Cabo?',
    desc: `Doctor prices at our Cabo San Lucas clinic in USD, tax included: video $${p.video}, clinic $${p.clinic}, hotel visit $${p.home}. What is included, what is extra, how to pay.`,
    lead: `At Cabo Walk-In Clinic, a doctor costs $${p.clinic} at the clinic, $${p.home} at your hotel or home, and $${p.video} by video. All prices are in US dollars with tax included. Other providers set their own prices.`,
    sections: [
      ['Our prices', `<table class="gd-t"><thead><tr><th>Visit</th><th>Price</th><th>How you pay</th></tr></thead><tbody><tr><td><a href="/walk-in-clinic-doctor-cabo-san-lucas/">Walk-in clinic</a></td><td>$${p.clinic}</td><td>At the clinic, or by card if you book online</td></tr><tr><td>${HOME}Hotel, villa or home${END}</td><td>$${p.home}</td><td>By card when you book online</td></tr><tr><td><a href="/video-doctor-consultation/">Video</a></td><td>$${p.video}</td><td>Never charged online; the team tells you how to pay</td></tr></tbody></table>`],
      ['What the price includes', '<ul><li>The doctor&rsquo;s consultation</li><li>An exam, for visits in person</li><li>The plan explained in English or Spanish</li><li>A prescription, if the doctor considers it necessary</li><li>An itemized invoice</li></ul>'],
      ['What costs extra', '<p>Medicines, supplies, lab tests, X-rays and nursing care are not included. We quote them before doing anything. Specialists, hospitals and ambulances are independent and send their own bills.</p>'],
      ['Three examples', `<ul><li><b>Two people, both seen at the clinic:</b> 2 &times; $${p.clinic} = $${2 * p.clinic}.</li><li><b>One person seen at a resort:</b> $${p.home}, if the resort lets the doctor in.</li><li><b>A video visit first, then the clinic:</b> $${p.video} + $${p.clinic} = $${p.video + p.clinic}. If you already think you need an exam, go straight to the clinic.</li></ul>`],
      ['If plans change', '<p>For visits paid online, we refund 100% if you cancel at least 24 hours before, if your hotel denies access and we cannot see you, or if we cannot attend you. The full rules are in the <a href="/refund-policy/">refund policy</a>.</p>'],
      ['Questions worth asking any clinic', '<ul><li>Is tax included?</li><li>Is the price per person or per visit?</li><li>What is not included, and will you quote it first?</li><li>Is the doctor licensed, and what is the c&eacute;dula number?</li><li>Will I get an itemized invoice?</li></ul>'],
    ],
    faqs: [
      ['Does a house call cost more at night?', `No. A visit at your hotel, villa or home is $${p.home} USD, tax included, day or night. Visits between 11 PM and 9 AM are by appointment and take place only if a doctor confirms.`],
      ['Is a tip expected?', 'No. When you pay by card online, a tip is offered as an option and you can choose zero.'],
      ['Will my insurance pay?', 'US and Canada insurance is subject to verification. You get an itemized invoice to send to your insurer, which decides whether to reimburse you.'],
    ],
    links: [['Insurance and billing', '/insurance-billing-cabo/'], ['IV therapy prices', '/iv-therapy/']],
    sources: ['cdcIns'],
    check: ['Owner: two people seen in the same hotel visit, one price or two? (not published)'],
  },
  {
    slug: 'iv-hydration-cabo-hotel-or-clinic', keyword: 'where to get IV hydration in Cabo', review: 'full',
    title: 'IV Hydration in Cabo: Hotel or Clinic, and What It Costs', h1: 'IV hydration in Cabo: at your hotel or at a clinic?',
    desc: `Where to get IV hydration in Cabo San Lucas: hotel or clinic compared, prices from $${p.iv} USD, group math, the medical screening and when to skip it.`,
    lead: `You can get IV hydration at our clinic in downtown Cabo San Lucas or where you are staying. The price is the same, from $${p.iv} USD with tax. What changes is access, privacy and planning.`,
    sections: [
      ['Do you need an IV at all?', '<p>Often, no. If you can drink and keep fluids down, water and rest may be enough. An IV is a medical procedure, not a spa treatment, and it is not a cure for an illness, a hangover or jet lag. If you feel very unwell or cannot keep fluids down, see a doctor first.</p>'],
      ['Hotel or clinic', '<table class="gd-t"><thead><tr><th></th><th>At your hotel, villa or home</th><th>At our clinic</th></tr></thead><tbody><tr><td>Price</td><td>Same</td><td>Same</td></tr><tr><td>Access</td><td>The property must admit us. Some hotels need authorization or say no</td><td>No permission needed</td></tr><tr><td>Time</td><td>Confirmed after we check access and the nurse&rsquo;s schedule</td><td>Open 9 AM &ndash; 11 PM daily</td></tr><tr><td>Good for</td><td>Groups, or staying in</td><td>People staying near downtown, or in a hotel that does not admit outside providers</td></tr><tr><td>If you turn out to need a doctor</td><td>A doctor visit is separate</td><td>A doctor visit is separate</td></tr></tbody></table>'],
      ['What it costs', `<ul><li>Hydration or Recovery drip: $${p.iv}</li><li>Post-Flight, Athletic, Immune Support or Glow: $${p.iv2}</li><li>Total Wellness: $${p.tw}</li><li>NAD+: $${p.nad}</li></ul><p>Prices are per person, tax included, and cover the screening, the nurse and physician supervision. See <a href="/iv-therapy/">every drip and its price</a>.</p>`],
      ['When a group pays less', `<p>With ${p.min} or more people choosing eligible drips, each pays $${p.pp}. ${p.min} people pay $${p.min * p.pp} in total, instead of $${p.min * p.iv} for ${p.min} separate $${p.iv} drips. NAD+ stays at $${p.nad} and does not count toward the ${p.min}. The quote is free and nothing is charged until we confirm. See <a href="/group-iv-therapy-los-cabos/">group IV therapy</a>.</p>`],
      ['The screening', '<p>Before any drip, a nurse reviews your health history and checks your vital signs, supervised by a physician. Tell them if you are pregnant or breastfeeding, have heart, kidney or liver disease, high blood pressure or diabetes, take regular medicines or have allergies. The answer may be no.</p>'],
      ['How to compare providers', '<ul><li>Who inserts the IV, and who is the supervising physician?</li><li>What is in the bag, in writing?</li><li>Does the price include tax and the visit?</li><li>What happens if the screening says no?</li><li>Do they promise results? That is a reason to be careful.</li></ul>'],
    ],
    faqs: [
      ['Where can I get IV hydration in Cabo San Lucas?', 'At our clinic on Francisco I. Madero, downtown, or at your hotel, villa or home in Cabo San Lucas, the Tourist Corridor or San José del Cabo, where the property allows it.'],
      ['Is an IV more expensive at my hotel?', `No. Our drips cost the same at your hotel and at the clinic, from $${p.iv} USD with tax included.`],
      ['Does the IV price include a doctor’s consultation?', `No. It includes a screening by a nurse, supervised by a physician. A doctor visit is $${p.clinic} at the clinic or $${p.home} at your hotel.`],
    ],
    links: [['IV therapy in San José del Cabo', '/iv-therapy-san-jose-del-cabo/'], ['IV Hydration Drip', '/iv-therapy/hydration/']],
    sources: [],
    check: ['"Do you need an IV at all?" and the screening list', 'Owner: what is refunded when the screening says no (not published today)'],
  },
  {
    slug: 'medical-care-in-cabo-for-americans-and-canadians', keyword: 'medical care in Cabo for American tourists', review: 'light',
    title: 'Medical Care in Cabo for American and Canadian Tourists', h1: 'Medical care in Cabo for American and Canadian visitors',
    desc: 'How medical care works in Cabo for US and Canadian visitors: Medicare and provincial plans, paying first, finding an English-speaking doctor, and records.',
    lead: 'Two things surprise visitors: your plan at home may not cover you in Mexico, and you will probably pay first and claim later. Ten minutes of preparation avoids most problems.',
    sections: [
      ['Your insurance at home', '<ul><li><b>Medicare:</b> in most cases it does not pay for care outside the United States, with a few exceptions. Some Medigap policies cover emergencies while you travel.</li><li><b>Private US plans:</b> they vary. The CDC advises checking whether yours covers emergencies abroad and what it excludes.</li><li><b>Canadian provincial and territorial plans:</b> the Government of Canada says they may cover nothing, or only a very small part, of care abroad.</li></ul><p>A travel health policy is separate from trip-cancellation insurance. Ask whether medical evacuation is included.</p>'],
      ['How paying works', '<p>Expect to pay first. The U.S. Embassy says hospitals in Mexico usually ask for payment up front even when you are insured, and that insurers often reimburse you later. At our clinic you see the price in US dollars before the visit and receive an itemized invoice. We verify US and Canada insurance privately; coverage and reimbursement are the insurer&rsquo;s decision. See <a href="/insurance-billing-cabo/">insurance at our clinic</a>.</p>'],
      ['How to check that a doctor is licensed', '<ol><li>Ask for the doctor&rsquo;s full name and <i>c&eacute;dula profesional</i>, the professional license number.</li><li>Look it up in Mexico&rsquo;s <a href="https://www.cedulaprofesional.sep.gob.mx/" target="_blank" rel="noopener">public registry of professionals</a>.</li><li>Check that the name and the profession match.</li></ol><p>Our doctors&rsquo; numbers are on the <a href="/about/#team">about page</a>, so you can try it with them.</p>'],
      ['Seeing a doctor in English', '<p>Our physicians see patients in English and Spanish. With any provider, ask for the diagnosis and the instructions in writing, and repeat them back in your own words before you leave. See <a href="/english-speaking-doctor-cabo-san-lucas/">English-speaking doctors in Cabo San Lucas</a>.</p>'],
      ['Before you fly to Cabo', '<ul><li>Save your insurer&rsquo;s assistance number in your phone.</li><li>Pack the medicines you need, plus a few extra days, in your carry-on.</li><li>Carry a card with your conditions, medicines, allergies and blood type. The CDC suggests having it in the local language.</li><li>Write down the exact address of where you are staying.</li></ul>'],
      ['Consular help', '<p>Consular staff do not give medical care or pay bills, but they can help you contact family and find local resources. The Government of Canada lists a consular agency in Cabo San Lucas on its <a href="https://travel.gc.ca/destinations/mexico" target="_blank" rel="noopener">Mexico page</a>. US citizens can use the contact details on the U.S. Embassy in Mexico&rsquo;s official site.</p>'],
      ['Paperwork to take home', '<ul><li>Itemized invoice and proof of payment</li><li>The diagnosis and treatment, in writing</li><li>Test results and images</li><li>The names of the medicines you were given</li></ul><p>Give copies to your own doctor.</p>'],
    ],
    faqs: [
      ['Does Medicare cover a doctor in Cabo?', 'In most cases, no. Medicare lists a few exceptions, and some Medigap policies cover emergencies during travel. Check your own policy before the trip.'],
      ['Do doctors in Cabo speak English?', 'Ours do. Ask any other provider before you book.'],
      ['Can I use my Canadian health card in Mexico?', 'Do not count on it. The Government of Canada recommends travel health insurance, because provincial and territorial plans cover little or nothing abroad.'],
    ],
    links: [['Medical clinic for visitors to Cabo', '/tourist-medical-clinic-cabo-san-lucas/'], ['Concierge doctor guide', '/medical-concierge-cabo/']],
    sources: ['medicare', 'canIns', 'canMx', 'embassy', 'cdcIns', 'cdcCare'],
    check: ['Owner: insurance wording', 'Re-read the six sources on the day of publication'],
  },
];
export const SOURCES = SRC;
