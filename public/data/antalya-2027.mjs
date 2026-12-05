// Verified Antalya Turquoise Coast May 15–18, 2027 seed dataset (with live Gmail Crowne Plaza & Holiday Inn Lara confirmations)
export function createAntalya2027Trip() {
  const ts = 1796428800000;
  return {
    id: 'antalya-2027',
    name: 'Antalya Turquoise Coast 2027',
    destination: 'Antalya, Kaleiçi, Kemer & Aspendos, Turkey',
    flag: '🇹🇷',
    startDate: '2027-05-15',
    endDate: '2027-05-18',
    timezone: 'Europe/Istanbul',
    utcOffsetMinutes: 180,
    currency: 'TRY',
    currencyRates: { perAed: 10.2, inrPer100: 244, symbol: '₺' },
    travelers: ['Karan', 'Radhika'],
    soloFromDay: null,
    dietaryMode: 'Vegetarian & Zeytinyağlı Vegan Turkish Meze',
    updatedAt: ts,
    daysMeta: {
      1: {
        day: 1,
        dateLabel: 'Sat, 15 May 2027',
        hotelSummary: 'Crowne Plaza Antalya (IHG #63414516, 1 King Side Sea View, Check-in 14:00, Confirmed)',
        routeLoop: 'AYT Airport -> Crowne Plaza Konyaaltı -> Kaleiçi Old Town & Roman Marina',
        phase: 'Part 1 · Konyaaltı & West Coast',
        soloMode: false,
        updatedAt: ts
      },
      2: {
        day: 2,
        dateLabel: 'Sun, 16 May 2027',
        hotelSummary: 'Crowne Plaza Antalya (IHG #63414516 Night 2, Confirmed)',
        routeLoop: 'Olympos Teleferik (Mt. Tahtalı 2,365m) -> Phaselis Cove -> Konyaaltı Beach',
        phase: 'Part 1 · Konyaaltı & West Coast',
        soloMode: false,
        updatedAt: ts
      },
      3: {
        day: 3,
        dateLabel: 'Mon, 17 May 2027',
        hotelSummary: 'Holiday Inn Antalya - Lara (IHG #27716207, 1 Queen Mediterranean Sea View, Confirmed)',
        routeLoop: 'Perge Ancient City -> Aspendos Theatre -> Holiday Inn Lara -> Lower Düden Sunset',
        phase: 'Part 2 · Ruins & Lara Cliffs',
        soloMode: false,
        updatedAt: ts
      },
      4: {
        day: 4,
        dateLabel: 'Tue, 18 May 2027',
        hotelSummary: 'Departure Day — Check-out 12:00 PM -> Antalya Airport (AYT)',
        routeLoop: 'Upper Düden Waterfalls Cave -> Archaeological Museum -> Lara Brunch -> AYT Airport',
        phase: 'Part 2 · Ruins & Lara Cliffs',
        soloMode: false,
        updatedAt: ts
      }
    },
    daySchedule: {
      1: { AM: 'ant-d1-am', MID: 'ant-d1-mid', PM: 'ant-d1-pm' },
      2: { AM: 'ant-d2-am', MID: 'ant-d2-mid', PM: 'ant-d2-pm' },
      3: { AM: 'ant-d3-am', MID: 'ant-d3-mid', PM: 'ant-d3-pm' },
      4: { AM: 'ant-d4-am', MID: 'ant-d4-mid', PM: 'ant-d4-pm' }
    },
    daySlotUpdatedAt: {
      '1:AM': ts, '1:MID': ts, '1:PM': ts,
      '2:AM': ts, '2:MID': ts, '2:PM': ts,
      '3:AM': ts, '3:MID': ts, '3:PM': ts,
      '4:AM': ts, '4:MID': ts, '4:PM': ts
    },
    poolIds: [
      'ant-pool-1', 'ant-pool-2', 'ant-pool-3', 'ant-pool-4',
      'ant-pool-5', 'ant-pool-6', 'ant-pool-7', 'ant-pool-8'
    ],
    poolUpdatedAt: ts,
    slotsById: {
      'ant-d1-am': {
        id: 'ant-d1-am',
        title: 'UAE -> Antalya Airport (AYT) Arrival, AntalyaKart Setup & Transfer to Crowne Plaza Konyaaltı',
        details: 'Check-in starts 14:00 (drop bags early if morning arrival) along Konyaaltı Beachfront (Akdeniz Bulvarı 304).',
        timeRange: '09:00–12:30',
        recommendedWindow: 'AM',
        priority: '1·MUST',
        zone: 'AYT Airport -> Konyaaltı Beach',
        vegSpot: 'Shakespeare Coffee & Bistro (Konyaaltı)',
        vegDishes: 'Spinach & Cheese Gözleme, Mediterranean Hummus Plate & Fresh Pomegranate Juice',
        notes: 'Grab AntalyaKart tram card or use contactless credit card on AntRay tram.',
        sourceUrl: 'https://www.ihg.com/crowneplaza/hotels/us/en/antalya/aytcp/hoteldetail',
        sourceLabel: 'Crowne Plaza Antalya',
        cashAlert: '~400–600 TRY taxi / AntRay',
        mapsQuery: 'Crowne Plaza Antalya',
        vegMapsQuery: 'Shakespeare Coffee Bistro Konyaalti Antalya',
        done: false, doneBy: null, feedback: null, updatedAt: ts, updatedBy: 'Travel OS Seed'
      },
      'ant-d1-mid': {
        id: 'ant-d1-mid',
        title: 'Midday Heat Break: Konyaaltı Beachfront Vegan Meze Lunch & Crowne Plaza Check-In (14:00) Rest',
        details: 'Beat midday Mediterranean sun indoors in AC room / shaded sea-view lounge before exploring Kaleiçi.',
        timeRange: '12:45–15:45',
        recommendedWindow: 'MID',
        priority: '2·HIGH',
        zone: 'Crowne Plaza Konyaaltı (Indoors/Pool)',
        vegSpot: 'Sade Veg & Vegetarian Cafe',
        vegDishes: 'Zeytinyağlı Stuffed Grape Leaves (Sarma), Red Lentil Soup (Mercimek) & Vegan Börek',
        notes: '',
        sourceUrl: '', sourceLabel: '', cashAlert: '',
        mapsQuery: 'Crowne Plaza Antalya',
        vegMapsQuery: 'Sade Vegan Antalya',
        done: false, doneBy: null, feedback: null, updatedAt: ts, updatedBy: 'Travel OS Seed'
      },
      'ant-d1-pm': {
        id: 'ant-d1-pm',
        title: 'Kaleiçi Old Town Sunset Walk: Hadrian’s Gate, Fluted Minaret, Roman Marina & Cliffside Dinner',
        details: 'Enter through Roman Emperor Hadrian’s triple arch, wander Ottoman-era timber lanes down to the Old Harbor.',
        timeRange: '16:15–22:00',
        recommendedWindow: 'PM',
        priority: '1·MUST',
        zone: 'Kaleiçi Old Town',
        vegSpot: 'Ayar Meyhanesi / Rokka Kaleiçi',
        vegDishes: '6-Plate Olive-Oil Veg Meze Spread (Fava, Babaganuş, Muhammara, Atom) & Fresh Wood Bread',
        notes: 'Say "Et suyu yok" (no meat broth) to keep rice/soups strictly veg.',
        sourceUrl: '', sourceLabel: '', cashAlert: '',
        mapsQuery: 'Hadrians Gate Kaleici Antalya',
        vegMapsQuery: 'Kaleici Old Town Antalya',
        done: false, doneBy: null, feedback: null, updatedAt: ts, updatedBy: 'Travel OS Seed'
      },
      'ant-d2-am': {
        id: 'ant-d2-am',
        title: 'Olympos Teleferik Sea-to-Sky Cable Car (2,365m Mt. Tahtalı) & Phaselis Ancient Pine Cove Swim',
        details: 'Ride the alpine cable car above clouds overlooking the Turkish Riviera, then swim beside Roman aqueduct ruins at Phaselis.',
        timeRange: '08:00–12:45',
        recommendedWindow: 'AM',
        priority: '1·MUST',
        zone: 'Kemer -> Mt. Tahtalı -> Phaselis',
        vegSpot: 'Phaselis Pine-Shade Gözleme Tent',
        vegDishes: 'Hand-Rolled Spinach & Potato Gözleme with Mint Ayran / Fresh Lemon-Mint Juice',
        notes: 'Bring a light sweater for the 2,365m summit even in May (~10°C cooler than sea level).',
        sourceUrl: 'https://www.olymposteleferik.com/en/',
        sourceLabel: 'Olympos Teleferik',
        cashAlert: 'Cable car + Phaselis ruins entry',
        mapsQuery: 'Olympos Teleferik Kemer',
        vegMapsQuery: 'Phaselis Ancient City Kemer',
        done: false, doneBy: null, feedback: null, updatedAt: ts, updatedBy: 'Travel OS Seed'
      },
      'ant-d2-mid': {
        id: 'ant-d2-mid',
        title: 'Midday Heat Break: Konyaaltı AC Specialty Coffee, Crowne Plaza Spa / Pool Rest & Swim',
        details: 'Return west along the coastal highway; recharge inside AC spa sauna or shaded resort pool.',
        timeRange: '13:00–16:15',
        recommendedWindow: 'MID',
        priority: '2·HIGH',
        zone: 'Konyaaltı Coast (Indoors/Spa)',
        vegSpot: 'The Suddian / Coffee’s Konyaaltı',
        vegDishes: 'Turkish Iced Latte, Avocado Tartine & Pistachio Vegan Cookie',
        notes: '',
        sourceUrl: '', sourceLabel: '', cashAlert: '',
        mapsQuery: 'Konyaalti Beach Park Antalya',
        vegMapsQuery: 'Konyaalti Beach Park Antalya',
        done: false, doneBy: null, feedback: null, updatedAt: ts, updatedBy: 'Travel OS Seed'
      },
      'ant-d2-pm': {
        id: 'ant-d2-pm',
        title: 'Konyaaltı Beach Park Sunset Walk, Varyant Cliff Viewpoint & Famous Antalya Tahini Piyaz Feast',
        details: 'Try Antalya’s signature white-bean salad drenched in sesame tahini & pomegranate molasses + wood-fired cheese/mushroom pide.',
        timeRange: '16:45–21:45',
        recommendedWindow: 'PM',
        priority: '1·MUST',
        zone: 'Konyaaltı -> Varyant Terrace',
        vegSpot: 'Piyazcı Sami / Topçu Pide',
        vegDishes: 'Antalya Tahini Piyaz (extra parsley, no meat), Wood-Fired Kaşar-Mushroom Pide & Hot Künefe',
        notes: 'Künefe (warm crispy shredded pastry with melted cheese & pistachio syrup) is a must-share dessert!',
        sourceUrl: '', sourceLabel: '', cashAlert: '',
        mapsQuery: 'Varyant Seyir Terasi Antalya',
        vegMapsQuery: 'Piyazci Sami Antalya',
        done: false, doneBy: null, feedback: null, updatedAt: ts, updatedBy: 'Travel OS Seed'
      },
      'ant-d3-am': {
        id: 'ant-d3-am',
        title: 'Eastbound Heritage Loop: Perge Colonnaded Roman Ruins & World’s Best-Preserved Aspendos Theatre',
        details: 'Walk Perge’s marble stadium and colonnaded street before midday heat, then stand inside Aspendos’ 2nd-century acoustic amphitheatre.',
        timeRange: '08:00–12:30',
        recommendedWindow: 'AM',
        priority: '1·MUST',
        zone: 'Perge -> Aspendos (East Antalya)',
        vegSpot: 'Aspendos Riverfront Garden Kitchen',
        vegDishes: 'Freshly Baked Herb Pide, Shepherd’s Salad (Çoban Salatası) & Turkish Tea',
        notes: 'Bring wide-brim hat & 1L water — ancient ruins have limited shade.',
        sourceUrl: '', sourceLabel: '', cashAlert: 'MuseumPass / Euro card entry',
        mapsQuery: 'Aspendos Ancient Theatre Antalya',
        vegMapsQuery: 'Perge Ancient City Antalya',
        done: false, doneBy: null, feedback: null, updatedAt: ts, updatedBy: 'Travel OS Seed'
      },
      'ant-d3-mid': {
        id: 'ant-d3-mid',
        title: 'Midday Heat Break: Check-In at Holiday Inn Antalya - Lara (#27716207), AC Lunch & Sea-View Nap',
        details: 'Check-in 14:00 (1 Queen Mediterranean Sea View, Güzeloba Mah. 2290). Cool off out of peak afternoon sun.',
        timeRange: '13:00–16:15',
        recommendedWindow: 'MID',
        priority: '1·MUST',
        zone: 'Lara Coast (Holiday Inn Indoors)',
        vegSpot: 'Vahap Usta Veg Spread / Lara Bistro',
        vegDishes: 'Crispy Zucchini Mucver Fritters, Creamy Hummus & Fresh Cold Watermelon',
        notes: 'Only ~15 mins from AYT Airport for easy next-day departure.',
        sourceUrl: 'https://www.ihg.com/holidayinn/hotels/us/en/antalya/aytlar/hoteldetail',
        sourceLabel: 'Holiday Inn Lara',
        cashAlert: '',
        mapsQuery: 'Holiday Inn Antalya Lara',
        vegMapsQuery: 'Lara Antalya Restaurants',
        done: false, doneBy: null, feedback: null, updatedAt: ts, updatedBy: 'Travel OS Seed'
      },
      'ant-d3-pm': {
        id: 'ant-d3-pm',
        title: 'Lower Düden Waterfall (40m Cliff Cascade Into Mediterranean) Sunset & Lara Clifftop Dinner',
        details: 'Watch the roaring Düden river plunge directly off limestone cliffs into the turquoise sea at Düden Park right near your hotel.',
        timeRange: '16:45–21:45',
        recommendedWindow: 'PM',
        priority: '1·MUST',
        zone: 'Lower Düden Park -> Lara Cliffs',
        vegSpot: 'Lara Balık / Zeytinyağlı Veg Corner',
        vegDishes: 'Chargrilled Artichokes in Olive Oil, Stuffed Peppers (Biber Dolma) & Warm Baklava',
        notes: 'Golden hour light hits the waterfall mist beautifully around 18:15–19:15.',
        sourceUrl: '', sourceLabel: '', cashAlert: '',
        mapsQuery: 'Lower Duden Waterfall Antalya',
        vegMapsQuery: 'Duden Park Lara Antalya',
        done: false, doneBy: null, feedback: null, updatedAt: ts, updatedBy: 'Travel OS Seed'
      },
      'ant-d4-am': {
        id: 'ant-d4-am',
        title: 'Upper Düden Waterfalls Hidden Cave Trail & Antalya Archaeological Museum (Marble Sculptures)',
        details: 'Walk behind the waterfall inside a cool natural limestone cave, then view Perge’s towering Roman statues inside the AC museum.',
        timeRange: '08:15–11:45',
        recommendedWindow: 'AM',
        priority: '1·MUST',
        zone: 'Upper Düden -> Konyaaltı Museum',
        vegSpot: 'Güllüoğlu / Börekçi Tevfik (Lara)',
        vegDishes: 'Flaky Cheese/Spinach Su Böreği, Pistachio Baklava & Fresh Orange Juice',
        notes: 'Check flight departure time; swap out Archaeological Museum if afternoon flight leaves early.',
        sourceUrl: '', sourceLabel: '', cashAlert: 'Small TRY entry at Upper Düden',
        mapsQuery: 'Upper Duden Waterfalls Antalya',
        vegMapsQuery: 'Antalya Museum',
        done: false, doneBy: null, feedback: null, updatedAt: ts, updatedBy: 'Travel OS Seed'
      },
      'ant-d4-mid': {
        id: 'ant-d4-mid',
        title: '12:00 PM Check-Out at Holiday Inn Lara & Traditional Turkish Veg Serpme Kahvaltı Farewell Brunch',
        details: 'Indulge in olives, clotted cream with honey (Kaymak & Bal), tomatoes, menemen, simit, and bottomless Turkish tea.',
        timeRange: '11:45–14:30',
        recommendedWindow: 'MID',
        priority: '2·HIGH',
        zone: 'Lara / Şirinyalı (Indoors)',
        vegSpot: '7 Mehmet / Sıralı / Lara Kahvaltı',
        vegDishes: 'Antalya Serpme Kahvaltı (Zero-Meat Spread), Simit, Menemen & Pistachio Helva',
        notes: 'Pack sealed Turkish delight (Lokum) & olive-oil soaps in cabin/checked bag.',
        sourceUrl: '', sourceLabel: '', cashAlert: '',
        mapsQuery: '7 Mehmet Antalya',
        vegMapsQuery: '7 Mehmet Antalya',
        done: false, doneBy: null, feedback: null, updatedAt: ts, updatedBy: 'Travel OS Seed'
      },
      'ant-d4-pm': {
        id: 'ant-d4-pm',
        title: '15-Minute Transfer from Holiday Inn Lara to Antalya Airport (AYT) & Flight Home',
        details: 'Fast airport run from Lara; arrive 2.5 hrs prior to international departure.',
        timeRange: '15:00–19:30',
        recommendedWindow: 'PM',
        priority: '1·MUST',
        zone: 'Lara -> AYT Airport',
        vegSpot: 'AYT Terminal Simit Sarayı / Lounge',
        vegDishes: 'Sesame Simit with Kasseri Cheese, Turkish Coffee & Roasted Hazelnuts',
        notes: '',
        sourceUrl: '', sourceLabel: '', cashAlert: '',
        mapsQuery: 'Antalya Airport AYT',
        vegMapsQuery: 'Antalya Airport AYT',
        done: false, doneBy: null, feedback: null, updatedAt: ts, updatedBy: 'Travel OS Seed'
      },
      // 8 Swap-In Pool Items
      'ant-pool-1': {
        id: 'ant-pool-1',
        title: 'Suluada Island ("Turkish Maldives") Full-Day Boat Excursion from Adrasan',
        details: 'White coral-sand coves & crystal turquoise swim stops on a scenic wooden boat.',
        timeRange: '08:00–16:30',
        recommendedWindow: 'AM',
        priority: '1·MUST',
        zone: 'Adrasan / Suluada Island',
        vegSpot: 'Onboard Boat Kitchen (Request Veg Plate) + Adrasan Cafe',
        vegDishes: 'Pasta, Bulgur Pilaf, Fresh Salad & Seasonal Fruit',
        notes: 'Message boat operator 1 day ahead for vegetarian pasta/bulgur lunch.',
        sourceUrl: '', sourceLabel: '', cashAlert: '~1,000–1,400 TRY tour',
        mapsQuery: 'Suluada Island Antalya', vegMapsQuery: 'Adrasan Antalya',
        done: false, doneBy: null, feedback: null, updatedAt: ts, updatedBy: 'Travel OS Seed'
      },
      'ant-pool-2': {
        id: 'ant-pool-2',
        title: 'Termessos Ancient Eagle-Nest Mountain Ruins Hike (1,000m Pine Forest)',
        details: 'Dramatic cliffside Greek-Roman theatre nestled in wild mountain pines — far quieter than Perge.',
        timeRange: '08:00–12:00',
        recommendedWindow: 'AM',
        priority: '2·HIGH',
        zone: 'Güllük Dağı National Park',
        vegSpot: 'Mountain Road Village Cafe',
        vegDishes: 'Gözleme, Fresh Pomegranate Juice & Tea',
        notes: 'Moderately steep rocky trail — wear sneakers.',
        sourceUrl: '', sourceLabel: '', cashAlert: '',
        mapsQuery: 'Termessos Ancient City Antalya', vegMapsQuery: 'Termessos Antalya',
        done: false, doneBy: null, feedback: null, updatedAt: ts, updatedBy: 'Travel OS Seed'
      },
      'ant-pool-3': {
        id: 'ant-pool-3',
        title: 'Köprülü Canyon Emerald River White-Water Rafting & Tazı Canyon Rim',
        details: 'Refreshing turquoise mountain gorge rafting + dramatic canyon cliff lookout.',
        timeRange: '08:30–15:30',
        recommendedWindow: 'AM',
        priority: '2·HIGH',
        zone: 'Köprülü Canyon National Park',
        vegSpot: 'Riverside Canyon Terrace',
        vegDishes: 'Grilled Vegetables, Bulgur Pilaf & Fresh Salad',
        notes: '',
        sourceUrl: '', sourceLabel: '', cashAlert: '',
        mapsQuery: 'Koprulu Canyon Antalya', vegMapsQuery: 'Tazi Canyon Antalya',
        done: false, doneBy: null, feedback: null, updatedAt: ts, updatedBy: 'Travel OS Seed'
      },
      'ant-pool-4': {
        id: 'ant-pool-4',
        title: 'Traditional Ottoman Turkish Hammam, Kese Scrub & Foam Massage (Indoors)',
        details: '90-minute historic marble bathhouse steam, exfoliating glove scrub, olive-oil foam & aromatherapy massage.',
        timeRange: '13:00–15:30',
        recommendedWindow: 'MID',
        priority: '1·MUST',
        zone: 'Kaleiçi / Demirci Hamamı (Indoors)',
        vegSpot: 'Demirci Lounge Tea Service',
        vegDishes: 'Apple & Sage Herbal Tea, Dried Apricots & Almonds',
        notes: 'Ideal midday heat escape.',
        sourceUrl: '', sourceLabel: '', cashAlert: '',
        mapsQuery: 'Sefa Hamam Kaleici Antalya', vegMapsQuery: 'Kaleici Antalya',
        done: false, doneBy: null, feedback: null, updatedAt: ts, updatedBy: 'Travel OS Seed'
      },
      'ant-pool-5': {
        id: 'ant-pool-5',
        title: 'Kaleiçi Old Harbor Sunset Sail Past Düden Waterfall Cliff (2-Hr Yacht)',
        details: 'Board right at Roman Marina and see Lower Düden waterfall from the water at sunset.',
        timeRange: '17:00–19:30',
        recommendedWindow: 'PM',
        priority: '2·HIGH',
        zone: 'Kaleiçi Marina -> Lara Coast',
        vegSpot: 'Kaleiçi Harbor Rooftop',
        vegDishes: 'Meze Platter, Warm Cheese Börek & Mint Lemonade',
        notes: '',
        sourceUrl: '', sourceLabel: '', cashAlert: '',
        mapsQuery: 'Antalya Kaleici Marina', vegMapsQuery: 'Kaleici Marina Antalya',
        done: false, doneBy: null, feedback: null, updatedAt: ts, updatedBy: 'Travel OS Seed'
      },
      'ant-pool-6': {
        id: 'ant-pool-6',
        title: 'Kurşunlu Waterfall Shaded Pine Forest & Old Mill Trail',
        details: 'Cool shaded woodland cascades connecting 7 turquoise pools (only 25 mins from Lara).',
        timeRange: '12:30–15:00',
        recommendedWindow: 'MID',
        priority: '3·NICE',
        zone: 'Aksu / Kurşunlu Forest',
        vegSpot: 'Kurşunlu Shaded Picnic Cafe',
        vegDishes: 'Spinach Gözleme & Iced Ayran',
        notes: '',
        sourceUrl: '', sourceLabel: '', cashAlert: '',
        mapsQuery: 'Kursunlu Waterfall Nature Park Antalya', vegMapsQuery: 'Kursunlu Waterfall Antalya',
        done: false, doneBy: null, feedback: null, updatedAt: ts, updatedBy: 'Travel OS Seed'
      },
      'ant-pool-7': {
        id: 'ant-pool-7',
        title: 'Sandland Lara Giant Sand Sculptures Sunset Walk',
        details: 'Illuminated open-air sand sculpture museum right on Lara Beach.',
        timeRange: '18:00–20:30',
        recommendedWindow: 'PM',
        priority: '3·NICE',
        zone: 'Lara Beach (Minutes from Holiday Inn)',
        vegSpot: 'Lara Beachfront Cafe',
        vegDishes: 'Tost (Grilled Kashar Toast), Fries & Fresh Orange Juice',
        notes: '',
        sourceUrl: '', sourceLabel: '', cashAlert: '',
        mapsQuery: 'Sandland Antalya', vegMapsQuery: 'Lara Beach Antalya',
        done: false, doneBy: null, feedback: null, updatedAt: ts, updatedBy: 'Travel OS Seed'
      },
      'ant-pool-8': {
        id: 'ant-pool-8',
        title: 'Historic Kaleiçi Bazaar Turkish Coffee Brewed on Hot Sand & Lokum Tasting',
        details: 'Slow artisan coffee ritual in copper cezve + rose/pistachio Turkish delight shopping.',
        timeRange: '14:00–16:00',
        recommendedWindow: 'MID',
        priority: '4·OPT',
        zone: 'Kaleiçi Bazaar (Shaded)',
        vegSpot: 'Hacıbekir / Kaleiçi Sand Coffee',
        vegDishes: 'Sand-Brewed Turkish Coffee, Pistachio Lokum & Pistachio Künefe',
        notes: '',
        sourceUrl: '', sourceLabel: '', cashAlert: '',
        mapsQuery: 'Antalya Old Bazaar', vegMapsQuery: 'Antalya Old Bazaar',
        done: false, doneBy: null, feedback: null, updatedAt: ts, updatedBy: 'Travel OS Seed'
      }
    },
    bookings: [
      {
        id: 'bk-ant-cp',
        category: 'hotel',
        service: 'Crowne Plaza Antalya (2N — Konyaaltı)',
        dates: '15–17 May 2027 (2 Nights)',
        code: 'IHG #63414516',
        amount: '219.30 EUR',
        status: 'Confirmed',
        details: '1 King Bed Standard Side Sea View (2 Adults, EY Gold). Check-in 14:00. Gürsu Mah. Akdeniz Bulvarı 304 (+90 242 228 77 18). Free cancel before 13 May 16:00.',
        linkUrl: 'https://www.ihg.com/crowneplaza/hotels/us/en/antalya/aytcp/hoteldetail',
        linkLabel: 'Crowne Plaza Antalya',
        updatedAt: ts,
        updatedBy: 'Gmail Live Sync'
      },
      {
        id: 'bk-ant-hi',
        category: 'hotel',
        service: 'Holiday Inn Antalya - Lara (1N)',
        dates: '17–18 May 2027 (1 Night)',
        code: 'IHG #27716207',
        amount: '136.00 EUR',
        status: 'Confirmed',
        details: '1 Queen Standard Mediterranean Sea View (2 Adults, EY Gold). Check-in 14:00. Güzeloba Mah. 2290 Sokak No:5 (+90 242 345 88 88). Free cancel before 15 May 16:00.',
        linkUrl: 'https://www.ihg.com/holidayinn/hotels/us/en/antalya/aytlar/hoteldetail',
        linkLabel: 'Holiday Inn Lara',
        updatedAt: ts,
        updatedBy: 'Gmail Live Sync'
      },
      {
        id: 'bk-ant-flights',
        category: 'flight',
        service: 'UAE ↔ Antalya (AYT) Return Flights',
        dates: '15 May 2027 – 18 May 2027',
        code: 'To Be Booked (Pegasus / SunExpress / flydubai / Turkish)',
        amount: '~AED 1,100–1,800/pp',
        status: 'Action Needed',
        details: 'Action Needed: Book direct/short-layover flights into AYT aligning with 15 May check-in and 18 May 12:00 check-out.',
        linkUrl: 'https://www.flypgs.com/en',
        linkLabel: 'Pegasus / Flights',
        updatedAt: ts,
        updatedBy: 'Travel OS Seed'
      }
    ],
    todos: [
      { id: 'ant-td-1', text: 'Use valid US Visa (Calendar event 4 Feb 2027) for instant online Turkey e-Visa if needed', tag: 'Visa', owner: 'Both', done: false, doneBy: null, updatedAt: ts },
      { id: 'ant-td-2', text: 'Book UAE ↔ Antalya (AYT) return flights for 15–18 May 2027', tag: 'Flight', owner: 'Both', done: false, doneBy: null, updatedAt: ts },
      { id: 'ant-td-3', text: 'Pre-check Olympos Teleferik cable car wind status & schedule morning before Day 2', tag: 'Prep', owner: 'Both', done: false, doneBy: null, updatedAt: ts },
      { id: 'ant-td-4', text: 'Confirm late check-out / baggage hold at Holiday Inn Lara on May 18 if evening flight', tag: 'Hotel', owner: 'Karan', done: false, doneBy: null, updatedAt: ts }
    ],
    packingExtras: [
      { id: 'ant-pk-1', text: 'Swimwear & quick-dry microfiber towel for Phaselis & Mediterranean coves', packed: false, done: false, doneBy: null, updatedAt: ts },
      { id: 'ant-pk-2', text: 'Light packable fleece/windbreaker for 2,365m Mt. Tahtalı summit', packed: false, done: false, doneBy: null, updatedAt: ts },
      { id: 'ant-pk-3', text: 'Sun hat, high-SPF sunscreen & grippy sandals for Perge/Aspendos ruins', packed: false, done: false, doneBy: null, updatedAt: ts },
      { id: 'ant-pk-4', text: 'Contactless Visa/Apple Pay + ~1,500 TRY cash for Gözleme stands & local buses', packed: false, done: false, doneBy: null, updatedAt: ts }
    ],
    vegZones: [
      {
        zone: 'Konyaaltı & Varyant Coast',
        places: [
          { name: 'Sade Veg & Vegetarian Cafe', dishes: '100% Vegan Börek, Zeytinyağlı Sarma & Red Lentil Soup', mapsQuery: 'Sade Vegan Antalya' },
          { name: 'Piyazcı Sami & Topçu Pide', dishes: 'Signature Antalya Tahini Piyaz & Wood-Fired Mushroom-Cheese Pide', mapsQuery: 'Piyazci Sami Antalya' },
          { name: 'Shakespeare Coffee & Bistro', dishes: 'Gözleme, Mediterranean Mezze & Iced Coffee', mapsQuery: 'Shakespeare Coffee Bistro Konyaalti Antalya' }
        ]
      },
      {
        zone: 'Kaleiçi Old Town & Lara Cliffs',
        places: [
          { name: 'Ayar Meyhanesi / Rokka Kaleiçi', dishes: 'Fava, Babaganuş, Muhammara, Stuffed Artichokes & Fresh Bread', mapsQuery: 'Kaleici Old Town Antalya' },
          { name: '7 Mehmet (Overlooking Konyaaltı)', dishes: 'Upscale Zeytinyağlı Veg Platters, Crispy Zucchini Mucver & Kabak Tatlısı (Pumpkin Walnut Dessert)', mapsQuery: '7 Mehmet Antalya' }
        ]
      }
    ],
    scubaCenters: [],
    chefCards: [
      {
        id: 'jay',
        badge: 'Strict Vegan (Turkish Vegan)',
        headline: 'Ben veganım — Et, tavuk, balık, yumurta ve süt ürünleri yemiyorum',
        subHeadline: 'Strict Vegan (No Meat, Fish, Dairy, Yogurt or Eggs)',
        rulesThai: [
          'Lütfen et, tavuk, balık, et suyu, tereyağı, yoğurt, peynir ve yumurta koymayın.',
          'Zeytinyağlı yemekler ve sebzeli yemekler harika olur! Teşekkürler.'
        ],
        englishSummary: 'Strict vegan: No meat, poultry, fish, meat broth, butter, milk, yogurt, cheese, or eggs. Olive-oil cooked dishes (Zeytinyağlı) only!'
      },
      {
        id: 'veg',
        badge: 'Vegetarian (Dairy & Eggs OK)',
        headline: 'Ben vejetaryenim — Et, tavuk ve balık yemiyorum',
        subHeadline: 'Vegetarian (Cheese, Yogurt & Eggs OK)',
        rulesThai: [
          'Lütfen yemekte hiç et, tavuk, balık, sucuk veya et/tavuk suyu olmasın.',
          'Peynir, yoğurt, tereyağı ve yumurta yiyebilirim. Teşekkürler!'
        ],
        englishSummary: 'Vegetarian: No meat, chicken, fish, or meat/chicken stock. Cheese, yogurt, butter & eggs are OK!'
      }
    ],
    activityFeed: [
      { id: `${ts}-seed`, ts, actor: 'Gmail Sync', summary: 'Synced Crowne Plaza Antalya (#63414516) & Holiday Inn Lara (#27716207) confirmations.' }
    ]
  };
}
