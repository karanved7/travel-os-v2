import test from 'node:test';
import assert from 'node:assert/strict';
import { draftTrips } from '../public/data/drafts/index.mjs';
import { createKrabi2026Trip } from '../public/data/krabi-2026.mjs';
import { createBaku2027Trip } from '../public/data/baku-2027.mjs';
import { createAntalya2027Trip } from '../public/data/antalya-2027.mjs';
import * as engine from '../public/lib/engine.mjs';

const MONTHS = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const iso = (d) => d.toISOString().slice(0, 10);
const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

function planDays(planText) {
  return planText.split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((line) => {
    const m = line.match(/^(Sun|Mon|Tue|Wed|Thu|Fri|Sat), (\d{1,2}) ([A-Z][a-z]{2}) (\d{4}) \(([^)]+)\): (.+)$/);
    assert.ok(m, `bad plan line: ${line}`);
    const date = new Date(Date.UTC(+m[4], MONTHS[m[3]], +m[2]));
    assert.equal(DAYS[date.getUTCDay()], m[1], `weekday wrong: ${line}`);
    const stops = m[6].split(' → ').map((s) => s.trim());
    assert.ok(stops.every(Boolean), `empty stop: ${line}`);
    return { date: iso(date), base: m[5], stops };
  });
}

test('draft trips: ids unique, required fields present, marked draft + tentative', () => {
  const ids = new Set();
  for (const t of draftTrips) {
    assert.ok(!ids.has(t.id), `duplicate id ${t.id}`);
    ids.add(t.id);
    for (const k of ['name', 'destination', 'flag', 'bestSeason', 'currency', 'flights', 'vegNotes']) {
      assert.ok(typeof t[k] === 'string' && t[k].length > 0, `${t.id} missing ${k}`);
    }
    assert.equal(t.status, 'draft');
    assert.equal(t.tentative, true);
    assert.ok(Number.isInteger(t.idealNights) && t.idealNights > 0, `${t.id} idealNights`);
    assert.deepEqual(t.travelers, ['Karan', 'Radhika']);
  }
});

test('dated drafts: planText has one line per day from startDate to endDate, weekdays correct', () => {
  for (const t of draftTrips.filter((d) => d.startDate)) {
    assert.match(t.startDate, ISO_RE);
    assert.match(t.endDate, ISO_RE);
    assert.ok(t.startDate > '2027-05-31', `${t.id} should be after May 2027`);
    const days = planDays(t.planText);
    assert.equal(days[0].date, t.startDate, `${t.id} first plan day`);
    assert.equal(days.at(-1).date, t.endDate, `${t.id} last plan day`);
    for (let i = 1; i < days.length; i++) {
      const prev = new Date(days[i - 1].date + 'T00:00:00Z');
      prev.setUTCDate(prev.getUTCDate() + 1);
      assert.equal(days[i].date, iso(prev), `${t.id} gap/duplicate at ${days[i].date}`);
    }
    const nights = (Date.parse(t.endDate) - Date.parse(t.startDate)) / 86400000;
    assert.ok(Math.abs(nights - t.idealNights) <= 1, `${t.id}: ${nights} nights vs idealNights ${t.idealNights}`);
  }
});

test('no trip dates overlap (drafts + booked trips)', () => {
  const all = [createKrabi2026Trip(), createBaku2027Trip(), createAntalya2027Trip(), ...draftTrips]
    .filter((t) => t.startDate)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  for (let i = 1; i < all.length; i++) {
    assert.ok(all[i].startDate > all[i - 1].endDate, `${all[i - 1].id} overlaps ${all[i].id}`);
  }
});

test('engine importer (when present) parses every draft planText without errors', { skip: typeof engine.parsePlanText !== 'function' }, () => {
  for (const t of draftTrips.filter((d) => d.planText)) {
    const res = engine.parsePlanText(t.planText);
    const errors = res?.errors ?? [];
    assert.equal(errors.length, 0, `${t.id}: ${JSON.stringify(errors.slice(0, 3))}`);
  }
});

test('retired drafts are gone from draftTrips', async () => {
  const { retiredDraftIds } = await import('../public/data/drafts/index.mjs');
  assert.ok(Array.isArray(retiredDraftIds));
  for (const id of retiredDraftIds) assert.ok(!draftTrips.some((t) => t.id === id), `${id} still listed`);
});
