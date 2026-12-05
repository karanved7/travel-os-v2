// Krabi & Koh Phi Phi, 11–24 Dec 2026 (schema v4).
// The itinerary is written in the same text format the app's importer reads,
// so editing PLAN_TEXT here and pasting a new plan in the app work the same way.
import { parsePlanText, createTripFromPlan } from '../lib/engine.mjs';

export const KRABI_SEED_TS = 1796083200000;

export const KRABI_PLAN_TEXT = `# Krabi & Koh Phi Phi
Fri, 11 Dec 2026 (Holiday Inn Ao Nang): KBV arrival (11:00) → Check in, nap & pool (afternoon) → Ao Nang Beach (sunset)
Sat, 12 Dec 2026 (Holiday Inn Ao Nang): Dragon Crest hike (08:00) → Lunch & AC rest (midday) → Tubkaek Beach (sunset)
Sun, 13 Dec 2026 (Holiday Inn Ao Nang): Scuba: pool session + 2 boat dives (morning) → Nopparat Thara (sunset)
Mon, 14 Dec 2026 (Holiday Inn → Blue Tara): 4 Islands tour: Thale Waek, Chicken, Poda (morning) → Monkey Trail (sunset) → Ao Nang Night Market (night)
Tue, 15 Dec 2026 (Blue Tara): Hong Island tour: Hong Lagoon, 360° Viewpoint, Lao Lading, Pakbia (morning) → Reeve Beach Club (evening)
Wed, 16 Dec 2026 (Blue Tara): Longtail to Railay (early AM) → Rock climbing at Tonsai (morning) → Phra Nang Cave Beach (midday) → Railay Viewpoint & Princess Lagoon (afternoon) → Railay West (sunset)
Thu, 17 Dec 2026 (Blue Tara → Koh Phi Phi): Ferry to Phi Phi (morning) → Long Beach shark snorkel (afternoon) → Phi Phi Viewpoints 1–3 (sunset) → Loh Dalum (night)
Fri, 18 Dec 2026 (Phi Phi → Nomads Ao Nang · Radhika's last day): Sunrise tour: Maya Bay, Pileh Lagoon, Viking Cave, Monkey Beach, Bamboo Island (06:00) → Speedboat to Ao Nang (12:00) → Emerald Pool & Hot Springs (afternoon) → Nomads night (night)
Sat, 19 Dec 2026 (Nomads Ao Nang · Radhika flies · Solo): Din Daeng Doi (sunrise) → Bamboo rafting + ATV (morning) → Nomads pool party & bar crawl (night)
Sun, 20 Dec 2026 (Nomads Ao Nang · Solo): Klong Muang Beach (afternoon) → Nomads quiz & Muay Thai night (night)
Mon, 21 Dec 2026 (Krabi mainland · Solo): Black Crab Pier & Khao Khanab Nam caves (morning) → Krabi Town (evening)
Tue, 22 Dec 2026 (Krabi mainland · Solo): Ao Thalane mangrove kayak (morning) → Kuan Nom Saow Viewpoint (sunset)
Wed, 23 Dec 2026 (Krabi mainland · Solo): Thai massage or cooking class (morning) → Ao Nang (sunset)
Thu, 24 Dec 2026 (Departure): Leave for KBV (09:00) → Flight FZ 1464 (12:00)`;

// Extra detail per stop, matched by the start of the title.
const DETAILS = [
  ['KBV arrival', { note: 'FZ 1463 lands 11:00. Pre-paid 900 THB transfer with Holiday Inn.', place: 'Krabi International Airport', veg: 'Pre-booked veg meal on board' }],
  ['Check in, nap', { noMap: true, veg: 'PLANT-ERIAN (400 m from Holiday Inn)' }],
  ['Ao Nang Beach', { veg: 'The Hilltop Ao Nang (free hotel shuttle)' }],
  ['Dragon Crest', { cash: '200 THB park fee', note: 'Gate opens ~08:00. 4–5 h out and back, steep start. 3 L water each.', place: 'Dragon Crest Mountain trailhead Tubkaek', veg: 'Cafe 8.98 Ao Nang after' }],
  ['Lunch & AC rest', { noMap: true, veg: 'Thongyib Thongyod Brunch & Cafe (AC)' }],
  ['Tubkaek Beach', { veg: 'Kodam Kitchen', note: 'Right below the Dragon Crest trail.' }],
  ['Scuba', { note: 'Sawasdee Divers +66 65 539 9770. Ask to fit the pool session and both boat dives on Sun 13. If they need two days, do the pool session Fri 11 ~16:00.', place: 'Sawasdee Divers Ao Nang', veg: 'Hello Blue Monkey @Home (AC)' }],
  ['Nopparat Thara', { veg: 'Ao Nang Landmark Night Market' }],
  ['4 Islands', { cash: 'National park fee, cash', note: 'Check out early and leave bags at Blue Tara (check-in 14:00). Tours often stop at Phra Nang Cave Beach, which is on Wed too.' }],
  ['Monkey Trail', { note: 'Ao Nang ↔ Pai Plong. Keep bags zipped (monkeys).' }],
  ['Ao Nang Night Market', { veg: 'Veg stalls at Landmark Night Market' }],
  ['Hong Island', { cash: '300 THB park fee', veg: 'Pack lunch from The Brightside Bistro' }],
  ['Longtail to Railay', { cash: '~100–200 THB each way', note: 'First boats from Ao Nang beach ~08:00. Last boat back before dark.', place: 'Ao Nang longtail boat counter' }],
  ['Rock climbing', { note: 'Half-day course while it is cool. Book in Railay/Tonsai the day before.', place: 'Tonsai Beach Krabi' }],
  ['Phra Nang Cave Beach', { note: 'Swim and lunch in the cliff shade at midday.' }],
  ['Railay Viewpoint', { note: 'Steep muddy rope scramble. Optional; proper shoes.' }],
  ['Railay West', { veg: 'Railay Walking Street Thai kitchens' }],
  ['Ferry to Phi Phi', { cash: '20 THB Phi Phi pier fee', note: 'Ao Nang ferry ~09:00, about 2 h.', place: 'Nopparat Thara Pier' }],
  ['Long Beach shark snorkel', { note: 'Blacktip reef sharks. Longtail from Ton Sai. Viking Nature Resort is right here.', place: 'Long Beach Koh Phi Phi', veg: 'Efe Mediterranean (Ton Sai, AC)' }],
  ['Phi Phi Viewpoints', { cash: 'Small entry fee, cash', note: 'Carry a torch for the walk down.', place: 'Phi Phi Viewpoint' }],
  ['Loh Dalum', { veg: 'Papaya Restaurant (Ton Sai)' }],
  ['Sunrise tour', { cash: '400 THB Maya Bay park fee', place: 'Maya Bay Koh Phi Phi Leh', veg: 'Garlic 1992 (Ton Sai) after' }],
  ['Speedboat to Ao Nang', { note: '11:00 and 12:00 speedboats (~1 h). Book the day before.', place: 'Tonsai Pier Koh Phi Phi' }],
  ['Emerald Pool', { cash: '200–400 THB park fees', note: '~1h15 each way from Ao Nang, so it is tight after the boat. Easy option: massage + farewell dinner in Ao Nang.', place: 'Emerald Pool Khlong Thom Krabi' }],
  ['Nomads night', { place: 'Nomads Ao Nang' }],
  ['Din Daeng Doi', { note: 'Clashes with seeing Radhika off. Pick one, or move this to Tue 22.', veg: 'Din Daeng Doi summit cafe' }],
  ['Bamboo rafting', { note: 'Often sold as one tour with the ATV.' }],
  ['Nomads pool party', { place: 'Nomads Ao Nang' }],
  ['Nomads quiz', { place: 'Nomads Ao Nang' }],
  ['Black Crab Pier', { veg: 'Chalita Cafe (Krabi Town, AC)' }],
  ['Krabi Town', { veg: 'Somkid Vegetarian' }],
  ['Ao Thalane', { note: 'Go at high tide. Ask the operator.' }],
  ['Kuan Nom Saow', { cash: 'Cash only', note: 'Restaurant and viewpoint close ~18:30. Pre-book a ride up the steep hill.' }],
  ['Thai massage', { note: 'Or a Southern Thai veg cooking class.' }],
  ['Leave for KBV', { note: '~40 min from Ao Nang. Check-in from 09:30.', place: 'Krabi International Airport' }],
  ['Flight FZ 1464', { note: '12:00 KBV → 15:55 DXB T3.', place: 'Krabi International Airport' }]
];

const POOL = [
  ['Tiger Cave Temple (1,260 steps)', { note: 'Moved out of Fri 11.', when: 'early' }],
  ['Klong Root clear-water kayak', { note: 'Removed from Sat 12; Ao Thalane is the better kayak.' }],
  ['Massage + farewell dinner in Ao Nang', { note: 'Easy swap for Emerald Pool on Fri 18.' }],
  ['7 Islands sunset + plankton swim', { when: 'sunset' }],
  ['Koh Pu (Crab Island) village', {}],
  ['Bor Thor sea-cave kayak', {}],
  ['Ethical elephant sanctuary (no-touch)', { when: 'morning' }],
  ['Mirror Lake & Nong Thale lagoon', {}],
  ['Fossil Shell Beach', { when: 'sunset' }]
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

const TODOS = [
  ['kr-td-tdac', 'Thailand Digital Arrival Card for both of you', '2026-12-08'],
  ['kr-td-dive', 'Tell Sawasdee Divers: pool + 2 boat dives on Sun 13 Dec', '2026-12-07'],
  ['kr-td-phiphi', 'Pick the Phi Phi stay (Indigo cancel deadline Mon 14 Dec 13:59)', '2026-12-14'],
  ['kr-td-railay', 'Cancel the Railay Airbnb before Wed 16 Dec 14:00', '2026-12-16'],
  ['kr-td-mainland', 'Book the mainland stay for 21–24 Dec (3 nights)', '2026-12-10'],
  ['kr-td-hilink', 'Ask Holiday Inn to link both bookings (same room)', '2026-12-10'],
  ['kr-td-cash', 'Withdraw THB for park fees (Dragon Crest 200, Hong 300, Maya 400, Emerald 200–400)', '2026-12-11'],
  ['kr-td-emerald', 'Book a driver for Emerald Pool on Fri 18 (or swap for the easy option)', '2026-12-17']
].map(([id, text, due]) => ({ id, text, due, done: false, doneBy: null, updatedAt: KRABI_SEED_TS }));

export function createKrabi2026Trip() {
  const trip = createTripFromPlan(parsePlanText(KRABI_PLAN_TEXT, { refYmd: '2026-12-01' }), {
    id: 'krabi-2026',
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
  POOL.forEach(([title, extra], i) => {
    const id = `kr-pool-${i + 1}`;
    trip.stops[id] = { id, title, day: null, order: i + 1, time: '', when: '', note: '', cash: '', place: '', veg: '', done: false, doneBy: null, ...extra, updatedAt: KRABI_SEED_TS, updatedBy: 'seed' };
  });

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
