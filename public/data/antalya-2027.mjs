// Antalya (schema v4). Plan written in the importer's text format.
import { parsePlanText, createTripFromPlan } from '../lib/engine.mjs';

const SEED_TS = 1796083200000;

export const PLAN_TEXT = `# Antalya
Sat, 15 May 2027 (Crowne Plaza Konyaaltı): AYT arrival & transfer (09:00) → Meze lunch & check-in rest (midday) → Kaleiçi old town (sunset)
Sun, 16 May 2027 (Crowne Plaza Konyaaltı): Olympos cable car & Phaselis swim (08:00) → Spa & pool rest (midday) → Konyaaltı beach park & piyaz dinner (sunset)
Mon, 17 May 2027 (Crowne Plaza → Holiday Inn Lara): Perge & Aspendos (08:00) → Check in & sea-view nap (midday) → Lower Düden Waterfall (sunset)
Tue, 18 May 2027 (Departure): Upper Düden & Archaeological Museum (morning) → Check out & farewell brunch (midday) → Transfer to AYT (afternoon)`;

const DETAILS = [
  [
    "AYT arrival",
    {
      "cash": "~400–600 TRY taxi",
      "place": "Antalya Airport",
      "veg": "Shakespeare Coffee & Bistro"
    }
  ],
  [
    "Meze lunch",
    {
      "noMap": true,
      "veg": "Sade Veg Cafe"
    }
  ],
  [
    "Kaleiçi",
    {
      "place": "Kaleiçi Antalya",
      "veg": "Rokka Kaleiçi"
    }
  ],
  [
    "Olympos cable car",
    {
      "cash": "Cable car + Phaselis entry",
      "note": "Check the wind status the morning before.",
      "place": "Olympos Teleferik"
    }
  ],
  [
    "Spa & pool",
    {
      "noMap": true
    }
  ],
  [
    "Konyaaltı beach",
    {
      "veg": "Piyazcı Sami"
    }
  ],
  [
    "Perge",
    {
      "cash": "MuseumPass",
      "place": "Aspendos Theatre"
    }
  ],
  [
    "Check in & sea-view",
    {
      "noMap": true
    }
  ],
  [
    "Lower Düden",
    {
      "place": "Lower Duden Waterfall"
    }
  ],
  [
    "Upper Düden",
    {
      "cash": "Small TRY entry",
      "place": "Upper Duden Waterfall"
    }
  ],
  [
    "Check out",
    {
      "noMap": true,
      "veg": "Lara kahvaltı brunch"
    }
  ],
  [
    "Transfer to AYT",
    {
      "place": "Antalya Airport"
    }
  ]
];

const POOL = [
  [
    "Suluada island boat day",
    {
      "when": "morning"
    }
  ],
  [
    "Termessos ruins hike",
    {
      "when": "morning"
    }
  ],
  [
    "Köprülü Canyon rafting",
    {}
  ],
  [
    "Turkish hammam",
    {}
  ],
  [
    "Kaleiçi harbour sunset sail",
    {
      "when": "sunset"
    }
  ],
  [
    "Kurşunlu Waterfall",
    {}
  ]
];

export function createAntalya2027Trip() {
  const trip = createTripFromPlan(parsePlanText(PLAN_TEXT, { refYmd: '2026-12-01' }), {"id": "antalya-2027", "name": "Antalya", "destination": "Antalya, Türkiye", "mapArea": "Antalya, Turkey", "geo": {"lat": 36.89, "lon": 30.71}, "flag": "🇹🇷", "timezone": "Europe/Istanbul", "currency": "TRY", "currencyRates": {"perAed": 10.2, "inrPer100": 244, "symbol": "₺"}, "heatBreak": true, "emergency": {"contacts": [{"label": "Emergency", "phone": "112"}], "note": "Show drivers the hotel name and address in Turkish."}, "dietaryMode": "Vegetarian", "seedVersion": 2}, 'seed', SEED_TS, { idFor: (day, n) => `an-d${day}-${n}` });
  for (const s of Object.values(trip.stops)) {
    const hit = DETAILS.find(([prefix]) => s.title.toLowerCase().startsWith(prefix.toLowerCase()));
    if (hit) Object.assign(s, hit[1]);
  }
  POOL.forEach(([title, extra], i) => {
    const id = `an-pool-${i + 1}`;
    trip.stops[id] = { id, title, day: null, order: i + 1, time: '', when: '', note: '', cash: '', place: '', veg: '', done: false, doneBy: null, ...extra, updatedAt: SEED_TS, updatedBy: 'seed' };
  });
  const stampIt = (x) => ({ ...x, updatedAt: SEED_TS });
  trip.bookings = [
  {
    "id": "bk-ant-cp",
    "kind": "stay",
    "service": "Crowne Plaza Antalya (2N — Konyaaltı)",
    "dates": "15–17 May 2027 (2 Nights)",
    "status": "Confirmed",
    "code": "IHG #63414516",
    "amount": "219.30 EUR",
    "details": "1 King Bed Standard Side Sea View (2 Adults, EY Gold). Check-in 14:00. Gürsu Mah. Akdeniz Bulvarı 304 (+90 242 228 77 18). Free cancel before 13 May 16:00.",
    "linkUrl": "https://www.ihg.com/crowneplaza/hotels/us/en/antalya/aytcp/hoteldetail",
    "checkIn": "2027-05-15"
  },
  {
    "id": "bk-ant-hi",
    "kind": "stay",
    "service": "Holiday Inn Antalya - Lara (1N)",
    "dates": "17–18 May 2027 (1 Night)",
    "status": "Confirmed",
    "code": "IHG #27716207",
    "amount": "136.00 EUR",
    "details": "1 Queen Standard Mediterranean Sea View (2 Adults, EY Gold). Check-in 14:00. Güzeloba Mah. 2290 Sokak No:5 (+90 242 345 88 88). Free cancel before 15 May 16:00.",
    "linkUrl": "https://www.ihg.com/holidayinn/hotels/us/en/antalya/aytlar/hoteldetail",
    "checkIn": "2027-05-17"
  },
  {
    "id": "bk-ant-flights",
    "kind": "flight",
    "service": "UAE ↔ Antalya (AYT) Return Flights",
    "dates": "15 May 2027 – 18 May 2027",
    "status": "Action needed",
    "code": "To Be Booked (Pegasus / SunExpress / flydubai / Turkish)",
    "amount": "~AED 1,100–1,800/pp",
    "details": "Action Needed: Book direct/short-layover flights into AYT aligning with 15 May check-in and 18 May 12:00 check-out.",
    "linkUrl": "https://www.flypgs.com/en",
    "nextStep": "Book UAE ↔ AYT flights"
  }
].map(stampIt);
  // Ranked most important first: what · where · by when.
  trip.todos = [
    {
      "id": "ant-td-2",
      "text": "Book UAE ↔ Antalya (AYT) return flights, 15–18 May · flydubai / Pegasus / SunExpress · by 15 Feb 2027",
      "due": "2027-02-15",
      "link": "https://www.skyscanner.ae/transport/flights/dxb/ayt/270515/270518/",
      "linkLabel": "Compare on Skyscanner, book direct with the airline",
      "done": false,
      "doneBy": null,
      "updatedBy": "seed"
    },
    {
      "id": "ant-td-1",
      "text": "Turkey e-Visa for both (with the valid US visa) · evisa.gov.tr only · by 1 May 2027",
      "due": "2027-05-01",
      "link": "https://www.evisa.gov.tr/en/",
      "linkLabel": "Official e-Visa site (avoid look-alike agents)",
      "done": false,
      "doneBy": null,
      "updatedBy": "seed"
    },
    {
      "id": "ant-td-4",
      "text": "Ask Holiday Inn Lara for late check-out / bag hold on 18 May · IHG app › Stays › chat · by 11 May 2027",
      "due": "2027-05-11",
      "link": "https://www.ihg.com/",
      "linkLabel": "IHG app › Stays",
      "done": false,
      "doneBy": null,
      "updatedBy": "seed"
    },
    {
      "id": "ant-td-3",
      "text": "Check Olympos Teleferik wind status before Day 2 · olymposteleferik.com · morning of 16 May",
      "due": "2027-05-16",
      "link": "https://www.olymposteleferik.com/en",
      "linkLabel": "Olympos Teleferik (closes in high wind)",
      "done": false,
      "doneBy": null,
      "updatedBy": "seed"
    }
  ].map(stampIt);
  trip.packingExtras = [
  {
    "id": "ant-pk-1",
    "text": "Swimwear & quick-dry microfiber towel for Phaselis & Mediterranean coves",
    "done": false,
    "doneBy": null
  },
  {
    "id": "ant-pk-2",
    "text": "Light packable fleece/windbreaker for 2,365m Mt. Tahtalı summit",
    "done": false,
    "doneBy": null
  },
  {
    "id": "ant-pk-3",
    "text": "Sun hat, high-SPF sunscreen & grippy sandals for Perge/Aspendos ruins",
    "done": false,
    "doneBy": null
  },
  {
    "id": "ant-pk-4",
    "text": "Contactless Visa/Apple Pay + ~1,500 TRY cash for Gözleme stands & local buses",
    "done": false,
    "doneBy": null
  }
].map(stampIt);
  trip.vegZones = [
  {
    "zone": "Konyaaltı & Varyant Coast",
    "places": [
      {
        "name": "Sade Veg & Vegetarian Cafe",
        "dishes": "100% Vegan Börek, Zeytinyağlı Sarma & Red Lentil Soup",
        "mapsQuery": "Sade Vegan Antalya"
      },
      {
        "name": "Piyazcı Sami & Topçu Pide",
        "dishes": "Signature Antalya Tahini Piyaz & Wood-Fired Mushroom-Cheese Pide",
        "mapsQuery": "Piyazci Sami Antalya"
      },
      {
        "name": "Shakespeare Coffee & Bistro",
        "dishes": "Gözleme, Mediterranean Mezze & Iced Coffee",
        "mapsQuery": "Shakespeare Coffee Bistro Konyaalti Antalya"
      }
    ]
  },
  {
    "zone": "Kaleiçi Old Town & Lara Cliffs",
    "places": [
      {
        "name": "Ayar Meyhanesi / Rokka Kaleiçi",
        "dishes": "Fava, Babaganuş, Muhammara, Stuffed Artichokes & Fresh Bread",
        "mapsQuery": "Kaleici Old Town Antalya"
      },
      {
        "name": "7 Mehmet (Overlooking Konyaaltı)",
        "dishes": "Upscale Zeytinyağlı Veg Platters, Crispy Zucchini Mucver & Kabak Tatlısı (Pumpkin Walnut Dessert)",
        "mapsQuery": "7 Mehmet Antalya"
      }
    ]
  }
];
  trip.chefCards = [
  {
    "id": "jay",
    "badge": "Strict Vegan (Turkish Vegan)",
    "headline": "Ben veganım — Et, tavuk, balık, yumurta ve süt ürünleri yemiyorum",
    "subHeadline": "Strict Vegan (No Meat, Fish, Dairy, Yogurt or Eggs)",
    "rulesThai": [
      "Lütfen et, tavuk, balık, et suyu, tereyağı, yoğurt, peynir ve yumurta koymayın.",
      "Zeytinyağlı yemekler ve sebzeli yemekler harika olur! Teşekkürler."
    ],
    "englishSummary": "Strict vegan: No meat, poultry, fish, meat broth, butter, milk, yogurt, cheese, or eggs. Olive-oil cooked dishes (Zeytinyağlı) only!"
  },
  {
    "id": "veg",
    "badge": "Vegetarian (Dairy & Eggs OK)",
    "headline": "Ben vejetaryenim — Et, tavuk ve balık yemiyorum",
    "subHeadline": "Vegetarian (Cheese, Yogurt & Eggs OK)",
    "rulesThai": [
      "Lütfen yemekte hiç et, tavuk, balık, sucuk veya et/tavuk suyu olmasın.",
      "Peynir, yoğurt, tereyağı ve yumurta yiyebilirim. Teşekkürler!"
    ],
    "englishSummary": "Vegetarian: No meat, chicken, fish, or meat/chicken stock. Cheese, yogurt, butter & eggs are OK!"
  }
];
  return trip;
}
