import test from 'node:test';
import assert from 'node:assert/strict';

import {
  WINDOWS,
  createWorkspaceDefaults,
  swapTripSlots,
  toggleSlotDone,
  setSlotFeedback,
  addCustomSlot,
  upsertBooking,
  mergeTripState,
  mergeWorkspaceState,
  computeTravelDna,
  buildPhoneAiPrompt,
  parseAiImportPayload,
  applyAiPatchToTrip,
  exportTripToCsv,
  mergeLockedRemoteState,
  DEFAULT_CORE_PACKING,
  upgradeWorkspaceSchema,
  toggleCorePackingItem,
  addCorePackingItem,
  deleteCorePackingItem,
  resetCorePackingTicks,
  toggleTripExtraPacking,
  addTripExtraPacking,
  isExtraPacked,
  toggleTripTodo,
  addTripTodo,
  deleteTripTodo,
  updateSlotInline,
  getSmartSuggestionsForSlot,
  applySmartSuggestion,
  parseBookingConfirmationText,
  exportTripToIcs
} from '../public/lib/engine.mjs';
import { createKrabi2026Trip } from '../public/data/krabi-2026.mjs';
import { createBaku2027Trip } from '../public/data/baku-2027.mjs';
import { createAntalya2027Trip } from '../public/data/antalya-2027.mjs';
import { onRequestGet as connectorsGet, onRequestPost as connectorsPost } from '../functions/api/connectors.js';
import { onRequestGet as syncGet, onRequestPost as syncPost } from '../functions/api/sync.js';
import { onRequestGet as eventsGet } from '../functions/api/events.js';

function createMemoryKv() {
  const store = new Map();
  return {
    async get(key, type) {
      const val = store.get(key);
      if (val === undefined) return null;
      return type === 'json' ? JSON.parse(val) : val;
    },
    async put(key, value) {
      store.set(key, typeof value === 'string' ? value : JSON.stringify(value));
    }
  };
}

test('Krabi 2026 seed integrity: 14 days, 42 scheduled slots (29 MUST / 13 HIGH), 11 pool, 13 bookings', () => {
  const krabi = createKrabi2026Trip();
  assert.equal(Object.keys(krabi.daySchedule).length, 14);
  assert.equal(krabi.poolIds.length, 11);
  assert.equal(krabi.bookings.length, 13);

  let scheduled = 0;
  let must = 0;
  let high = 0;
  for (let d = 1; d <= 14; d++) {
    for (const w of WINDOWS) {
      const sid = krabi.daySchedule[d][w];
      const slot = krabi.slotsById[sid];
      assert.ok(slot, `Missing slot Day ${d} ${w}`);
      assert.ok(slot.vegSpot.length > 0, `Missing vegSpot on ${sid}`);
      scheduled++;
      if (slot.priority === '1·MUST') must++;
      else if (slot.priority === '2·HIGH') high++;
    }
  }
  assert.equal(scheduled, 42);
  assert.equal(must, 29);
  assert.equal(high, 13);

  const actionBookings = krabi.bookings.filter((b) => b.status === 'Action Needed');
  assert.equal(actionBookings.length, 2);

  const uniqueBookingIds = new Set(krabi.bookings.map((b) => b.id));
  assert.equal(uniqueBookingIds.size, 13);
  assert.ok(krabi.bookings.some((b) => b.code.includes('HMRWQ8MQFM')));
  assert.ok(krabi.bookings.some((b) => b.code.includes('28672398')));
  assert.ok(krabi.bookings.some((b) => b.code.includes('81678293')));
});

test('Slot swapping moves paired veg meal by default and keeps veg pinned when moveVeg=false', () => {
  const krabi = createKrabi2026Trip();
  const d2PmBefore = krabi.slotsById[krabi.daySchedule[2].PM];
  const pool1Before = krabi.slotsById[krabi.poolIds[0]];

  // Swap Day 2 PM <-> Pool item 1 (moveVeg: true)
  const swappedWithVeg = swapTripSlots(
    krabi,
    { type: 'day', day: 2, window: 'PM' },
    { type: 'pool', slotId: krabi.poolIds[0] },
    { moveVeg: true, actor: 'Radhika', now: 1790000001000 }
  );
  assert.equal(swappedWithVeg.daySchedule[2].PM, pool1Before.id);
  assert.equal(swappedWithVeg.poolIds[0], d2PmBefore.id);
  assert.equal(swappedWithVeg.slotsById[pool1Before.id].vegSpot, pool1Before.vegSpot);

  // Swap keeping veg pinned (moveVeg: false)
  const swappedPinnedVeg = swapTripSlots(
    krabi,
    { type: 'day', day: 2, window: 'PM' },
    { type: 'pool', slotId: krabi.poolIds[0] },
    { moveVeg: false, actor: 'Karan', now: 1790000002000 }
  );
  assert.equal(swappedPinnedVeg.daySchedule[2].PM, pool1Before.id);
  assert.equal(swappedPinnedVeg.slotsById[pool1Before.id].vegSpot, d2PmBefore.vegSpot);
  assert.equal(swappedPinnedVeg.slotsById[d2PmBefore.id].vegSpot, pool1Before.vegSpot);
});

test('Concurrent two-phone offline merge preserves Karan check-off AND Radhika swap without conflict loss', () => {
  const base = createKrabi2026Trip();

  // Phone A (Karan offline): checks off Day 1 AM + adds a custom slot to Pool
  let phoneA = toggleSlotDone(base, base.daySchedule[1].AM, { actor: 'Karan', now: 1800000001000 });
  phoneA = addCustomSlot(phoneA, {
    title: 'Secret Sunset Kayak',
    zone: 'Ao Thalane',
    vegSpot: 'Khaothong Hill',
    priority: '2·HIGH'
  }, { actor: 'Karan', now: 1800000002000 });

  // Phone B (Radhika offline): swaps Day 3 PM with Pool item #2 + marks Phi Phi booking confirmed
  let phoneB = swapTripSlots(
    base,
    { type: 'day', day: 3, window: 'PM' },
    { type: 'pool', slotId: base.poolIds[1] },
    { moveVeg: true, actor: 'Radhika', now: 1800000003000 }
  );
  phoneB = upsertBooking(phoneB, {
    id: 'bk-phi-phi',
    service: 'Voyagers Hostel Koh Phi Phi (1N)',
    code: 'HW-998877',
    status: 'Confirmed'
  }, { actor: 'Radhika', now: 1800000004000 });

  // Merge both into server state
  let server = mergeTripState(base, phoneA);
  server = mergeTripState(server, phoneB);

  // Verify ALL edits from BOTH phones survived
  assert.equal(server.slotsById[server.daySchedule[1].AM].done, true);
  assert.equal(server.slotsById[server.daySchedule[1].AM].doneBy, 'Karan');
  assert.equal(server.daySchedule[3].PM, base.poolIds[1]);
  assert.ok(server.poolIds.includes(base.daySchedule[3].PM));
  assert.ok(Object.values(server.slotsById).some((s) => s.title === 'Secret Sunset Kayak'));
  const phiBooking = server.bookings.find((b) => b.id === 'bk-phi-phi');
  assert.equal(phiBooking.status, 'Confirmed');
  assert.equal(phiBooking.code, 'HW-998877');
  assert.ok(server.activityFeed.length >= 4);
});

test('Travel DNA, Phone AI prompt compilation, AI JSON patch/trip import & CSV export', () => {
  let trip = createKrabi2026Trip();
  trip = toggleSlotDone(trip, trip.daySchedule[1].AM, { actor: 'Karan' });
  trip = setSlotFeedback(trip, trip.daySchedule[1].MID, 'too_hot', { actor: 'Radhika' });
  trip = setSlotFeedback(trip, trip.daySchedule[2].MID, 'too_hot', { actor: 'Karan' });
  trip = setSlotFeedback(trip, trip.daySchedule[1].PM, 'great_veg', { actor: 'Radhika' });

  const dna = computeTravelDna({ [trip.id]: trip }, trip.id);
  assert.equal(dna.totalDone, 1);
  assert.equal(dna.feedbackCounts.too_hot, 2);
  assert.ok(dna.recommendations.some((r) => r.title.includes('Heat Sensitivity')));
  assert.ok(dna.lovedVegSpots.includes('The Hilltop Ao Nang'));

  const rainPrompt = buildPhoneAiPrompt(trip, dna, 'rain_heat', { dayNum: 4 });
  assert.ok(rainPrompt.includes('Day 4'));
  assert.ok(rainPrompt.includes('travel_os_patch'));

  // Simulate user pasting reply from Phone AI (patch)
  const aiReplyPatch = `Here is a sheltered plan!\n\`\`\`json\n{"type":"travel_os_patch","dayNum":4,"updates":[{"window":"AM","title":"Indoor Spa & Cooking Class","zone":"Ao Nang","vegSpot":"Govinda's","vegDishes":"Masala Dosa"}]}\n\`\`\``;
  const parsedPatch = parseAiImportPayload(aiReplyPatch);
  assert.equal(parsedPatch.kind, 'patch');
  const patchedTrip = applyAiPatchToTrip(trip, parsedPatch, { actor: 'Karan' });
  assert.equal(patchedTrip.slotsById[patchedTrip.daySchedule[4].AM].title, 'Indoor Spa & Cooking Class');

  // Simulate user pasting a brand-new trip from Phone AI
  const newTripReply = `\`\`\`json\n{"type":"travel_os_trip","name":"Kyoto Spring 2027","destination":"Kyoto, Japan","flag":"🇯🇵","currency":"JPY","days":[{"day":1,"hotelSummary":"Ryokan Gion","routeLoop":"Arashiyama -> Nishiki","slots":{"AM":{"title":"Bamboo Grove Dawn"},"MID":{"title":"Matcha Cafe AC"},"PM":{"title":"Gion Walk"}}}]}\n\`\`\``;
  const parsedNew = parseAiImportPayload(newTripReply);
  assert.equal(parsedNew.kind, 'new_trip');
  assert.equal(parsedNew.trip.name, 'Kyoto Spring 2027');
  assert.equal(Object.keys(parsedNew.trip.daySchedule).length, 1);

  const csv = exportTripToCsv(trip);
  assert.ok(csv.includes('Flydubai FZ 1463'));
  assert.ok(csv.includes('SwapPool'));
});

test('Cloudflare Pages Functions /api/sync and /api/events enforce PIN masking and KV persistence', async () => {
  const kv = createMemoryKv();
  const env = { TRAVEL_OS_KV: kv, DEFAULT_TRIP_PIN: '1224' };

  // Unauthenticated GET returns masked PNRs
  const resLocked = await syncGet({ request: new Request('https://example.test/api/sync'), env });
  assert.equal(resLocked.status, 200);
  const lockedJson = await resLocked.json();
  assert.equal(lockedJson.locked, true);
  assert.ok(!JSON.stringify(lockedJson.workspace).includes('RYYDIG'));

  // Unauthenticated POST is rejected 401
  const resDenied = await syncPost({
    request: new Request('https://example.test/api/sync', {
      method: 'POST',
      body: JSON.stringify({ action: 'verify_pin' })
    }),
    env
  });
  assert.equal(resDenied.status, 401);

  // Authenticated GET unlocks RYYDIG & PINs
  const resUnlocked = await syncGet({
    request: new Request('https://example.test/api/sync', {
      headers: { 'x-travel-pin': '1224' }
    }),
    env
  });
  const unlockedJson = await resUnlocked.json();
  assert.equal(unlockedJson.locked, false);
  assert.ok(JSON.stringify(unlockedJson.workspace).includes('RYYDIG'));

  // Authenticated POST increments revision and /api/events detects change
  const updatedTrip = toggleSlotDone(
    unlockedJson.workspace.trips['krabi-2026'],
    unlockedJson.workspace.trips['krabi-2026'].daySchedule[1].AM,
    { actor: 'Radhika', now: Date.now() }
  );
  const resWrite = await syncPost({
    request: new Request('https://example.test/api/sync', {
      method: 'POST',
      headers: { 'x-travel-pin': '1224', 'content-type': 'application/json' },
      body: JSON.stringify({ trip: updatedTrip })
    }),
    env
  });
  const writeJson = await resWrite.json();
  assert.equal(writeJson.ok, true);
  assert.equal(writeJson.revision, 2);

  const evSame = await eventsGet({
    request: new Request('https://example.test/api/events?sinceRev=2', {
      headers: { 'x-travel-pin': '1224' }
    }),
    env
  });
  assert.equal((await evSame.json()).changed, false);

  const evBehind = await eventsGet({
    request: new Request('https://example.test/api/events?sinceRev=1', {
      headers: { 'x-travel-pin': '1224' }
    }),
    env
  });
  const evBehindJson = await evBehind.json();
  assert.equal(evBehindJson.changed, true);
  assert.equal(evBehindJson.workspace.trips['krabi-2026'].slotsById['krabi-d1-am'].done, true);
});

test('mergeLockedRemoteState keeps local unmasked PNRs intact while merging remote check-offs & swaps', () => {
  const localWs = createWorkspaceDefaults(createKrabi2026Trip(), '1224');

  // Remote phone unlocked & checked off Day 1 AM + swapped Day 2 PM with Pool #1
  let remTrip = toggleSlotDone(localWs.trips['krabi-2026'], 'krabi-d1-am', {
    actor: 'Radhika',
    now: Date.now() + 5000
  });
  remTrip = swapTripSlots(
    remTrip,
    { type: 'day', day: 2, window: 'PM' },
    { type: 'pool', slotId: remTrip.poolIds[0] },
    { moveVeg: true, actor: 'Radhika', now: Date.now() + 6000 }
  );

  // Server serves masked workspace (locked: true)
  const maskedRemote = {
    schemaVersion: 2,
    revision: 3,
    activeTripId: 'krabi-2026',
    trips: {
      'krabi-2026': (() => {
        const clone = structuredClone(remTrip);
        clone.bookings = clone.bookings.map((b) =>
          b.status === 'Confirmed' ? { ...b, code: '•••• (Unlock with Trip PIN)' } : b
        );
        return clone;
      })()
    }
  };

  const merged = mergeLockedRemoteState(localWs, maskedRemote);
  const mergedKrabi = merged.trips['krabi-2026'];

  // Check-off & swap merged cleanly
  assert.equal(mergedKrabi.slotsById['krabi-d1-am'].done, true);
  assert.equal(mergedKrabi.slotsById['krabi-d1-am'].doneBy, 'Radhika');
  assert.equal(mergedKrabi.daySchedule[2].PM, 'krabi-pool-1');

  // Raw local booking codes were NOT clobbered by '••••'
  const karanFlight = mergedKrabi.bookings.find((b) => b.id === 'bk-flt-karan');
  assert.ok(karanFlight.code.includes('RYYDIG'));
});

test('Local Pages+KV dev server handles GET/POST /api/sync and /api/events over HTTP', async () => {
  const os = await import('node:os');
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { createDevServer } = await import('../scripts/dev-server.mjs');
  const tmpKv = path.join(os.tmpdir(), `travel-os-kv-${Date.now()}.json`);
  const srv = createDevServer({ kvFile: tmpKv, quiet: true });

  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  const addr = srv.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Locked GET
    const r1 = await fetch(`${baseUrl}/api/sync`);
    assert.equal(r1.status, 200);
    const j1 = await r1.json();
    assert.equal(j1.locked, true);

    // 2. Unlocked GET with PIN 1224
    const r2 = await fetch(`${baseUrl}/api/sync`, { headers: { 'x-travel-pin': '1224' } });
    assert.equal(r2.status, 200);
    const j2 = await r2.json();
    assert.equal(j2.locked, false);
    assert.equal(j2.workspace.trips['krabi-2026'].bookings.length, 13);

    // 3. POST mutated full workspace (simulating browser phone A check-off + swap)
    let tripA = toggleSlotDone(j2.workspace.trips['krabi-2026'], 'krabi-d1-am', { actor: 'Radhika', now: Date.now() });
    tripA = swapTripSlots(tripA, { type: 'day', day: 2, window: 'PM' }, { type: 'pool', slotId: 'krabi-pool-1' }, { moveVeg: true, actor: 'Radhika', now: Date.now() + 10 });
    const wsA = { ...j2.workspace, trips: { ...j2.workspace.trips, 'krabi-2026': tripA } };

    const r3 = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-travel-pin': '1224' },
      body: JSON.stringify({ workspace: wsA })
    });
    assert.equal(r3.status, 200);
    const j3 = await r3.json();
    assert.equal(j3.revision, 2);
    assert.equal(j3.workspace.trips['krabi-2026'].slotsById['krabi-d1-am'].done, true);

    // 4. Phone B /api/events?sinceRev=1 gets revision 2 & swapped Day 2 PM
    const r4 = await fetch(`${baseUrl}/api/events?sinceRev=1`, { headers: { 'x-travel-pin': '1224' } });
    assert.equal(r4.status, 200);
    const j4 = await r4.json();
    assert.equal(j4.changed, true);
    assert.equal(j4.revision, 2);
    assert.equal(j4.workspace.trips['krabi-2026'].daySchedule[2].PM, 'krabi-pool-1');
  } finally {
    await new Promise((resolve) => srv.close(resolve));
    fs.rmSync(tmpKv, { force: true });
  }
});

// ============================================================
// Travel OS v2: multi-trip seeds, shared core packing, todos,
// smart AI suggestions, inline edit, voucher parser, ICS, connectors
// ============================================================

function seedTrips() {
  return [createKrabi2026Trip(), createBaku2027Trip(), createAntalya2027Trip()];
}

function assertTripIntegrity(trip, days) {
  assert.equal(Object.keys(trip.daySchedule).length, days);
  for (let d = 1; d <= days; d++) {
    for (const w of WINDOWS) {
      const sid = trip.daySchedule[d][w];
      assert.ok(trip.slotsById[sid], `${trip.id}: missing slot Day ${d} ${w}`);
    }
  }
  for (const pid of trip.poolIds) assert.ok(trip.slotsById[pid], `${trip.id}: missing pool slot ${pid}`);
  assert.equal(new Set(trip.bookings.map((b) => b.id)).size, trip.bookings.length);
}

test('v2 seeds: Baku 2027 (AZN, 5 days) and Antalya 2027 (TRY, 4 days) are complete', () => {
  const baku = createBaku2027Trip();
  assert.equal(baku.id, 'baku-2027');
  assert.equal(baku.currency, 'AZN');
  assert.equal(baku.startDate, '2027-03-10');
  assert.equal(baku.endDate, '2027-03-14');
  assertTripIntegrity(baku, 5);
  assert.equal(baku.bookings.length, 6);
  assert.ok(baku.bookings.some((b) => b.code.includes('84463284')));
  assert.ok(baku.todos.length > 0);
  assert.equal(baku.packingExtras.length, 4);
  assert.ok(baku.chefCards.length > 0);

  const antalya = createAntalya2027Trip();
  assert.equal(antalya.id, 'antalya-2027');
  assert.equal(antalya.currency, 'TRY');
  assert.equal(antalya.startDate, '2027-05-15');
  assert.equal(antalya.endDate, '2027-05-18');
  assertTripIntegrity(antalya, 4);
  assert.ok(antalya.bookings.some((b) => b.code.includes('63414516')));
  assert.ok(antalya.bookings.some((b) => b.code.includes('27716207')));

  // Seeded destination extras carry both packed + done flags, all unpacked
  for (const trip of [createKrabi2026Trip(), baku, antalya]) {
    for (const ex of trip.packingExtras) {
      assert.equal(ex.packed, false, `${ex.id} packed`);
      assert.equal(ex.done, false, `${ex.id} done`);
    }
  }
});

test('upgradeWorkspaceSchema lifts a v2 Krabi-only workspace to v3 with all trips, core list & connectors', () => {
  const legacy = createWorkspaceDefaults(createKrabi2026Trip(), '1224');
  legacy.schemaVersion = 2;
  delete legacy.corePackingList;
  delete legacy.connectorPermissions;
  delete legacy.connectedAppsFeed;
  delete legacy.trips['baku-2027'];
  legacy.trips['krabi-2026'].packingExtras = [{ id: 'old-pk', text: 'Old', done: true, doneBy: 'Radhika' }];

  const up = upgradeWorkspaceSchema(legacy, seedTrips());
  assert.equal(up.schemaVersion, 3);
  assert.deepEqual(Object.keys(up.trips).sort(), ['antalya-2027', 'baku-2027', 'krabi-2026']);
  assert.equal(up.corePackingList.length, DEFAULT_CORE_PACKING.length);
  for (const k of ['gmail', 'gcalendar', 'gdrive', 'notion']) assert.ok(up.connectorPermissions[k]);
  assert.ok(Array.isArray(up.connectedAppsFeed.items));

  // Legacy { done } extra is normalized to packed and seed extras are backfilled
  const krabiExtras = up.trips['krabi-2026'].packingExtras;
  const old = krabiExtras.find((x) => x.id === 'old-pk');
  assert.equal(old.packed, true);
  assert.equal(old.done, true);
  assert.ok(krabiExtras.some((x) => x.id === 'kr-pk-1'));

  // Idempotent
  const again = upgradeWorkspaceSchema(up, seedTrips());
  assert.equal(again.corePackingList.length, up.corePackingList.length);
  assert.equal(again.trips['krabi-2026'].bookings.length, up.trips['krabi-2026'].bookings.length);
});

test('Shared corePackingList: strike-through persists across trip switches and resets without losing items', () => {
  let ws = upgradeWorkspaceSchema(createWorkspaceDefaults(seedTrips(), '1224'), seedTrips());
  const firstId = ws.corePackingList[0].id;

  ws = toggleCorePackingItem(ws, firstId, 'Radhika', 100);
  assert.equal(ws.corePackingList[0].packed, true);
  assert.equal(ws.corePackingList[0].updatedBy, 'Radhika');

  // Switching active trip keeps the same shared tick
  for (const tripId of ['baku-2027', 'antalya-2027', 'krabi-2026']) {
    ws = { ...ws, activeTripId: tripId };
    assert.equal(ws.corePackingList.find((i) => i.id === firstId).packed, true);
  }

  // Persistence through JSON (localStorage / KV) + schema upgrade
  const persisted = upgradeWorkspaceSchema(JSON.parse(JSON.stringify(ws)), seedTrips());
  assert.equal(persisted.corePackingList.find((i) => i.id === firstId).packed, true);

  // Two-phone LWW merge: Radhika's newer tick survives a server copy where it was unpacked
  const server = resetCorePackingTicks(ws, 'Karan', 50);
  const merged = mergeWorkspaceState(server, ws);
  assert.equal(merged.corePackingList.find((i) => i.id === firstId).packed, true);

  // Add + delete custom item
  ws = addCorePackingItem(ws, { text: 'Universal adapter', category: 'Tech & Power' }, 'Karan', 200);
  const custom = ws.corePackingList.find((i) => i.text === 'Universal adapter');
  assert.ok(custom);
  assert.equal(ws.corePackingList.length, DEFAULT_CORE_PACKING.length + 1);
  assert.equal(addCorePackingItem(ws, { text: '   ' }), ws, 'blank text is ignored');

  // Reset ticks keeps every item but unpacks all
  const reset = resetCorePackingTicks(ws, 'Karan', 300);
  assert.equal(reset.corePackingList.length, ws.corePackingList.length);
  assert.ok(reset.corePackingList.every((i) => i.packed === false));

  const removed = deleteCorePackingItem(reset, custom.id);
  assert.ok(!removed.corePackingList.some((i) => i.id === custom.id));
  assert.ok(removed.deletedCorePackingIds.includes(custom.id));
});

test('Destination extras toggle packed + done together; added extras start unpacked', () => {
  const baku = createBaku2027Trip();
  const t1 = toggleTripExtraPacking(baku, 'baku-pk-1', 'Radhika', 10);
  const item = t1.packingExtras.find((x) => x.id === 'baku-pk-1');
  assert.equal(item.packed, true);
  assert.equal(item.done, true);
  assert.equal(item.doneBy, 'Radhika');
  assert.equal(isExtraPacked(item), true);

  const t2 = toggleTripExtraPacking(t1, 'baku-pk-1', 'Karan', 11);
  const item2 = t2.packingExtras.find((x) => x.id === 'baku-pk-1');
  assert.equal(item2.packed, false);
  assert.equal(item2.done, false);
  assert.equal(item2.doneBy, null);

  // A legacy { done: true } item without packed reads as packed and toggles off cleanly
  const legacy = { ...baku, packingExtras: [{ id: 'x', text: 'X', done: true, doneBy: 'Karan' }] };
  assert.equal(isExtraPacked(legacy.packingExtras[0]), true);
  assert.equal(toggleTripExtraPacking(legacy, 'x', 'Karan', 12).packingExtras[0].packed, false);

  const t3 = addTripExtraPacking(baku, { text: 'Thermal gloves' }, 'Karan', 13);
  const added = t3.packingExtras.at(-1);
  assert.equal(added.text, 'Thermal gloves');
  assert.equal(added.packed, false);
  assert.equal(added.done, false);
});

test('Trip todos: add, toggle done/doneBy, delete with tombstone', () => {
  const antalya = createAntalya2027Trip();
  const startCount = antalya.todos.length;
  const t1 = addTripTodo(antalya, { text: 'Book airport transfer', tag: 'Urgent', priority: 'high' }, 'Radhika', 50);
  assert.equal(t1.todos.length, startCount + 1);
  const added = t1.todos.at(-1);
  assert.equal(added.done, false);

  const t2 = toggleTripTodo(t1, added.id, 'Karan', 51);
  const done = t2.todos.find((t) => t.id === added.id);
  assert.equal(done.done, true);
  assert.equal(done.doneBy, 'Karan');

  const t3 = toggleTripTodo(t2, added.id, 'Karan', 52);
  assert.equal(t3.todos.find((t) => t.id === added.id).done, false);

  const t4 = deleteTripTodo(t3, added.id);
  assert.equal(t4.todos.length, startCount);
  assert.ok(t4.deletedTodoIds.includes(added.id));
  assert.equal(toggleTripTodo(t4, 'missing', 'Karan'), t4);
});

test('Smart AI suggestions, 1-click apply and inline slot edit', () => {
  for (const trip of seedTrips()) {
    const sid = trip.daySchedule[1].AM;
    const suggestions = getSmartSuggestionsForSlot(trip, sid);
    assert.ok(suggestions.length > 0, `${trip.id}: no suggestions`);
    assert.ok(suggestions.length <= 6);
    const titles = suggestions.map((s) => s.title.trim().toLowerCase());
    assert.equal(new Set(titles).size, titles.length, 'suggestions are de-duplicated');

    const applied = applySmartSuggestion(trip, sid, suggestions[0], 'Radhika', 1000);
    assert.equal(applied.slotsById[sid].title, suggestions[0].title);
    assert.equal(applied.slotsById[sid].updatedBy, 'Radhika');
    assert.equal(applied.daySchedule[1].AM, sid, 'slot stays in its window');
  }

  const baku = createBaku2027Trip();
  const sid = baku.daySchedule[2].PM;
  const edited = updateSlotInline(baku, sid, { title: 'Flame Towers night walk', zone: 'Highland Park', vegSpot: 'Firuze' }, 'Karan', 2000);
  assert.equal(edited.slotsById[sid].title, 'Flame Towers night walk');
  assert.equal(edited.slotsById[sid].zone, 'Highland Park');
  assert.equal(edited.slotsById[sid].vegSpot, 'Firuze');
  assert.equal(baku.slotsById[sid].title !== 'Flame Towers night walk', true, 'original trip is not mutated');
  assert.equal(updateSlotInline(baku, 'no-such-slot', { title: 'x' }), baku);
});

test('parseBookingConfirmationText extracts provider, code, amount and trip guess', () => {
  assert.equal(parseBookingConfirmationText(''), null);
  const ihg = parseBookingConfirmationText('IHG Holiday Inn Lara confirmation number 27716207. Antalya, May 17 2027 - May 18 2027. Total 136.00 EUR');
  assert.equal(ihg.provider, 'IHG');
  assert.equal(ihg.type, 'Hotel');
  assert.match(ihg.code, /27716207/);
  assert.match(ihg.amount, /136/);
  assert.equal(ihg.tripIdGuess, 'antalya-2027');
  assert.equal(ihg.booking.status, 'Confirmed');
  assert.equal(ihg.booking.code, ihg.code);
});

test('exportTripToIcs produces a valid VCALENDAR with one event per scheduled slot', () => {
  for (const trip of seedTrips()) {
    const ics = exportTripToIcs(trip);
    assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'), `${trip.id}: CRLF header`);
    assert.ok(ics.trimEnd().endsWith('END:VCALENDAR'));
    const events = (ics.match(/BEGIN:VEVENT/g) || []).length;
    assert.equal(events, (ics.match(/END:VEVENT/g) || []).length);
    assert.ok(events >= Object.keys(trip.daySchedule).length * WINDOWS.length, `${trip.id}: ${events} events`);
    assert.match(ics, /DTSTART:\d{8}T\d{6}/);
  }
  assert.equal(exportTripToIcs(null), '');
});

test('/api/connectors: PIN-gated permissions, sync_live gating and voucher import', async () => {
  const kv = createMemoryKv();
  const env = { TRAVEL_OS_KV: kv, DEFAULT_TRIP_PIN: '1224' };
  const post = (body, pin = '1224') => connectorsPost({
    request: new Request('https://example.test/api/connectors', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(pin ? { 'x-travel-pin': pin } : {}) },
      body: JSON.stringify(body)
    }),
    env
  });

  const r1 = await connectorsGet({ request: new Request('https://example.test/api/connectors'), env });
  assert.equal(r1.status, 200);
  const j1 = await r1.json();
  assert.equal(j1.ok, true);
  assert.deepEqual(j1.connectors.map((c) => c.id), ['gmail', 'gcalendar', 'gdrive', 'notion']);
  assert.ok(j1.connectors.every((c) => c.scope === 'readonly'));

  // No PIN -> 401
  const denied = await post({ action: 'set_permissions', permissions: { gmail: true } }, '');
  assert.equal(denied.status, 401);

  // sync_live without any permitted source -> 403
  const blocked = await post({ action: 'sync_live', items: [] });
  assert.equal(blocked.status, 403);

  // Grant Gmail
  const granted = await post({ action: 'set_permissions', permissions: { gmail: true } });
  assert.equal(granted.status, 200);
  const jg = await granted.json();
  assert.equal(jg.permissions.gmail.enabled, true);

  const r2 = await connectorsGet({ request: new Request('https://example.test/api/connectors'), env });
  const j2 = await r2.json();
  assert.equal(j2.connectors.find((c) => c.id === 'gmail').enabled, true);

  // sync_live now succeeds and stores ingested items
  const synced = await post({ action: 'sync_live', items: [{ id: 'feed-test-1', source: 'gmail', title: 'Test item' }] });
  assert.equal(synced.status, 200);
  const js = await synced.json();
  assert.ok(js.feed.items.some((x) => x.id === 'feed-test-1'));
  assert.deepEqual(js.sourcesScanned, ['gmail']);

  // Voucher import adds a booking to the guessed trip, once
  const voucher = 'IHG Crowne Plaza Antalya confirmation number 99990001. May 15 2027. Total 219.30 EUR';
  const p1 = await post({ action: 'parse_voucher', text: voucher });
  const jp1 = await p1.json();
  assert.equal(jp1.ok, true);
  assert.equal(jp1.targetTripId, 'antalya-2027');
  assert.equal(jp1.bookingAdded, true);
  assert.ok(jp1.workspace.trips['antalya-2027'].bookings.some((b) => b.code.includes('99990001')));

  const p2 = await post({ action: 'parse_voucher', text: voucher });
  assert.equal((await p2.json()).bookingAdded, false, 'duplicate voucher is not re-added');

  const empty = await post({ action: 'parse_voucher', text: '' });
  assert.equal(empty.status, 400);
});
