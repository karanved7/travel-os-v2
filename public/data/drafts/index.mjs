// Draft (tentative, unbooked) future trips. Plain data only, safe to import anywhere.
// Each draft: { id, name, destination, flag, status:'draft', tentative:true, seedVersion?, startDate, endDate,
//   idealNights, bestSeason, whyTheseDates, currency, travelers, flights, budgetNote, vegNotes,
//   visaNote, bookingTips[] (descending importance: what, where, by when), sources[], planText }
// planText = one "Ddd, D Mon YYYY (Base): A → B" line per day. Bump seedVersion when a draft is refined so stored copies refresh.
import { portoAzores2027 } from './porto-azores-2027.mjs';
import { spain2027 } from './spain-2027.mjs';
import { ausNz2027 } from './aus-nz-2027.mjs';
import { philippines2028 } from './philippines-2028.mjs';
import { croatia2027 } from './croatia-2027.mjs';
import { bucketListTrips } from './bucket-list.mjs';

// Priority trips first, then bucket-list drafts (tier: 'bucket-list'), all sorted by start date.
export const draftTrips = [portoAzores2027, spain2027, ausNz2027, philippines2028, croatia2027, ...bucketListTrips]
  .sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)));

// Trip ideas merged into others (5 Dec 2026): New Zealand → aus-nz-2027. The server drops stored copies nobody edited.
export const retiredDraftIds = ['new-zealand-2030'];
