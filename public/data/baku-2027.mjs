// Baku & Gobustan (schema v4). Plan written in the importer's text format.
import { parsePlanText, createTripFromPlan } from '../lib/engine.mjs';

const SEED_TS = 1796083200000;

export const PLAN_TEXT = `# Baku & Gobustan
Wed, 10 Mar 2027 (Holiday Inn Baku): GYD arrival + Bolt to hotel (08:00) → Vegan lunch & check-in rest (midday) → Baku Boulevard & Highland Park funicular (sunset)
Thu, 11 Mar 2027 (Holiday Inn Baku): Old City: Maiden Tower & Shirvanshahs' Palace (morning) → Tea & pakhlava break (midday) → Nizami Street & Fountain Square (evening)
Fri, 12 Mar 2027 (Holiday Inn Baku): Gobustan rock art & mud volcanoes (08:00) → Heydar Aliyev Center (afternoon) → Ateshgah & Yanar Dag (sunset)
Sat, 13 Mar 2027 (Holiday Inn Baku): Yashil Bazar & Carpet Museum (morning) → Hammam or hotel pool (midday) → Farewell Caspian walk & dinner (sunset)
Sun, 14 Mar 2027 (Departure): White City promenade & brunch (morning) → Check out 12:00 (12:00) → Bolt to GYD (afternoon)`;

const DETAILS = [
  [
    "GYD arrival",
    {
      "cash": "15–20 AZN Bolt",
      "note": "Buy an eSIM/SIM at arrivals. Bolt from GYD T1 ~25 min.",
      "place": "Heydar Aliyev International Airport",
      "veg": "Manipura Ethic Vegan Cafe"
    }
  ],
  [
    "Vegan lunch",
    {
      "noMap": true,
      "veg": "Dejavu Vegan & Vegetarian Kitchen"
    }
  ],
  [
    "Baku Boulevard",
    {
      "cash": "1 AZN funicular (BakiKart)",
      "veg": "Namaste Baku (Indian & veg)"
    }
  ],
  [
    "Old City",
    {
      "cash": "15–25 AZN entry",
      "place": "Icherisheher Baku",
      "veg": "Qaynana Restaurant"
    }
  ],
  [
    "Tea & pakhlava",
    {
      "noMap": true,
      "veg": "Cay Bagi 145"
    }
  ],
  [
    "Nizami Street",
    {
      "veg": "Maharani"
    }
  ],
  [
    "Gobustan",
    {
      "cash": "10–25 AZN cash for the Lada mud-volcano shuttle",
      "place": "Gobustan National Park"
    }
  ],
  [
    "Heydar Aliyev Center",
    {
      "cash": "15–20 AZN",
      "veg": "CupCup"
    }
  ],
  [
    "Ateshgah",
    {
      "cash": "15 AZN combo ticket",
      "place": "Yanar Dag Baku"
    }
  ],
  [
    "Yashil Bazar",
    {
      "cash": "Cash for saffron & dried fruit",
      "place": "Yashil Bazar Baku"
    }
  ],
  [
    "Hammam",
    {
      "noMap": true
    }
  ],
  [
    "Farewell Caspian",
    {
      "veg": "Chinar Baku"
    }
  ],
  [
    "White City",
    {
      "veg": "United Coffee Beans"
    }
  ],
  [
    "Check out",
    {
      "noMap": true
    }
  ],
  [
    "Bolt to GYD",
    {
      "cash": "15–20 AZN",
      "place": "Heydar Aliyev International Airport"
    }
  ]
];

const POOL = [
  [
    "Shahdag & Candy Cane Mountains day trip",
    {
      "when": "morning"
    }
  ],
  [
    "Bibi-Heybat Mosque & Flag Square",
    {}
  ],
  [
    "Balakhani street-art village",
    {
      "when": "morning"
    }
  ],
  [
    "YARAT art centre",
    {}
  ],
  [
    "Baku Eye & Caspian boat",
    {
      "when": "sunset"
    }
  ],
  [
    "Qala open-air museum",
    {}
  ]
];

export function createBaku2027Trip() {
  const trip = createTripFromPlan(parsePlanText(PLAN_TEXT, { refYmd: '2026-12-01' }), {"id": "baku-2027", "name": "Baku & Gobustan", "destination": "Baku, Azerbaijan", "mapArea": "Baku, Azerbaijan", "geo": {"lat": 40.41, "lon": 49.87}, "flag": "🇦🇿", "timezone": "Asia/Baku", "currency": "AZN", "currencyRates": {"perAed": 0.463, "inrPer100": 4980, "symbol": "₼"}, "heatBreak": false, "emergency": {"contacts": [{"label": "Emergency", "phone": "112"}, {"label": "Police", "phone": "102"}, {"label": "Ambulance", "phone": "103"}], "note": "Show drivers the hotel name and address in Azerbaijani."}, "dietaryMode": "Vegetarian", "seedVersion": 2}, 'seed', SEED_TS, { idFor: (day, n) => `bk-d${day}-${n}` });
  for (const s of Object.values(trip.stops)) {
    const hit = DETAILS.find(([prefix]) => s.title.toLowerCase().startsWith(prefix.toLowerCase()));
    if (hit) Object.assign(s, hit[1]);
  }
  POOL.forEach(([title, extra], i) => {
    const id = `bk-pool-${i + 1}`;
    trip.stops[id] = { id, title, day: null, order: i + 1, time: '', when: '', note: '', cash: '', place: '', veg: '', done: false, doneBy: null, ...extra, updatedAt: SEED_TS, updatedBy: 'seed' };
  });
  const stampIt = (x) => ({ ...x, updatedAt: SEED_TS });
  trip.bookings = [
  {
    "id": "bk-baku-hi-1",
    "kind": "stay",
    "service": "Holiday Inn Baku (2N — Nights 1–2)",
    "dates": "10–12 Mar 2027 (2 Nights)",
    "status": "Confirmed",
    "code": "IHG #84463284",
    "amount": "360.50 AZN",
    "details": "1 King Standard City View (2 Adults, EY Gold). Check-in 15:00. Keykab Khanim St (+994 12 599 11 00). Free cancel before 9 Mar 16:00.",
    "linkUrl": "https://www.ihg.com/holidayinn/hotels/us/en/baku/gydkk/hoteldetail",
    "checkIn": "2027-03-10"
  },
  {
    "id": "bk-baku-hi-2",
    "kind": "stay",
    "service": "Holiday Inn Baku (1N — Night 3)",
    "dates": "12–13 Mar 2027 (1 Night)",
    "status": "Confirmed",
    "code": "IHG #27252124",
    "amount": "184.50 AZN",
    "details": "1 King Standard City View (2 Adults, EY Gold). Link at front desk with #84463284 to keep same room. Free cancel before 11 Mar 16:00.",
    "linkUrl": "https://www.ihg.com/holidayinn/hotels/us/en/baku/gydkk/hoteldetail",
    "checkIn": "2027-03-12"
  },
  {
    "id": "bk-baku-hi-2-dup",
    "kind": "stay",
    "service": "Holiday Inn Baku (1N — DUPLICATE 12–13 Mar)",
    "dates": "12–13 Mar 2027 (Duplicate Room)",
    "status": "To cancel",
    "code": "IHG #45536592",
    "amount": "184.50 AZN",
    "details": "⚠️ DUPLICATE active reservation alongside #27252124! Cancel #45536592 in IHG app before Thu 11 Mar 16:00 to avoid double charge.",
    "linkUrl": "https://www.ihg.com/",
    "deadline": "2027-03-11T16:00",
    "nextStep": "Cancel duplicate IHG #45536592"
  },
  {
    "id": "bk-baku-hi-3",
    "kind": "stay",
    "service": "Holiday Inn Baku (1N — Night 4)",
    "dates": "13–14 Mar 2027 (1 Night)",
    "status": "Confirmed",
    "code": "IHG #46908552",
    "amount": "180.25 AZN",
    "details": "1 King Standard City View (2 Adults, EY Gold). Link with #27252124 for continuous 4-night stay. Free cancel before 12 Mar 16:00.",
    "linkUrl": "https://www.ihg.com/holidayinn/hotels/us/en/baku/gydkk/hoteldetail",
    "checkIn": "2027-03-13"
  },
  {
    "id": "bk-baku-hi-3-dup",
    "kind": "stay",
    "service": "Holiday Inn Baku (1N — DUPLICATE 13–14 Mar)",
    "dates": "13–14 Mar 2027 (Duplicate Room)",
    "status": "To cancel",
    "code": "IHG #87021481",
    "amount": "180.25 AZN",
    "details": "⚠️ DUPLICATE active reservation alongside #46908552! Cancel #87021481 in IHG app before Fri 12 Mar 16:00 to avoid double charge.",
    "linkUrl": "https://www.ihg.com/",
    "deadline": "2027-03-12T16:00",
    "nextStep": "Cancel duplicate IHG #87021481"
  },
  {
    "id": "bk-baku-flights",
    "kind": "flight",
    "service": "UAE (DXB / SHJ / AUH) ↔ Baku (GYD) Return Flights",
    "dates": "10 Mar 2027 – 14 Mar 2027",
    "status": "Action needed",
    "code": "To Be Booked (flydubai / Air Arabia / AZAL / Wizz)",
    "amount": "~AED 900–1,500/pp",
    "details": "Action Needed: Book direct flights to GYD aligning with 10 Mar 15:00 check-in and 14 Mar check-out.",
    "linkUrl": "https://www.flydubai.com/en/",
    "nextStep": "Book UAE ↔ GYD flights"
  }
].map(stampIt);
  // Ranked most important first: what · where · by when.
  trip.todos = [
    {
      "id": "baku-td-3",
      "text": "Book UAE ↔ Baku (GYD) direct flights, 10–14 Mar · flydubai / AZAL / Air Arabia · by 10 Jan 2027 (fares climb after)",
      "due": "2027-01-10",
      "link": "https://www.skyscanner.ae/transport/flights/dxb/gyd/270310/270314/",
      "linkLabel": "Compare on Skyscanner, book direct with the airline",
      "done": false,
      "doneBy": null,
      "updatedBy": "seed"
    },
    {
      "id": "baku-td-4",
      "text": "Azerbaijan e-Visa for both · evisa.gov.az (ASAN, ~$26, 3 working days) · by 24 Feb 2027",
      "due": "2027-02-24",
      "link": "https://evisa.gov.az/en/",
      "linkLabel": "Official ASAN e-Visa site only",
      "done": false,
      "doneBy": null,
      "updatedBy": "seed"
    },
    {
      "id": "baku-td-1",
      "text": "Cancel duplicate Holiday Inn Baku #45536592 (12–13 Mar) · IHG app › Stays · before 11 Mar 16:00",
      "due": "2027-03-11",
      "link": "https://www.ihg.com/",
      "linkLabel": "IHG app › Stays",
      "done": false,
      "doneBy": null,
      "updatedBy": "seed"
    },
    {
      "id": "baku-td-2",
      "text": "Cancel duplicate Holiday Inn Baku #87021481 (13–14 Mar) · IHG app › Stays · before 12 Mar 16:00",
      "due": "2027-03-12",
      "link": "https://www.ihg.com/",
      "linkLabel": "IHG app › Stays",
      "done": false,
      "doneBy": null,
      "updatedBy": "seed"
    },
    {
      "id": "baku-td-5",
      "text": "Install Bolt and carry ~100 AZN cash (Gobustan Lada, Yashil Bazar) · Bolt app + airport ATM · by 9 Mar 2027",
      "due": "2027-03-09",
      "link": "https://bolt.eu/en-az/",
      "linkLabel": "Bolt (Baku's main taxi app)",
      "done": false,
      "doneBy": null,
      "updatedBy": "seed"
    }
  ].map(stampIt);
  trip.packingExtras = [
  {
    "id": "baku-pk-1",
    "text": "Windproof coat / trench & light thermal layer (March Caspian breeze 6–13°C)",
    "done": false,
    "doneBy": null
  },
  {
    "id": "baku-pk-2",
    "text": "Lip balm, moisturizer & sunglasses",
    "done": false,
    "doneBy": null
  },
  {
    "id": "baku-pk-3",
    "text": "Comfortable closed walking shoes for Gobustan mud craters & Old City cobblestones",
    "done": false,
    "doneBy": null
  },
  {
    "id": "baku-pk-4",
    "text": "Smart-casual outfit for Chinar / Sky Grill dinner & Highland Park photos",
    "done": false,
    "doneBy": null
  }
].map(stampIt);
  trip.vegZones = [
  {
    "zone": "Baku Center, Nizami St & Port Baku",
    "places": [
      {
        "name": "Manipura Ethic Vegan Cafe",
        "dishes": "100% Vegan Lentil Soup, Crispy Falafel, Buddha Bowls & Matcha",
        "mapsQuery": "Manipura Ethic Vegan Cafe Baku"
      },
      {
        "name": "Dejavu Vegan & Vegetarian",
        "dishes": "Mushroom Khinkali, Eggplant Walnut Rolls & Herb Qutab",
        "mapsQuery": "Dejavu Restaurant Baku"
      },
      {
        "name": "Namaste & Maharani Indian",
        "dishes": "Dal Makhani, Paneer Tikka Masala, Chana Masala & Garlic Naan",
        "mapsQuery": "Namaste Indian Restaurant Baku"
      }
    ]
  },
  {
    "zone": "Icherisheher (Old City) & Fountain Square",
    "places": [
      {
        "name": "Qaynana Restaurant",
        "dishes": "Göyərti (Herb) Qutab, Balqabaq (Pumpkin) Qutab, Dovğa Yogurt Soup",
        "mapsQuery": "Qaynana Restaurant Baku"
      },
      {
        "name": "Firuze & Dolma",
        "dishes": "Mangal Salad (charred veggies), Choban Salad & Saffron Chestnut Plov (request veg)",
        "mapsQuery": "Firuze Restaurant Baku"
      },
      {
        "name": "Cay Bagi 145",
        "dishes": "Samovar Thyme Tea, Cardamom Pakhlava & Fig Jam",
        "mapsQuery": "Cay Bagi 145 Baku"
      }
    ]
  }
];
  trip.chefCards = [
  {
    "id": "jay",
    "badge": "Strict Vegan (Azerbaijani / Russian)",
    "headline": "Mən veqanam — Ət, balıq, toyuq, yumurta və süd yemirəm",
    "subHeadline": "Strict Vegan (No Meat, Fish, Dairy or Eggs)",
    "rulesThai": [
      "Zəhmət olmasa ətsiz, balıqsız, kərə yağsız və yumurtasız hazırlayın.",
      "Блюдо без мяса, рыбы, курицы, яиц, молока и сливочного масла (полностью веган)."
    ],
    "englishSummary": "Strict vegan: No meat, chicken, fish, meat broth, butter, milk, or eggs. Olive/vegetable oil only!"
  },
  {
    "id": "veg",
    "badge": "Vegetarian (Dairy & Eggs OK)",
    "headline": "Mən vegeterianam — Ət, toyuq və balıq yemirəm",
    "subHeadline": "Vegetarian (Dairy / Cheese / Eggs OK)",
    "rulesThai": [
      "Zəhmət olmasa heç bir ət, toyuq, balıq və ya ət bulyonu əlavə etməyin. Pendir və süd olar.",
      "Без мяса, птицы, рыбы и мясного бульона. Сыр, масло и яйца можно."
    ],
    "englishSummary": "Vegetarian: No meat, chicken, fish, or meat stock. Cheese, butter, yogurt & eggs are OK!"
  }
];
  return trip;
}
