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
  mergeLockedRemoteState
} from '../public/lib/engine.mjs';
import { createKrabi2026Trip } from '../public/data/krabi-2026.mjs';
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

test('Krabi 2026 seed integrity: 14 days, 42 scheduled slots (29 MUST / 13 HIGH), 11 pool, 11 bookings', () => {
  const krabi = createKrabi2026Trip();
  assert.equal(Object.keys(krabi.daySchedule).length, 14);
  assert.equal(krabi.poolIds.length, 11);
  assert.equal(krabi.bookings.length, 11);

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
  assert.equal(uniqueBookingIds.size, 11);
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
    assert.equal(j2.workspace.trips['krabi-2026'].bookings.length, 11);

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
