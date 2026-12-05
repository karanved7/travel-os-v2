// Draft (tentative, unbooked) future trips. Plain data only, safe to import anywhere.
// Each draft: { id, name, destination, flag, status:'draft', tentative:true, seedVersion?, startDate, endDate,
//   idealNights, bestSeason, whyTheseDates, currency, travelers, flights, budgetNote, vegNotes,
//   visaNote, bookingTips[], sources[], planText }  planText = one "Ddd, D Mon YYYY (Base): A → B" line per day.
// seedVersion: bump when a draft is refined so stored copies refresh.
import { portoAzores2027 } from './porto-azores-2027.mjs';
import { ausNz2027 } from './aus-nz-2027.mjs';
import { philippines2028 } from './philippines-2028.mjs';
import { bucketListTrips } from './bucket-list.mjs';

// Priority trips first, then bucket-list drafts (tier: 'bucket-list'), all sorted by start date.
export const draftTrips = [portoAzores2027, ausNz2027, philippines2028, ...bucketListTrips]
  .sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)));

// Drafts that were merged into others on 5 Dec 2026: Croatia and Capri into porto-azores-2027 (Europe Summer 2027),
// New Zealand into aus-nz-2027. Stored copies of these should be removed if nobody has edited them.
export const retiredDraftIds = ['croatia-2027', 'capri-amalfi-2029', 'new-zealand-2030'];
