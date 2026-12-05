// Every trip the app ships with: the booked trips plus each trip idea as a real (tentative) trip.
// Used by the server (first seed and one-time upgrades) and by a phone opening the app for the first time.
import { createTripFromPlan, parsePlanText, tzForFlag } from '../lib/engine.mjs';
import { createKrabi2026Trip } from './krabi-2026.mjs';
import { createBaku2027Trip } from './baku-2027.mjs';
import { createAntalya2027Trip } from './antalya-2027.mjs';
import { draftTrips, retiredDraftIds } from './drafts/index.mjs';

const DRAFT_SEED_TS = 1796083200000; // 1 Dec 2026, in the past so phone and server seeds agree

export function draftToTrip(d) {
  const hot = /3\d°C|hot|heat/i.test(d.bestSeason || '');
  const trip = createTripFromPlan(parsePlanText(d.planText, { refYmd: '2026-12-01' }), {
    id: d.id,
    name: d.name,
    destination: d.destination,
    mapArea: d.destination,
    flag: d.flag,
    timezone: d.timezone || tzForFlag(d.flag),
    currency: d.currency || '',
    travelers: d.travelers,
    heatBreak: hot,
    seedVersion: d.seedVersion || 1
  }, 'seed', DRAFT_SEED_TS, { idFor: (day, n) => `${d.id}-d${day}-${n}` });
  trip.tentative = true;
  trip.draft = {
    tier: d.tier || 'priority',
    region: d.region || '',
    idealNights: d.idealNights || null,
    bestSeason: d.bestSeason || '',
    whyTheseDates: d.whyTheseDates || '',
    flights: d.flights || '',
    budgetNote: d.budgetNote || '',
    vegNotes: d.vegNotes || '',
    visaNote: d.visaNote || '',
    sources: d.sources || []
  };
  trip.todos = (d.bookingTips || []).map((text, i) => ({ id: `${d.id}-tip-${i + 1}`, text, due: '', done: false, doneBy: null, updatedAt: DRAFT_SEED_TS, updatedBy: 'seed' }));
  return trip;
}

/** Seed trip ids that were retired (merged into another idea or dropped). */
export const retiredSeedIds = [...(retiredDraftIds || [])];

export function getSeedTrips() {
  const retired = new Set(retiredSeedIds);
  return [createKrabi2026Trip(), createBaku2027Trip(), createAntalya2027Trip(), ...draftTrips.filter((d) => !retired.has(d.id)).map(draftToTrip)];
}
