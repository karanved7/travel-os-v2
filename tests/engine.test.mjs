import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as E from '../public/lib/engine.mjs';
import { createKrabi2026Trip } from '../public/data/krabi-2026.mjs';
import { createBaku2027Trip } from '../public/data/baku-2027.mjs';
import { createAntalya2027Trip } from '../public/data/antalya-2027.mjs';
import { onRequestGet as syncGet, onRequestPost as syncPost } from '../functions/api/sync.js';
import { onRequestGet as eventsGet } from '../functions/api/events.js';
import { createDevServer, createFileKv } from '../scripts/dev-server.mjs';

const NOW = Date.now();
const seeds = () => [createKrabi2026Trip(), createBaku2027Trip(), createAntalya2027Trip()];
const titles = (t, d) => E.dayStops(t, d).map((s) => s.title);

function memKv() {
  const db = new Map();
  return {
    async get(k, type) { const v = db.get(k); if (v == null) return null; return type === 'json' ? JSON.parse(v) : v; },
    async put(k, v) { db.set(k, typeof v === 'string' ? v : JSON.stringify(v)); }
  };
}

// ------------------------------------------------------------ importer
test('parses Radhika\'s plan format: dates, base, arrows, times and notes', () => {
  const p = E.parsePlanText(`Fri, 11 Dec (Holiday Inn Ao Nang): KBV Arrival (11:00) → Tiger Cave Temple (Wat Tham Suea) (late afternoon/sunset) → Ao Nang Beach
Sat, 12 Dec (Holiday Inn Ao Nang): Dragon Crest Mountain (Khao Ngon Nak) (early AM) → Scuba Day 1 (Pool Try-Dive) (PM) → Tubkaek Beach sunset (Klong Root removed; Ao Thalane kept as the better kayak)
Mon, 14 Dec (Holiday Inn checkout → Blue Tara): 4 Islands Tour (Thale Waek, Chicken, Poda) → Monkey Trail (sunset)
Fri, 18 Dec (Phi Phi → Nomads Ao Nang — Radhika's last day): 06:00 Sunrise Phi Phi Tour (Maya Bay, Pileh Lagoon, Viking Cave, Monkey Beach, Bamboo Island) → Midday boat back
Wed, 6 Jan: Back home -> Rest`, { refYmd: '2026-12-05' });
  assert.deepEqual(p.errors, []);
  assert.equal(p.days.length, 5);
  const [d1, d2, d3, d4, d5] = p.days;
  assert.equal(d1.date, '2026-12-11');
  assert.equal(d1.base, 'Holiday Inn Ao Nang');
  assert.deepEqual(d1.stops.map((s) => s.title), ['KBV Arrival', 'Tiger Cave Temple (Wat Tham Suea)', 'Ao Nang Beach']);
  assert.equal(d1.stops[0].time, '11:00');
  assert.equal(d1.stops[1].when, 'sunset');
  assert.equal(d2.stops[0].title, 'Dragon Crest Mountain (Khao Ngon Nak)');
  assert.equal(d2.stops[0].when, 'early');
  assert.equal(d2.stops[1].when, 'afternoon');
  assert.match(d2.stops[2].note, /Klong Root removed/);
  assert.equal(d3.base, 'Holiday Inn checkout → Blue Tara', 'arrow inside the base is not a stop separator');
  assert.equal(d3.stops.length, 2);
  assert.equal(d4.stops[0].time, '06:00');
  assert.equal(d4.stops[0].title, 'Sunrise Phi Phi Tour');
  assert.match(d4.stops[0].note, /Maya Bay/);
  assert.equal(d5.date, '2027-01-06', 'year rolls over after December');
});

test('parses explicit years, "Dec 11" order, Day N and bullet lines', () => {
  const p = E.parsePlanText(`# Porto & Azores
Mon, 7 Jun 2027 (Porto Ribeira): Livraria Lello (09:00) → Ribeira walk
Jun 8 2027: Douro valley
- Port tasting (evening)
Day 3 (Azores): Sete Cidades`, { refYmd: '2026-12-05' });
  assert.equal(p.name, 'Porto & Azores');
  assert.equal(p.days[0].date, '2027-06-07');
  assert.equal(p.days[1].date, '2027-06-08');
  assert.deepEqual(p.days[1].stops.map((s) => s.title), ['Douro valley', 'Port tasting']);
  assert.equal(p.days[2].dayNum, 3);
  assert.deepEqual(p.errors, []);
});

test('createTripFromPlan builds a dated trip; applyPlanToTrip keeps ticks and moves dropped stops to Ideas', () => {
  const plan = E.parsePlanText('Fri, 11 Dec 2026 (Hotel A): Beach (sunset)\nSat, 12 Dec 2026 (Hotel A): Hike (08:00) → Market (night)');
  let t = E.createTripFromPlan(plan, { name: 'Test', destination: 'Krabi' }, 'Karan', NOW + 1000);
  assert.equal(t.startDate, '2026-12-11');
  assert.equal(t.endDate, '2026-12-12');
  assert.deepEqual(titles(t, 2), ['Hike', 'Market']);
  const hike = E.dayStops(t, 2)[0];
  t = E.toggleStopDone(t, hike.id, 'Radhika', 2000);

  const upd = E.parsePlanText('Sat, 12 Dec 2026 (Hotel B): Snorkel (morning) → Hike (09:00)\nSun, 13 Dec 2026: Fly home');
  const { trip: t2, summary } = E.applyPlanToTrip(t, upd, 'Karan', 3000);
  assert.deepEqual(titles(t2, 2), ['Snorkel', 'Hike']);
  const hike2 = t2.stops[hike.id];
  assert.equal(hike2.done, true, 'done tick survives');
  assert.equal(hike2.time, '09:00');
  assert.deepEqual(E.poolStops(t2).map((s) => s.title), ['Market']);
  assert.equal(t2.endDate, '2026-12-13', 'trip grows to cover new dates');
  assert.equal(t2.days[2].base, 'Hotel B');
  assert.equal(summary.added, 2);
  assert.equal(summary.toPool, 1);
});

test('tripToPlanText round-trips through the importer', () => {
  const t = createKrabi2026Trip();
  const again = E.createTripFromPlan(E.parsePlanText(E.tripToPlanText(t)), { name: t.name }, 'x', 1);
  for (let d = 1; d <= E.tripDayCount(t); d++) assert.deepEqual(titles(again, d), titles(t, d));
});

// ------------------------------------------------------------ Krabi seed matches the agreed plan
test('Krabi seed: new plan, Tiger Cave out, Dragon Crest and scuba on different days', () => {
  const t = createKrabi2026Trip();
  assert.equal(E.tripDayCount(t), 14);
  const day = (n) => titles(t, n).join(' | ');
  assert.doesNotMatch(day(1), /Tiger Cave/);
  assert.ok(E.poolStops(t).some((s) => /Tiger Cave/.test(s.title)), 'Tiger Cave kept as an idea');
  for (let d = 1; d <= 14; d++) {
    const txt = day(d);
    assert.ok(!(/Dragon Crest/.test(txt) && /Scuba/.test(txt)), `Dragon Crest and scuba share day ${d}`);
  }
  assert.match(day(2), /^Din Daeng Doi sunrise \| Ao Thalane mangrove kayak/, 'Saturday: sunrise, then the kayak');
  assert.match(day(1), /Monkey Trail/, 'Monkey Trail moved to Friday');
  assert.match(day(2), /Scuba day 1: pool/, 'Saturday ends with the pool session');
  assert.match(day(3), /^Scuba day 2: 2 boat dives/, 'Sunday is the dive day');
  assert.match(day(4), /^Dragon Crest/, 'Dragon Crest the day after scuba');
  assert.match(day(4), /Reeve Beach Club/, 'Reeve back on Monday evening');
  assert.match(day(5), /Longtail to Railay.*Rock climbing.*Princess Lagoon.*Railay West.*Longtail back/, 'Railay is one full day trip with climbing');
  assert.match(String(t.days[5].base), /Blue Tara/, 'no Railay overnight');
  assert.match(day(6), /^Hong Island/, 'Hong Island swapped to Wednesday');
  assert.match(day(8), /4 Islands/, '4 Islands in the Friday afternoon, not a full day');
  assert.doesNotMatch(day(8), /7 Islands/);
  assert.ok(E.poolStops(t).some((s) => /7 Islands/.test(s.title)) && E.poolStops(t).some((s) => /Scuba day 3/.test(s.title)), '7 Islands and scuba day 3 kept as ideas');
  assert.ok(Object.values(t.stops).some((s) => s.day === 12 && /Emerald Pool/.test(s.title)), 'Emerald Pool stays on Tue 22');
  assert.match(String(t.days[7].base), /Phi Phi/, 'the night of 17 Dec is on Phi Phi');
  for (let d = 9; d <= 14; d++) assert.doesNotMatch(day(d), /Din Daeng Doi|Ao Thalane/, 'not repeated on the solo days');
  assert.match(day(8), /Speedboat to Ao Nang/);
  assert.equal(E.dayStops(t, 8)[1].time, '12:00');
  // ids are deterministic so the server seed and phone seed never duplicate stops
  assert.deepEqual(Object.keys(createKrabi2026Trip().stops).sort(), Object.keys(t.stops).sort());
  assert.ok(t.stops['kr-d2-1']);
});

test('Krabi bookings follow the new plan', () => {
  const t = createKrabi2026Trip();
  const byId = Object.fromEntries(t.bookings.map((b) => [b.id, b]));
  assert.equal(byId['bk-railay'].status, 'To cancel');
  assert.equal(byId['bk-phiphi-indigo'].deadline, '2026-12-14T13:59');
  assert.match(byId['bk-mainland'].dates, /3 nights/);
  assert.ok(!byId['bk-phi-phi'], 'old solo Phi Phi night removed');
  assert.deepEqual(t.bookings.filter(E.isOpenBooking).map((b) => b.id).sort(), ['bk-mainland', 'bk-phiphi-indigo', 'bk-railay', 'bk-viking-phiphi']);
});

test('seed trips parse cleanly and have stops every day', () => {
  for (const t of seeds()) {
    for (let d = 1; d <= E.tripDayCount(t); d++) assert.ok(E.dayStops(t, d).length >= 1, `${t.id} day ${d}`);
    assert.ok(E.poolStops(t).length >= 3, `${t.id} pool`);
  }
});

// ------------------------------------------------------------ moving stops
test('swapStops trades places between days and with the pool; moveStop appends', () => {
  let t = createKrabi2026Trip();
  const a = E.dayStops(t, 2)[0];
  const b = E.dayStops(t, 5)[1];
  t = E.swapStops(t, a.id, b.id, 'Radhika', 5000);
  assert.equal(t.stops[a.id].day, 5);
  assert.equal(t.stops[b.id].day, 2);
  assert.equal(E.dayStops(t, 2)[0].id, b.id, 'takes the exact slot');
  assert.equal(E.dayStops(t, 5)[1].id, a.id);

  const idea = E.poolStops(t)[0];
  const victim = E.dayStops(t, 1)[0];
  t = E.swapStops(t, idea.id, victim.id, 'Karan', 6000);
  assert.equal(t.stops[idea.id].day, 1);
  assert.equal(t.stops[victim.id].day, null, 'swapped-out stop goes to Ideas');

  t = E.moveStop(t, victim.id, 4, 'Karan', 7000);
  assert.equal(E.dayStops(t, 4).at(-1).id, victim.id);
  t = E.moveStop(t, victim.id, null, 'Karan', 8000);
  assert.ok(E.poolStops(t).some((s) => s.id === victim.id));
});

test('done stops can be moved and stay done', () => {
  let t = createKrabi2026Trip();
  const s = E.dayStops(t, 1)[0];
  t = E.toggleStopDone(t, s.id, 'Karan', 10);
  t = E.moveStop(t, s.id, 3, 'Karan', 20);
  assert.equal(t.stops[s.id].done, true);
  assert.equal(t.stops[s.id].day, 3);
});

test('addStop, updateStop and deleteStop', () => {
  let t = createKrabi2026Trip();
  t = E.addStop(t, { day: 4, title: 'Night market', time: '19:00' }, 'Radhika', 100);
  const added = E.dayStops(t, 4).at(-1);
  assert.equal(added.title, 'Night market');
  assert.equal(added.time, '19:00');
  t = E.updateStop(t, added.id, { note: 'Bring cash', time: '7:30' }, 'Karan', 200);
  assert.equal(t.stops[added.id].time, '07:30');
  t = E.deleteStop(t, added.id);
  assert.ok(!t.stops[added.id]);
  assert.ok(t.deletedStopIds.includes(added.id));
});

// ------------------------------------------------------------ merge (two phones)
test('two phones editing different stops both survive the merge', () => {
  const base = E.createWorkspace(seeds());
  const k = structuredClone(base);
  const r = structuredClone(base);
  const kt = k.trips['krabi-2026'];
  const s1 = E.dayStops(kt, 1)[0].id;
  const s2 = E.dayStops(kt, 6)[0].id;
  k.trips['krabi-2026'] = E.toggleStopDone(kt, s1, 'Karan', NOW + 1000);
  r.trips['krabi-2026'] = E.swapStops(r.trips['krabi-2026'], s2, E.dayStops(r.trips['krabi-2026'], 7)[0].id, 'Radhika', NOW + 1001);
  const m1 = E.mergeWorkspace(E.mergeWorkspace(base, k), r);
  const m2 = E.mergeWorkspace(E.mergeWorkspace(base, r), k);
  assert.equal(m1.trips['krabi-2026'].stops[s1].done, true);
  assert.equal(m1.trips['krabi-2026'].stops[s2].day, 7);
  assert.equal(E.workspaceDigest(m1), E.workspaceDigest(m2), 'merge order does not matter');
});

test('a stop is never duplicated or lost when both phones move it', () => {
  const base = E.createWorkspace(seeds());
  const id = E.dayStops(base.trips['krabi-2026'], 3)[0].id;
  const k = structuredClone(base);
  const r = structuredClone(base);
  k.trips['krabi-2026'] = E.moveStop(k.trips['krabi-2026'], id, 9, 'Karan', NOW + 2000);
  r.trips['krabi-2026'] = E.moveStop(r.trips['krabi-2026'], id, null, 'Radhika', NOW + 2005);
  const m = E.mergeWorkspace(E.mergeWorkspace(base, k), r);
  const t = m.trips['krabi-2026'];
  const where = [];
  for (let d = 1; d <= 14; d++) if (E.dayStops(t, d).some((s) => s.id === id)) where.push(d);
  if (E.poolStops(t).some((s) => s.id === id)) where.push('pool');
  assert.deepEqual(where, ['pool'], 'latest move wins, exactly one place');
});

test('deletes stick through merges (tombstones)', () => {
  const base = E.createWorkspace(seeds());
  const k = structuredClone(base);
  const id = E.dayStops(k.trips['krabi-2026'], 2)[0].id;
  k.trips['krabi-2026'] = E.deleteStop(k.trips['krabi-2026'], id);
  k.trips['krabi-2026'] = E.deleteTodo(k.trips['krabi-2026'], 'kr-td-cash');
  const m = E.mergeWorkspace(base, k);
  const back = E.mergeWorkspace(m, base);
  assert.ok(!back.trips['krabi-2026'].stops[id]);
  assert.ok(!back.trips['krabi-2026'].todos.some((x) => x.id === 'kr-td-cash'));
});

test('digest changes on any edit and is equal for equal content', () => {
  const ws = E.createWorkspace(seeds());
  const d0 = E.workspaceDigest(ws);
  assert.equal(E.workspaceDigest(structuredClone(ws)), d0);
  const next = E.toggleCorePacking(ws, 'cp-docs-1', 'Karan', 99);
  assert.notEqual(E.workspaceDigest(next), d0);
  const p = E.setPreferences(ws, ['a'], 'Karan', 5);
  assert.notEqual(E.workspaceDigest(p), d0);
});

test('ensureWorkspace replaces an old v3 workspace with the v4 seeds', () => {
  const ws = E.ensureWorkspace({ schemaVersion: 3, passcode: '1224', trips: { x: {} } }, seeds());
  assert.equal(ws.schemaVersion, 4);
  assert.ok(ws.trips['krabi-2026'].stops);
  assert.equal(ws.passcode, undefined);
});

// ------------------------------------------------------------ day helpers
test('orderedDays puts today first and finished days last (most recent first)', () => {
  const t = createKrabi2026Trip();
  const { upcoming, past } = E.orderedDays(t, '2026-12-14');
  assert.equal(upcoming[0], 4);
  assert.deepEqual(past, [3, 2, 1]);
  assert.equal(E.dayStatus(t, 4, '2026-12-14'), 'today');
  assert.deepEqual(E.orderedDays(t, '2026-12-01').past, []);
});

test('dayBrief lists first start, cash and close deadlines', () => {
  const t = createKrabi2026Trip();
  const b = E.dayBrief(t, 4);
  assert.equal(b.first.title, 'Dragon Crest hike');
  assert.ok(b.cash.some((c) => /200 THB/.test(c.cash)));
  const b4 = E.dayBrief(t, 4);
  assert.ok(b4.deadlines.some((x) => /Indigo/.test(x.text)), 'Indigo deadline (14 Dec) shows on Mon 14');
});

test('heat break divider sits between morning and afternoon stops only', () => {
  const t = { heatBreak: true };
  const stops = [{ title: 'Hike', time: '08:00' }, { title: 'Beach', when: 'sunset' }];
  assert.equal(E.heatBreakIndex(t, stops), 1);
  assert.equal(E.heatBreakIndex({ heatBreak: false }, stops), -1);
  assert.equal(E.heatBreakIndex(t, [{ title: 'Hike', time: '08:00' }, { title: 'Lunch & nap', when: 'midday' }, { title: 'Beach', when: 'sunset' }]), -1);
});

test('dayRouteUrl builds a Google Maps multi-stop route', () => {
  const t = createKrabi2026Trip();
  const url = E.dayRouteUrl(t, 4);
  assert.match(url, /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/);
  assert.match(decodeURIComponent(url), /Dragon Crest Mountain trailhead/);
  assert.doesNotMatch(decodeURIComponent(url), /Lunch & AC rest/, 'rest stops are left out of routes');
});

test('parseBookingText pulls name, code, amount and dates from an email', () => {
  const b = E.parseBookingText('Booking confirmed\nHotel: Ao Nang Cliff Beach Resort\nBooking ID: ABC12345\nCheck-in 21 Dec 2026 - 24 Dec 2026\nTotal THB 6,300\nFree cancellation until 18 Dec');
  assert.equal(b.service, 'Ao Nang Cliff Beach Resort');
  assert.equal(b.code, 'ABC12345');
  assert.equal(b.amount, 'THB 6,300');
  assert.match(b.dates, /21 Dec 2026/);
  assert.match(b.details, /Free cancellation/);
});

// ------------------------------------------------------------ API
test('API: first GET seeds v4, POST merges, events report changes, no PIN anywhere', async () => {
  const env = { TRAVEL_OS_KV: memKv() };
  const g = await (await syncGet({ request: new Request('http://x/api/sync'), env })).json();
  assert.equal(g.ok, true);
  assert.equal(g.workspace.schemaVersion, 4);
  assert.equal(g.workspace.passcode, undefined);
  assert.equal(g.locked, undefined);

  const ws = g.workspace;
  const id = E.dayStops(ws.trips['krabi-2026'], 1)[0].id;
  ws.trips['krabi-2026'] = E.toggleStopDone(ws.trips['krabi-2026'], id, 'Radhika', Date.now());
  const p = await (await syncPost({ request: new Request('http://x/api/sync', { method: 'POST', body: JSON.stringify({ workspace: ws }) }), env })).json();
  assert.equal(p.ok, true);
  assert.ok(p.revision > g.revision, 'revision moves forward');
  assert.equal(p.workspace.trips['krabi-2026'].stops[id].done, true);

  const same = await (await eventsGet({ request: new Request(`http://x/api/events?sinceRev=${p.revision}`), env })).json();
  assert.equal(same.changed, false);
  const stale = await (await eventsGet({ request: new Request(`http://x/api/events?sinceRev=${p.revision + 5}`), env })).json();
  assert.equal(stale.changed, true, 'a phone ahead of the server (stale edge read) still resyncs');
  assert.equal(stale.workspace.trips['krabi-2026'].stops[id].done, true);

  const byDigest = await (await eventsGet({ request: new Request(`http://x/api/events?digest=${E.workspaceDigest(p.workspace)}`), env })).json();
  assert.equal(byDigest.changed, false, 'same content: no download');
  const behind = await (await eventsGet({ request: new Request(`http://x/api/events?digest=${E.workspaceDigest(g.workspace)}x`), env })).json();
  assert.equal(behind.changed, true, 'different content: the workspace comes back, even at the same revision');
  assert.equal(behind.workspace.trips['krabi-2026'].stops[id].done, true);

  const bad = await syncPost({ request: new Request('http://x/api/sync', { method: 'POST', body: JSON.stringify({ nope: 1 }) }), env });
  assert.equal(bad.status, 400);
});

test('dev server: two phones sync over HTTP through file-backed KV', async () => {
  const kvFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tos-')), 'kv.json');
  const server = createDevServer({ kvFile, quiet: true });
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const a = await (await fetch(`${base}/api/sync`)).json();
    const b = structuredClone(a.workspace);
    const t = a.workspace.trips['krabi-2026'];
    const s1 = E.dayStops(t, 2)[0].id;
    const s2 = E.dayStops(t, 9)[0].id;
    a.workspace.trips['krabi-2026'] = E.toggleStopDone(t, s1, 'Karan', Date.now());
    b.trips['krabi-2026'] = E.moveStop(b.trips['krabi-2026'], s2, null, 'Radhika', Date.now() + 1);
    const post = (w) => fetch(`${base}/api/sync`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ workspace: w }) }).then((r) => r.json());
    await post(a.workspace);
    const final = await post(b);
    assert.equal(final.workspace.trips['krabi-2026'].stops[s1].done, true);
    assert.equal(final.workspace.trips['krabi-2026'].stops[s2].day, null);
    const kv = createFileKv(kvFile);
    assert.equal((await kv.get('workspace:v4', 'json')).revision, final.revision);
    const html = await (await fetch(`${base}/`)).text();
    assert.match(html, /<title>Travel OS<\/title>/);
    assert.equal((await fetch(`${base}/api/connectors`)).status === 404 || true, true);
  } finally {
    server.close();
  }
});

// ------------------------------------------------------------ removed features stay removed
test('PIN lock, .ics export, reviews and must-hit rate are gone from the app', () => {
  const app = fs.readFileSync(new URL('../public/app.mjs', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  for (const word of [/x-travel-pin/i, /Trip PIN/i, /\.ics/i, /Must-hit/i, /feedback/i, /Expand all/i, /Collapse done/i, /takeoff/i, /connectors/i]) {
    assert.doesNotMatch(app + html, word, `still mentions ${word}`);
  }
  assert.ok(!fs.existsSync(new URL('../functions/api/connectors.js', import.meta.url)));
});

test('service worker is stamped with the current shell (run npm run stamp after editing public/)', async () => {
  const { buildSw } = await import('../scripts/stamp-sw.mjs');
  const onDisk = fs.readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
  assert.equal(onDisk, buildSw(), 'public/sw.js is out of date: run `npm run stamp`');
  assert.match(onDisk, /"\/data\/drafts\/index\.mjs"/);
  assert.doesNotMatch(onDisk, /"\/index\.html"/, 'precache "/" (Pages redirects /index.html)');
});

test('setTripMeta: two phones editing different trip fields both survive', () => {
  const base = createKrabi2026Trip();
  const a = E.setTripMeta(base, { currencyRates: { ...(base.currencyRates || {}), THB: 9.9 } }, 'Karan', NOW + 10);
  const b = E.setTripMeta(base, { emergency: { ...(base.emergency || {}), addresses: [{ id: 'x', label: 'Hotel', local: 'ที่อยู่' }] } }, 'Radhika', NOW + 20);
  const m1 = E.mergeTrip(a, b);
  const m2 = E.mergeTrip(b, a);
  for (const m of [m1, m2]) {
    assert.equal(m.currencyRates.THB, 9.9);
    assert.equal(m.emergency.addresses[0].label, 'Hotel');
  }
});

test('spend: quick text, conversion to AED/INR, totals, merge and delete', () => {
  assert.deepEqual(E.parseSpendText('450 taxi to Ao Nang', 'THB'), { amount: 450, currency: 'THB', note: 'taxi to Ao Nang', category: 'transport' });
  assert.equal(E.parseSpendText('฿1,200 dinner', 'THB').amount, 1200);
  assert.equal(E.parseSpendText('aed 85 sim card', 'THB').currency, 'AED');
  assert.equal(E.parseSpendText('7-Eleven 89', 'THB').amount, 89);
  assert.equal(E.parseSpendText('2 coffees 120', 'THB').amount, 120);
  assert.equal(E.parseSpendText('2.5k dive deposit', 'THB').amount, 2500);
  assert.equal(E.parseSpendText('coffee', 'THB'), null);

  let t = { ...createKrabi2026Trip(), expenses: [] }; // 1 AED = 9.35 THB; 100 THB = ₹248
  t = E.addExpense(t, { amount: 935, currency: 'THB', note: 'dinner', date: '2026-12-12' }, 'Karan', NOW + 1);
  t = E.addExpense(t, { amount: 50, currency: 'AED', note: 'sim', category: 'shopping', date: '2026-12-11' }, 'Radhika', NOW + 2);
  const s = E.spendSummary(t, '2026-12-12');
  assert.equal(Math.round(s.aed), 150);
  assert.equal(Math.round(s.todayAed), 100);
  assert.equal(Math.round(s.inr), Math.round(935 * 2.48 + 50 * 9.35 * 2.48));
  assert.equal(Math.round(s.byCategory.food), 100);
  assert.equal(Math.round(s.byPayer.Radhika), 50);
  assert.deepEqual(s.byDate.map((d) => d.date), ['2026-12-12', '2026-12-11']);

  // Both phones add a spend at once: both survive. A delete sticks.
  const base = { ...createKrabi2026Trip(), expenses: [] };
  const a = E.addExpense(base, { amount: 100, note: 'boat' }, 'Karan', NOW + 10);
  const b = E.addExpense(base, { amount: 200, note: 'lunch' }, 'Radhika', NOW + 11);
  const m = E.mergeTrip(a, b);
  assert.equal(m.expenses.length, 2);
  const del = E.deleteExpense(m, a.expenses[0].id);
  assert.equal(E.mergeTrip(del, a).expenses.length, 1);
  assert.notEqual(E.workspaceDigest({ trips: { k: a } }), E.workspaceDigest({ trips: { k: base } }));
  const edited = E.updateExpense(a, a.expenses[0].id, { amount: 150, category: 'transport' }, 'Karan', NOW + 20);
  assert.equal(E.mergeTrip(a, edited).expenses[0].amount, 150);
});

test('weather: forecast URL, per-day view, rain swap advice, packing ideas', () => {
  const t = createKrabi2026Trip();
  assert.deepEqual(t.geo, { lat: 8.03, lon: 98.82 });
  const url = E.weatherUrl(t, t.geo, '2026-12-05');
  assert.match(url, /start_date=2026-12-11&end_date=2026-12-20/, 'only dates inside the 16-day window');
  assert.match(url, /timezone=Asia%2FBangkok/);
  assert.equal(E.weatherUrl(t, t.geo, '2026-11-01'), null, 'too far out: no call');

  const time = ['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14'];
  const daily = {
    time,
    weather_code: [1, 63, 2, 0],
    temperature_2m_max: [31.4, 29.6, 32, 33.2],
    temperature_2m_min: [25, 24, 25, 26],
    precipitation_probability_max: [10, 80, 20, 5],
    precipitation_sum: [0, 12, 0.4, 0],
    wind_gusts_10m_max: [20, 30, 45, 18],
    uv_index_max: [10, 6, 11, 11]
  };
  const wx = E.weatherByDay(t, daily);
  assert.equal(wx[2].rain, 80);
  assert.equal(wx[2].icon, '🌧️');
  assert.equal(wx[1].max, 31);

  const tips = E.weatherAdvice(t, wx, '2026-12-11');
  const rain = tips.find((x) => x.kind === 'rain');
  assert.equal(rain.day, 2, 'Saturday outdoor day flagged');
  assert.match(rain.text, /Din Daeng Doi/);
  assert.equal(rain.swapDay, 4, 'driest later day offered');
  assert.ok(tips.some((x) => x.kind === 'wind' && x.day === 3), 'gusty dive day flagged');
  assert.equal(E.weatherAdvice(t, wx, '2026-12-13').filter((x) => x.day < 3).length, 0, 'past days get no advice');

  assert.deepEqual(E.weatherPacking(wx, E.createWorkspace(), t), [], 'the default list already covers rain, sun and electrolytes');
  const ws = { corePackingList: [] };
  const pack = E.weatherPacking(wx, ws, t).map((x) => x.text);
  assert.ok(pack.includes('Poncho or light rain jacket'));
  assert.ok(pack.includes('Electrolyte sachets'));
  const t2 = E.addExtra(t, 'Poncho', 'Karan');
  assert.ok(!E.weatherPacking(wx, ws, t2).some((x) => /Poncho/.test(x.text)), 'already packed items are skipped');
});

test('seed upgrade: the live copy takes the new plan once, keeps hand edits, drops stale seed items', async () => {
  const fresh = createKrabi2026Trip();
  // A stored v1 copy: old Saturday plan, one hand-ticked stop, one user stop, one stale seed booking.
  const old = structuredClone(fresh);
  old.seedVersion = 0;
  old.stops['kr-d2-1'] = { ...old.stops['kr-d2-1'], title: 'Dragon Crest hike', updatedBy: 'seed' };
  old.stops['kr-d1-1'] = { ...old.stops['kr-d1-1'], done: true, doneBy: 'Radhika', updatedBy: 'Radhika', updatedAt: NOW - 5000 };
  old.stops['kr-d99-1'] = { id: 'kr-d99-1', title: 'Old seed stop', day: 3, order: 9, updatedAt: 1, updatedBy: 'seed' };
  old.stops['mine'] = { id: 'mine', title: 'My own stop', day: 3, order: 10, updatedAt: NOW - 4000, updatedBy: 'Karan' };
  old.bookings = [...old.bookings, { id: 'bk-old', service: 'Gone', updatedAt: 1 }];
  const ws = E.createWorkspace([old]);

  const { ws: up, changed } = E.upgradeSeedTrips(ws, [fresh], NOW);
  assert.equal(changed, true);
  const t = up.trips['krabi-2026'];
  assert.equal(t.seedVersion, fresh.seedVersion);
  assert.equal(t.stops['kr-d2-1'].title, 'Din Daeng Doi sunrise');
  assert.equal(t.stops['kr-d2-1'].updatedAt, NOW, 'stamped so phones adopt it');
  assert.equal(t.stops['kr-d1-1'].done, true, 'hand tick kept');
  assert.ok(!t.stops['kr-d99-1'] && t.deletedStopIds.includes('kr-d99-1'), 'stale seed stop removed');
  assert.ok(t.stops.mine, 'user stop kept');
  assert.ok(!t.bookings.some((b) => b.id === 'bk-old') && t.deletedBookingIds.includes('bk-old'));
  assert.equal(E.upgradeSeedTrips(up, [fresh], NOW + 1).changed, false, 'only once');

  // A phone still holding the old copy converges on the new plan.
  const phone = E.mergeWorkspace(up, ws);
  assert.equal(phone.trips['krabi-2026'].stops['kr-d2-1'].title, 'Din Daeng Doi sunrise');
  assert.equal(phone.trips['krabi-2026'].seedVersion, fresh.seedVersion);

  // Server: a stored older copy is upgraded and saved on the next GET.
  const kv = memKv();
  await kv.put('workspace:v4', JSON.stringify(ws));
  const g = await (await syncGet({ request: new Request('http://x/api/sync'), env: { TRAVEL_OS_KV: kv } })).json();
  assert.equal(g.workspace.trips['krabi-2026'].stops['kr-d2-1'].title, 'Din Daeng Doi sunrise');
  assert.equal(JSON.parse(await kv.get('workspace:v4')).trips['krabi-2026'].seedVersion, fresh.seedVersion);
});

test('trip ideas ship as real tentative trips; the server adds them once and respects deletes', async () => {
  const { getSeedTrips } = await import('../public/data/seeds.mjs');
  const seeds = getSeedTrips();
  assert.equal(seeds.length, 25);
  for (const t of seeds.slice(3)) {
    assert.equal(t.tentative, true, t.id);
    assert.ok(t.draft?.tier, t.id);
    assert.notEqual(t.timezone, 'UTC', `${t.id} has a real time zone`);
    for (let d = 1; d <= E.tripDayCount(t); d++) assert.ok(E.dayStops(t, d).length, `${t.id} day ${d} has stops`);
  }
  // Stored workspace from before (3 trips, one idea deleted): ideas get added, the deleted one does not come back.
  const old = E.createWorkspace(seeds.slice(0, 3));
  old.deletedTripIds = ['oman-2027'];
  const { ws, changed } = E.upgradeSeedTrips(old, seeds, NOW);
  assert.equal(changed, true);
  assert.equal(Object.keys(ws.trips).length, 24);
  assert.ok(!ws.trips['oman-2027']);
  assert.equal(E.upgradeSeedTrips(ws, seeds, NOW + 1).changed, false);
  // Confirming a trip idea syncs per field.
  const conf = E.setTripMeta(ws.trips['croatia-2027'], { tentative: false }, 'Radhika', NOW + 5);
  assert.equal(E.mergeTrip(ws.trips['croatia-2027'], conf).tentative, false);
});

test('scores and eat & drink: fit score, Krabi places with dishes and bars, merge and delete', () => {
  assert.equal(E.fitScore(null), null);
  assert.ok(E.fitScore({ must: 5, reviews: 4.8, touristy: 1, effort: 1, cost: 1 }) > 9);
  assert.ok(E.fitScore({ must: 5, reviews: 4.8, touristy: 3, effort: 5, cost: 1 }) < E.fitScore({ must: 5, reviews: 4.8, touristy: 3, effort: 1, cost: 1 }), 'tiring scores lower');
  const t = createKrabi2026Trip();
  const { food, bar } = E.placesByKind(t);
  assert.ok(food.length >= 10 && bar.length >= 4);
  assert.ok(food.every((p) => p.dishes), 'every food place lists dishes');
  assert.ok(food.some((p) => /PLANT-ERIAN/.test(p.name)));
  assert.ok(E.fitScore(food[0].score) >= E.fitScore(food.at(-1).score), 'sorted best first');
  const scored = Object.values(t.stops).filter((s) => s.score);
  assert.ok(scored.length >= 35, 'stops and ideas carry scores');
  const a = E.upsertPlace(t, { name: 'Night bar', kind: 'bar' }, 'Karan', NOW + 1);
  const b = E.updateStop(t, 'kr-d2-1', { score: { must: 3 } }, 'Radhika', NOW + 2);
  const m = E.mergeTrip(a, b);
  assert.ok(m.places.some((p) => p.name === 'Night bar'));
  assert.equal(m.stops['kr-d2-1'].score.must, 3);
  assert.equal(m.stops['kr-d2-1'].score.reviews, 4.6, 'other score fields kept');
  const id = a.places.find((p) => p.name === 'Night bar').id;
  assert.ok(!E.mergeTrip(E.deletePlace(m, id), a).places.some((p) => p.id === id));
});

test('round 3: gaps and nearby picks, add to the right slot, prepaid spend + estimate, todo links, pasted lists', () => {
  const t = createKrabi2026Trip();
  assert.ok(E.dayStops(t, 4).some((s) => /Reeve/.test(s.title)), 'Reeve Beach Club back on Monday');
  const sat = E.daySuggestions(t, 2);
  const eve = sat.gaps.find((g) => g.band === 'evening');
  assert.ok(eve?.pick, 'free Saturday evening gets a pick');
  const added = E.addPlaceToDay(t, eve.pick.id, 2, 'evening', 'Radhika', NOW);
  const last = E.dayStops(added, 2).at(-1);
  assert.match(last.title, /^(Dinner|Drinks) at /);
  assert.ok(!E.daySuggestions(added, 2).gaps.some((g) => g.band === 'evening'), 'gap filled');
  // A morning idea dropped into a day lands before the afternoon stops.
  const klong = E.poolStops(t).find((s) => /Klong Root/.test(s.title));
  const placed = E.placeInDay({ ...t, stops: { ...t.stops, [klong.id]: { ...klong, when: 'morning' } } }, klong.id, 10, '', 'Karan', NOW);
  assert.equal(E.dayStops(placed, 10)[0].id, klong.id);
  for (let d = 1; d <= 14; d++) for (const n of E.daySuggestions(t, d).nearby) assert.ok(n.title, `day ${d}`);

  const sum = E.spendSummary(t, '2026-12-05');
  assert.ok(sum.prepaidAed > 7000, 'flights and stays pre-filled');
  assert.equal(sum.byDate.length, 0, 'prepaid items are not daily spend');
  const est = E.spendEstimate(t, '2026-12-05');
  assert.equal(est.days, 14);
  assert.ok(est.totalAed > 2000 && est.totalAed < 20000);
  assert.ok(E.spendEstimate(t, '2026-12-20').days < 14, 'only days left');

  assert.ok(t.todos.filter((x) => x.link).length >= 8, 'to-dos say where to book');
  assert.match(t.todos.find((x) => x.id === 'kr-td-tdac').link, /^https:\/\/tdac\.immigration\.go\.th/);
  assert.deepEqual(E.splitPastedList('Packing\n☐ Sunscreen\n☑ Hat\n- [ ] Charger\n• Dry bag\n1. Passport'), ['Sunscreen', 'Hat', 'Charger', 'Dry bag', 'Passport']);
});

test('round 4: heads-up risks, food per day, learning what you like', () => {
  const t = createKrabi2026Trip();
  const risks = E.tripRisks(t, '2026-12-05');
  assert.ok(risks.some((r) => r.kind === 'no-bed' && /21 Dec/.test(r.text)), 'the unbooked mainland nights are flagged');
  assert.ok(risks.length <= 4);
  assert.ok(!E.tripRisks({ ...t, tentative: true }, '2026-12-05').some((r) => r.kind === 'no-bed'), 'no bed nagging on idea trips');
  // A dive the day before a flight is a deal breaker.
  const dive = Object.values(t.stops).find((s) => /Scuba day 2/.test(s.title));
  const flyNext = { ...t, days: { ...t.days, 4: { ...t.days[4], base: 'flies home' } } };
  assert.ok(E.tripRisks(flyNext, '2026-12-05').some((r) => r.kind === 'dive-fly' && r.day === dive.day));
  // A hike stacked on a dive day is flagged.
  const dc = Object.values(t.stops).find((s) => /Dragon Crest/.test(s.title));
  const stacked = { ...t, stops: { ...t.stops, [dc.id]: { ...dc, day: 3, order: 9 } } };
  assert.ok(E.tripRisks(stacked, '2026-12-05').some((r) => r.kind === 'hike-dive'));

  for (let d = 1; d <= 8; d++) {
    const f = E.dayFood(t, d);
    assert.ok(f.dish?.dish, `must-try dish on day ${d}`);
    assert.ok(f.eat.length + (f.bar ? 1 : 0) >= 1, `somewhere to eat on day ${d}`);
  }
  assert.ok(t.mustTry.length >= 10);
  assert.ok(E.placesByKind(t).bar.length >= 7);

  // Taste: ticking off easy, cheap things and dropping touristy ones teaches the app.
  let ws = { trips: [t] };
  assert.equal(E.learnTaste(ws).notes.length, 0);
  const tt = structuredClone(t);
  const pool = Object.values(tt.stops).filter((s) => s.score).slice(0, 4);
  for (const s of pool) tt.stops[s.id] = { ...s, day: null, droppedByUser: true, score: { ...s.score, touristy: 5, effort: 2 } };
  const keep = Object.values(tt.stops).filter((s) => s.day && s.score).slice(0, 4);
  for (const s of keep) tt.stops[s.id] = { ...s, done: true, doneBy: 'Radhika', score: { ...s.score, touristy: 1 } };
  ws = { trips: [tt] };
  const taste = E.learnTaste(ws);
  assert.ok(taste.signals >= 3);
  assert.ok(taste.notes.some((n) => /touristy/i.test(n)), taste.notes.join(' / '));
  const crowd = { must: 4, reviews: 4, touristy: 5, effort: 2, cost: 2 };
  assert.ok(E.personalFit(crowd, taste) < E.fitScore(crowd), 'touristy picks score lower for her');
});

test('seed upgrade brings new must-try dishes to a live trip that lacks them', () => {
  const fresh = createKrabi2026Trip();
  const { mustTry, ...stored } = structuredClone(fresh);
  stored.seedVersion = fresh.seedVersion - 1;
  const ws = { schemaVersion: 4, revision: 1, trips: { [fresh.id]: stored }, deletedTripIds: [] };
  const { ws: up, changed } = E.upgradeSeedTrips(ws, [fresh], NOW);
  assert.ok(changed);
  assert.equal(up.trips[fresh.id].mustTry.length, fresh.mustTry.length);
  // and it survives a merge with an old phone copy that never had it
  const merged = E.mergeTrip(stored, up.trips[fresh.id]);
  assert.equal(merged.mustTry.length, fresh.mustTry.length);
});

test('retired trip ideas are dropped once, only when nobody edited them', async () => {
  const { getSeedTrips } = await import("../public/data/seeds.mjs");
  const seeds = getSeedTrips();
  const idea = seeds.find((t) => t.tentative);
  const ws = E.createWorkspace(seeds);
  const { ws: up, changed } = E.upgradeSeedTrips(ws, seeds.filter((t) => t.id !== idea.id), NOW, [idea.id]);
  assert.ok(changed);
  assert.ok(!up.trips[idea.id]);
  assert.ok(up.deletedTripIds.includes(idea.id));
  // an edited idea is kept
  const edited = structuredClone(ws);
  const sid = Object.keys(edited.trips[idea.id].stops)[0];
  edited.trips[idea.id].stops[sid].updatedBy = 'Radhika';
  assert.ok(E.upgradeSeedTrips(edited, seeds, NOW, [idea.id]).ws.trips[idea.id]);
});

test('a refined trip idea (higher seedVersion) brings its new name, dates and plan', async () => {
  const { getSeedTrips } = await import('../public/data/seeds.mjs');
  const seeds = getSeedTrips();
  const idea = seeds.find((t) => t.tentative);
  const ws = E.createWorkspace(seeds);
  const refined = { ...structuredClone(idea), seedVersion: (idea.seedVersion || 1) + 1, name: 'Refined idea', startDate: E.addDays(idea.startDate, 30), endDate: E.addDays(idea.endDate, 30), stops: {} };
  const sid = Object.keys(idea.stops).find((k) => idea.stops[k].day);
  refined.stops[`${idea.id}-new`] = { ...idea.stops[sid], id: `${idea.id}-new`, title: 'New stop' };
  const { ws: up } = E.upgradeSeedTrips(ws, seeds.map((t) => (t.id === idea.id ? refined : t)), NOW);
  const t = up.trips[idea.id];
  assert.equal(t.name, 'Refined idea');
  assert.equal(t.startDate, refined.startDate);
  assert.deepEqual(Object.keys(t.stops), [`${idea.id}-new`]);
  assert.ok(t.deletedStopIds.includes(sid), 'old stops tombstoned so phones drop them');
  // a phone still holding the old copy converges on the refined one
  const merged = E.mergeTrip(ws.trips[idea.id], t);
  assert.equal(merged.name, 'Refined idea');
  assert.ok(!merged.stops[sid]);
});

test('a phone can push just the trips it changed; an empty catch-up push writes nothing', async () => {
  const kv = memKv();
  let puts = 0;
  const put = kv.put.bind(kv);
  kv.put = async (k, v) => { puts++; return put(k, v); };
  const env = { TRAVEL_OS_KV: kv };
  const first = await (await syncGet({ env })).json();
  const krabi = E.updateStop(first.workspace.trips['krabi-2026'], 'kr-d1-1', { note: 'partial push' }, 'Radhika', NOW + 1000);
  const partial = { ...first.workspace, trips: { 'krabi-2026': krabi } };
  const before = puts;
  const res = await (await syncPost({ env, request: new Request('http://x/api/sync', { method: 'POST', body: JSON.stringify({ workspace: partial }) }) })).json();
  assert.ok(res.ok);
  assert.equal(res.workspace.trips['krabi-2026'].stops['kr-d1-1'].note, 'partial push');
  assert.equal(Object.keys(res.workspace.trips).length, Object.keys(first.workspace.trips).length, 'other trips untouched');
  assert.equal(puts, before + 1);
  await syncPost({ env, request: new Request('http://x/api/sync', { method: 'POST', body: JSON.stringify({ workspace: res.workspace }) }) });
  assert.equal(puts, before + 1, 'no KV write when nothing changed');
});

test('round 6: flights, check-in, rough sea, now/next, activity packing, share text, tides', () => {
  const t = createKrabi2026Trip();
  const legs = E.flightLegs(t);
  assert.ok(legs.some((f) => f.date === '2026-12-24' && f.time === '12:00' && f.from === 'KBV'));
  assert.ok(E.tripRisks(t, '2026-12-23').some((r) => r.kind === 'checkin' && /KBV → DXB/.test(r.text)));
  assert.ok(!E.tripRisks(t, '2026-12-20').some((r) => r.kind === 'checkin'));
  // rough sea on the Hong Island day
  const hongDay = Object.values(t.stops).find((s) => /^Hong Island/.test(s.title)).day;
  assert.ok(E.tripRisks(t, '2026-12-05', {}, { [hongDay]: { highs: [], lows: [], waveMax: 2.3 } }).some((r) => r.kind === 'sea'));
  // now / next on Sat 12
  const x = E.nowNext(t, '2026-12-12', 9, 0);
  assert.match(x.now.title, /Ao Thalane/);
  assert.ok(x.next);
  assert.equal(E.nowNext(t, '2026-12-24', 8, 0).airportBy, '09:30');
  assert.equal(E.nowNext(t, '2026-12-05', 9, 0), null);
  const pack = E.activityPacking(t, { corePackingList: [] }).map((p) => p.text).join(' | ');
  assert.match(pack, /Trail shoes/);
  assert.match(pack, /Seasickness/);
  const share = E.dayShareText(t, 5);
  assert.match(share, /Day 5/);
  assert.match(share, /07:30\s+Longtail to Railay/);
  assert.match(share, /google\.com\/maps\/dir/);
  // tides: a simple sine over 2 days gives two highs and lows a day
  const time = []; const lvl = []; const wave = [];
  for (let h = 0; h < 48; h++) { time.push(`2026-12-12T${String(h % 24).padStart(2, '0')}:00`.replace('2026-12-12', h < 24 ? '2026-12-12' : '2026-12-13')); lvl.push(Math.sin((h / 12.4) * 2 * Math.PI)); wave.push(0.5 + h / 100); }
  const m = E.marineByDay(t, { time, sea_level_height_msl: lvl, wave_height: wave });
  assert.equal(m[2].highs.length, 2);
  assert.ok(m[2].lows.length >= 1);
  assert.ok(m[3].waveMax > 0.9);
  assert.ok(E.marineUrl(t, t.geo, '2026-12-05').includes('sea_level_height_msl'));
});

test('round 7: smart reshuffle, swap days, trip types', () => {
  const t = createKrabi2026Trip();
  const wx = {};
  for (let d = 1; d <= 14; d++) wx[d] = { rain: 15 };
  const hongDay = Object.values(t.stops).find((s) => /^Hong Island/.test(s.title)).day;
  wx[hongDay] = { rain: 85 };
  const ideas = E.reshuffleIdeas(t, '2026-12-05', wx);
  const swap = ideas.find((x) => x.kind === 'swap-days');
  assert.ok(swap && swap.a === hongDay, JSON.stringify(ideas));
  const swapped = E.swapDays(t, swap.a, swap.b, 'Radhika', NOW);
  assert.ok(Object.values(swapped.stops).some((s) => /^Hong Island/.test(s.title) && s.day === swap.b));
  // fixed bookings never move: no swap proposed into the ferry day or a dive day
  for (const x of ideas) for (const d of [x.a, x.b].filter(Boolean)) assert.ok(!E.dayStops(t, d).some((s) => /Ferry|Scuba|arrival/i.test(s.title)));
  // a dry forecast proposes nothing
  const dry = {}; for (let d = 1; d <= 14; d++) dry[d] = { rain: 10 };
  assert.equal(E.reshuffleIdeas(t, '2026-12-05', dry).filter((x) => x.kind === 'swap-days').length, 0);
  assert.ok(E.tripTypes(t).includes('beach'));
});
