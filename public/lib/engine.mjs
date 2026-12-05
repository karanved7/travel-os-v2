/**
 * Isomorphic Travel OS Core Engine (Browser + Cloudflare Pages Functions + Node Tests)
 * Pure deterministic conflict-free sync/merge, slot swapping, Travel DNA learning,
 * Native Phone AI prompt compilation, AI reply JSON/CSV import parsing, and CSV export.
 */

export const WINDOWS = ['AM', 'MID', 'PM'];

export const WINDOW_META = {
  AM: { key: 'AM', label: 'Half 1 · Sunrise/AM', short: '☀️ AM', icon: '☀️' },
  MID: { key: 'MID', label: 'Midday Heat · Indoor/AC', short: '❄️ AC', icon: '❄️' },
  PM: { key: 'PM', label: 'Half 2 · Sunset/Night', short: '🌅 PM', icon: '🌅' }
};

export const DEFAULT_CORE_PACKING = [
  // Docs & Money (6)
  { id: 'cp-docs-1', category: 'Docs & Money', text: 'Passports + Emirates IDs (6+ months validity)', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-docs-2', category: 'Docs & Money', text: 'E-Visas / Visa confirmations + hotel & flight PDFs saved offline', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-docs-3', category: 'Docs & Money', text: 'Travel insurance policy + emergency helpline note', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-docs-4', category: 'Docs & Money', text: 'Zero-FX / multi-currency card + backup credit card', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-docs-5', category: 'Docs & Money', text: 'PADI card + Driver License / IDP (if diving or driving)', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-docs-6', category: 'Docs & Money', text: 'Cash reserve (AED / USD small notes for airport FX)', packed: false, shared: true, updatedAt: 0 },
  // Tech & Power (6)
  { id: 'cp-tech-1', category: 'Tech & Power', text: 'Universal travel adapter + GaN multi-port charger', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-tech-2', category: 'Tech & Power', text: '10,000+ mAh power bank (carry-on only) + 2x USB-C cables', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-tech-3', category: 'Tech & Power', text: 'eSIM / roaming ready + offline Google Maps downloaded', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-tech-4', category: 'Tech & Power', text: 'ANC headphones / earphones + flight jack adapter', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-tech-5', category: 'Tech & Power', text: 'AirTags / luggage trackers in cabin & checked bags', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-tech-6', category: 'Tech & Power', text: 'Waterproof phone pouch / wrist lanyard', packed: false, shared: true, updatedAt: 0 },
  // Wardrobe (6)
  { id: 'cp-ward-1', category: 'Wardrobe', text: 'Compression packing cubes (tops / bottoms / essentials)', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-ward-2', category: 'Wardrobe', text: 'Comfortable walking sneakers + slip-on sandals', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-ward-3', category: 'Wardrobe', text: 'Packable windbreaker / light rain shell', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-ward-4', category: 'Wardrobe', text: 'Smart-casual dinner outfit + modest temple/mosque cover layer', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-ward-5', category: 'Wardrobe', text: 'Sleepwear, extra socks & zipped laundry bag', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-ward-6', category: 'Wardrobe', text: 'Sunglasses, sun cap + compact microfibre towel', packed: false, shared: true, updatedAt: 0 },
  // Toiletries & Meds (5)
  { id: 'cp-med-1', category: 'Toiletries & Meds', text: 'Sunscreen SPF 50+ & hydrating lip balm', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-med-2', category: 'Toiletries & Meds', text: 'Toothbrush, toothpaste, deodorant & travel skincare', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-med-3', category: 'Toiletries & Meds', text: 'Motion-sickness tablets (Dramamine/Avomine) & pain relief', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-med-4', category: 'Toiletries & Meds', text: 'Electrolyte sachets, blister patches & mini first-aid kit', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-med-5', category: 'Toiletries & Meds', text: 'Insect repellent, hand sanitizer & pocket tissues/wipes', packed: false, shared: true, updatedAt: 0 },
  // Veg & Daypack (5)
  { id: 'cp-veg-1', category: 'Veg & Daypack', text: '20L foldable daypack for tours & city walks', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-veg-2', category: 'Veg & Daypack', text: 'Insulated reusable water bottle (empty at airport security)', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-veg-3', category: 'Veg & Daypack', text: 'Emergency veg snacks (roasted nuts, protein bars, khakhra)', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-veg-4', category: 'Veg & Daypack', text: 'Ziplock pouches + foldable tote for supermarket / snacks', packed: false, shared: true, updatedAt: 0 },
  { id: 'cp-veg-5', category: 'Veg & Daypack', text: 'Veg & Jain Chef Card saved offline (local language)', packed: false, shared: true, updatedAt: 0 }
];

export function createDefaultConnectorPermissions(ts = 0) {
  return {
    gmail: { enabled: false, scope: 'readonly', label: 'Gmail Reservations & Vouchers', updatedAt: ts },
    gcalendar: { enabled: false, scope: 'readonly', label: 'Google Calendar Conflict Check', updatedAt: ts },
    gdrive: { enabled: false, scope: 'readonly', label: 'Google Drive & Sheets Budgets', updatedAt: ts },
    notion: { enabled: false, scope: 'readonly', label: 'Notion Trip Pages & Checklists', updatedAt: ts },
    autoSyncOnOpen: false,
    updatedAt: ts
  };
}

export function createDefaultConnectedFeed() {
  return {
    lastSyncAt: '2026-12-04T21:00:00Z',
    sourcesScanned: [],
    conflicts: [
      {
        id: 'cf-krabi-dec17',
        tripId: 'krabi-2026',
        severity: 'high',
        title: 'Dec 17–18 Phi Phi Overlap (3 stays)',
        detail: 'MakeMyTrip Dec 3 vouchers added Phi Phi Indigo Hotel (AED 346.97) & Viking Nature Resort (AED 343.07) alongside Island Studio Railay 2 Airbnb. Cancel unused before Dec 14 13:59 & Dec 16 17:59.',
        source: 'gmail',
        updatedAt: 1
      },
      {
        id: 'cf-baku-ihg-dup',
        tripId: 'baku-2027',
        severity: 'high',
        title: 'Baku Duplicate Active IHG Bookings',
        detail: 'Holiday Inn Baku IHG #45536592 (12–13 Mar) duplicates #27252124, and IHG #87021481 (13–14 Mar) duplicates #46908552.',
        source: 'gmail',
        updatedAt: 1
      }
    ],
    items: [
      {
        id: 'feed-kr-indigo',
        source: 'gmail',
        tripId: 'krabi-2026',
        title: 'MakeMyTrip: Phi Phi Indigo Hotel (Dec 17–18)',
        detail: 'MMT AH73086536926428 · PNR 0194685403 · AED 346.97 · Free cancel before 14 Dec 13:59',
        date: '2026-12-17',
        kind: 'hotel',
        updatedAt: 1
      },
      {
        id: 'feed-kr-viking',
        source: 'gmail',
        tripId: 'krabi-2026',
        title: 'MakeMyTrip: Viking Nature Resort (Dec 17–18)',
        detail: 'MMT AH71127536924786 · PNR 9104925938372_0 · AED 343.07 · Free cancel before 16 Dec 17:59',
        date: '2026-12-17',
        kind: 'hotel',
        updatedAt: 1
      },
      {
        id: 'feed-cal-usvisa',
        source: 'gcalendar',
        tripId: 'antalya-2027',
        title: 'Google Calendar: Us visa (2027-02-04)',
        detail: 'Supports Turkey instant e-Visa pathway (US visa holder). Zero calendar conflicts across Krabi, Baku & Antalya dates.',
        date: '2027-02-04',
        kind: 'visa',
        updatedAt: 1
      },
      {
        id: 'feed-baku-ihg',
        source: 'gmail',
        tripId: 'baku-2027',
        title: 'IHG: Holiday Inn Baku (Mar 10–14, 2027)',
        detail: 'Core stays #84463284, #27252124, #46908552 (725.25 AZN) + duplicates #45536592 & #87021481.',
        date: '2027-03-10',
        kind: 'hotel',
        updatedAt: 1
      },
      {
        id: 'feed-ant-ihg',
        source: 'gmail',
        tripId: 'antalya-2027',
        title: 'IHG: Crowne Plaza (May 15–17) & Holiday Inn Lara (May 17–18)',
        detail: 'IHG #63414516 (219.30 EUR) + IHG #27716207 (136.00 EUR).',
        date: '2027-05-15',
        kind: 'hotel',
        updatedAt: 1
      }
    ],
    updatedAt: 1
  };
}

export function createWorkspaceDefaults(seedTrips, passcode = '1224') {
  const tripsList = Array.isArray(seedTrips) ? seedTrips : [seedTrips];
  const trips = {};
  for (const trip of tripsList) {
    if (trip && trip.id) {
      trips[trip.id] = structuredClone(trip);
    }
  }
  const firstTripId = tripsList[0]?.id || 'krabi-2026';
  return {
    schemaVersion: 3,
    revision: 1,
    passcode,
    activeTripId: firstTripId,
    trips,
    corePackingList: structuredClone(DEFAULT_CORE_PACKING),
    connectorPermissions: createDefaultConnectorPermissions(0),
    connectedAppsFeed: createDefaultConnectedFeed(),
    travelDnaCache: null
  };
}

export function upgradeWorkspaceSchema(ws, seedTrips = []) {
  const seeds = Array.isArray(seedTrips) ? seedTrips : Object.values(seedTrips || {});
  if (!ws || typeof ws !== 'object') {
    return createWorkspaceDefaults(seeds);
  }
  const next = structuredClone(ws);
  const prevSchema = Number(next.schemaVersion || 1);
  next.trips = next.trips || {};
  next.passcode = next.passcode || '1224';

  for (const seed of seeds) {
    if (!seed || !seed.id) continue;
    if (!next.trips[seed.id]) {
      next.trips[seed.id] = structuredClone(seed);
      continue;
    }
    const existing = next.trips[seed.id];
    if (!existing.currencyRates && seed.currencyRates) {
      existing.currencyRates = structuredClone(seed.currencyRates);
    }
    if (!existing.chefCards && seed.chefCards) {
      existing.chefCards = structuredClone(seed.chefCards);
    }
    if (prevSchema < 3) {
      // Backfill newly discovered seed bookings (e.g., Krabi Dec 3 MMT vouchers) without clobbering existing edits
      existing.bookings = Array.isArray(existing.bookings) ? existing.bookings : [];
      const bkIds = new Set(existing.bookings.map((b) => b.id));
      for (const seedBk of seed.bookings || []) {
        if (!bkIds.has(seedBk.id)) {
          existing.bookings.push(structuredClone(seedBk));
          bkIds.add(seedBk.id);
        }
      }
      // Backfill seed todos & destination packing extras
      existing.todos = Array.isArray(existing.todos) ? existing.todos : [];
      const todoIds = new Set(existing.todos.map((t) => t.id));
      for (const seedTd of seed.todos || []) {
        if (!todoIds.has(seedTd.id)) {
          existing.todos.push(structuredClone(seedTd));
          todoIds.add(seedTd.id);
        }
      }
      existing.packingExtras = Array.isArray(existing.packingExtras) ? existing.packingExtras : [];
      const pkIds = new Set(existing.packingExtras.map((p) => p.id));
      for (const seedPk of seed.packingExtras || []) {
        if (!pkIds.has(seedPk.id)) {
          existing.packingExtras.push(structuredClone(seedPk));
          pkIds.add(seedPk.id);
        }
      }
    } else {
      existing.todos = Array.isArray(existing.todos) ? existing.todos : [];
      existing.packingExtras = Array.isArray(existing.packingExtras) ? existing.packingExtras : [];
    }
  }

  // Ensure shared corePackingList exists across all trips without clobbering user ticks
  if (!Array.isArray(next.corePackingList) || next.corePackingList.length === 0) {
    next.corePackingList = structuredClone(DEFAULT_CORE_PACKING);
  } else {
    const existingPackIds = new Set(next.corePackingList.map((item) => item.id));
    if (prevSchema < 3) {
      for (const defItem of DEFAULT_CORE_PACKING) {
        if (!existingPackIds.has(defItem.id)) {
          next.corePackingList.push(structuredClone(defItem));
          existingPackIds.add(defItem.id);
        }
      }
    }
  }

  // Ensure connectorPermissions has all channels
  const defPerms = createDefaultConnectorPermissions(0);
  next.connectorPermissions = next.connectorPermissions || {};
  for (const key of ['gmail', 'gcalendar', 'gdrive', 'notion']) {
    if (!next.connectorPermissions[key] || typeof next.connectorPermissions[key] !== 'object') {
      next.connectorPermissions[key] = structuredClone(defPerms[key]);
    } else {
      next.connectorPermissions[key] = {
        ...defPerms[key],
        ...next.connectorPermissions[key]
      };
    }
  }
  if (typeof next.connectorPermissions.autoSyncOnOpen !== 'boolean') {
    next.connectorPermissions.autoSyncOnOpen = false;
  }

  // Ensure connectedAppsFeed exists and includes seed alerts on v2 -> v3 upgrade
  const defFeed = createDefaultConnectedFeed();
  if (!next.connectedAppsFeed || typeof next.connectedAppsFeed !== 'object') {
    next.connectedAppsFeed = defFeed;
  } else {
    next.connectedAppsFeed.items = Array.isArray(next.connectedAppsFeed.items) ? next.connectedAppsFeed.items : [];
    next.connectedAppsFeed.conflicts = Array.isArray(next.connectedAppsFeed.conflicts) ? next.connectedAppsFeed.conflicts : [];
    next.connectedAppsFeed.sourcesScanned = Array.isArray(next.connectedAppsFeed.sourcesScanned) ? next.connectedAppsFeed.sourcesScanned : [];
    if (prevSchema < 3) {
      const feedIds = new Set(next.connectedAppsFeed.items.map((x) => x.id));
      for (const item of defFeed.items) {
        if (!feedIds.has(item.id)) next.connectedAppsFeed.items.push(structuredClone(item));
      }
      const cfIds = new Set(next.connectedAppsFeed.conflicts.map((x) => x.id));
      for (const cf of defFeed.conflicts) {
        if (!cfIds.has(cf.id)) next.connectedAppsFeed.conflicts.push(structuredClone(cf));
      }
    }
  }

  // Normalize destination extras so seeded { done } and toggled { packed } agree
  for (const trip of Object.values(next.trips)) {
    if (trip && Array.isArray(trip.packingExtras)) {
      trip.packingExtras = normalizePackingExtras(trip.packingExtras);
    }
  }

  if (!next.activeTripId || !next.trips[next.activeTripId]) {
    next.activeTripId = seeds[0]?.id || Object.keys(next.trips)[0] || 'krabi-2026';
  }
  next.schemaVersion = 3;
  return next;
}


export function normalizeSlotWindow(str = '') {
  const s = String(str).toLowerCase();
  if (s.includes('midday') || s.includes('indoor') || s.includes('ac') || s === 'mid') return 'MID';
  if (s.includes('half 2') || s.includes('sunset') || s.includes('night') || s === 'pm') return 'PM';
  return 'AM';
}

export function extractCashAlert(text = '') {
  const s = String(text);
  const matches = [];
  const thbMatch = s.match(/(\d[\d,–-]*\s*THB[^,.;)]*)/gi);
  if (thbMatch) matches.push(...thbMatch.map((m) => m.trim()));
  if (/cash\s*only/i.test(s) && !matches.some((m) => /cash\s*only/i.test(m))) {
    matches.push('Cash only');
  }
  if (/park\s*fee/i.test(s) && !matches.some((m) => /park/i.test(m))) {
    matches.push('National park fee');
  }
  return matches.length ? Array.from(new Set(matches)).join(' · ') : '';
}

/**
 * Splits "Restaurant — Dish1, Dish2" into { spot, dishes }.
 */
export function parseVegString(vegRaw = '') {
  const idx = vegRaw.indexOf('—');
  if (idx !== -1) {
    return {
      spot: vegRaw.slice(0, idx).trim(),
      dishes: vegRaw.slice(idx + 1).trim()
    };
  }
  const dashIdx = vegRaw.indexOf(' - ');
  if (dashIdx !== -1) {
    return {
      spot: vegRaw.slice(0, dashIdx).trim(),
      dishes: vegRaw.slice(dashIdx + 3).trim()
    };
  }
  return { spot: vegRaw.trim(), dishes: '' };
}

/**
 * Perform a deterministic, LWW-timestamped swap between:
 *  - day slot <-> day slot: { type: 'day', day: 1..N, window: 'AM'|'MID'|'PM' }
 *  - day slot <-> pool item: { type: 'pool', slotId: '...' }
 *  - pool <-> pool: reorders
 * If moveVeg === true (default), paired vegetarian restaurant & dishes move with the activity.
 * If moveVeg === false, trades activity details while keeping each slot's veg meal in its original place.
 */
export function swapTripSlots(trip, sourceRef, targetRef, options = {}) {
  const { moveVeg = true, actor = 'Karan', now = Date.now() } = options;
  if (!trip || !sourceRef || !targetRef) return trip;
  const next = structuredClone(trip);
  const ts = typeof now === 'number' ? now : Date.parse(now) || Date.now();

  const resolveSlotId = (ref) => {
    if (ref.type === 'day') {
      return next.daySchedule?.[ref.day]?.[ref.window] || null;
    }
    return ref.slotId || null;
  };

  const srcId = resolveSlotId(sourceRef);
  const tgtId = resolveSlotId(targetRef);
  if (!srcId || !tgtId || srcId === tgtId) return next;

  const srcSlot = next.slotsById[srcId];
  const tgtSlot = next.slotsById[tgtId];
  if (!srcSlot || !tgtSlot) return next;

  const swapLocations = () => {
    // Update schedule pointers
    if (sourceRef.type === 'day' && targetRef.type === 'day') {
      next.daySchedule[sourceRef.day][sourceRef.window] = tgtId;
      next.daySchedule[targetRef.day][targetRef.window] = srcId;
      next.daySlotUpdatedAt[`${sourceRef.day}:${sourceRef.window}`] = ts;
      next.daySlotUpdatedAt[`${targetRef.day}:${targetRef.window}`] = ts;
    } else if (sourceRef.type === 'day' && targetRef.type === 'pool') {
      next.daySchedule[sourceRef.day][sourceRef.window] = tgtId;
      next.daySlotUpdatedAt[`${sourceRef.day}:${sourceRef.window}`] = ts;
      const pIdx = next.poolIds.indexOf(tgtId);
      if (pIdx !== -1) next.poolIds[pIdx] = srcId;
      next.poolUpdatedAt = ts;
    } else if (sourceRef.type === 'pool' && targetRef.type === 'day') {
      next.daySchedule[targetRef.day][targetRef.window] = srcId;
      next.daySlotUpdatedAt[`${targetRef.day}:${targetRef.window}`] = ts;
      const pIdx = next.poolIds.indexOf(srcId);
      if (pIdx !== -1) next.poolIds[pIdx] = tgtId;
      next.poolUpdatedAt = ts;
    } else if (sourceRef.type === 'pool' && targetRef.type === 'pool') {
      const i = next.poolIds.indexOf(srcId);
      const j = next.poolIds.indexOf(tgtId);
      if (i !== -1 && j !== -1) {
        [next.poolIds[i], next.poolIds[j]] = [next.poolIds[j], next.poolIds[i]];
        next.poolUpdatedAt = ts;
      }
    }
  };

  swapLocations();

  if (!moveVeg) {
    // Trade veg fields back so veg stays pinned to the original time/location slot
    const srcVeg = {
      vegSpot: srcSlot.vegSpot,
      vegDishes: srcSlot.vegDishes,
      vegMapsQuery: srcSlot.vegMapsQuery
    };
    srcSlot.vegSpot = tgtSlot.vegSpot;
    srcSlot.vegDishes = tgtSlot.vegDishes;
    srcSlot.vegMapsQuery = tgtSlot.vegMapsQuery;

    tgtSlot.vegSpot = srcVeg.vegSpot;
    tgtSlot.vegDishes = srcVeg.vegDishes;
    tgtSlot.vegMapsQuery = srcVeg.vegMapsQuery;
  }

  srcSlot.updatedAt = ts;
  srcSlot.updatedBy = actor;
  tgtSlot.updatedAt = ts;
  tgtSlot.updatedBy = actor;

  next.updatedAt = ts;
  next.activityFeed = prependFeed(next.activityFeed, {
    id: `${ts}-${actor}-swap`,
    ts,
    actor,
    summary: `Swapped "${truncate(srcSlot.title, 34)}" ↔ "${truncate(tgtSlot.title, 34)}"${moveVeg ? ' (+ veg paired)' : ' (kept veg)'}`
  });

  return next;
}

export function toggleSlotDone(trip, slotId, options = {}) {
  const { actor = 'Karan', now = Date.now(), done } = options;
  const next = structuredClone(trip);
  const slot = next.slotsById[slotId];
  if (!slot) return next;
  const ts = typeof now === 'number' ? now : Date.parse(now) || Date.now();
  const nextDone = typeof done === 'boolean' ? done : !slot.done;
  slot.done = nextDone;
  slot.doneBy = nextDone ? actor : null;
  slot.updatedAt = ts;
  slot.updatedBy = actor;
  next.updatedAt = ts;
  next.activityFeed = prependFeed(next.activityFeed, {
    id: `${ts}-${actor}-done-${slotId}`,
    ts,
    actor,
    summary: `${nextDone ? 'Checked off' : 'Reopened'} "${truncate(slot.title, 42)}"`
  });
  return next;
}

export function setSlotFeedback(trip, slotId, feedback, options = {}) {
  const { actor = 'Karan', now = Date.now() } = options;
  const next = structuredClone(trip);
  const slot = next.slotsById[slotId];
  if (!slot) return next;
  const ts = typeof now === 'number' ? now : Date.parse(now) || Date.now();
  slot.feedback = slot.feedback === feedback ? null : feedback;
  slot.updatedAt = ts;
  slot.updatedBy = actor;
  next.updatedAt = ts;
  if (slot.feedback) {
    next.activityFeed = prependFeed(next.activityFeed, {
      id: `${ts}-${actor}-fb-${slotId}`,
      ts,
      actor,
      summary: `Tagged "${truncate(slot.title, 36)}" as ${slot.feedback.replace('_', ' ')}`
    });
  }
  return next;
}

export function updateSlotNotes(trip, slotId, notes, options = {}) {
  const { actor = 'Karan', now = Date.now() } = options;
  const next = structuredClone(trip);
  const slot = next.slotsById[slotId];
  if (!slot) return next;
  const ts = typeof now === 'number' ? now : Date.parse(now) || Date.now();
  slot.notes = String(notes || '');
  slot.updatedAt = ts;
  slot.updatedBy = actor;
  next.updatedAt = ts;
  return next;
}

export function addCustomSlot(trip, payload, options = {}) {
  const { actor = 'Karan', now = Date.now() } = options;
  const next = structuredClone(trip);
  const ts = typeof now === 'number' ? now : Date.parse(now) || Date.now();
  const id = payload.id || `custom-${ts}-${Math.random().toString(36).slice(2, 6)}`;
  const { spot, dishes } = payload.vegSpot
    ? { spot: payload.vegSpot, dishes: payload.vegDishes || '' }
    : parseVegString(payload.vegCombined || '');

  const slot = {
    id,
    title: payload.title?.trim() || 'Custom Activity',
    details: payload.details?.trim() || '',
    timeRange: payload.timeRange?.trim() || 'Flexible',
    recommendedWindow: payload.recommendedWindow || 'AM',
    priority: payload.priority || '2·HIGH',
    zone: payload.zone?.trim() || next.destination || 'Local',
    vegSpot: spot || 'Local Vegetarian Spot',
    vegDishes: dishes || '',
    notes: payload.notes?.trim() || '',
    sourceUrl: payload.sourceUrl || '',
    sourceLabel: payload.sourceLabel || '',
    cashAlert: extractCashAlert(`${payload.title || ''} ${payload.details || ''} ${payload.notes || ''}`),
    mapsQuery: payload.mapsQuery || `${payload.title || ''} ${payload.zone || next.destination || ''}`.trim(),
    vegMapsQuery: payload.vegMapsQuery || `${spot || ''} ${payload.zone || next.destination || ''}`.trim(),
    done: false,
    doneBy: null,
    feedback: null,
    updatedAt: ts,
    updatedBy: actor
  };

  next.slotsById[id] = slot;

  const targetDay = Number(payload.targetDay);
  const targetWindow = payload.targetWindow || 'AM';
  if (targetDay && next.daySchedule?.[targetDay]) {
    // Displace existing slot in that day/window to top of Swap-In Pool so nothing is ever lost!
    const oldSlotId = next.daySchedule[targetDay][targetWindow];
    if (oldSlotId && oldSlotId !== id) {
      next.poolIds = [oldSlotId, ...next.poolIds.filter((pid) => pid !== oldSlotId)];
      next.poolUpdatedAt = ts;
      if (next.slotsById[oldSlotId]) {
        next.slotsById[oldSlotId].updatedAt = ts;
        next.slotsById[oldSlotId].updatedBy = actor;
      }
    }
    next.daySchedule[targetDay][targetWindow] = id;
    next.daySlotUpdatedAt[`${targetDay}:${targetWindow}`] = ts;
  } else {
    next.poolIds = [id, ...next.poolIds];
    next.poolUpdatedAt = ts;
  }

  next.updatedAt = ts;
  next.activityFeed = prependFeed(next.activityFeed, {
    id: `${ts}-${actor}-add-${id}`,
    ts,
    actor,
    summary: `Added "${truncate(slot.title, 38)}" to ${targetDay ? `Day ${targetDay} ${targetWindow}` : 'Swap Pool'}`
  });

  return next;
}

export function upsertBooking(trip, bookingPatch, options = {}) {
  const { actor = 'Karan', now = Date.now() } = options;
  const next = structuredClone(trip);
  const ts = typeof now === 'number' ? now : Date.parse(now) || Date.now();
  const idx = next.bookings.findIndex((b) => b.id === bookingPatch.id);
  if (idx !== -1) {
    next.bookings[idx] = {
      ...next.bookings[idx],
      ...bookingPatch,
      updatedAt: ts,
      updatedBy: actor
    };
  } else {
    next.bookings.push({
      id: bookingPatch.id || `bk-${ts}`,
      category: 'hotel',
      status: 'Confirmed',
      ...bookingPatch,
      updatedAt: ts,
      updatedBy: actor
    });
  }
  // If Day 11 or Day 12-13 hotel name updated on Day card meta, reflect it nicely
  if (bookingPatch.id === 'bk-phi-phi' && bookingPatch.status === 'Confirmed' && next.daysMeta?.[11]) {
    next.daysMeta[11].hotelSummary = `${bookingPatch.service} (${bookingPatch.code || 'Confirmed'})`;
    next.daysMeta[11].updatedAt = ts;
  }
  if (bookingPatch.id === 'bk-mainland-end' && bookingPatch.status === 'Confirmed') {
    for (const d of [12, 13]) {
      if (next.daysMeta?.[d]) {
        next.daysMeta[d].hotelSummary = `${bookingPatch.service} (${bookingPatch.code || 'Confirmed'})`;
        next.daysMeta[d].updatedAt = ts;
      }
    }
  }
  next.updatedAt = ts;
  next.activityFeed = prependFeed(next.activityFeed, {
    id: `${ts}-${actor}-bk-${bookingPatch.id}`,
    ts,
    actor,
    summary: `Updated booking "${truncate(bookingPatch.service || bookingPatch.id, 38)}" → ${bookingPatch.status || 'Confirmed'}`
  });
  return next;
}

/**
 * Conflict-free LWW merge between an authoritative baseTrip and an incoming trip snapshot
 * from another phone (or local offline edits). Preserves concurrent changes to different
 * slots, different day positions, bookings, and activity feed!
 */
export function mergeTripState(baseTrip, incomingTrip) {
  if (!baseTrip) return structuredClone(incomingTrip);
  if (!incomingTrip) return structuredClone(baseTrip);

  const merged = structuredClone(baseTrip);

  // Scalar trip metadata: keep newer if incoming trip updatedAt is newer
  if ((incomingTrip.updatedAt || 0) > (merged.updatedAt || 0)) {
    merged.name = incomingTrip.name || merged.name;
    merged.destination = incomingTrip.destination || merged.destination;
    merged.updatedAt = incomingTrip.updatedAt;
  }

  // Merge slotsById per-slot using updatedAt
  merged.slotsById = merged.slotsById || {};
  for (const [id, incSlot] of Object.entries(incomingTrip.slotsById || {})) {
    const curSlot = merged.slotsById[id];
    if (!curSlot || (incSlot.updatedAt || 0) >= (curSlot.updatedAt || 0)) {
      merged.slotsById[id] = structuredClone(incSlot);
    }
  }

  // Merge dayMeta per day
  merged.daysMeta = merged.daysMeta || {};
  for (const [dayKey, incMeta] of Object.entries(incomingTrip.daysMeta || {})) {
    const curMeta = merged.daysMeta[dayKey];
    if (!curMeta || (incMeta.updatedAt || 0) > (curMeta.updatedAt || 0)) {
      merged.daysMeta[dayKey] = structuredClone(incMeta);
    }
  }

  // Merge daySchedule per (day:window) using daySlotUpdatedAt
  merged.daySchedule = merged.daySchedule || {};
  merged.daySlotUpdatedAt = merged.daySlotUpdatedAt || {};
  const incSlotTimes = incomingTrip.daySlotUpdatedAt || {};

  const allDays = new Set([
    ...Object.keys(merged.daySchedule),
    ...Object.keys(incomingTrip.daySchedule || {})
  ]);

  for (const d of allDays) {
    merged.daySchedule[d] = merged.daySchedule[d] || {};
    for (const w of WINDOWS) {
      const k = `${d}:${w}`;
      const curT = merged.daySlotUpdatedAt[k] || 0;
      const incT = incSlotTimes[k] || 0;
      const incSlotId = incomingTrip.daySchedule?.[d]?.[w];
      if (incSlotId && (!merged.daySchedule[d][w] || incT > curT)) {
        merged.daySchedule[d][w] = incSlotId;
        merged.daySlotUpdatedAt[k] = incT;
      }
    }
  }

  // Ensure invariant: no slot appears in two day positions simultaneously
  // If a slot was moved, keep the slot in the day/window with the highest daySlotUpdatedAt
  const bestPosForSlot = {};
  for (const [d, winMap] of Object.entries(merged.daySchedule)) {
    for (const w of WINDOWS) {
      const sid = winMap[w];
      if (!sid) continue;
      const t = merged.daySlotUpdatedAt[`${d}:${w}`] || 0;
      if (!bestPosForSlot[sid] || t >= bestPosForSlot[sid].t) {
        bestPosForSlot[sid] = { d, w, t };
      }
    }
  }

  const assignedSlotIds = new Set(Object.keys(bestPosForSlot));

  // Merge poolIds cleanly: take incoming pool order if newer, then reconcile so every slot is either scheduled OR in pool (never lost, never duplicated)
  const basePool = (incomingTrip.poolUpdatedAt || 0) > (merged.poolUpdatedAt || 0)
    ? [...(incomingTrip.poolIds || [])]
    : [...(merged.poolIds || [])];
  merged.poolUpdatedAt = Math.max(merged.poolUpdatedAt || 0, incomingTrip.poolUpdatedAt || 0);

  const poolSet = new Set();
  const cleanPool = [];
  for (const sid of basePool) {
    if (merged.slotsById[sid] && !assignedSlotIds.has(sid) && !poolSet.has(sid)) {
      poolSet.add(sid);
      cleanPool.push(sid);
    }
  }
  // Recover any unscheduled slot that fell out during concurrent swaps into pool
  for (const sid of Object.keys(merged.slotsById)) {
    if (!assignedSlotIds.has(sid) && !poolSet.has(sid)) {
      poolSet.add(sid);
      cleanPool.push(sid);
    }
  }
  merged.poolIds = cleanPool;

  // Merge bookings per booking.id
  const byBkId = new Map();
  for (const bk of merged.bookings || []) byBkId.set(bk.id, structuredClone(bk));
  for (const incBk of incomingTrip.bookings || []) {
    const curBk = byBkId.get(incBk.id);
    if (!curBk || (incBk.updatedAt || 0) >= (curBk.updatedAt || 0)) {
      byBkId.set(incBk.id, structuredClone(incBk));
    }
  }
  merged.bookings = Array.from(byBkId.values());

  // Merge deletedTodoIds & todos LWW per id
  const deletedTodoIds = new Set([
    ...(merged.deletedTodoIds || []),
    ...(incomingTrip.deletedTodoIds || [])
  ]);
  merged.deletedTodoIds = Array.from(deletedTodoIds);
  merged.todos = mergeByIdLww(merged.todos || [], incomingTrip.todos || [], deletedTodoIds);

  // Merge deletedPackingExtraIds & packingExtras LWW per id
  const deletedExtraIds = new Set([
    ...(merged.deletedPackingExtraIds || []),
    ...(incomingTrip.deletedPackingExtraIds || [])
  ]);
  merged.deletedPackingExtraIds = Array.from(deletedExtraIds);
  merged.packingExtras = mergeByIdLww(merged.packingExtras || [], incomingTrip.packingExtras || [], deletedExtraIds);

  // Preserve currencyRates & chefCards if incoming is newer or cur missing
  if (!merged.currencyRates && incomingTrip.currencyRates) {
    merged.currencyRates = structuredClone(incomingTrip.currencyRates);
  }
  if (!merged.chefCards && incomingTrip.chefCards) {
    merged.chefCards = structuredClone(incomingTrip.chefCards);
  }

  // Merge activityFeed (deduplicated, newest first, max 40)
  const feedMap = new Map();
  for (const item of [...(merged.activityFeed || []), ...(incomingTrip.activityFeed || [])]) {
    if (item && item.id) feedMap.set(item.id, item);
  }
  merged.activityFeed = Array.from(feedMap.values())
    .sort((a, b) => (b.ts || 0) - (a.ts || 0))
    .slice(0, 40);

  return merged;
}

function mergeByIdLww(curArr = [], incArr = [], deletedSet = new Set()) {
  const byId = new Map();
  for (const item of curArr || []) {
    if (item && item.id && !deletedSet.has(item.id)) {
      byId.set(item.id, structuredClone(item));
    }
  }
  for (const inc of incArr || []) {
    if (!inc || !inc.id || deletedSet.has(inc.id)) continue;
    const cur = byId.get(inc.id);
    if (!cur || (inc.updatedAt || 0) >= (cur.updatedAt || 0)) {
      byId.set(inc.id, structuredClone(inc));
    }
  }
  return Array.from(byId.values());
}

export function mergeWorkspaceState(serverState, clientState) {
  if (!serverState) return structuredClone(clientState);
  if (!clientState) return structuredClone(serverState);

  const next = structuredClone(serverState);
  next.trips = next.trips || {};
  next.schemaVersion = Math.max(Number(next.schemaVersion || 2), Number(clientState.schemaVersion || 2), 3);

  for (const [tripId, incTrip] of Object.entries(clientState.trips || {})) {
    next.trips[tripId] = mergeTripState(next.trips[tripId], incTrip);
  }

  // Merge shared corePackingList + tombstones across all trips
  const deletedCoreIds = new Set([
    ...(next.deletedCorePackingIds || []),
    ...(clientState.deletedCorePackingIds || [])
  ]);
  next.deletedCorePackingIds = Array.from(deletedCoreIds);
  next.corePackingList = mergeByIdLww(
    next.corePackingList || [],
    clientState.corePackingList || [],
    deletedCoreIds
  );

  // Merge connectorPermissions LWW per connector channel
  const defPerms = createDefaultConnectorPermissions(0);
  const srvPerms = next.connectorPermissions || defPerms;
  const cliPerms = clientState.connectorPermissions || defPerms;
  const mergedPerms = structuredClone(srvPerms);
  for (const key of ['gmail', 'gcalendar', 'gdrive', 'notion']) {
    const sCh = srvPerms[key] || defPerms[key];
    const cCh = cliPerms[key] || defPerms[key];
    mergedPerms[key] = (cCh.updatedAt || 0) >= (sCh.updatedAt || 0)
      ? structuredClone(cCh)
      : structuredClone(sCh);
  }
  if ((cliPerms.updatedAt || 0) >= (srvPerms.updatedAt || 0)) {
    mergedPerms.autoSyncOnOpen = Boolean(cliPerms.autoSyncOnOpen);
    mergedPerms.updatedAt = cliPerms.updatedAt || srvPerms.updatedAt || 0;
  }
  next.connectorPermissions = mergedPerms;

  // Merge connectedAppsFeed LWW
  const srvFeed = next.connectedAppsFeed || createDefaultConnectedFeed();
  const cliFeed = clientState.connectedAppsFeed;
  if (cliFeed) {
    next.connectedAppsFeed = {
      lastSyncAt: (cliFeed.updatedAt || 0) >= (srvFeed.updatedAt || 0) ? (cliFeed.lastSyncAt || srvFeed.lastSyncAt) : srvFeed.lastSyncAt,
      sourcesScanned: (cliFeed.updatedAt || 0) >= (srvFeed.updatedAt || 0) ? (cliFeed.sourcesScanned || srvFeed.sourcesScanned) : (srvFeed.sourcesScanned || []),
      conflicts: mergeByIdLww(srvFeed.conflicts || [], cliFeed.conflicts || []),
      items: mergeByIdLww(srvFeed.items || [], cliFeed.items || []),
      updatedAt: Math.max(srvFeed.updatedAt || 0, cliFeed.updatedAt || 0)
    };
  } else {
    next.connectedAppsFeed = srvFeed;
  }

  if (clientState.activeTripId && next.trips[clientState.activeTripId]) {
    // Only follow client activeTripId if explicit; caller manages activeTripId locally too
    next.activeTripId = clientState.activeTripId;
  }
  return next;
}

/**
 * Safely merges a PIN-locked (redacted) remote workspace snapshot into local state.
 * Preserves local unmasked PNRs/PINs/titles while adopting remote completions, feedback,
 * swaps, non-redacted edits, and new trips.
 */
export function mergeLockedRemoteState(localWorkspace, maskedRemote) {
  if (!localWorkspace) return structuredClone(maskedRemote);
  if (!maskedRemote) return structuredClone(localWorkspace);

  const next = structuredClone(localWorkspace);
  next.trips = next.trips || {};
  const hasMask = (v) => String(v || '').includes('••••');

  for (const [tripId, remTrip] of Object.entries(maskedRemote.trips || {})) {
    const locTrip = next.trips[tripId];
    if (!locTrip) {
      next.trips[tripId] = structuredClone(remTrip);
      continue;
    }

    const sanitizedRemote = structuredClone(remTrip);
    for (const [sid, rSlot] of Object.entries(sanitizedRemote.slotsById || {})) {
      const lSlot = locTrip.slotsById?.[sid];
      if (!lSlot) continue;
      if (hasMask(rSlot.title)) rSlot.title = lSlot.title;
      if (hasMask(rSlot.details)) rSlot.details = lSlot.details;
      if (hasMask(rSlot.cashAlert)) rSlot.cashAlert = lSlot.cashAlert;
      if (hasMask(rSlot.notes)) rSlot.notes = lSlot.notes;
    }
    for (const [dKey, rMeta] of Object.entries(sanitizedRemote.daysMeta || {})) {
      const lMeta = locTrip.daysMeta?.[dKey];
      if (lMeta && hasMask(rMeta.hotelSummary)) {
        rMeta.hotelSummary = lMeta.hotelSummary;
      }
    }
    sanitizedRemote.bookings = (sanitizedRemote.bookings || []).map((rBk) => {
      const lBk = (locTrip.bookings || []).find((b) => b.id === rBk.id);
      if (!lBk) return rBk;
      if (hasMask(rBk.code)) {
        return {
          ...rBk,
          code: lBk.code,
          details: hasMask(rBk.details) ? lBk.details : rBk.details
        };
      }
      return rBk;
    });
    sanitizedRemote.todos = (sanitizedRemote.todos || []).map((rTd) => {
      const lTd = (locTrip.todos || []).find((t) => t.id === rTd.id);
      if (!lTd) return rTd;
      return {
        ...rTd,
        text: hasMask(rTd.text) ? lTd.text : rTd.text,
        title: hasMask(rTd.title) ? lTd.title : rTd.title,
        note: hasMask(rTd.note) ? lTd.note : rTd.note
      };
    });
    sanitizedRemote.activityFeed = (sanitizedRemote.activityFeed || []).map((ev) => {
      const lEv = (locTrip.activityFeed || []).find((x) => x.id === ev.id);
      if (lEv && hasMask(ev.summary)) return { ...ev, summary: lEv.summary };
      return ev;
    });

    next.trips[tripId] = mergeTripState(locTrip, sanitizedRemote);
  }

  // Merge shared core packing & connector permissions from locked remote
  const deletedCoreIds = new Set([
    ...(next.deletedCorePackingIds || []),
    ...(maskedRemote.deletedCorePackingIds || [])
  ]);
  next.deletedCorePackingIds = Array.from(deletedCoreIds);
  next.corePackingList = mergeByIdLww(
    next.corePackingList || [],
    maskedRemote.corePackingList || [],
    deletedCoreIds
  );

  if (maskedRemote.connectorPermissions) {
    const defPerms = createDefaultConnectorPermissions(0);
    const lPerms = next.connectorPermissions || defPerms;
    const rPerms = maskedRemote.connectorPermissions;
    for (const key of ['gmail', 'gcalendar', 'gdrive', 'notion']) {
      if ((rPerms[key]?.updatedAt || 0) >= (lPerms[key]?.updatedAt || 0)) {
        lPerms[key] = structuredClone(rPerms[key]);
      }
    }
    next.connectorPermissions = lPerms;
  }

  return next;
}

/**
 * Deterministic Phase 1 Self-Improvement Engine:
 * Learns Travel DNA across all trips in the workspace + provides live actionable suggestions.
 */
export function computeTravelDna(tripsObj = {}, currentTripId = null) {
  const tripList = Object.values(tripsObj || {});
  let totalScheduled = 0;
  let totalDone = 0;
  let mustDone = 0;
  let mustTotal = 0;
  const windowStats = {
    AM: { total: 0, done: 0 },
    MID: { total: 0, done: 0 },
    PM: { total: 0, done: 0 }
  };
  const feedbackCounts = { loved: 0, too_hot: 0, tiring: 0, great_veg: 0 };
  const lovedZones = {};
  const lovedVegSpots = [];

  for (const trip of tripList) {
    for (const [dayNum, winMap] of Object.entries(trip.daySchedule || {})) {
      for (const w of WINDOWS) {
        const sid = winMap[w];
        const slot = trip.slotsById?.[sid];
        if (!slot) continue;
        totalScheduled++;
        windowStats[w].total++;
        if (slot.priority === '1·MUST') mustTotal++;
        if (slot.done) {
          totalDone++;
          windowStats[w].done++;
          if (slot.priority === '1·MUST') mustDone++;
        }
        if (slot.feedback && feedbackCounts[slot.feedback] !== undefined) {
          feedbackCounts[slot.feedback]++;
          if (slot.feedback === 'loved' && slot.zone) {
            lovedZones[slot.zone] = (lovedZones[slot.zone] || 0) + 1;
          }
          if (slot.feedback === 'great_veg' && slot.vegSpot) {
            lovedVegSpots.push(slot.vegSpot);
          }
        }
      }
    }
  }

  const activeTrip = currentTripId ? tripsObj[currentTripId] : tripList[0];
  const recommendations = [];

  if (activeTrip) {
    const actionBookings = (activeTrip.bookings || []).filter((b) => b.status === 'Action Needed');
    if (actionBookings.length > 0) {
      recommendations.push({
        severity: 'warn',
        title: `${actionBookings.length} Unbooked Stays Need Action`,
        detail: actionBookings.map((b) => `${b.service} (${b.dates})`).join(' · '),
        actionLabel: 'Review Bookings',
        targetTab: 'bookings'
      });
    }

    if (feedbackCounts.too_hot >= 2) {
      recommendations.push({
        severity: 'info',
        title: 'Heat Sensitivity Detected',
        detail: `You tagged ${feedbackCounts.too_hot} slots "Too Hot". Keep 12:00–15:30 strictly indoor AC/pool and shift outdoor hikes before 08:30.`,
        actionLabel: 'Ask Phone AI to Rebalance',
        presetId: 'rain_heat'
      });
    }

    if (feedbackCounts.tiring >= 2) {
      recommendations.push({
        severity: 'info',
        title: 'Energy Pacing Alert',
        detail: `${feedbackCounts.tiring} tiring activities logged. Consider swapping a 2·HIGH slot with Into The Forest Cafe or Mirror Lake chill paddle.`,
        actionLabel: 'Open Swap Pool',
        targetTab: 'board'
      });
    }

    // Recommend top unscheduled 1·MUST pool items
    const topPool = (activeTrip.poolIds || [])
      .map((id) => activeTrip.slotsById?.[id])
      .filter(Boolean)
      .filter((s) => s.priority === '1·MUST');
    if (topPool.length > 0) {
      recommendations.push({
        severity: 'tip',
        title: `${topPool.length} Must-Do Backup Activities Waiting in Pool`,
        detail: `Top priority ready to swap in: ${topPool.map((s) => s.title.split(':')[0]).join(' • ')}`,
        actionLabel: 'View Swap Pool',
        targetTab: 'board'
      });
    }
  }

  const amRate = windowStats.AM.total ? Math.round((windowStats.AM.done / windowStats.AM.total) * 100) : 0;
  const midRate = windowStats.MID.total ? Math.round((windowStats.MID.done / windowStats.MID.total) * 100) : 0;
  const pmRate = windowStats.PM.total ? Math.round((windowStats.PM.done / windowStats.PM.total) * 100) : 0;

  const rules = [
    'Daily Structure: 3-block cadence (Half 1 Sunrise/AM -> Mandatory Midday Indoor AC/Nap Heat Break -> Half 2 Sunset/Night).',
    'Geography Rule: Zero-backtrack contiguous geographic loops per day; pair every activity with a nearby vegetarian/Jay dish.',
    'Dining Constraint: Strict Vegetarian / Thai Jay (NO fish sauce / nam pla, NO oyster sauce, NO shrimp paste / kapi).',
    feedbackCounts.too_hot > 0
      ? `Heat Adaptation: ${feedbackCounts.too_hot} heat flags logged — enforce indoor/shade strictly between 12:00 and 15:30.`
      : 'Heat Adaptation: Pre-emptively shield 12:00–15:30 in AC cafes, hotel naps, or shaded lagoons.',
    feedbackCounts.tiring > 0
      ? `Energy Rule: ${feedbackCounts.tiring} tiring flags — alternate high-exertion dawn hikes/dives with low-impact recovery evenings.`
      : 'Priority System: Tag slots 1·MUST vs 2·HIGH + supply a descending-priority 10+ item Swap-In Pool.',
    lovedVegSpots.length > 0
      ? `Verified Veg Favorites: ${Array.from(new Set(lovedVegSpots)).join(', ')}.`
      : 'Veg Pairing Rule: Every slot carries a location-paired restaurant + specific must-order veg/vegan dishes.'
  ];

  return {
    tripCount: tripList.length,
    totalScheduled,
    totalDone,
    completionPct: totalScheduled ? Math.round((totalDone / totalScheduled) * 100) : 0,
    mustDone,
    mustTotal,
    windowRates: { AM: amRate, MID: midRate, PM: pmRate },
    feedbackCounts,
    topZones: Object.entries(lovedZones).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([z]) => z),
    lovedVegSpots: Array.from(new Set(lovedVegSpots)),
    recommendations,
    rules
  };
}

/**
 * Compiles crisp, context-rich copy/share prompts tailored for the user's native Phone AI
 * (ChatGPT / Gemini / Claude / Perplexity) with a structured JSON output footer for 1-tap paste-back.
 */
export function buildPhoneAiPrompt(trip, travelDna, presetId, ctx = {}) {
  const dayNum = Number(ctx.dayNum || 1);
  const dayMeta = trip?.daysMeta?.[dayNum] || {};
  const winMap = trip?.daySchedule?.[dayNum] || {};
  const daySlots = WINDOWS.map((w) => {
    const s = trip?.slotsById?.[winMap[w]];
    return s ? `- ${WINDOW_META[w].short} (${s.timeRange}) [${s.priority}]: ${s.title} | Zone: ${s.zone} | Veg: ${s.vegSpot} — ${s.vegDishes}${s.done ? ' [DONE]' : ''}` : null;
  }).filter(Boolean).join('\n');

  const topPool = (trip?.poolIds || [])
    .slice(0, 8)
    .map((id) => trip.slotsById?.[id])
    .filter(Boolean)
    .map((s) => `• [${s.id}] (${s.priority}, ${s.recommendedWindow}) ${s.title} | Veg: ${s.vegSpot}`)
    .join('\n');

  const unbooked = (trip?.bookings || [])
    .filter((b) => b.status === 'Action Needed')
    .map((b) => `- ${b.service} (${b.dates}): ${b.notes}`)
    .join('\n');

  const dnaBlock = (travelDna?.rules || []).map((r) => `- ${r}`).join('\n');

  const jsonPatchInstruction = `\nAt the very end of your reply, output ONE fenced \`\`\`json block so I can paste it straight back into my Travel OS app:\n\`\`\`json\n{\n  "type": "travel_os_patch",\n  "dayNum": ${dayNum},\n  "updates": [\n    { "window": "AM|MID|PM", "title": "...", "details": "...", "timeRange": "...", "zone": "...", "vegSpot": "...", "vegDishes": "...", "priority": "1·MUST|2·HIGH" }\n  ],\n  "swaps": [{ "dayNum": ${dayNum}, "window": "PM", "poolSlotId": "optional-existing-pool-id" }]\n}\n\`\`\``;

  if (presetId === 'rain_heat') {
    return `Act as my fast, practical local travel concierge in ${trip.destination}.\n\nCONTEXT — Day ${dayNum} (${dayMeta.dateLabel || ''})\nStay: ${dayMeta.hotelSummary || 'Base hotel'}\nTravelers: ${(trip.travelers || []).join(' & ')}\nDietary Rule: ${trip.dietaryMode || 'Strict Vegetarian / Thai Jay (no fish/oyster sauce)'}\n\nCURRENT DAY SCHEDULE:\n${daySlots}\n\nAVAILABLE SWAP-IN BACKUP POOL:\n${topPool}\n\nSITUATION: It is raining OR too hot outdoors right now (${ctx.note || 'bad weather / heat spike'}). Re-sequence Day ${dayNum} right now using indoor/covered/shaded alternatives + nearby vegetarian dishes without backtracking.${jsonPatchInstruction}`;
  }

  if (presetId === 'low_energy') {
    return `We slept late / energy is low on Day ${dayNum} (${dayMeta.dateLabel || ''}) in ${trip.destination}.\nBase stay: ${dayMeta.hotelSummary || 'Hotel'}\n\nCURRENT SCHEDULE:\n${daySlots}\n\nBACKUP POOL:\n${topPool}\n\nTASK: Give me a relaxed, zero-stress recovery version of today starting around ${ctx.startTime || '11:00 AM'}. Keep the best highlight if low-effort, protect midday AC recovery, and pair nearby cozy vegetarian cafes/restaurants.${jsonPatchInstruction}`;
  }

  if (presetId === 'veg_finder') {
    return `We need great vegetarian / vegan food right now near Day ${dayNum} in ${trip.destination}.\nCurrent Area / Day Loop: ${dayMeta.routeLoop || trip.destination}\nPlanned Spot Today:\n${daySlots}\n\nDIETARY RULE: Strict vegetarian / Thai "Jay" (NO fish sauce / nam pla, NO oyster sauce, NO shrimp paste / kapi, NO meat/seafood broth).\n\nTASK: Recommend the 3 best open vegetarian-friendly spots within 10 mins of our current zone right now, exact dish names + Thai order phrasing, and if one is better than today's paired restaurant, include a \`travel_os_patch\` JSON update at the end.${jsonPatchInstruction}`;
  }

  if (presetId === 'unbooked_stays') {
    return `Help me pick and lock in our remaining unbooked stays for ${trip.name} (${trip.destination}):\n\nOPEN BOOKINGS NEEDED:\n${unbooked || 'Check remaining stays'}\n\nCONTEXT:\n- Travelers: ${(trip.travelers || []).join(' & ')} (note who stays solo on those dates from Day 9 onward)\n- Logistics constraint: Easy pier/ferry access on Dec 21–22 (06:00 AM Sunrise Maya Bay boat) and easy KBV airport exit on Dec 24 morning (12:00 PM flight).\n- Vibe & Budget: Social/clean solo hostel on Phi Phi (~600–2,200 THB) and comfortable walkable Ao Nang base (~1,200–2,500 THB/night) close to good veg cafes.\n\nTASK: Give top 2 specific hotel/hostel picks per stay with pros/cons + booking link strategy. Also provide a template \`\`\`json block (type: "travel_os_patch", "bookingUpdates": [{"id": "...", "service": "...", "code": "PASTE_PNR", "status": "Confirmed"}]) for when I book.`;
  }

  if (presetId === 'new_trip') {
    const dest = ctx.newDestination || 'Bali / Japan / Vietnam (ask me if unspecified or propose a 7-day sample)';
    const days = Number(ctx.newDays || 7);
    return `Build a complete ${days}-day itinerary for "${dest}" tailored to our learned Travel DNA:\n\nOUR TRAVEL DNA:\n${dnaBlock}\n\nOUTPUT FORMAT: Briefly explain the zero-backtrack geographic loop, then output ONE valid JSON block matching our Travel OS schema so I can 1-tap import it as a brand-new trip:\n\`\`\`json\n{\n  "type": "travel_os_trip",\n  "name": "${dest} ${days}-Day Trip",\n  "destination": "${dest}",\n  "flag": "✈️",\n  "startDate": "2027-03-10",\n  "timezone": "Asia/Tokyo",\n  "currency": "JPY",\n  "travelers": ["Karan", "Radhika"],\n  "dietaryMode": "Strict Vegetarian / Vegan",\n  "days": [\n    {\n      "day": 1,\n      "dateLabel": "Day 1",\n      "hotelSummary": "Recommended Area / Stay",\n      "routeLoop": "Zone A -> Zone B",\n      "slots": {\n        "AM": { "timeRange": "07:30–11:45", "priority": "1·MUST", "title": "...", "details": "...", "zone": "...", "vegSpot": "...", "vegDishes": "..." },\n        "MID": { "timeRange": "12:00–15:30", "priority": "2·HIGH", "title": "Midday Heat/Rest Break: ...", "details": "...", "zone": "...", "vegSpot": "...", "vegDishes": "..." },\n        "PM": { "timeRange": "16:00–21:30", "priority": "1·MUST", "title": "...", "details": "...", "zone": "...", "vegSpot": "...", "vegDishes": "..." }\n      }\n    }\n  ],\n  "pool": [\n    { "priority": "1·MUST", "recommendedWindow": "AM", "title": "Backup 1...", "details": "...", "zone": "...", "vegSpot": "...", "vegDishes": "..." }\n  ]\n}\n\`\`\``;
  }

  // dna_retro (default)
  return `Review our live trip performance and evolve our Travel DNA rules for future trips.\n\nLIVE STATS (${trip.name}):\n- Completion: ${travelDna?.totalDone || 0}/${travelDna?.totalScheduled || 0} slots (${travelDna?.completionPct || 0}%)\n- Window Hit Rates: AM ${travelDna?.windowRates?.AM || 0}% | Midday AC ${travelDna?.windowRates?.MID || 0}% | PM ${travelDna?.windowRates?.PM || 0}%\n- Vibe Tags: Loved (${travelDna?.feedbackCounts?.loved || 0}), Too Hot (${travelDna?.feedbackCounts?.too_hot || 0}), Tiring (${travelDna?.feedbackCounts?.tiring || 0}), Great Veg (${travelDna?.feedbackCounts?.great_veg || 0})\n- Favorite Veg Spots: ${(travelDna?.lovedVegSpots || []).join(', ') || 'None tagged yet'}\n\nCURRENT TRAVEL DNA RULES:\n${dnaBlock}\n\nTASK: Identify 3 blindspots in our pacing/time-windows/veg pairings and rewrite an upgraded Travel DNA rulebook we should apply to our next trip.`;
}

/**
 * Parses an AI reply containing a JSON block (or raw JSON) into a validated import operation.
 */
export function parseAiImportPayload(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Paste JSON or an AI reply containing a ```json block first.');
  }
  const fenceMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenceMatch ? fenceMatch[1] : rawText).trim();
  let data;
  try {
    data = JSON.parse(candidate);
  } catch (err) {
    throw new Error('Could not parse valid JSON. Make sure your AI reply includes the ```json ... ``` block.');
  }

  if (data.type === 'travel_os_trip' || Array.isArray(data.days)) {
    const tripObj = hydrateTripFromCompactSchema(data);
    return { kind: 'new_trip', trip: tripObj, summary: `New Trip "${tripObj.name}" (${Object.keys(tripObj.daySchedule).length} days)` };
  }

  if (data.type === 'travel_os_patch' || data.updates || data.swaps || data.bookingUpdates) {
    return {
      kind: 'patch',
      dayNum: Number(data.dayNum || 1),
      updates: Array.isArray(data.updates) ? data.updates : [],
      swaps: Array.isArray(data.swaps) ? data.swaps : [],
      bookingUpdates: Array.isArray(data.bookingUpdates) ? data.bookingUpdates : [],
      summary: `Patch for Day ${data.dayNum || '?'}: ${(data.updates || []).length} updates, ${(data.swaps || []).length} swaps, ${(data.bookingUpdates || []).length} bookings`
    };
  }

  if (data.schemaVersion && data.trips) {
    return { kind: 'workspace_backup', workspace: data, summary: `Full workspace backup (${Object.keys(data.trips).length} trips)` };
  }

  throw new Error('Unrecognized Travel OS JSON format. Expected type "travel_os_patch" or "travel_os_trip".');
}

export function applyAiPatchToTrip(trip, patch, options = {}) {
  const { actor = 'Karan', now = Date.now() } = options;
  let next = structuredClone(trip);
  const ts = typeof now === 'number' ? now : Date.parse(now) || Date.now();

  for (const sw of patch.swaps || []) {
    const d = Number(sw.dayNum || patch.dayNum || 1);
    const w = normalizeSlotWindow(sw.window || 'PM');
    if (sw.poolSlotId && next.slotsById[sw.poolSlotId]) {
      next = swapTripSlots(next, { type: 'day', day: d, window: w }, { type: 'pool', slotId: sw.poolSlotId }, { moveVeg: true, actor, now: ts });
    }
  }

  for (const upd of patch.updates || []) {
    const d = Number(upd.dayNum || patch.dayNum || 1);
    const w = normalizeSlotWindow(upd.window || 'AM');
    const existingId = next.daySchedule?.[d]?.[w];
    if (existingId && next.slotsById[existingId] && upd.replaceInPlace !== false) {
      // Preserve displaced activity in Pool if title significantly changed
      const cur = next.slotsById[existingId];
      if (upd.title && upd.title !== cur.title) {
        next = addCustomSlot(next, {
          title: upd.title,
          details: upd.details || '',
          timeRange: upd.timeRange || cur.timeRange,
          recommendedWindow: w,
          priority: upd.priority || cur.priority,
          zone: upd.zone || cur.zone,
          vegSpot: upd.vegSpot || cur.vegSpot,
          vegDishes: upd.vegDishes || cur.vegDishes,
          targetDay: d,
          targetWindow: w
        }, { actor, now: ts });
      }
    } else {
      next = addCustomSlot(next, { ...upd, targetDay: d, targetWindow: w, recommendedWindow: w }, { actor, now: ts });
    }
  }

  for (const bk of patch.bookingUpdates || []) {
    next = upsertBooking(next, bk, { actor, now: ts });
  }

  return next;
}

export function hydrateTripFromCompactSchema(raw) {
  const now = Date.now();
  const slug = String(raw.name || raw.destination || 'trip')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 32);
  const id = raw.id || `${slug}-${now.toString(36).slice(-4)}`;
  const days = Array.isArray(raw.days) ? raw.days : [];
  const slotsById = {};
  const daySchedule = {};
  const daySlotUpdatedAt = {};
  const daysMeta = {};

  days.forEach((dObj, idx) => {
    const dayNum = Number(dObj.day || idx + 1);
    daysMeta[dayNum] = {
      day: dayNum,
      dateLabel: dObj.dateLabel || `Day ${dayNum}`,
      hotelSummary: dObj.hotelSummary || 'Base Stay',
      routeLoop: dObj.routeLoop || raw.destination || '',
      phase: dObj.phase || (dayNum <= Math.ceil(days.length / 2) ? 'Part 1' : 'Part 2'),
      soloMode: Boolean(dObj.soloMode),
      updatedAt: now
    };
    daySchedule[dayNum] = {};
    for (const w of WINDOWS) {
      const sData = dObj.slots?.[w] || {};
      const sid = `${id}-d${dayNum}-${w.toLowerCase()}`;
      slotsById[sid] = {
        id: sid,
        title: sData.title || `${WINDOW_META[w].short} Activity`,
        details: sData.details || '',
        timeRange: sData.timeRange || (w === 'AM' ? '07:30–11:45' : w === 'MID' ? '12:00–15:30' : '16:00–21:30'),
        recommendedWindow: w,
        priority: sData.priority || (w === 'MID' ? '2·HIGH' : '1·MUST'),
        zone: sData.zone || raw.destination || '',
        vegSpot: sData.vegSpot || 'Local Vegetarian Kitchen',
        vegDishes: sData.vegDishes || '',
        notes: sData.notes || '',
        sourceUrl: sData.sourceUrl || '',
        sourceLabel: sData.sourceLabel || '',
        cashAlert: extractCashAlert(`${sData.title || ''} ${sData.details || ''}`),
        mapsQuery: `${sData.title || ''} ${sData.zone || raw.destination || ''}`.trim(),
        vegMapsQuery: `${sData.vegSpot || ''} ${sData.zone || raw.destination || ''}`.trim(),
        done: false,
        doneBy: null,
        feedback: null,
        updatedAt: now,
        updatedBy: 'Travel OS'
      };
      daySchedule[dayNum][w] = sid;
      daySlotUpdatedAt[`${dayNum}:${w}`] = now;
    }
  });

  const poolIds = [];
  (raw.pool || []).forEach((p, idx) => {
    const sid = `${id}-pool-${idx + 1}`;
    slotsById[sid] = {
      id: sid,
      title: p.title || `Backup Activity ${idx + 1}`,
      details: p.details || '',
      timeRange: p.timeRange || 'Flexible',
      recommendedWindow: normalizeSlotWindow(p.recommendedWindow || 'AM'),
      priority: p.priority || '2·HIGH',
      zone: p.zone || raw.destination || '',
      vegSpot: p.vegSpot || 'Local Vegetarian Spot',
      vegDishes: p.vegDishes || '',
      notes: p.notes || '',
      sourceUrl: p.sourceUrl || '',
      sourceLabel: p.sourceLabel || '',
      cashAlert: extractCashAlert(`${p.title || ''} ${p.details || ''}`),
      mapsQuery: `${p.title || ''} ${p.zone || raw.destination || ''}`.trim(),
      vegMapsQuery: `${p.vegSpot || ''} ${p.zone || raw.destination || ''}`.trim(),
      done: false,
      doneBy: null,
      feedback: null,
      updatedAt: now,
      updatedBy: 'Travel OS'
    };
    poolIds.push(sid);
  });

  return {
    id,
    name: raw.name || `${raw.destination || 'Custom'} Trip`,
    destination: raw.destination || 'Custom Destination',
    flag: raw.flag || '🌍',
    startDate: raw.startDate || new Date().toISOString().slice(0, 10),
    endDate: raw.endDate || new Date(Date.now() + Math.max(days.length - 1, 0) * 86400000).toISOString().slice(0, 10),
    timezone: raw.timezone || 'UTC',
    currency: raw.currency || 'USD',
    travelers: Array.isArray(raw.travelers) && raw.travelers.length ? raw.travelers : ['Karan', 'Radhika'],
    dietaryMode: raw.dietaryMode || 'Strict Vegetarian / Vegan',
    updatedAt: now,
    daysMeta,
    daySchedule,
    daySlotUpdatedAt,
    poolIds,
    poolUpdatedAt: now,
    slotsById,
    bookings: Array.isArray(raw.bookings) ? raw.bookings : [],
    vegZones: Array.isArray(raw.vegZones) ? raw.vegZones : [],
    scubaCenters: Array.isArray(raw.scubaCenters) ? raw.scubaCenters : [],
    chefCards: Array.isArray(raw.chefCards) ? raw.chefCards : [],
    activityFeed: [
      { id: `${now}-create`, ts: now, actor: 'Travel OS', summary: `Created trip "${raw.name || raw.destination}"` }
    ]
  };
}

export function exportTripToCsv(trip) {
  const esc = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = [
    ['Type', 'Day', 'Date', 'Window', 'Time', 'Priority', 'Done', 'DoneBy', 'Feedback', 'Title', 'Details', 'Zone', 'PairedVegSpot', 'PairedVegDishes', 'Notes', 'SourceURL']
  ];

  const dayNums = Object.keys(trip.daySchedule || {}).map(Number).sort((a, b) => a - b);
  for (const d of dayNums) {
    const meta = trip.daysMeta?.[d] || {};
    for (const w of WINDOWS) {
      const s = trip.slotsById?.[trip.daySchedule[d][w]];
      if (!s) continue;
      rows.push([
        'Scheduled', `Day ${d}`, meta.dateLabel || '', WINDOW_META[w].label, s.timeRange,
        s.priority, s.done ? 'TRUE' : 'FALSE', s.doneBy || '', s.feedback || '',
        s.title, s.details, s.zone, s.vegSpot, s.vegDishes, s.notes, s.sourceUrl || ''
      ]);
    }
  }
  for (const pid of trip.poolIds || []) {
    const s = trip.slotsById?.[pid];
    if (!s) continue;
    rows.push([
      'SwapPool', '-', '-', WINDOW_META[normalizeSlotWindow(s.recommendedWindow)].label, s.timeRange,
      s.priority, s.done ? 'TRUE' : 'FALSE', s.doneBy || '', s.feedback || '',
      s.title, s.details, s.zone, s.vegSpot, s.vegDishes, s.notes, s.sourceUrl || ''
    ]);
  }
  return rows.map((r) => r.map(esc).join(',')).join('\n');
}

function redactSensitiveText(str = '') {
  return String(str)
    .replace(/\b(RYYDIG|EK70L0|HMRWQ8MQFM|AH77038535822918|AH71053535795582|AH73086536926428|AH71127536924786|0194685403|9104925938372_0|84463284|27252124|45536592|46908552|87021481|63414516|27716207)\b/gi, '••••')
    .replace(/(PNR\s*:?\s*[A-Z0-9_]+|PIN\s*:?\s*\d+|Booking\s*#?\s*:?\s*\d+|IHG\s*#\d+|MMT\s*:?\s*[A-Z0-9]+|Opodo\s*:?\s*\d+|#\d{6,}|\+\d[\d\s-]{6,})/gi, '••••');
}

export function maskWorkspaceForPin(workspace, providedPin) {
  if (!workspace.passcode || String(providedPin || '') === String(workspace.passcode)) {
    return { locked: false, workspace };
  }
  const cloned = structuredClone(workspace);
  for (const trip of Object.values(cloned.trips || {})) {
    for (const bk of trip.bookings || []) {
      if (bk.status === 'Confirmed' || bk.status === 'Action Needed') {
        bk.code = '•••• (Unlock with Trip PIN)';
        bk.details = redactSensitiveText(bk.details || '');
      }
    }
    for (const meta of Object.values(trip.daysMeta || {})) {
      if (meta.hotelSummary) meta.hotelSummary = redactSensitiveText(meta.hotelSummary);
    }
    for (const slot of Object.values(trip.slotsById || {})) {
      if (slot.title) slot.title = redactSensitiveText(slot.title);
      if (slot.details) slot.details = redactSensitiveText(slot.details);
      if (slot.cashAlert) slot.cashAlert = redactSensitiveText(slot.cashAlert);
      if (slot.notes) slot.notes = redactSensitiveText(slot.notes);
    }
    for (const td of trip.todos || []) {
      if (td.text) td.text = redactSensitiveText(td.text);
      if (td.title) td.title = redactSensitiveText(td.title);
      if (td.note) td.note = redactSensitiveText(td.note);
    }
    for (const ev of trip.activityFeed || []) {
      if (ev.summary) ev.summary = redactSensitiveText(ev.summary);
    }
  }
  if (cloned.connectedAppsFeed) {
    for (const item of cloned.connectedAppsFeed.items || []) {
      if (item.title) item.title = redactSensitiveText(item.title);
      if (item.detail) item.detail = redactSensitiveText(item.detail);
    }
    for (const cf of cloned.connectedAppsFeed.conflicts || []) {
      if (cf.title) cf.title = redactSensitiveText(cf.title);
      if (cf.detail) cf.detail = redactSensitiveText(cf.detail);
    }
  }
  // Never expose raw passcode in unauthenticated GET!
  cloned.passcode = undefined;
  return { locked: true, workspace: cloned };
}

function prependFeed(feed = [], entry) {
  return [entry, ...(feed || []).filter((f) => f.id !== entry.id)].slice(0, 40);
}

function truncate(str = '', max = 40) {
  return str.length > max ? `${str.slice(0, max - 1)}…` : str;
}

// ============================================================
// v2 Features: Shared Core Packing, Todos, Inline Edit,
// 1-Click Smart AI Suggestions, Email Parser & ICS Export
// ============================================================

export function toggleCorePackingItem(workspace, itemId, user = 'karan', ts = Date.now()) {
  const next = structuredClone(workspace);
  next.corePackingList = Array.isArray(next.corePackingList) ? next.corePackingList : structuredClone(DEFAULT_CORE_PACKING);
  const item = next.corePackingList.find((x) => x.id === itemId);
  if (!item) return workspace;
  item.packed = !item.packed;
  item.updatedAt = ts;
  item.updatedBy = user;
  return next;
}

export function addCorePackingItem(workspace, { text, category = 'Custom' }, user = 'karan', ts = Date.now()) {
  const cleanText = String(text || '').trim();
  if (!cleanText) return workspace;
  const next = structuredClone(workspace);
  next.corePackingList = Array.isArray(next.corePackingList) ? next.corePackingList : structuredClone(DEFAULT_CORE_PACKING);
  const id = `cp-custom-${ts}-${Math.random().toString(36).slice(2, 6)}`;
  next.corePackingList.push({
    id,
    category: String(category || 'Custom').trim() || 'Custom',
    text: cleanText,
    packed: false,
    shared: true,
    updatedAt: ts,
    updatedBy: user
  });
  return next;
}

export function deleteCorePackingItem(workspace, itemId) {
  const next = structuredClone(workspace);
  const list = Array.isArray(next.corePackingList) ? next.corePackingList : [];
  if (!list.some((x) => x.id === itemId)) return workspace;
  next.corePackingList = list.filter((x) => x.id !== itemId);
  next.deletedCorePackingIds = Array.from(new Set([...(next.deletedCorePackingIds || []), itemId]));
  return next;
}

export function resetCorePackingTicks(workspace, user = 'karan', ts = Date.now()) {
  const next = structuredClone(workspace);
  next.corePackingList = (next.corePackingList || []).map((item) => ({
    ...item,
    packed: false,
    updatedAt: ts,
    updatedBy: user
  }));
  return next;
}

/** Seeded extras use { done, doneBy }; UI/engine use { packed }. Treat either flag as packed. */
export function isExtraPacked(item) {
  if (!item) return false;
  if (typeof item.packed === 'boolean') return item.packed;
  return Boolean(item.done);
}

export function normalizePackingExtras(list) {
  return (Array.isArray(list) ? list : []).map((item) => {
    const packed = isExtraPacked(item);
    return { ...item, packed, done: packed, doneBy: packed ? (item.doneBy || item.updatedBy || null) : null };
  });
}

export function toggleTripExtraPacking(trip, itemId, user = 'karan', ts = Date.now()) {
  const next = structuredClone(trip);
  next.packingExtras = Array.isArray(next.packingExtras) ? next.packingExtras : [];
  const item = next.packingExtras.find((x) => x.id === itemId);
  if (!item) return trip;
  const nowPacked = !isExtraPacked(item);
  item.packed = nowPacked;
  item.done = nowPacked;
  item.doneBy = nowPacked ? user : null;
  item.updatedAt = ts;
  item.updatedBy = user;
  return next;
}

export function addTripExtraPacking(trip, { text, note = '' }, user = 'karan', ts = Date.now()) {
  const cleanText = String(text || '').trim();
  if (!cleanText) return trip;
  const next = structuredClone(trip);
  next.packingExtras = Array.isArray(next.packingExtras) ? next.packingExtras : [];
  const id = `${trip.id || 'trip'}-pk-${ts}-${Math.random().toString(36).slice(2, 5)}`;
  next.packingExtras.push({
    id,
    text: cleanText,
    note: String(note || '').trim(),
    packed: false,
    done: false,
    doneBy: null,
    updatedAt: ts,
    updatedBy: user
  });
  return next;
}

export function toggleTripTodo(trip, todoId, actor = 'Karan', ts = Date.now()) {
  const next = structuredClone(trip);
  next.todos = Array.isArray(next.todos) ? next.todos : [];
  const todo = next.todos.find((x) => x.id === todoId);
  if (!todo) return trip;
  todo.done = !todo.done;
  todo.doneBy = todo.done ? actor : null;
  todo.updatedAt = ts;
  todo.updatedBy = actor;
  const label = todo.text || todo.title || '';
  next.activityFeed = prependFeed(next.activityFeed, {
    id: `ev-td-${todoId}-${ts}`,
    actor,
    ts,
    summary: `${todo.done ? 'Done' : 'Reopened'} task: ${truncate(label, 38)}`
  });
  return next;
}

export function addTripTodo(trip, { text, title, tag, priority = 'normal', due = '', owner, note = '', category = 'logistics' }, actor = 'Karan', ts = Date.now()) {
  const cleanText = String(text || title || '').trim();
  if (!cleanText) return trip;
  const next = structuredClone(trip);
  next.todos = Array.isArray(next.todos) ? next.todos : [];
  const id = `${trip.id || 'trip'}-td-${ts}-${Math.random().toString(36).slice(2, 5)}`;
  const resolvedTag = tag || (priority === 'high' ? 'Urgent' : 'Prep');
  next.todos.unshift({
    id,
    text: cleanText,
    title: cleanText,
    tag: resolvedTag,
    priority: priority || (resolvedTag === 'Urgent' ? 'high' : 'normal'),
    owner: owner || actor,
    due: String(due || '').trim(),
    note: String(note || '').trim(),
    category: category || 'logistics',
    done: false,
    doneBy: null,
    updatedAt: ts,
    updatedBy: actor
  });
  next.activityFeed = prependFeed(next.activityFeed, {
    id: `ev-td-add-${ts}`,
    actor,
    ts,
    summary: `Added task: ${truncate(cleanText, 38)}`
  });
  return next;
}

export function deleteTripTodo(trip, todoId) {
  const next = structuredClone(trip);
  const todos = Array.isArray(next.todos) ? next.todos : [];
  if (!todos.some((t) => t.id === todoId)) return trip;
  next.todos = todos.filter((t) => t.id !== todoId);
  next.deletedTodoIds = Array.from(new Set([...(next.deletedTodoIds || []), todoId]));
  return next;
}

export function updateSlotInline(trip, slotId, updates = {}, actor = 'Karan', ts = Date.now()) {
  const next = structuredClone(trip);
  const slot = next.slotsById?.[slotId];
  if (!slot) return trip;

  const normalized = { ...updates };
  if (normalized.area !== undefined && normalized.zone === undefined) {
    normalized.zone = normalized.area;
  }
  if (normalized.vegTag !== undefined && normalized.vegSpot === undefined) {
    normalized.vegSpot = normalized.vegTag;
  }

  const allowed = [
    'title',
    'zone',
    'details',
    'vegSpot',
    'vegDishes',
    'cashAlert',
    'timeRange',
    'notes',
    'priority',
    'recommendedWindow'
  ];
  for (const field of allowed) {
    if (normalized[field] !== undefined) {
      slot[field] = String(normalized[field]).trim();
    }
  }
  if (normalized.title !== undefined || normalized.zone !== undefined) {
    slot.mapsQuery = `${slot.title} ${slot.zone || ''}`.trim();
  }
  if (normalized.vegSpot !== undefined) {
    slot.vegMapsQuery = `${slot.vegSpot} ${slot.zone || ''}`.trim();
  }
  slot.updatedAt = ts;
  slot.updatedBy = actor;

  let loc = 'Pool';
  for (const [d, row] of Object.entries(next.daySchedule || {})) {
    for (const w of ['AM', 'MID', 'PM']) {
      if (row?.[w] === slotId) loc = `Day ${d} ${w}`;
    }
  }
  next.activityFeed = prependFeed(next.activityFeed, {
    id: `ev-edit-${slotId}-${ts}`,
    actor,
    ts,
    summary: `Edited ${loc}: ${truncate(slot.title, 34)}`
  });
  return next;
}

const DESTINATION_CURATED_SUGGESTIONS = {
  'krabi-2026': {
    AM: [
      {
        id: 'sug-kr-am-emerald',
        title: 'Thung Teao Emerald Pool & Warm Mineral Springs',
        zone: 'Khlong Thom (Inland Forest)',
        recommendedWindow: 'AM',
        timeRange: '08:00–11:30',
        vegSpot: 'Ruen Mai / Jungle Café Veg Stop',
        vegDishes: 'Pineapple Fried Rice (No Shrimp Paste) & Mango Smoothies',
        cashAlert: '฿400 national park entry',
        details: 'Shaded morning rainforest boardwalk & crystal azure mineral pools before midday heat.'
      },
      {
        id: 'sug-kr-am-kayak',
        title: 'Ao Thalane Calm Mangrove Mirror Lagoon Kayaking',
        zone: 'Ao Thalane Bay',
        recommendedWindow: 'AM',
        timeRange: '08:30–11:30',
        vegSpot: "Govinda's Pure Veg Ao Nang",
        vegDishes: 'Paneer Tikka Masala, Dal Tadka & Garlic Naan',
        cashAlert: '฿900/person paddle guide',
        details: 'Flat, shaded limestone canyon water with zero ocean chop and dramatic cliff scenery.'
      },
      {
        id: 'sug-kr-am-dragon',
        title: 'Tubkaek Coastal Promenade & Light Lower Forest Walk',
        zone: 'Tubkaek Beach',
        recommendedWindow: 'AM',
        timeRange: '07:45–10:45',
        vegSpot: 'Bhu Nga Thani / Tubkaek Veg Corner',
        vegDishes: 'Fresh Tropical Fruit Bowl & Iced Oat Latte',
        cashAlert: '',
        details: 'Quiet luxury beach views facing Hong Archipelago with gentle flat shade paths.'
      }
    ],
    MID: [
      {
        id: 'sug-kr-mid-govinda',
        title: "Govinda's 100% Pure Veg Kitchen + Specialty AC Espresso Lounge",
        zone: 'Ao Nang Central (AC Indoors)',
        recommendedWindow: 'MID',
        timeRange: '12:30–15:30',
        vegSpot: "Govinda's Vegetarian Kitchen",
        vegDishes: '100% Pure Veg Thali, Chole Bhature & Sweet Lassi (Jain friendly)',
        cashAlert: '',
        details: 'Zero fish-sauce worry in full air-conditioning during the hottest hours of the day.'
      },
      {
        id: 'sug-kr-mid-spa',
        title: 'Resort Hydrotherapy Pool & Thai Aromatherapy Spa Hour',
        zone: 'Khlong Muang / Ao Nang (Indoors)',
        recommendedWindow: 'MID',
        timeRange: '13:00–16:00',
        vegSpot: 'On-Site Resort Pure Veg Menu',
        vegDishes: 'Stir-Fried Morning Glory (Oyster-Sauce Free) & Steamed Jasmine Rice',
        cashAlert: '',
        details: 'Turns 12–4 PM peak heat into a zero-effort recharge block for boat & reef energy.'
      },
      {
        id: 'sug-kr-mid-museum',
        title: 'Andaman Cultural Center + Vogue AC Atrium Recharge',
        zone: 'Krabi Town (AC Indoors)',
        recommendedWindow: 'MID',
        timeRange: '13:00–15:30',
        vegSpot: 'Uno Dos Tres / Vege Garden Krabi Town',
        vegDishes: 'Jay Tofu Green Curry & Iced Coconut Matcha',
        cashAlert: '',
        details: 'Rain-proof AC cultural museum plus easy coffee & souvenir browse.'
      }
    ],
    PM: [
      {
        id: 'sug-kr-pm-sunset',
        title: 'Ao Nang Landmark Cliff Boardwalk & Veg Thai Sunset Dinner',
        zone: 'Ao Nang / Noppharat Waterfront',
        recommendedWindow: 'PM',
        timeRange: '16:30–20:30',
        vegSpot: 'PLANT-ERIAN / Kodam Pure Veg Order',
        vegDishes: 'Vegan Khao Soi, Papaya Salad (No Shrimp) & Mango Sticky Rice',
        cashAlert: '',
        details: 'Easy coastal golden hour walk followed by dedicated vegetarian dinner.'
      },
      {
        id: 'sug-kr-pm-nightmkt',
        title: 'Krabi Town Walking Street Market & Acoustic Sunset Sets',
        zone: 'Krabi Town (Fri–Sun)',
        recommendedWindow: 'PM',
        timeRange: '17:00–21:00',
        vegSpot: 'Labeled Jay Market Stalls & Pad Thai Hub',
        vegDishes: 'Coconut Ice Cream, Crispy Corn Fritters & Fresh Mango Crepes',
        cashAlert: 'Cash stalls (฿50–300 notes)',
        details: 'Vibrant local market browsing with clearly labeled yellow Jay vegetarian flags.'
      }
    ]
  },
  'baku-2027': {
    AM: [
      {
        id: 'sug-baku-am-oldcity',
        title: 'Icherisheher Courtyard Samovar Tea & Artisan Silk Shops',
        zone: 'Old City (UNESCO)',
        recommendedWindow: 'AM',
        timeRange: '09:30–12:30',
        vegSpot: 'Art Garden Old City',
        vegDishes: 'Herb & Spinach Qutab (Zero Meat), Pomegranate Tea & Baklava',
        cashAlert: '',
        details: 'Unrushed morning walk through cobbled fortress lanes and UNESCO caravanserais.'
      },
      {
        id: 'sug-baku-am-carpet',
        title: 'Azerbaijan National Carpet Museum & Mini Venice Boats',
        zone: 'Caspian Seaside Boulevard',
        recommendedWindow: 'AM',
        timeRange: '09:30–12:30',
        vegSpot: 'Cafe Botanist Baku',
        vegDishes: 'Roasted Pumpkin Soup, Falafel Hummus Plate & Berry Lemonade',
        cashAlert: '10 AZN entry',
        details: 'Warm indoor architectural landmark featuring woven Silk Road masterpieces.'
      }
    ],
    MID: [
      {
        id: 'sug-baku-mid-heydar',
        title: 'Heydar Aliyev Center Interior Exhibitions & Lawn Coffee',
        zone: 'Narimanov (Indoors)',
        recommendedWindow: 'MID',
        timeRange: '13:00–16:00',
        vegSpot: 'Heydar Aliyev Atrium Lounge',
        vegDishes: 'Artisan Croissant, Oat Flat White & Fresh Dried-Fruit Plate',
        cashAlert: '15 AZN ticket',
        details: 'Zaha Hadid curved interior galleries — cozy and sheltered in crisp March weather.'
      },
      {
        id: 'sug-baku-mid-bazar',
        title: 'Taza Bazar Gourmet Saffron, Dried Fig & Tea Tasting',
        zone: 'Central Baku',
        recommendedWindow: 'MID',
        timeRange: '13:00–15:30',
        vegSpot: 'Manipura Ethics Veg Cafe',
        vegDishes: 'Mediterranean Hummus & Aubergine Bowl, Cold-Pressed Pomegranate',
        cashAlert: '',
        details: 'Indoor spice & dried fruit hall perfect for edible souvenirs.'
      }
    ],
    PM: [
      {
        id: 'sug-baku-pm-flame',
        title: 'Highland Park Funicular + Illuminated Flame Towers Skywalk',
        zone: 'Highland Park -> Boulevard',
        recommendedWindow: 'PM',
        timeRange: '17:00–21:00',
        vegSpot: 'Maharaja / Namaste Indian Pure Veg',
        vegDishes: 'Dal Makhani, Jeera Aloo, Fresh Tandoori Roti & Mango Lassi',
        cashAlert: '2 AZN BakiKart',
        details: 'Best night view across Baku crescent bay as Flame Towers LED show begins.'
      },
      {
        id: 'sug-baku-pm-hammam',
        title: 'Teze Bey Historic Hammam Steam & Traditional Tea Lounge',
        zone: 'Central Baku (Indoors)',
        recommendedWindow: 'PM',
        timeRange: '17:30–20:30',
        vegSpot: 'Dolma Restaurant (Veg Course)',
        vegDishes: 'Charred Eggplant Mangal Salad & Vegetarian Shah Plov',
        cashAlert: '',
        details: 'Warm marble steam relaxation after cool Caspian wind walks.'
      }
    ]
  },
  'antalya-2027': {
    AM: [
      {
        id: 'sug-ant-am-phaselis',
        title: 'Phaselis Roman Harbor Ruins & Pine-Shaded Turquoise Cove',
        zone: 'Kemer Coast',
        recommendedWindow: 'AM',
        timeRange: '08:30–12:30',
        vegSpot: 'Kaleici / Coastline Veg Meze',
        vegDishes: 'Freshly Baked Spinach Gozleme & Olive-Tomato Simit',
        cashAlert: 'Museum pass / card entry',
        details: 'Walk shaded ancient theater & Roman aqueduct beside tranquil flat swim coves.'
      },
      {
        id: 'sug-ant-am-cable',
        title: 'Tunektepe / Olympos Coast Cable Car Morning Panorama',
        zone: 'West Antalya Coast',
        recommendedWindow: 'AM',
        timeRange: '09:00–12:00',
        vegSpot: 'Konyaalti Veg Kahvalti Cafe',
        vegDishes: 'Turkish Menemen, Ezine Cheese, Honey Clotted Cream & Simit',
        cashAlert: '',
        details: 'Crisp Taurus mountain and turquoise gulf views before afternoon haze.'
      }
    ],
    MID: [
      {
        id: 'sug-ant-mid-museum',
        title: 'Antalya Archaeological Museum (Perge Marble Halls in Full AC)',
        zone: 'Konyaalti (AC Indoors)',
        recommendedWindow: 'MID',
        timeRange: '13:00–16:00',
        vegSpot: 'Rokka Pizza & Veg Kitchen / Cafe',
        vegDishes: 'Truffle Mushroom Flatbread, Lentil Soup & Fresh Mint Ayran',
        cashAlert: '',
        details: 'Escape May midday sun inside Turkey’s premier classical sculpture museum.'
      },
      {
        id: 'sug-ant-mid-lara',
        title: 'Resort Mediterranean Pool Cabana + Turkish Hammam Break',
        zone: 'Lara / Konyaalti',
        recommendedWindow: 'MID',
        timeRange: '13:00–16:00',
        vegSpot: 'Holiday Inn / Crowne Plaza Veg Order',
        vegDishes: 'Olive-Oil Stuffed Vine Leaves (Zeytinyagli Yaprak Sarma) & Pide',
        cashAlert: '',
        details: 'Seamless midday rest during warmest sunlit hours before evening waterfall walk.'
      }
    ],
    PM: [
      {
        id: 'sug-ant-pm-duden',
        title: 'Lower Duden Waterfall Cliffs & Mediterranean Sunset Promenade',
        zone: 'Lara Cliffs',
        recommendedWindow: 'PM',
        timeRange: '16:30–20:30',
        vegSpot: 'Sirali / Kaleici Rooftop Veg Meze',
        vegDishes: 'Hummus, Babaganoush, Hot Muhammara & Brick-Oven Cheese Pide',
        cashAlert: '',
        details: 'Spectacular freshwater falls dropping 40m directly into glowing evening sea.'
      },
      {
        id: 'sug-ant-pm-harbor',
        title: 'Kaleici Marina Wooden Schooner Sunset Sail + Lantern Lanes',
        zone: 'Old Harbor (Kaleici)',
        recommendedWindow: 'PM',
        timeRange: '17:00–21:00',
        vegSpot: '7 Mehmet / Pure Veg Oasis Kaleici',
        vegDishes: 'Wood-Fired Veg Casserole (Guvec) & Pistachio Kunefe',
        cashAlert: '',
        details: 'Calm 1-hour golden-hour harbor cruise returning into lantern-lit Roman harbor lanes.'
      }
    ]
  }
};

const GENERIC_FALLBACK_SUGGESTIONS = {
  AM: [
    {
      id: 'sug-gen-am-cafe',
      title: 'Slow Morning Artisanal Café + Heritage District Stroll',
      zone: 'Central Quarter',
      recommendedWindow: 'AM',
      timeRange: '09:00–12:00',
      vegSpot: 'Local Vegetarian Café & Bakery',
      vegDishes: 'Fresh Pastry, Seasonal Fruit & Espresso',
      cashAlert: '',
      details: 'Easy-paced start protecting energy for highlights later.'
    }
  ],
  MID: [
    {
      id: 'sug-gen-mid-indoor',
      title: 'Air-Conditioned Museum / Gallery + Relaxed Veg Lunch',
      zone: 'City Center (Indoors)',
      recommendedWindow: 'MID',
      timeRange: '13:00–16:00',
      vegSpot: 'Pure Vegetarian Bistro',
      vegDishes: 'Fresh Warm Veg Bowls & Chilled Drinks',
      cashAlert: '',
      details: 'Smart indoor heat & weather shelter during midday hours.'
    }
  ],
  PM: [
    {
      id: 'sug-gen-pm-sunset',
      title: 'Golden-Hour Waterfront Promenade + Dedicated Veg Dinner',
      zone: 'Scenic Promenade',
      recommendedWindow: 'PM',
      timeRange: '17:00–21:00',
      vegSpot: 'Top-Rated Vegetarian Dining Spot',
      vegDishes: 'Zero-Meat Local Specialties & Dessert',
      cashAlert: '',
      details: 'Scenic sunset reset + relaxed dinner near stay.'
    }
  ]
};

export function getSmartSuggestionsForSlot(trip, slotId) {
  const slot = trip?.slotsById?.[slotId];
  if (!slot) return [];

  let win = slot.recommendedWindow || 'AM';
  for (const row of Object.values(trip.daySchedule || {})) {
    for (const w of ['AM', 'MID', 'PM']) {
      if (row?.[w] === slotId) win = w;
    }
  }

  const results = [];
  const seenTitles = new Set([String(slot.title || '').trim().toLowerCase()]);

  // 1. Unused Flex Pool matches (matching window first)
  const poolItems = (trip.poolIds || [])
    .map((pid) => trip.slotsById?.[pid])
    .filter((p) => p && !seenTitles.has(String(p.title || '').trim().toLowerCase()));

  const sortedPool = [
    ...poolItems.filter((p) => normalizeSlotWindow(p.recommendedWindow) === win),
    ...poolItems.filter((p) => normalizeSlotWindow(p.recommendedWindow) !== win)
  ];

  for (const p of sortedPool.slice(0, 3)) {
    seenTitles.add(String(p.title || '').trim().toLowerCase());
    results.push({
      id: `pool-${p.id}`,
      source: 'pool',
      poolSlotId: p.id,
      title: p.title,
      zone: p.zone || 'Swap Pool',
      area: p.zone || 'Swap Pool',
      recommendedWindow: win,
      timeRange: p.timeRange || 'Flexible',
      vegSpot: p.vegSpot || 'Custom Veg',
      vegTag: p.vegSpot || 'Custom Veg',
      vegDishes: p.vegDishes || '',
      cashAlert: p.cashAlert || '',
      details: p.details || p.notes || '',
      why: `Already in your ${p.recommendedWindow || win} Swap Pool (${p.priority || 'Flex'}) — 1-click swaps right into this slot.`
    });
  }

  // 2. Destination-curated suggestions matching window
  const destBank = DESTINATION_CURATED_SUGGESTIONS[trip.id]?.[win]
    || DESTINATION_CURATED_SUGGESTIONS[trip.id]?.MID
    || [];
  const genericBank = GENERIC_FALLBACK_SUGGESTIONS[win] || [];

  for (const cand of [...destBank, ...genericBank]) {
    const norm = String(cand.title || '').trim().toLowerCase();
    if (seenTitles.has(norm)) continue;
    seenTitles.add(norm);
    results.push({
      ...cand,
      area: cand.zone,
      vegTag: cand.vegSpot,
      source: 'ai_curated',
      poolSlotId: null,
      why: cand.details
    });
    if (results.length >= 6) break;
  }

  return results;
}

export function applySmartSuggestion(trip, slotId, suggestion, actor = 'Karan', ts = Date.now()) {
  const next = structuredClone(trip);
  const slot = next.slotsById?.[slotId];
  if (!slot || !suggestion) return trip;

  let loc = 'Pool';
  for (const [d, row] of Object.entries(next.daySchedule || {})) {
    for (const w of ['AM', 'MID', 'PM']) {
      if (row?.[w] === slotId) loc = `Day ${d} ${w}`;
    }
  }

  if (suggestion.source === 'pool' && suggestion.poolSlotId && next.slotsById?.[suggestion.poolSlotId]) {
    const poolSlot = next.slotsById[suggestion.poolSlotId];
    if ((next.poolIds || []).includes(poolSlot.id)) {
      const prevCopy = structuredClone(slot);
      slot.title = poolSlot.title;
      slot.zone = poolSlot.zone || slot.zone;
      slot.details = poolSlot.details || slot.details;
      slot.vegSpot = poolSlot.vegSpot || slot.vegSpot;
      slot.vegDishes = poolSlot.vegDishes || '';
      slot.cashAlert = poolSlot.cashAlert || '';
      slot.timeRange = poolSlot.timeRange || slot.timeRange;
      slot.mapsQuery = poolSlot.mapsQuery || `${slot.title} ${slot.zone}`;
      slot.vegMapsQuery = poolSlot.vegMapsQuery || `${slot.vegSpot} ${slot.zone}`;
      slot.updatedAt = ts;
      slot.updatedBy = actor;

      poolSlot.title = prevCopy.title;
      poolSlot.zone = prevCopy.zone;
      poolSlot.details = prevCopy.details;
      poolSlot.vegSpot = prevCopy.vegSpot;
      poolSlot.vegDishes = prevCopy.vegDishes || '';
      poolSlot.cashAlert = prevCopy.cashAlert || '';
      poolSlot.timeRange = prevCopy.timeRange;
      poolSlot.mapsQuery = prevCopy.mapsQuery || `${poolSlot.title} ${poolSlot.zone}`;
      poolSlot.vegMapsQuery = prevCopy.vegMapsQuery || `${poolSlot.vegSpot} ${poolSlot.zone}`;
      poolSlot.updatedAt = ts;
      poolSlot.updatedBy = actor;

      next.poolUpdatedAt = ts;
      next.activityFeed = prependFeed(next.activityFeed, {
        id: `ev-ai-swap-${slotId}-${ts}`,
        actor,
        ts,
        summary: `Swapped ${loc} w/ Pool: ${truncate(slot.title, 32)}`
      });
      return next;
    }
  }

  slot.title = String(suggestion.title || slot.title).trim();
  if (suggestion.zone || suggestion.area) slot.zone = String(suggestion.zone || suggestion.area).trim();
  if (suggestion.details || suggestion.why) {
    slot.details = String(suggestion.details || suggestion.why).trim();
  }
  if (suggestion.vegSpot || suggestion.vegTag) slot.vegSpot = String(suggestion.vegSpot || suggestion.vegTag).trim();
  if (suggestion.vegDishes !== undefined) slot.vegDishes = String(suggestion.vegDishes).trim();
  if (suggestion.cashAlert !== undefined) slot.cashAlert = String(suggestion.cashAlert).trim();
  if (suggestion.timeRange) slot.timeRange = String(suggestion.timeRange).trim();
  slot.mapsQuery = `${slot.title} ${slot.zone || ''}`.trim();
  slot.vegMapsQuery = `${slot.vegSpot || ''} ${slot.zone || ''}`.trim();
  slot.updatedAt = ts;
  slot.updatedBy = actor;

  next.activityFeed = prependFeed(next.activityFeed, {
    id: `ev-ai-rep-${slotId}-${ts}`,
    actor,
    ts,
    summary: `AI replace ${loc}: ${truncate(slot.title, 34)}`
  });
  return next;
}

export function parseBookingConfirmationText(rawText = '') {
  const text = String(rawText || '').trim();
  if (!text) return null;
  const lower = text.toLowerCase();

  let provider = 'Email Voucher';
  if (lower.includes('makemytrip') || /\bmmt\b|\bah\d{10,}/i.test(text)) provider = 'MakeMyTrip';
  else if (lower.includes('ihg') || lower.includes('holiday inn') || lower.includes('crowne plaza')) provider = 'IHG';
  else if (lower.includes('airbnb')) provider = 'Airbnb';
  else if (lower.includes('wizz air')) provider = 'Wizz Air';
  else if (lower.includes('turkish airlines')) provider = 'Turkish Airlines';
  else if (lower.includes('flydubai')) provider = 'Flydubai';
  else if (lower.includes('indigo')) provider = 'IndiGo';
  else if (lower.includes('booking.com')) provider = 'Booking.com';
  else if (lower.includes('agoda')) provider = 'Agoda';

  let type = 'Hotel';
  if (/\b(flight|pnr|dxb|gyd|ayt|kbv|hkt|bkk|departure|boarding|airline)\b/i.test(text) && !/\b(check-in|hotel|resort|villa|suite|nights)\b/i.test(lower)) {
    type = 'Flight';
  } else if (/\b(ferry|transfer|shuttle|cab|speedboat)\b/i.test(lower)) {
    type = 'Transport';
  } else if (/\b(tour|dive|scuba|ticket|museum|excursion)\b/i.test(lower)) {
    type = 'Activity';
  }

  const ihgMatch = text.match(/IHG\s*#?\s*(\d{6,})/i) || text.match(/confirmation\s*(?:number|#|no\.?)?\s*:?\s*(\d{6,})/i);
  const mmtMatch = text.match(/\b(AH\d{10,})\b/i);
  const pnrMatch = text.match(/PNR\s*(?:no\.?|#|:)?\s*([A-Z0-9_]{5,})/i);
  const bookingMatch = text.match(/Booking\s*(?:ID|Ref|No\.?|#)?\s*:?\s*([A-Z0-9_-]{5,})/i);
  const codes = [];
  if (mmtMatch) codes.push(`MMT ${mmtMatch[1]}`);
  if (ihgMatch) codes.push(`IHG #${ihgMatch[1]}`);
  if (pnrMatch) codes.push(`PNR ${pnrMatch[1]}`);
  if (!codes.length && bookingMatch) codes.push(`Ref ${bookingMatch[1]}`);
  const code = codes.join(' / ') || 'Parsed Ref';

  const amtMatch = text.match(/\b(AED|THB|AZN|EUR|TRY|USD|INR)\s*([\d,]+(?:\.\d{1,2})?)/i)
    || text.match(/([\d,]+(?:\.\d{1,2})?)\s*(AED|THB|AZN|EUR|TRY|USD|INR)\b/i);
  let amount = '';
  if (amtMatch) {
    amount = /^[A-Z]/i.test(amtMatch[1])
      ? `${amtMatch[1].toUpperCase()} ${amtMatch[2]}`
      : `${amtMatch[2].toUpperCase()} ${amtMatch[1]}`;
  }

  const dateMatch = text.match(/\b(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*(?:\s+\d{4})?(?:\s*[-–to]+\s*\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*(?:\s+\d{4})?)?)\b/i)
    || text.match(/\b(20\d{2}-\d{2}-\d{2}(?:\s*[-–to]+\s*20\d{2}-\d{2}-\d{2})?)\b/);
  const dates = dateMatch ? dateMatch[1] : 'Upcoming dates';

  const cancelMatch = text.match(/free\s+cancel(?:lation)?[^\n.;]{0,80}/i);
  const freeCancel = cancelMatch ? cancelMatch[0].trim() : '';

  let title = '';
  const propMatch = text.match(/(?:Hotel|Resort|Property|Staying at|Accommodation)\s*:?\s*([^\n,;]{3,60})/i)
    || text.match(/(Phi Phi Indigo Hotel|Viking Nature Resort|Holiday Inn Baku|Crowne Plaza Antalya|Holiday Inn Antalya[^\n,;]*)/i);
  if (propMatch) {
    title = (propMatch[1] || propMatch[0]).trim();
  } else {
    const firstLine = text.split('\n').map((l) => l.trim()).find((l) => l.length >= 4);
    title = firstLine ? truncate(firstLine, 48) : `${provider} ${type}`;
  }

  let tripIdGuess = null;
  if (/(krabi|phi phi|railay|ao nang|phuket|thailand)/i.test(lower)) tripIdGuess = 'krabi-2026';
  else if (/(baku|gobustan|azerbaijan|shahdag)/i.test(lower)) tripIdGuess = 'baku-2027';
  else if (/(antalya|lara|kaleiçi|kaleici|turkey|türkiye)/i.test(lower)) tripIdGuess = 'antalya-2027';

  const detailsParts = [
    `${provider} (${type})`,
    amount ? `Total ${amount}` : '',
    freeCancel || ''
  ].filter(Boolean);

  return {
    parsed: true,
    provider,
    type,
    title,
    dates,
    code,
    amount,
    freeCancel,
    tripIdGuess,
    booking: {
      id: `bk-mail-${Date.now().toString(36)}`,
      service: title,
      title,
      type,
      dates,
      amount: amount || 'Confirmed',
      status: 'Confirmed',
      code,
      details: detailsParts.join(' · '),
      updatedAt: Date.now()
    }
  };
}

function icsEscape(str = '') {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function addDaysToYmd(baseYmd, offsetDays) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(baseYmd || ''))) return null;
  const dt = new Date(`${baseYmd}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return null;
  dt.setUTCDate(dt.getUTCDate() + offsetDays);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

export function exportTripToIcs(trip) {
  if (!trip) return '';
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Travel OS//Karan & Radhika//EN',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${icsEscape(trip.name || 'Travel OS Trip')}`
  ];

  const windowTimes = {
    AM: ['090000', '120000'],
    MID: ['130000', '160000'],
    PM: ['180000', '210000']
  };

  const dayNums = Object.keys(trip.daySchedule || {}).map(Number).sort((a, b) => a - b);
  for (const dayNum of dayNums) {
    const meta = trip.daysMeta?.[dayNum] || trip.daysMeta?.[String(dayNum)] || {};
    const ymd = addDaysToYmd(trip.startDate, dayNum - 1);
    if (!ymd) continue;
    const row = trip.daySchedule?.[dayNum] || {};
    for (const win of ['AM', 'MID', 'PM']) {
      const sid = row[win];
      const s = sid ? trip.slotsById?.[sid] : null;
      if (!s) continue;
      const [startHms, endHms] = windowTimes[win];
      const desc = [
        meta.hotelSummary ? `Stay: ${meta.hotelSummary}` : '',
        s.details || '',
        s.vegSpot ? `Veg: ${s.vegSpot}${s.vegDishes ? ` — ${s.vegDishes}` : ''}` : '',
        s.cashAlert ? `Cash/Fee: ${s.cashAlert}` : '',
        s.notes ? `Notes: ${s.notes}` : ''
      ].filter(Boolean).join('\n');

      lines.push('BEGIN:VEVENT');
      lines.push(`UID:${trip.id || 'trip'}-d${dayNum}-${win.toLowerCase()}-${s.id}@travel-os.local`);
      lines.push(`DTSTART:${ymd}T${startHms}`);
      lines.push(`DTEND:${ymd}T${endHms}`);
      lines.push(`SUMMARY:${icsEscape(`[${trip.destination || trip.name}] D${dayNum} ${win}: ${s.title}`)}`);
      if (s.zone) lines.push(`LOCATION:${icsEscape(s.zone)}`);
      if (desc) lines.push(`DESCRIPTION:${icsEscape(desc)}`);
      lines.push('END:VEVENT');
    }
  }

  lines.push('END:VCALENDAR', '');
  return lines.join('\r\n');
}

