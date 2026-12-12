// Krabi & Koh Phi Phi, 11–24 Dec 2026 (schema v4).
// The itinerary is written in the same text format the app's importer reads,
// so editing PLAN_TEXT here and pasting a new plan in the app work the same way.
import { parsePlanText, createTripFromPlan } from '../lib/engine.mjs';

export const KRABI_SEED_TS = 1796083200000;

// Bump when the plan below changes: the server then refreshes the live copy once
// (stops and bookings nobody has edited by hand), so phones pick up the new plan.
export const KRABI_SEED_VERSION = 10;

export const KRABI_PLAN_TEXT = `# Krabi & Koh Phi Phi
Fri, 11 Dec 2026 (Holiday Inn Ao Nang): KBV arrival (11:00) → Check in, nap & pool (afternoon) → Monkey Trail (16:30) → Ao Nang Beach (sunset) → Ao Nang Night Market (night)
Sat, 12 Dec 2026 (Holiday Inn Ao Nang): Din Daeng Doi sunrise (05:00) → Ao Thalane mangrove kayak (08:00) → Lunch & AC rest (midday) → Scuba day 1: pool session (14:00)
Sun, 13 Dec 2026 (Holiday Inn Ao Nang): Scuba day 2: 2 boat dives (morning) → Nopparat Thara (sunset)
Mon, 14 Dec 2026 (Holiday Inn → Blue Tara): Dragon Crest hike (07:30) → Tubkaek Beach lunch & swim (midday) → Check in & massage (afternoon) → Reeve Beach Club (evening)
Tue, 15 Dec 2026 (Blue Tara · Railay day trip): Longtail to Railay (07:30) → Rock climbing, half-day course (08:30) → Phra Nang Cave Beach (midday) → Railay Viewpoint & Princess Lagoon (afternoon) → Railay West (sunset) → Longtail back to Ao Nang (night)
Wed, 16 Dec 2026 (Blue Tara): Hong Island tour: Hong Lagoon, 360° Viewpoint, Lao Lading, Pakbia (morning) → Pool & rest (afternoon) → Ao Nang Beach walk (sunset)
Thu, 17 Dec 2026 (Blue Tara → Koh Phi Phi): Ferry to Phi Phi (morning) → Long Beach shark snorkel (afternoon) → Phi Phi Viewpoints 1–3 (sunset) → Loh Dalum (night)
Fri, 18 Dec 2026 (Phi Phi → Nomads Ao Nang · Radhika's last day): Sunrise tour: Maya Bay, Pileh Lagoon, Viking Cave, Monkey Beach, Bamboo Island (06:00) → Speedboat to Ao Nang (12:00) → 4 Islands afternoon tour: Phra Nang, Chicken, Tup, Poda (13:30) → Nomads night (night)
Sat, 19 Dec 2026 (Nomads Ao Nang · Radhika flies · Solo): See Radhika off (morning) → Bamboo rafting + ATV (afternoon) → Nomads pool party & bar crawl (night)
Sun, 20 Dec 2026 (Nomads Ao Nang · Solo): Klong Muang Beach (afternoon) → Nomads quiz & Muay Thai night (night)
Mon, 21 Dec 2026 (Krabi mainland · Solo): Black Crab Pier & Khao Khanab Nam caves (morning) → Krabi Town (evening)
Tue, 22 Dec 2026 (Krabi mainland · Solo): Emerald Pool & Hot Springs (morning) → Kuan Nom Saow Viewpoint (sunset)
Wed, 23 Dec 2026 (Krabi mainland · Solo): Thai massage or cooking class (morning) → Ao Nang (sunset)
Thu, 24 Dec 2026 (Departure): Leave for KBV (09:00) → Flight FZ 1464 (12:00)`;

// Extra detail per stop, matched by the start of the title.
const DETAILS = [
  ['KBV arrival', { note: 'FZ 1463 lands 11:00. Pre-paid 900 THB transfer with Holiday Inn.', place: 'Krabi International Airport', veg: 'Pre-booked veg meal on board' }],
  ['Check in, nap', { noMap: true, veg: 'PLANT-ERIAN (400 m from Holiday Inn)' }],
  ['Ao Nang Beach', { veg: 'The Hilltop Ao Nang (free hotel shuttle)' }],
  ['Din Daeng Doi', { cash: '50 THB entry', note: 'Leave Ao Nang 05:00 (~30–45 min drive) for a ~06:30 sunrise. Easy 10-min walk with steps at the end: bring a torch. Sea of mist on clear mornings.', place: 'Din Daeng Doi Viewpoint Krabi' }],
  ['Ao Thalane', { cash: '~500 THB kayak (or a guided tour)', note: '~40 min from Din Daeng Doi. 2–3 h paddle through mangrove channels and limestone cliffs. Mid to high tide is easiest: check the tide for Sat 12.', place: 'Ao Thalane Kayak Krabi' }],
  ['Lunch & AC rest', { noMap: true, veg: 'Thongyib Thongyod Brunch & Cafe (AC)' }],
  ['Dragon Crest', { cash: '200 THB park fee', note: 'Or swap for an optional scuba day 3 (in Ideas). The day after the dives (18 h+ surface interval, fine for a 560 m hill). 4–5 h out and back, steep start. 3 L water each. Ask Holiday Inn for a late check-out or leave bags at the desk.', place: 'Dragon Crest Mountain trailhead Tubkaek', veg: 'Cafe 8.98 Ao Nang after' }],
  ['Tubkaek Beach', { veg: 'Kodam Kitchen', note: 'Right below the Dragon Crest trail.' }],
  ['Check in & massage', { noMap: true, note: 'Blue Tara check-in 14:00. Foot and back massage after the hike.' }],
  ['Pool & rest', { noMap: true }],
  ['Ao Nang Beach walk', { veg: 'The Hilltop Ao Nang' }],
  ['4 Islands afternoon', { cash: '400 THB park fee, cash', note: 'Half day by longtail, ~13:30–18:30, sunset off Poda. Tup sandbar walk at low tide. Book the day before. Upgrade: 7 Islands sunset + plankton swim (in Ideas, back ~20:00).' }],
  ['See Radhika off', { noMap: true, note: 'She flies home today.' }],
  ['Scuba day 1', { note: 'Sawasdee Divers +66 65 539 9770. Pool training ~2–3 h. Tell them: pool Sat 12 afternoon, boat dives Sun 13.', place: 'Sawasdee Divers Ao Nang', veg: 'Hello Blue Monkey @Home (AC)' }],
  ['Scuba day 2', { note: 'Two boat dives (Koh Yawasam / Koh Si area), back ~15:00. Optional day 3 fun dives on Mon 14 instead of Dragon Crest.', place: 'Sawasdee Divers Ao Nang', veg: 'Hello Blue Monkey @Home (AC)' }],
  ['Nopparat Thara', { veg: 'Ao Nang Landmark Night Market' }],
  ['Monkey Trail', { note: 'Ao Nang ↔ Pai Plong. Keep bags zipped (monkeys).' }],
  ['Ao Nang Night Market', { veg: 'Veg stalls at Landmark Night Market' }],
  ['Hong Island', { cash: '300 THB park fee', veg: 'Pack lunch from The Brightside Bistro' }],
  ['Longtail to Railay', { cash: '~100–200 THB each way', note: 'Day trip, no overnight. Boats leave Ao Nang beach once 8 people are aboard; go early.', place: 'Ao Nang longtail boat counter' }],
  ['Rock climbing', { cash: '~1,000–1,500 THB each', note: 'Half-day beginner course in the cool morning (about 08:30–12:00). Book a day ahead (Basecamp Tonsai, Real Rocks, King Climbers).', place: 'Railay East climbing shops' }],
  ['Longtail back', { note: 'Shared boats thin out around sunset. After dark it may be a private boat (pricier). Agree the return time with the boatman in the morning.', place: 'Railay West beach' }],
  ['Phra Nang Cave Beach', { note: 'Swim and lunch in the cliff shade at midday.' }],
  ['Railay Viewpoint', { note: 'Steep muddy rope scramble. Optional; proper shoes.' }],
  ['Railay West', { veg: 'Railay Walking Street Thai kitchens' }],
  ['Ferry to Phi Phi', { cash: '20 THB Phi Phi pier fee', note: 'Ao Nang ferry ~09:00, about 2 h.', place: 'Nopparat Thara Pier' }],
  ['Long Beach shark snorkel', { note: 'Blacktip reef sharks. Longtail from Ton Sai. Viking Nature Resort is right here.', place: 'Long Beach Koh Phi Phi', veg: 'Efe Mediterranean (Ton Sai, AC)' }],
  ['Phi Phi Viewpoints', { cash: 'Small entry fee, cash', note: 'Carry a torch for the walk down.', place: 'Phi Phi Viewpoint' }],
  ['Loh Dalum', { veg: 'Papaya Restaurant (Ton Sai)' }],
  ['Sunrise tour', { cash: '400 THB Maya Bay park fee', place: 'Maya Bay Koh Phi Phi Leh', veg: 'Garlic 1992 (Ton Sai) after' }],
  ['Speedboat to Ao Nang', { note: '11:00 and 12:00 speedboats (~1 h). Book the day before.', place: 'Tonsai Pier Koh Phi Phi' }],
  ['Emerald Pool', { cash: '200–400 THB park fees', note: '~1h15 each way from Ao Nang. Go early, before the tour buses (~10:00).', place: 'Emerald Pool Khlong Thom Krabi' }],
  ['Nomads night', { place: 'Nomads Ao Nang' }],
  ['Bamboo rafting', { note: 'Often sold as one tour with the ATV.' }],
  ['Nomads pool party', { place: 'Nomads Ao Nang' }],
  ['Nomads quiz', { place: 'Nomads Ao Nang' }],
  ['Black Crab Pier', { veg: 'Chalita Cafe (Krabi Town, AC)' }],
  ['Krabi Town', { veg: 'Somkid Vegetarian' }],
  ['Kuan Nom Saow', { cash: 'Cash only', note: 'Restaurant and viewpoint close ~18:30. Pre-book a ride up the steep hill.' }],
  ['Thai massage', { note: 'Or a Southern Thai veg cooking class.' }],
  ['Leave for KBV', { note: '~40 min from Ao Nang. Check-in from 09:30.', place: 'Krabi International Airport' }],
  ['Flight FZ 1464', { note: '12:00 KBV → 15:55 DXB T3.', place: 'Krabi International Airport' }]
];

// Scores: [must-do 1–5, reviews ★ (approx. public rating), touristy 1–5, effort 1–5, cost 1–4].
// Claude's estimates from public reviews and guides; editable in the app.
const SCORES = [
  ['Ao Nang Beach walk', [2, 4.3, 5, 1, 1]],
  ['Ao Nang Beach', [3, 4.3, 5, 1, 1]],
  ['Din Daeng Doi', [4, 4.6, 2, 2, 1]],
  ['Ao Thalane', [4, 4.6, 3, 3, 2]],
  ['Monkey Trail', [2, 4.2, 3, 2, 1]],
  ['Ao Nang Night Market', [3, 4.2, 4, 1, 1]],
  ['Scuba', [5, 4.8, 3, 3, 4]],
  ['Nopparat Thara', [3, 4.4, 3, 1, 1]],
  ['Dragon Crest', [5, 4.8, 3, 5, 1]],
  ['Tubkaek Beach', [3, 4.5, 1, 1, 1]],
  ['Reeve Beach Club', [2, 4.3, 3, 1, 3]],
  ['Hong Island', [5, 4.6, 4, 2, 3]],
  ['Rock climbing', [5, 4.8, 3, 4, 3]],
  ['Phra Nang Cave Beach', [5, 4.7, 5, 1, 1]],
  ['Railay Viewpoint', [3, 4.4, 3, 4, 1]],
  ['Railay West', [4, 4.6, 5, 1, 1]],
  ['Long Beach shark snorkel', [4, 4.5, 2, 2, 2]],
  ['Phi Phi Viewpoints', [5, 4.6, 5, 3, 1]],
  ['Loh Dalum', [3, 4.3, 5, 1, 2]],
  ['Sunrise tour', [5, 4.7, 4, 2, 3]],
  ['7 Islands', [4, 4.6, 4, 1, 3]],
  ['Scuba day 3', [3, 4.8, 3, 3, 4]],
  ['Bamboo rafting', [3, 4.5, 3, 2, 3]],
  ['Nomads pool party', [2, 4.4, 3, 1, 2]],
  ['Klong Muang Beach', [2, 4.4, 1, 1, 1]],
  ['Nomads quiz', [2, 4.4, 2, 1, 1]],
  ['Black Crab Pier', [3, 4.3, 2, 2, 1]],
  ['Krabi Town', [3, 4.2, 3, 1, 1]],
  ['Emerald Pool', [4, 4.4, 4, 2, 2]],
  ['Kuan Nom Saow', [3, 4.5, 2, 1, 1]],
  ['Thai massage', [3, 4.6, 3, 1, 2]],
  ['Tiger Cave Temple', [4, 4.7, 4, 5, 1]],
  ['Klong Root', [4, 4.7, 3, 2, 2]],
  ['Massage + farewell', [3, 4.5, 3, 1, 2]],
  ['4 Islands', [4, 4.5, 5, 1, 3]],
  ['Koh Pu', [2, 4.2, 1, 2, 2]],
  ['Bor Thor', [3, 4.5, 2, 2, 3]],
  ['Ethical elephant', [3, 4.6, 3, 1, 4]],
  ['Mirror Lake', [2, 4.3, 2, 2, 2]],
  ['Fossil Shell Beach', [2, 4.0, 3, 1, 1]],
  // eat & drink
  ['PLANT-ERIAN', [5, 4.8, 2, 1, 2]],
  ["Pure Vegetarian Govinda", [4, 4.5, 2, 1, 2]],
  ['The Hilltop', [4, 4.3, 3, 1, 3]],
  ['The Brightside', [4, 4.7, 2, 1, 2]],
  ['Kodam Kitchen', [4, 4.6, 2, 1, 2]],
  ['Hello Blue Monkey', [4, 4.7, 2, 1, 2]],
  ['Thongyib Thongyod', [4, 4.7, 2, 1, 2]],
  ['Khaothong Hill', [3, 4.4, 2, 1, 2]],
  ['Din Daeng Doi Summit Cafe', [2, 4.3, 2, 2, 1]],
  ['Kuan Nom Saow Viewpoint (06', [3, 4.5, 2, 1, 1]],
  ['Chalita Cafe', [3, 4.5, 1, 1, 1]],
  ['Efe Mediterranean', [4, 4.6, 3, 1, 2]],
  ['The Last Fisherman', [3, 4.4, 3, 1, 2]],
  ['Chillout Bar', [4, 4.5, 2, 1, 1]],
  ['Slinky Beach Bar', [3, 4.2, 5, 1, 2]],
  ['Banana Bar', [3, 4.3, 4, 1, 2]],
  ['Last Bar', [3, 4.3, 3, 1, 2]],
  ["Carlito's", [3, 4.3, 4, 1, 2]],
  ['Reggae Bar', [3, 4.1, 4, 1, 2]]
];
const SCORES_EXTRA = [
  ['Krabi Town Walking Street', [3, 4.3, 3, 1, 1]],
  ['Wat Kaew Korawaram', [2, 4.5, 2, 1, 1]],
  ['Pai Plong Beach', [2, 4.4, 2, 1, 1]],
  ['Tonsai Beach', [3, 4.4, 2, 1, 1]],
  ['Laem Tong Beach', [3, 4.5, 2, 2, 2]]
];
SCORES.push(...SCORES_EXTRA);
// Zone of each stop / idea / place (for "nearby" suggestions): aonang, north, railay, phiphi, islands, town, inland.
const ZONES = [
  ['KBV arrival', 'aonang'], ['Check in', 'aonang'], ['Ao Nang', 'aonang'], ['Lunch & AC rest', 'aonang'], ['Monkey Trail', 'aonang'],
  ['Scuba', 'aonang'], ['Nopparat Thara', 'aonang'], ['Pool & rest', 'aonang'], ['Speedboat to Ao Nang', 'aonang'], ['Nomads', 'aonang'],
  ['See Radhika off', 'aonang'], ['Thai massage', 'aonang'], ['Massage + farewell', 'aonang'], ['Reeve Beach Club', 'aonang'], ['Fossil Shell Beach', 'aonang'], ['Pai Plong', 'aonang'],
  ['Din Daeng Doi', 'north'], ['Ao Thalane', 'north'], ['Dragon Crest', 'north'], ['Tubkaek', 'north'], ['Klong Muang', 'north'], ['Kuan Nom Saow', 'north'],
  ['Klong Root', 'north'], ['Bor Thor', 'north'], ['Mirror Lake', 'north'],
  ['Hong Island', 'islands'], ['7 Islands', 'islands'], ['4 Islands', 'islands'], ['Koh Pu', 'islands'],
  ['Longtail', 'railay'], ['Rock climbing', 'railay'], ['Phra Nang', 'railay'], ['Railay', 'railay'], ['Tonsai', 'railay'],
  ['Ferry to Phi Phi', 'phiphi'], ['Long Beach', 'phiphi'], ['Phi Phi', 'phiphi'], ['Loh Dalum', 'phiphi'], ['Sunrise tour', 'phiphi'], ['Laem Tong', 'phiphi'],
  ['Black Crab Pier', 'town'], ['Krabi Town', 'town'], ['Tiger Cave', 'town'], ['Wat Kaew', 'town'],
  ['Bamboo rafting', 'inland'], ['Emerald Pool', 'inland'], ['Ethical elephant', 'inland'],
  // eat & drink
  ['PLANT-ERIAN', 'aonang'], ['Pure Vegetarian Govinda', 'aonang'], ['The Hilltop', 'aonang'], ['The Brightside', 'aonang'], ['Kodam Kitchen', 'aonang'],
  ['Hello Blue Monkey', 'aonang'], ['Thongyib Thongyod', 'aonang'], ['Khaothong Hill', 'north'], ['Din Daeng Doi Summit Cafe', 'north'],
  ['Kuan Nom Saow Viewpoint (06', 'north'], ['Chalita Cafe', 'town'], ['Efe Mediterranean', 'phiphi'], ['The Last Fisherman', 'aonang'],
  ['Chillout Bar', 'railay'], ['Slinky Beach Bar', 'phiphi'], ['Banana Bar', 'phiphi'], ['Last Bar', 'railay'], ["Carlito's", 'phiphi'], ['Reggae Bar', 'phiphi']
];
// Places that only make sense at one time of day.
const PLACE_WHEN = { Din: 'sunrise', Kuan: 'afternoon', Thongyib: 'morning' };
const zoneFor = (title) => ZONES.find(([prefix]) => String(title).toLowerCase().startsWith(prefix.toLowerCase()))?.[1] || '';

const scoreFor = (title) => {
  const hit = SCORES.find(([prefix]) => String(title).toLowerCase().startsWith(prefix.toLowerCase()));
  if (!hit) return null;
  const [must, reviews, touristy, effort, cost] = hit[1];
  return { must, reviews, touristy, effort, cost };
};

// Must-try veg dishes (Thai "jay" = no meat, fish sauce or oyster sauce). Shown one or two a day.
const MUST_TRY = [
  { dish: 'Massaman curry with tofu', at: ['kodam', 'govinda'], where: 'Kodam Kitchen, Govinda\'s', tip: 'Southern Thai, mild and nutty. Ask "jay".' },
  { dish: 'Khao Soi (vegan)', at: ['plant-erian'], where: 'PLANT-ERIAN', tip: 'Northern coconut curry noodles with crispy noodles on top.' },
  { dish: 'Tom Kha Hed', at: ['hilltop'], where: 'The Hilltop, most Thai kitchens', tip: 'Coconut-galangal mushroom soup. Say "mai sai nam pla" (no fish sauce).' },
  { dish: 'Pak Liang Pad Kai', at: ['kodam'], where: 'Kodam Kitchen', tip: 'Southern baegu leaves with egg; ask for mushroom sauce, no oyster sauce.' },
  { dish: 'Som Tum Jay', at: ['night market', 'walking street'], where: 'Night markets', tip: 'Papaya salad without fish sauce or dried shrimp. Say "phet nit noi" for mild.' },
  { dish: 'Pak Boong Fai Daeng', at: ['blue monkey'], where: 'Hello Blue Monkey', tip: 'Flash-fried morning glory. Ask for soy instead of oyster sauce.' },
  { dish: 'Mango sticky rice', at: ['night market', 'walking street'], where: 'Everywhere, best at night markets', tip: 'Khao Niao Mamuang. Season is short in Dec, so grab it when you see ripe mangoes.' },
  { dish: 'Roti Kluay (banana roti)', at: ['ao nang night market'], where: 'Ao Nang night market carts', tip: 'Fried roti with banana and condensed milk.' },
  { dish: 'Kanom Krok', at: ['landmark', 'krabi town'], where: 'Landmark Night Market', tip: 'Little coconut pancakes from a dimpled pan.' },
  { dish: 'Pineapple fried rice', at: ['railay west', 'phra nang'], where: 'Beach restaurants, Railay', tip: 'Served in the pineapple. Ask "jay" and no shrimp.' },
  { dish: 'Pad Thai Jay', at: ['last fisherman', 'phi phi viewpoints', 'loh dalum'], where: 'The Last Fisherman, street stalls', tip: 'Ask for extra tofu and no fish sauce.' },
  { dish: 'Fresh young coconut', at: ['dragon crest', 'scuba day 2', 'hong island', '4 islands'], where: 'Any beach', tip: 'After the hike or the dives.' }
];

// Realistic per-person prices in THB (Dec 2026), from operator listings and traveller reports.
// pricePP = activity incl. park fees; fbPP = extra food & drink that stop brings; lunchIn = lunch is included.
const PRICES = [
  ['Din Daeng Doi', { pricePP: 50 }], ['Ao Thalane', { pricePP: 400 }], ['Scuba day 1', { pricePP: 0 }],
  ['Scuba day 2', { pricePP: 4500, lunchIn: true }], ['Scuba day 3', { pricePP: 3500, lunchIn: true }],
  ['Dragon Crest', { pricePP: 200 }], ['Check in & massage', { pricePP: 500 }], ['Reeve Beach Club', { fbPP: 1000 }],
  ['Rock climbing', { pricePP: 1500 }], ['Hong Island', { pricePP: 1800, lunchIn: true }],
  ['Phi Phi Viewpoints', { pricePP: 50 }], ['Sunrise tour', { pricePP: 1900 }], ['4 Islands', { pricePP: 1200 }],
  ['Bamboo rafting', { pricePP: 2000 }], ['Nomads pool party', { fbPP: 800 }], ['Nomads quiz & Muay Thai', { pricePP: 1200 }],
  ['Black Crab Pier', { pricePP: 400 }], ['Emerald Pool', { pricePP: 600 }], ['Thai massage or cooking', { pricePP: 1200 }],
  ['7 Islands', { pricePP: 1900, lunchIn: true }], ['Klong Root', { pricePP: 800 }], ['Ethical elephant', { pricePP: 2500 }],
  ['Koh Pu', { pricePP: 300 }], ['Bor Thor', { pricePP: 1200 }], ['Massage + farewell', { pricePP: 500, fbPP: 600 }],
  ['Tiger Cave', { pricePP: 0 }]
];
// Local transport for the whole group per day, THB (taxis, longtails, ferries not yet paid).
const DAY_TRANSPORT = { 1: 100, 2: 1500, 3: 200, 4: 1500, 5: 700, 6: 200, 7: 1800, 8: 1600, 9: 700, 10: 600, 11: 800, 12: 1500, 13: 300, 14: 600 };

// What travellers on forums and guides say that changes what you do. src = where it comes from.
const INTEL = [
  ['KBV arrival', [
    { tip: 'No Thai tourist entry fee is being charged yet (the 300/450 THB fee still needs a Royal Gazette notice; checked Nov 2026). Only the free TDAC is needed: avoid look-alike sites that charge for it.', src: 'https://clevertourists.com/resources/thailand-tourist-entry-fee-300-baht-status-guide', key: true },
    { tip: 'On Indian passports the visa-free stay is now 30 days (since 15 Sep 2026). This trip is 14 days, so no visa needed.', src: 'https://www.business-standard.com/immigration/thailand-changes-visa-free-rules-what-the-30-day-limit-means-for-indians-126092100653_1.html' }
  ]],
  ['Din Daeng Doi', [
    { tip: 'Book the taxi the day before: about 800–1,000 THB return with 1–2 h waiting. Bring a torch for the dark walk up.', src: 'https://thebackpackingfamily.com/the-best-place-to-see-the-sunrise-in-krabi-guide', key: true }
  ]],
  ['Dragon Crest', [
    { tip: 'Entry closes 14:00. 3.7 km one way, 3–5 h return, no water on the trail: carry 1.5–2 L each. Grippy closed shoes, not sandals.', src: 'https://www.nomadotravel.app/en/attractions/dragon-crest-mountain', key: true },
    { tip: 'Be on the summit before 10:30 for clear views and less heat.', src: 'https://www.nomadotravel.app/en/attractions/dragon-crest-mountain' }
  ]],
  ['Longtail to Railay', [
    { tip: '100 THB each way, cash only. Boats leave when 8 people are on, or pay 800 THB for the boat. After 18:00 it is 150 THB.', src: 'https://shippedaway.com/getting-to-railay-beach-thailand/', key: true },
    { tip: 'Wet landing at low tide: wear sandals, carry the climbing shoes. Buy the return ticket at Railay West.', src: 'https://shippedaway.com/getting-to-railay-beach-thailand/' }
  ]],
  ['Railay Viewpoint', [
    { tip: 'The top is a near-vertical rock wall with old, frayed ropes and thick mud. Do it in the morning while it is dry, wear grippy shoes, and skip the lagoon descent if it has rained.', src: 'https://www.journeyera.com/railay-viewpoint-hike/', key: true }
  ]],
  ['Hong Island', [
    { tip: '300 THB park fee in cash, not in the tour price. Ask the operator for a vegan lunch box when booking. Early-bird tours beat the crowds at the lagoon.', src: 'https://happytovisit.com/hong-islands-one-day-tour-from-krabi/', key: true }
  ]],
  ['Ferry to Phi Phi', [
    { tip: 'From Ao Nang (Nopparat Thara pier): Ao Nang Princess ferry 09:30, ~2 h, ~฿650 with hotel pickup; or speedboats 10:10 / 12:00 / 14:40, ~50 min, ~฿860. Cash ฿20 Tonsai pier fee on arrival.', src: 'https://www.visitthailandtoday.com/guides/krabi-to-koh-phi-phi', key: true },
    { tip: 'Mid-Dec forecast for the Andaman coast: scattered thundershowers, waves ~1 m but above 2 m in storms. Pick a morning boat and check the wave alert on the day.', src: 'https://www.tmd.go.th/en/forecast/sevenday' }
  ]],
  ['Sunrise tour', [
    { tip: 'Maya Bay: about 400 THB, no swimming in the bay, roughly an hour per group. Leaving Phi Phi before 08:00 beats the mainland boats that arrive 10:00–11:30.', src: 'https://www.nomadotravel.app/en/attractions/maya-bay-krabi', key: true },
    { tip: 'Open 07:00–18:00 in timed rounds of up to an hour, max 375 people ashore. Boats moor at Loh Samah and you walk a boardwalk in; snorkelling is at Pileh Lagoon instead.', src: 'https://www.siamtourandrealty.com/thailand-island-closures-2026-2027/' },
    { tip: 'Monkey Beach: no feeding (fines from ฿5,000) and keep bags zipped, the monkeys grab things.', src: 'https://www.tripthaitour.com/blog/krabi-phi-phi-island-tour' }
  ]],
  ['Emerald Pool', [
    { tip: 'About 400 THB entry. Taxi is ~2,500 THB return, so a shared tour or scooter is cheaper solo. Go early, before tour buses. No swimming in the Blue Pool.', src: 'https://thailandmagazine.com/krabi/see-do/emerald-pool/', key: true }
  ]],
  ['4 Islands', [
    { tip: 'Park fee (~400 THB) is often not in the ticket: check when booking and carry cash. Bring a dry bag for the wet boat landings.', src: 'https://www.klook.com/activity/1433-4-islands-day-tour-krabi/' }
  ]]
];

const BARS = [
  { name: 'The Last Fisherman Bar', area: 'Ao Nang', dishes: 'Beach tables at sunset; veg Pad Thai Jay and Som Tum without shrimp', query: 'The Last Fisherman Bar Ao Nang' },
  { name: 'Chillout Bar Tonsai', area: 'Tonsai (Railay day)', dishes: 'Reggae bar under the cliffs, shakes and Chang after the climb', query: 'Chillout Bar Tonsai Krabi' },
  { name: 'Slinky Beach Bar', area: 'Koh Phi Phi', dishes: 'Fire shows and beach party on Loh Dalum', query: 'Slinky Beach Bar Koh Phi Phi' },
  { name: 'Banana Bar', area: 'Koh Phi Phi', dishes: 'Rooftop bar in Tonsai village, quieter than the beach', query: 'Banana Bar Koh Phi Phi' },
  { name: 'Last Bar Railay', area: 'Railay East', dishes: 'Fire shows on the mangrove side after the last longtail crowd leaves', query: 'Last Bar Railay East' },
  { name: "Carlito's Bar", area: 'Koh Phi Phi', dishes: 'Beach bar on Tonsai Bay, fire shows, mocktails', query: "Carlito's Bar Koh Phi Phi" },
  { name: 'Reggae Bar', area: 'Koh Phi Phi', dishes: 'Watch (or try) amateur Muay Thai with a drink', query: 'Reggae Bar Koh Phi Phi' }
];

const POOL = [
  ['Tiger Cave Temple (1,260 steps)', { note: 'Not doing it.', when: 'early', notWanted: true }],
  ['Klong Root clear-water kayak', { note: '10 min from Din Daeng Doi if you want a second kayak.' }],
  ['Massage + farewell dinner in Ao Nang', { note: 'Easy swap for the 4 Islands boat on Fri 18.' }],
  ['7 Islands sunset + plankton swim', { when: 'sunset', note: 'The 4 Islands stops plus sunset BBQ and a night swim with glowing plankton. Half day (~14:00–20:00), not a full day.' }],
  ['Scuba day 3: 2 fun dives (optional)', { when: 'morning', note: 'Instead of Dragon Crest on Mon 14. Ask Sawasdee Divers.' }],
  ['Koh Pu (Crab Island) village', {}],
  ['Bor Thor sea-cave kayak', {}],
  ['Ethical elephant sanctuary (no-touch)', { when: 'morning' }],
  ['Mirror Lake & Nong Thale lagoon', {}],
  ['Fossil Shell Beach', { when: 'sunset' }],
  ['Krabi Town Walking Street (Fri–Sun night)', { when: 'night', note: 'Weekend night market in Krabi Town: street food, live music.' }],
  ['Wat Kaew Korawaram (white temple)', { when: 'morning', note: 'Krabi Town. Covered shoulders and knees.' }],
  ['Pai Plong Beach', { when: 'afternoon', note: 'End of the Monkey Trail; quieter than Ao Nang.' }],
  ['Tonsai Beach', { when: 'afternoon', note: 'Next to Railay West: climbers, hammocks, cheaper food.' }],
  ['Laem Tong Beach', { when: 'afternoon', note: 'North tip of Phi Phi by longtail; calm water, snorkelling.' }]
];

const BOOKINGS = [
  { id: 'bk-flt-karan', kind: 'flight', service: 'flydubai · Karan', dates: '11 Dec 01:40 DXB → 11:00 KBV · 24 Dec 12:00 KBV → 15:55 DXB', checkIn: '2026-12-11', status: 'Confirmed', code: 'PNR RYYDIG · Opodo 26286918275', amount: 'AED 2,695.65', details: 'FZ 1463 / FZ 1464 non-stop return.', linkUrl: 'https://www.flydubai.com/en/' },
  { id: 'bk-flt-radhika', kind: 'flight', service: 'flydubai · Radhika', dates: '11 Dec 01:40 DXB → 11:00 KBV · flies home 19 Dec', checkIn: '2026-12-11', status: 'Confirmed', code: 'PNR EK70L0 · MMT AN71AOXNI2238940850', amount: 'AED 1,772.00', details: 'Veg Oriental meal pre-booked.', linkUrl: 'https://www.flydubai.com/en/' },
  { id: 'bk-hi-2n', kind: 'stay', service: 'Holiday Inn Resort Ao Nang', dates: '11–13 Dec · 2 nights', checkIn: '2026-12-11', checkOut: '2026-12-13', status: 'Confirmed', code: 'IHG #28672398', amount: '12,294.54 THB', details: 'King balcony. Includes 900 THB airport transfer.', linkUrl: 'https://www.ihg.com/' },
  { id: 'bk-hi-1n', kind: 'stay', service: 'Holiday Inn Resort Ao Nang', dates: '13–14 Dec · 1 night', checkIn: '2026-12-13', checkOut: '2026-12-14', status: 'Confirmed', code: 'IHG #81678293', amount: '6,179.25 THB', details: 'Ask the desk to link with #28672398 to keep the same room.', linkUrl: 'https://www.ihg.com/' },
  { id: 'bk-bluetara', kind: 'stay', service: 'Blue Tara Hotel Ao Nang', dates: '14–17 Dec · 3 nights', checkIn: '2026-12-14', checkOut: '2026-12-17', status: 'Confirmed', code: 'MMT AH77038535822918', amount: 'AED 1,045.35', details: 'Deluxe, room only. Check-in 14:00. Non-refundable. Ao Nang Soi 8.', linkUrl: 'https://www.makemytrip.com/' },
  { id: 'bk-viking-phiphi', kind: 'stay', service: 'Viking Nature Resort, Phi Phi', dates: '17–18 Dec · 1 night', checkIn: '2026-12-17', checkOut: '2026-12-18', status: 'Pick one', deadline: '2026-12-16T17:59', nextStep: 'Keep Viking or Indigo for 17 Dec', code: 'MMT AH71127536924786', amount: 'AED 343.07', details: 'At Long Beach, where the shark snorkel is. Cash-only property. Breakfast included. +66 75 819 399. Free cancel until Wed 16 Dec 17:59.', linkUrl: 'https://www.makemytrip.com/' },
  { id: 'bk-phiphi-indigo', kind: 'stay', service: 'Phi Phi Indigo Hotel', dates: '17–18 Dec · 1 night', checkIn: '2026-12-17', checkOut: '2026-12-18', status: 'Pick one', deadline: '2026-12-14T13:59', nextStep: 'Keep Indigo or cancel it', code: 'MMT AH73086536926428', amount: 'AED 346.97', details: '1,000 THB cash deposit. Free cancel until Mon 14 Dec 13:59.', linkUrl: 'https://www.makemytrip.com/' },
  { id: 'bk-railay', kind: 'stay', service: 'Island Studio Railay 2 (Airbnb)', dates: '17–18 Dec · 1 night', checkIn: '2026-12-17', checkOut: '2026-12-18', status: 'To cancel', deadline: '2026-12-16T14:00', nextStep: 'Cancel the Railay Airbnb', code: 'HMRWQ8MQFM', amount: 'AED 410.97', details: 'No Railay night in the new plan. Free cancel before Wed 16 Dec 14:00. Host Warissara +66 90 248 4382.', linkUrl: 'https://www.airbnb.ae/rooms/1824708169824110286' },
  { id: 'bk-nomads-2b', kind: 'stay', service: 'Nomads Ao Nang (2 beds)', dates: '18–19 Dec · 1 night', checkIn: '2026-12-18', checkOut: '2026-12-19', status: 'Confirmed', code: 'Booking 6595662834 · door PIN 1247', amount: '2,359.23 THB', details: '6-bed dorm. Free cancel until 15 Dec.', linkUrl: 'https://www.hostelworld.com/hostels/p/316736/nomads-ao-nang-beach/' },
  { id: 'bk-nomads-solo', kind: 'stay', service: 'Nomads Ao Nang (Karan)', dates: '19–21 Dec · 2 nights', checkIn: '2026-12-19', checkOut: '2026-12-21', status: 'Confirmed', code: 'Booking 5043720246 · door PIN 6002', amount: '2,370.20 THB', details: '6-bed dorm. Free cancel until 16 Dec.', linkUrl: 'https://www.hostelworld.com/hostels/p/316736/nomads-ao-nang-beach/' },
  { id: 'bk-mainland', kind: 'stay', service: 'Mainland stay (Karan)', dates: '21–24 Dec · 3 nights', checkIn: '2026-12-21', checkOut: '2026-12-24', status: 'Action needed', nextStep: 'Book 3 nights, 21–24 Dec', code: '', amount: '', details: 'Simplest: extend Nomads. Or a quiet hotel in Ao Nang (~40 min to KBV).', linkUrl: 'https://www.booking.com/searchresults.html?ss=Ao+Nang&checkin=2026-12-21&checkout=2026-12-24&group_adults=1' }
].map((b) => ({ ...b, updatedAt: KRABI_SEED_TS }));

const g = (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`;
const TODOS = [
  ['kr-td-tdac', 'Thailand Digital Arrival Card for both of you', '2026-12-08', 'https://tdac.immigration.go.th/', 'Official TDAC site (free)'],
  ['kr-td-dive', 'Tell Sawasdee Divers: pool Sat 12 afternoon, 2 boat dives Sun 13 (optional fun dives Mon 14, only if you skip Dragon Crest)', '2026-12-07', 'https://wa.me/66655399770', 'WhatsApp +66 65 539 9770'],
  ['kr-td-phiphi', 'Pick the Phi Phi stay (Indigo cancel deadline Mon 14 Dec 13:59)', '2026-12-14', 'https://www.makemytrip.com/', 'MakeMyTrip › My Trips'],
  ['kr-td-railay', 'Cancel the Railay Airbnb before Wed 16 Dec 14:00', '2026-12-16', 'https://www.airbnb.ae/trips', 'Airbnb › Trips (code HMRWQ8MQFM)'],
  ['kr-td-mainland', 'Book the mainland stay for 21–24 Dec (3 nights)', '2026-12-10', 'https://www.hostelworld.com/hostels/p/316736/nomads-ao-nang-beach/', 'Extend Nomads on Hostelworld'],
  ['kr-td-hilink', 'Ask Holiday Inn to link both bookings (same room)', '2026-12-10', 'https://www.ihg.com/', 'IHG app › Stays (#28672398 + #81678293)'],
  ['kr-td-cash', 'Withdraw THB for fees (Din Daeng Doi 50, Dragon Crest 200, Hong 300, Maya 400, climbing ~1,500 each)', '2026-12-11', '', ''],
  ['kr-td-emerald', 'Book the 4 Islands afternoon tour for Fri 18 (pickup after the 12:00 speedboat)', '2026-12-17', 'https://www.getyourguide.com/s/?q=4%20islands%20afternoon%20Krabi', 'GetYourGuide (or any Ao Nang tour desk)'],
  ['kr-td-ddd', 'Book a 05:00 driver for Din Daeng Doi + Ao Thalane on Sat 12, and check the tide', '2026-12-11', g('Ao Nang private driver half day Din Daeng Doi sunrise'), 'Hotel desk, or Grab the night before'],
  ['kr-td-climb', 'Book a half-day rock climbing course in Railay for Tue 15 morning (08:30)', '2026-12-13', g('Railay rock climbing half day course beginner'), 'Basecamp Tonsai / Real Rocks / King Climbers'],
  ['kr-td-hong', 'Book the early-bird Hong Island tour for Wed 16, ask for a vegan lunch box', '2026-12-14', 'https://www.getyourguide.com/s/?q=Hong%20Island%20early%20bird%20Krabi', 'GetYourGuide (or your hotel tour desk)'],
  ['kr-td-reeve', 'Reserve a Reeve Beach Club daybed for Mon 14 evening', '2026-12-12', g('Reeve Beach Club Krabi reservation'), 'Reeve Beach Club (WhatsApp/website)']
].map(([id, text, due, link, linkLabel]) => ({ id, text, due, link, linkLabel, done: false, doneBy: null, updatedAt: KRABI_SEED_TS }))
  .sort((a, b) => a.due.localeCompare(b.due)); // soonest deadline first

export function createKrabi2026Trip() {
  const trip = createTripFromPlan(parsePlanText(KRABI_PLAN_TEXT, { refYmd: '2026-12-01' }), {
    id: 'krabi-2026',
    seedVersion: KRABI_SEED_VERSION,
    name: 'Krabi & Koh Phi Phi',
    destination: 'Krabi, Thailand',
    mapArea: 'Krabi, Thailand',
    geo: { lat: 8.03, lon: 98.82 },
    flag: '🇹🇭',
    timezone: 'Asia/Bangkok',
    currency: 'THB',
    currencyRates: { perAed: 9.35, inrPer100: 248, symbol: '฿' },
    soloFromDay: 9,
    heatBreak: true,
    emergency: {
      contacts: [
        { label: 'Tourist Police', phone: '1155' },
        { label: 'Ambulance', phone: '1669' },
        { label: 'Police', phone: '191' },
        { label: 'Bangkok Hospital Krabi', phone: '+66 75 626 555' }
      ],
      note: 'Show drivers the hotel name and address in Thai (add them in Kit).'
    }
  }, 'seed', KRABI_SEED_TS, { idFor: (day, n) => `kr-d${day}-${n}` });

  for (const s of Object.values(trip.stops)) {
    const hit = DETAILS.find(([prefix]) => s.title.toLowerCase().startsWith(prefix.toLowerCase()));
    if (hit) Object.assign(s, hit[1]);
  }
  for (const s of Object.values(trip.stops)) {
    const low = s.title.toLowerCase();
    const price = PRICES.find(([prefix]) => low.startsWith(prefix.toLowerCase()));
    if (price) Object.assign(s, price[1]);
  }
  for (const [d, thb] of Object.entries(DAY_TRANSPORT)) if (trip.days[d]) trip.days[d].transportEst = thb;
  POOL.forEach(([title, extra], i) => {
    const id = `kr-pool-${i + 1}`;
    trip.stops[id] = { id, title, day: null, order: i + 1, time: '', when: '', note: '', cash: '', place: '', veg: '', done: false, doneBy: null, ...extra, updatedAt: KRABI_SEED_TS, updatedBy: 'seed' };
  });

  for (const s of Object.values(trip.stops)) {
    const low = s.title.toLowerCase();
    if (s.day == null) { const price = PRICES.find(([prefix]) => low.startsWith(prefix.toLowerCase())); if (price) Object.assign(s, price[1]); }
    const intel = INTEL.find(([prefix]) => low.startsWith(prefix.toLowerCase()));
    if (intel) s.intel = intel[1];
    const sc = scoreFor(s.title);
    if (sc) s.score = sc;
    const z = zoneFor(s.title);
    if (z) s.zone = z;
  }

  trip.bookings = BOOKINGS;
  trip.todos = TODOS;
  trip.packingExtras = [
  {
    "id": "kr-pk-1",
    "text": "10L waterproof dry bag (essential for longtail boats, Hong Lagoon & plankton swim)",
    "done": false,
    "doneBy": null,
    "updatedAt": 1796083200000
  },
  {
    "id": "kr-pk-2",
    "text": "Reef-safe SPF 50+ sunscreen & polarized sunglasses",
    "done": false,
    "doneBy": null,
    "updatedAt": 1796083200000
  },
  {
    "id": "kr-pk-3",
    "text": "Water shoes / reef sandals (Princess Lagoon scramble & rocky low-tide beaches)",
    "done": false,
    "doneBy": null,
    "updatedAt": 1796083200000
  },
  {
    "id": "kr-pk-4",
    "text": "DEET/Picaridin mosquito repellent spray & aloe after-sun gel",
    "done": false,
    "doneBy": null,
    "updatedAt": 1796083200000
  },
  {
    "id": "kr-pk-5",
    "text": "Waterproof phone pouch & personal snorkel mask (optional)",
    "done": false,
    "doneBy": null,
    "updatedAt": 1796083200000
  }
];
  trip.vegZones = [
  {
    "zone": "Central Ao Nang Beach Strip",
    "places": [
      {
        "name": "PLANT-ERIAN (100% Vegan)",
        "dishes": "Vegan Northern Khao Soi Curry Noodles, Crispy Tofu Bao Buns, Tom Kha Coconut Soup, Cloud Coffee",
        "mapsQuery": "PLANT-ERIAN Ao Nang Krabi"
      },
      {
        "name": "Pure Vegetarian Govinda's Restaurant",
        "dishes": "Paneer Tikka Masala, South Indian Masala Dosa with spicy chutneys, Pure-Veg Thai Green Curry, Vegan Pad Kra Pao",
        "mapsQuery": "Govinda's Restaurant Ao Nang Krabi"
      },
      {
        "name": "The Hilltop Ao Nang (Free Hotel Shuttle)",
        "dishes": "Vegetarian Tom Yum Hed (lemongrass mushroom soup), Tofu Panang Curry, Mango Sticky Rice at sunset",
        "mapsQuery": "The Hilltop Ao Nang Krabi"
      },
      {
        "name": "The Brightside Bistro & Shatterbox Coffee",
        "dishes": "Vegan Pulled-Jackfruit Burgers, Mezze Platters, Oat-Milk Flat Whites, Vegan Banana Walnut Bread",
        "mapsQuery": "The Brightside Bistro Ao Nang Krabi"
      }
    ]
  },
  {
    "zone": "Khlong Haeng, Nopparat Thara & Sai Thai (East Ao Nang)",
    "places": [
      {
        "name": "Kodam Kitchen",
        "dishes": "Stir-Fried Southern Baegu Leaves with Egg (Pak Liang Pad Kai — mushroom sauce, no oyster sauce), Veg Massaman Tofu Curry with Roti, Pineapple Fried Rice",
        "mapsQuery": "Kodam Kitchen Ao Nang Krabi"
      },
      {
        "name": "Hello Blue Monkey @Home",
        "dishes": "Custom Vegan Chu Chee Tofu Curry, Wok-Charred Vegan Pad See Ew, Morning Glory Stir-Fry (Pak Boong Fai Daeng)",
        "mapsQuery": "Hello Blue Monkey @Home Krabi"
      },
      {
        "name": "Thongyib Thongyod Brunch & Cafe",
        "dishes": "15+ menu-marked vegetarian options, Vegetarian Thai Breakfast Set, Mango Sticky Rice, Coconut Dirty Coffee",
        "mapsQuery": "Thongyib Thongyod Brunch Cafe Ao Nang"
      }
    ]
  },
  {
    "zone": "Nong Thale, Klong Muang, Tubkaek & Khaothong Coast",
    "places": [
      {
        "name": "Khaothong Hill & Dragon View Bar",
        "dishes": "Crispy Sweet-Corn Tempura, Veg Thai Fried Rice, Thai Iced Tea (Cha Yen), Butterfly-Pea Lime Soda overlooking Phang Nga Bay",
        "mapsQuery": "Khaothong Hill Krabi"
      },
      {
        "name": "Din Daeng Doi Summit Cafe",
        "dishes": "Hot Thai Tea pot, local drip coffee, vegetarian toast/porridge facing the sunrise mist",
        "mapsQuery": "Din Daeng Doi Krabi"
      },
      {
        "name": "Kuan Nom Saow Viewpoint (06:30–18:30, Cash Only)",
        "dishes": "Veg Pineapple Fried Rice, Mango Sticky Rice, Banana Pancake & Mango Shake (pre-book round-trip ride for steep 200m hill)",
        "mapsQuery": "Kuan Nom Saow Viewpoint Krabi"
      }
    ]
  },
  {
    "zone": "Krabi Town & Koh Phi Phi Don",
    "places": [
      {
        "name": "Chalita Cafe & Somkid Vegetarian (Krabi Town)",
        "dishes": "Vegetarian Raat Na (wide noodles in mushroom gravy), Spicy Southern Sataw Pad Prik Gang with tofu, Night Market grilled sticky rice (Khao Jee)",
        "mapsQuery": "Chalita Cafe Krabi Town"
      },
      {
        "name": "Efe Mediterranean & Papaya Restaurant (Koh Phi Phi)",
        "dishes": "Homemade Hummus, Baba Ganoush & Falafel Wraps at Efe; Vegan Yellow Tofu Curry, Dal Tadka & Mango Lassi at Papaya",
        "mapsQuery": "Efe Mediterranean Cuisine Koh Phi Phi"
      }
    ]
  }
];
  // Eat & drink: the veg places (with their dishes) plus the best bars, each scored.
  const slug = (x) => x.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32);
  trip.places = [
    ...trip.vegZones.flatMap((z) => z.places.map((p) => ({ kind: 'food', name: p.name, area: z.zone, dishes: p.dishes, query: p.mapsQuery }))),
    ...BARS.map((b) => ({ kind: 'bar', ...b }))
  ].map((p) => ({ id: `kr-pl-${slug(p.name)}`, note: '', ...p, score: scoreFor(p.name), zone: zoneFor(p.name), when: PLACE_WHEN[p.name.split(' ')[0]] || '', updatedAt: KRABI_SEED_TS, updatedBy: 'seed' }));

  // Already paid (from the booking confirmations), so Spend starts with the real numbers.
  trip.expenses = [
    ['kr-ex-flt-karan', 2695.65, 'AED', 'transport', 'flydubai return (Karan)', '2026-12-11'],
    ['kr-ex-flt-radhika', 1772, 'AED', 'transport', 'flydubai (Radhika)', '2026-12-11'],
    ['kr-ex-hi-2n', 12294.54, 'THB', 'stay', 'Holiday Inn Ao Nang, 2 nights + transfer', '2026-12-11'],
    ['kr-ex-hi-1n', 6179.25, 'THB', 'stay', 'Holiday Inn Ao Nang, 1 night', '2026-12-13'],
    ['kr-ex-bluetara', 1045.35, 'AED', 'stay', 'Blue Tara, 3 nights', '2026-12-14'],
    ['kr-ex-nomads-2b', 2359.23, 'THB', 'stay', 'Nomads, 2 beds', '2026-12-18'],
    ['kr-ex-nomads-solo', 2370.2, 'THB', 'stay', 'Nomads, Karan 2 nights', '2026-12-19']
  ].map(([id, amount, currency, category, note, date]) => ({ id, amount, currency, category, note, date, paidBy: 'Karan', prepaid: true, createdAt: KRABI_SEED_TS, updatedAt: KRABI_SEED_TS, updatedBy: 'seed' }));

  trip.mustTry = MUST_TRY;

  trip.chefCards = [
  {
    "id": "jay",
    "badge": "Strict Vegan (Thai Jay)",
    "headline": "อาหารเจ (ไม่ทานเนื้อสัตว์และซอสจากสัตว์)",
    "subHeadline": "A-haan Jay — Strict Vegan",
    "rulesThai": [
      "ไม่ใส่เนื้อสัตว์ อาหารทะเล ไข่ และนม",
      "ไม่ใส่น้ำปลา ไม่ใส่ซอสหอยนางรม ไม่ใส่กะปิ",
      "ใช้ซอสถั่วเหลือง หรือ ซอสเห็ดหอมแทนได้ครับ/ค่ะ"
    ],
    "englishSummary": "No meat, seafood, egg, or dairy. NO fish sauce (nam pla), NO oyster sauce, NO shrimp paste (kapi). Soy sauce or mushroom sauce is OK!"
  },
  {
    "id": "veg",
    "badge": "Vegetarian (Egg & Dairy OK)",
    "headline": "มังสวิรัติ (ไม่ทานเนื้อสัตว์และอาหารทะเล)",
    "subHeadline": "Mang-sa-wi-rat — Vegetarian",
    "rulesThai": [
      "ไม่ใส่เนื้อสัตว์ทุกชนิด กุ้ง ปู ปลา หรือน้ำซุปกระดูกสัตว์",
      "ไม่ใส่น้ำปลา ไม่ใส่ซอสหอยนางรม ไม่ใส่กะปิ",
      "ทานไข่ นม ชีส และเต้าหู้ได้ครับ/ค่ะ"
    ],
    "englishSummary": "No meat, poultry, seafood, or animal stock. NO fish sauce, oyster sauce, or shrimp paste. Eggs, milk, cheese & tofu are OK!"
  }
];
  trip.scubaCenters = [
  {
    "name": "Sawasdee Divers Krabi (PADI 5★ CDC)",
    "address": "259 Tambon Ao Nang",
    "phone": "+66 65 539 9770",
    "price": "~฿4,200–฿4,900 package",
    "plan": "Private training pool in Ao Nang: 30-min briefing + shallow pool skills on Dec 14, followed by 2 Local Islands boat dives on Dec 15.",
    "url": "https://sawasdee-divers.com/padi-courses/discover-scuba-diving/"
  },
  {
    "name": "Aqua Vision Dive Co. Ltd (PADI 5★)",
    "address": "76/12-13 Moo 2 Ao Nang",
    "phone": "+66 98 010 8589",
    "price": "Day 1 pool $128 + Day 2 boat trip",
    "plan": "Explicitly offers PADI Discover Scuba Diving as 2 × Half Days: Day 1 3-hr pool session + Day 2 morning 2-dive boat trip (07:15–12:15).",
    "url": "https://www.padi.com/dive-center/thailand/aqua-vision-dive-co-ltd/"
  }
];
  trip.dietaryMode = 'Strict vegetarian (Thai Jay)';
  return trip;
}
