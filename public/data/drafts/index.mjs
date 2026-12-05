// Draft (tentative, unbooked) future trips. Plain data only, safe to import anywhere.
// Each draft: { id, name, destination, flag, status:'draft', tentative:true, startDate, endDate,
//   idealNights, bestSeason, whyTheseDates, currency, travelers, flights, budgetNote, vegNotes,
//   visaNote, bookingTips[], sources[], planText }  planText = one "Ddd, D Mon YYYY (Base): A → B" line per day.
import { portoAzores2027 } from './porto-azores-2027.mjs';
import { croatia2027 } from './croatia-2027.mjs';
import { philippines2028 } from './philippines-2028.mjs';
import { bucketListTrips } from './bucket-list.mjs';

// Priority trips first, then bucket-list drafts (tier: 'bucket-list'), all sorted by start date.
export const draftTrips = [portoAzores2027, croatia2027, philippines2028, ...bucketListTrips]
  .sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)));

// Draft ids that were merged into others or dropped. The server removes a stored copy once if nobody edited it.
export const retiredDraftIds = [];
