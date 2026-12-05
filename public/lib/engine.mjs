/**
 * Travel OS engine (schema v4). Pure functions shared by the browser app,
 * the Cloudflare Pages Functions and the Node tests.
 *
 * Trip model: every stop carries its own position ({ day, order }), so a
 * two-phone merge is plain per-stop last-write-wins and a stop can never be
 * duplicated or lost. day === null means the stop sits in the ideas pool.
 */

export const SCHEMA_VERSION = 4;

// ---------------------------------------------------------------- time words
export const WHEN_ORDER = ['early', 'sunrise', 'morning', 'midday', 'afternoon', 'sunset', 'evening', 'night'];
export const WHEN_LABEL = {
  early: 'Early',
  sunrise: 'Sunrise',
  morning: 'Morning',
  midday: 'Midday',
  afternoon: 'Afternoon',
  sunset: 'Sunset',
  evening: 'Evening',
  night: 'Night'
};

const WHEN_PATTERNS = [
  ['early', /\b(early\s*(am|morning)?|earliest(\s+morning)?|dawn)\b/i],
  ['sunrise', /\bsunrise\b/i],
  ['morning', /\b(am|morning|breakfast)\b/i],
  ['midday', /\b(midday|mid-day|noon|lunch)\b/i],
  ['afternoon', /\b(pm|afternoon|late\s+afternoon)\b/i],
  ['sunset', /\b(sunset|golden\s+hour|dusk)\b/i],
  ['evening', /\b(evening|dinner)\b/i],
  ['night', /\b(night|nightlife|bar\s+crawl|party)\b/i]
];

/** Latest time-of-day word found in text, e.g. "late afternoon/sunset" -> "sunset". */
export function whenFromText(text = '') {
  let s = String(text || '');
  let best = '';
  let bestIdx = -1;
  for (const [key, re] of WHEN_PATTERNS) {
    const m = re.exec(s);
    if (!m) continue;
    // blank the match so "early AM" is not read again as "AM"
    s = s.slice(0, m.index) + ' '.repeat(m[0].length) + s.slice(m.index + m[0].length);
    if (m.index > bestIdx || (m.index === bestIdx && WHEN_ORDER.indexOf(key) > WHEN_ORDER.indexOf(best))) {
      best = key;
      bestIdx = m.index;
    }
  }
  return best;
}

/** 0..23.99 sort weight for a stop, from its explicit time or its time-of-day word. */
export function stopHour(stop) {
  const t = String(stop?.time || '');
  const m = t.match(/^(\d{1,2}):(\d{2})$/);
  if (m) return Number(m[1]) + Number(m[2]) / 60;
  const map = { early: 6, sunrise: 6, morning: 9, midday: 13, afternoon: 15, sunset: 18, evening: 19.5, night: 21 };
  return stop?.when && map[stop.when] != null ? map[stop.when] : null;
}

// ---------------------------------------------------------------- dates
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function ymd(y, m, d) {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

export function addDays(ymdStr, n) {
  const dt = new Date(`${ymdStr}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + n);
  return dt.toISOString().slice(0, 10);
}

export function diffDays(a, b) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

export function formatYmd(ymdStr, { weekday = true, year = false } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(ymdStr || ''))) return '';
  const dt = new Date(`${ymdStr}T00:00:00Z`);
  const parts = [];
  if (weekday) parts.push(DOW[dt.getUTCDay()]);
  parts.push(`${dt.getUTCDate()} ${MON[dt.getUTCMonth()]}`);
  if (year) parts.push(String(dt.getUTCFullYear()));
  return parts.join(' ');
}

/** Today's date (YYYY-MM-DD) and hour in a time zone. */
export function nowInZone(timeZone = 'UTC', now = new Date()) {
  try {
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
    const p = Object.fromEntries(fmt.formatToParts(now).map((x) => [x.type, x.value]));
    return { ymd: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) % 24, minute: Number(p.minute) };
  } catch {
    return { ymd: now.toISOString().slice(0, 10), hour: now.getUTCHours(), minute: now.getUTCMinutes() };
  }
}

// ---------------------------------------------------------------- trip helpers
export function tripDayCount(trip) {
  if (!trip?.startDate || !trip?.endDate) return 0;
  return diffDays(trip.startDate, trip.endDate) + 1;
}

export function dayYmd(trip, dayNum) {
  return addDays(trip.startDate, dayNum - 1);
}

export function dayLabel(trip, dayNum) {
  return formatYmd(dayYmd(trip, dayNum));
}

function liveStops(trip) {
  const dead = new Set(trip?.deletedStopIds || []);
  return Object.values(trip?.stops || {}).filter((s) => s && !dead.has(s.id));
}

function byOrder(a, b) {
  return (a.order ?? 0) - (b.order ?? 0) || String(a.id).localeCompare(String(b.id));
}

export function dayStops(trip, dayNum) {
  return liveStops(trip).filter((s) => s.day === dayNum).sort(byOrder);
}

export function poolStops(trip) {
  return liveStops(trip).filter((s) => s.day == null).sort(byOrder);
}

function maxOrder(trip, day) {
  const list = liveStops(trip).filter((s) => (day == null ? s.day == null : s.day === day));
  return list.reduce((m, s) => Math.max(m, s.order ?? 0), 0);
}

function newId(prefix, ts) {
  return `${prefix}-${ts.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function stamp(obj, actor, ts) {
  obj.updatedAt = ts;
  obj.updatedBy = actor;
  return obj;
}

/** Where a day sits relative to today: 'past' | 'today' | 'future'. */
export function dayStatus(trip, dayNum, todayYmd) {
  const d = dayYmd(trip, dayNum);
  if (d < todayYmd) return 'past';
  if (d === todayYmd) return 'today';
  return 'future';
}

/** Upcoming days (today first) and finished days (most recent first). */
export function orderedDays(trip, todayYmd) {
  const n = tripDayCount(trip);
  const upcoming = [];
  const past = [];
  for (let d = 1; d <= n; d++) {
    if (dayStatus(trip, d, todayYmd) === 'past') past.push(d);
    else upcoming.push(d);
  }
  past.reverse();
  return { upcoming, past };
}

/** Index in the day's list before which a "midday heat break" divider belongs, or -1. */
export function heatBreakIndex(trip, stops) {
  if (!trip?.heatBreak || !stops?.length) return -1;
  const restful = /\b(nap|rest|lunch|siesta|spa|massage|pool)\b/i;
  if (stops.some((s) => s.when === 'midday' || restful.test(s.title) || (stopHour(s) != null && stopHour(s) >= 12 && stopHour(s) < 15))) return -1;
  for (let i = 1; i < stops.length; i++) {
    const h = stopHour(stops[i]);
    if (h != null && h >= 15) {
      const before = stops.slice(0, i).map(stopHour);
      if (before.every((x) => x == null || x < 12) && before.some((x) => x != null)) return i;
      return -1;
    }
  }
  return -1;
}

// ---------------------------------------------------------------- stop edits
export function addStop(trip, { day = null, title, time = '', when = '', note = '', cash = '', place = '', veg = '' }, actor = 'Karan', ts = Date.now()) {
  const clean = String(title || '').trim();
  if (!clean) return trip;
  const next = structuredClone(trip);
  next.stops = next.stops || {};
  const id = newId('st', ts);
  next.stops[id] = stamp({
    id,
    title: clean,
    day: day == null ? null : Number(day),
    order: maxOrder(next, day == null ? null : Number(day)) + 1,
    time: normTime(time),
    when: when || whenFromText(clean),
    note,
    cash,
    place,
    veg,
    done: false,
    doneBy: null
  }, actor, ts);
  return next;
}

export function updateStop(trip, id, patch = {}, actor = 'Karan', ts = Date.now()) {
  const cur = trip?.stops?.[id];
  if (!cur) return trip;
  const next = structuredClone(trip);
  const s = next.stops[id];
  for (const k of ['title', 'note', 'cash', 'place', 'veg', 'when']) {
    if (patch[k] !== undefined) s[k] = String(patch[k] ?? '').trim();
  }
  if (patch.time !== undefined) s.time = normTime(patch.time);
  if (patch.score !== undefined) s.score = patch.score ? { ...(s.score || {}), ...patch.score } : null;
  if (!s.title) return trip;
  stamp(s, actor, ts);
  return next;
}

export function toggleStopDone(trip, id, actor = 'Karan', ts = Date.now()) {
  if (!trip?.stops?.[id]) return trip;
  const next = structuredClone(trip);
  const s = next.stops[id];
  s.done = !s.done;
  s.doneBy = s.done ? actor : null;
  stamp(s, actor, ts);
  return next;
}

export function deleteStop(trip, id) {
  if (!trip?.stops?.[id]) return trip;
  const next = structuredClone(trip);
  delete next.stops[id];
  next.deletedStopIds = Array.from(new Set([...(next.deletedStopIds || []), id]));
  return next;
}

/** Swap two stops' places (any day or the pool). */
export function swapStops(trip, aId, bId, actor = 'Karan', ts = Date.now()) {
  if (aId === bId || !trip?.stops?.[aId] || !trip?.stops?.[bId]) return trip;
  const next = structuredClone(trip);
  const a = next.stops[aId];
  const b = next.stops[bId];
  [a.day, b.day] = [b.day, a.day];
  [a.order, b.order] = [b.order, a.order];
  for (const x of [a, b]) {
    if (x.day == null) { x.droppedByUser = true; x.addedByUser = false; }
    else if ((x === a ? b : a).day == null) { x.addedByUser = true; x.droppedByUser = false; }
  }
  stamp(a, actor, ts);
  stamp(b, actor, ts);
  return next;
}

/** Move a stop to the end of a day, or to the pool when day is null. */
export function moveStop(trip, id, day, actor = 'Karan', ts = Date.now()) {
  if (!trip?.stops?.[id]) return trip;
  const next = structuredClone(trip);
  const s = next.stops[id];
  const target = day == null ? null : Number(day);
  if (s.day === target) return trip;
  if (target == null && s.day != null) s.droppedByUser = true;
  if (target != null && s.day == null) { s.addedByUser = true; s.droppedByUser = false; }
  s.day = target;
  s.order = maxOrder(next, target) + 1;
  stamp(s, actor, ts);
  return next;
}

export function updateDayInfo(trip, dayNum, patch = {}, actor = 'Karan', ts = Date.now()) {
  const next = structuredClone(trip);
  next.days = next.days || {};
  const cur = next.days[dayNum] || {};
  next.days[dayNum] = stamp({ ...cur, ...patch }, actor, ts);
  return next;
}

function touchMeta(trip, key, ts) {
  trip.metaUpdatedAt = { ...(trip.metaUpdatedAt || {}), [key]: ts };
}

/** Sets trip-level fields (rates, emergency, name…) with a per-field timestamp so phones merge them independently. */
export function setTripMeta(trip, patch = {}, actor = 'Karan', ts = Date.now()) {
  const next = structuredClone(trip);
  for (const [k, v] of Object.entries(patch)) {
    next[k] = structuredClone(v);
    touchMeta(next, k, ts);
  }
  next.updatedAt = Math.max(next.updatedAt || 0, ts);
  next.updatedBy = actor;
  return next;
}

function normTime(t) {
  const m = String(t || '').trim().match(/^(\d{1,2})(?:[:.](\d{2}))?\s*([ap]\.?m\.?)?$/i);
  if (!m || (m[2] == null && !m[3])) return '';
  let h = Number(m[1]);
  if (m[3]) {
    const pm = /^p/i.test(m[3]);
    if (h > 12) return '';
    if (pm && h < 12) h += 12;
    if (!pm && h === 12) h = 0;
  }
  m[2] = m[2] ?? '00';
  const mi = Number(m[2]);
  if (h > 23 || mi > 59) return '';
  return `${pad2(h)}:${pad2(mi)}`;
}

// ---------------------------------------------------------------- bookings
export function upsertBooking(trip, patch, actor = 'Karan', ts = Date.now()) {
  const next = structuredClone(trip);
  next.bookings = Array.isArray(next.bookings) ? next.bookings : [];
  const id = patch.id || newId('bk', ts);
  const idx = next.bookings.findIndex((b) => b.id === id);
  const merged = stamp({ ...(idx >= 0 ? next.bookings[idx] : {}), ...patch, id }, actor, ts);
  if (idx >= 0) next.bookings[idx] = merged;
  else next.bookings.push(merged);
  return next;
}

export function deleteBooking(trip, id) {
  const next = structuredClone(trip);
  const list = Array.isArray(next.bookings) ? next.bookings : [];
  if (!list.some((b) => b.id === id)) return trip;
  next.bookings = list.filter((b) => b.id !== id);
  next.deletedBookingIds = Array.from(new Set([...(next.deletedBookingIds || []), id]));
  return next;
}

export function isOpenBooking(b) {
  return /action|to cancel|pick|decide/i.test(String(b?.status || ''));
}

export function sortedBookings(trip) {
  return [...(trip?.bookings || [])].sort((a, b) =>
    String(a.checkIn || '9999').localeCompare(String(b.checkIn || '9999')) || String(a.id).localeCompare(String(b.id)));
}

// ---------------------------------------------------------------- packing & todos
export const DEFAULT_CORE_PACKING = [
  ['cp-docs-1', 'Docs & Money', 'Passports + Emirates IDs (6+ months validity)'],
  ['cp-docs-2', 'Docs & Money', 'Visas / arrival cards + hotel & flight PDFs saved offline'],
  ['cp-docs-3', 'Docs & Money', 'Travel insurance policy + emergency helpline note'],
  ['cp-docs-4', 'Docs & Money', 'Zero-FX / multi-currency card + backup credit card'],
  ['cp-docs-5', 'Docs & Money', 'PADI card + driving licence / IDP (if diving or driving)'],
  ['cp-docs-6', 'Docs & Money', 'Cash reserve (AED / USD small notes)'],
  ['cp-tech-1', 'Tech & Power', 'Universal adapter + GaN multi-port charger'],
  ['cp-tech-2', 'Tech & Power', 'Power bank (carry-on only) + 2 USB-C cables'],
  ['cp-tech-3', 'Tech & Power', 'eSIM / roaming ready + offline Google Maps downloaded'],
  ['cp-tech-4', 'Tech & Power', 'Headphones + flight adapter'],
  ['cp-tech-5', 'Tech & Power', 'AirTags in cabin & checked bags'],
  ['cp-tech-6', 'Tech & Power', 'Waterproof phone pouch / lanyard'],
  ['cp-ward-1', 'Clothes', 'Packing cubes'],
  ['cp-ward-2', 'Clothes', 'Walking shoes + sandals'],
  ['cp-ward-3', 'Clothes', 'Packable rain shell'],
  ['cp-ward-4', 'Clothes', 'Dinner outfit + temple/mosque cover layer'],
  ['cp-ward-5', 'Clothes', 'Sleepwear, socks & laundry bag'],
  ['cp-ward-6', 'Clothes', 'Sunglasses, cap + microfibre towel'],
  ['cp-med-1', 'Toiletries & Meds', 'Sunscreen SPF 50+ & lip balm'],
  ['cp-med-2', 'Toiletries & Meds', 'Toothbrush, toothpaste, deodorant & skincare'],
  ['cp-med-3', 'Toiletries & Meds', 'Motion-sickness tablets & pain relief'],
  ['cp-med-4', 'Toiletries & Meds', 'Electrolytes, blister patches & first-aid kit'],
  ['cp-med-5', 'Toiletries & Meds', 'Insect repellent, sanitiser & wipes'],
  ['cp-veg-1', 'Daypack & Veg', 'Foldable daypack'],
  ['cp-veg-2', 'Daypack & Veg', 'Reusable water bottle'],
  ['cp-veg-3', 'Daypack & Veg', 'Emergency veg snacks (nuts, bars, khakhra)'],
  ['cp-veg-4', 'Daypack & Veg', 'Ziplock pouches + foldable tote'],
  ['cp-veg-5', 'Daypack & Veg', 'Veg chef card saved offline']
].map(([id, category, text]) => ({ id, category, text, packed: false, updatedAt: 0 }));

export function toggleCorePacking(ws, id, actor = 'Karan', ts = Date.now()) {
  const next = structuredClone(ws);
  const item = (next.corePackingList || []).find((x) => x.id === id);
  if (!item) return ws;
  item.packed = !item.packed;
  stamp(item, actor, ts);
  return next;
}

export function addCorePacking(ws, { text, category = 'Other' }, actor = 'Karan', ts = Date.now()) {
  const clean = String(text || '').trim();
  if (!clean) return ws;
  const next = structuredClone(ws);
  next.corePackingList = next.corePackingList || [];
  next.corePackingList.push(stamp({ id: newId('cp', ts), category, text: clean, packed: false }, actor, ts));
  return next;
}

export function deleteCorePacking(ws, id) {
  const next = structuredClone(ws);
  next.corePackingList = (next.corePackingList || []).filter((x) => x.id !== id);
  next.deletedCorePackingIds = Array.from(new Set([...(next.deletedCorePackingIds || []), id]));
  return next;
}

export function resetCorePacking(ws, actor = 'Karan', ts = Date.now()) {
  const next = structuredClone(ws);
  next.corePackingList = (next.corePackingList || []).map((x) => stamp({ ...x, packed: false }, actor, ts));
  return next;
}

function toggleInList(trip, key, id, actor, ts) {
  const next = structuredClone(trip);
  const item = (next[key] || []).find((x) => x.id === id);
  if (!item) return trip;
  item.done = !item.done;
  item.doneBy = item.done ? actor : null;
  stamp(item, actor, ts);
  return next;
}

function addToList(trip, key, prefix, fields, actor, ts) {
  const clean = String(fields.text || '').trim();
  if (!clean) return trip;
  const next = structuredClone(trip);
  next[key] = Array.isArray(next[key]) ? next[key] : [];
  next[key].push(stamp({ id: newId(prefix, ts), ...fields, text: clean, done: false, doneBy: null }, actor, ts));
  return next;
}

function deleteFromList(trip, key, tombKey, id) {
  const next = structuredClone(trip);
  next[key] = (next[key] || []).filter((x) => x.id !== id);
  next[tombKey] = Array.from(new Set([...(next[tombKey] || []), id]));
  return next;
}

export const toggleExtra = (trip, id, actor = 'Karan', ts = Date.now()) => toggleInList(trip, 'packingExtras', id, actor, ts);
export const addExtra = (trip, text, actor = 'Karan', ts = Date.now()) => addToList(trip, 'packingExtras', 'pk', { text }, actor, ts);
export const deleteExtra = (trip, id) => deleteFromList(trip, 'packingExtras', 'deletedPackingExtraIds', id);
export const toggleTodo = (trip, id, actor = 'Karan', ts = Date.now()) => toggleInList(trip, 'todos', id, actor, ts);
export const addTodo = (trip, { text, due = '' }, actor = 'Karan', ts = Date.now()) => addToList(trip, 'todos', 'td', { text, due }, actor, ts);
export const deleteTodo = (trip, id) => deleteFromList(trip, 'todos', 'deletedTodoIds', id);

// ---------------------------------------------------------------- time zones by flag
export const FLAG_TZ = {
  '🇹🇭': 'Asia/Bangkok', '🇦🇿': 'Asia/Baku', '🇹🇷': 'Europe/Istanbul', '🇵🇹': 'Europe/Lisbon', '🇭🇷': 'Europe/Zagreb', '🇴🇲': 'Asia/Muscat',
  '🇵🇭': 'Asia/Manila', '🇰🇿': 'Asia/Almaty', '🇳🇴': 'Europe/Oslo', '🇨🇿': 'Europe/Prague', '🇯🇵': 'Asia/Tokyo', '🇱🇰': 'Asia/Colombo',
  '🇮🇩': 'Asia/Makassar', '🇬🇧': 'Europe/London', '🇮🇹': 'Europe/Rome', '🇳🇵': 'Asia/Kathmandu', '🇲🇻': 'Indian/Maldives', '🇳🇿': 'Pacific/Auckland',
  '🇻🇳': 'Asia/Ho_Chi_Minh', '🇹🇿': 'Africa/Dar_es_Salaam', '🇨🇦': 'America/Toronto', '🇧🇧': 'America/Barbados', '🇪🇹': 'Africa/Addis_Ababa',
  '🇪🇨': 'America/Guayaquil', '🇦🇪': 'Asia/Dubai', '🇮🇳': 'Asia/Kolkata', '🇫🇷': 'Europe/Paris', '🇪🇸': 'Europe/Madrid', '🇬🇷': 'Europe/Athens'
};
export const tzForFlag = (flag) => FLAG_TZ[flag] || 'UTC';

// ---------------------------------------------------------------- scores
// Each stop / place may carry score: { must 1–5, reviews ★ (approx. public rating), touristy 1–5,
// effort 1–5 (5 = very tiring), cost 1–4 }. fitScore folds them into one 0–10 number that
// favours must-dos and good reviews, and leans away from crowds, hard effort and high cost.
export const SCORE_DIMS = [
  { key: 'must', label: 'Must-do', max: 5 },
  { key: 'reviews', label: 'Reviews', max: 5, step: 0.1 },
  { key: 'touristy', label: 'Touristy', max: 5 },
  { key: 'effort', label: 'Effort', max: 5 },
  { key: 'cost', label: 'Cost', max: 4 }
];
export function fitScore(score) {
  if (!score || !(Number(score.must) > 0)) return null;
  const n = (v, d) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);
  const must = n(score.must, 3) / 5;
  const rev = Math.max(0, Math.min(1, (n(score.reviews, 4.3) - 3.5) / 1.4));
  const calm = (5 - n(score.touristy, 3)) / 4;
  const easy = (5 - n(score.effort, 2)) / 4;
  const cheap = (4 - n(score.cost, 2)) / 3;
  return Math.round((must * 4.5 + rev * 2.5 + calm * 1 + easy * 1 + cheap * 1) * 10) / 10;
}

// ---------------------------------------------------------------- eat & drink
export function upsertPlace(trip, place, actor = 'Karan', ts = Date.now()) {
  const next = structuredClone(trip);
  next.places = Array.isArray(next.places) ? next.places : [];
  const id = place.id || newId('pl', ts);
  const idx = next.places.findIndex((x) => x.id === id);
  const rec = stamp({ kind: 'food', name: '', area: '', dishes: '', note: '', ...(idx >= 0 ? next.places[idx] : {}), ...place, id }, actor, ts);
  if (!String(rec.name).trim()) return trip;
  if (idx >= 0) next.places[idx] = rec; else next.places.push(rec);
  return next;
}
export const deletePlace = (trip, id) => deleteFromList(trip, 'places', 'deletedPlaceIds', id);
export function placesByKind(trip) {
  const byFit = (a, b) => (fitScore(b.score) ?? -1) - (fitScore(a.score) ?? -1) || String(a.name).localeCompare(String(b.name));
  const all = [...(trip?.places || [])];
  return { food: all.filter((x) => x.kind !== 'bar').sort(byFit), bar: all.filter((x) => x.kind === 'bar').sort(byFit) };
}

// ---------------------------------------------------------------- day gaps & nearby suggestions
// Bands of a day. A band with no stop is a free slot the app highlights with a nearby pick.
export const BANDS = [
  { id: 'morning', label: 'Free morning', from: 0, to: 11.5, when: 'morning' },
  { id: 'afternoon', label: 'Free afternoon', from: 11.5, to: 17, when: 'afternoon' },
  { id: 'evening', label: 'Free evening', from: 17, to: 24, when: 'evening' }
];
const bandOf = (h) => BANDS.find((b) => h >= b.from && h < b.to)?.id || null;

/** Zones (area keys) a day touches, from its stops' `zone`. */
export function dayZones(trip, dayNum) {
  return Array.from(new Set(dayStops(trip, dayNum).map((s) => s.zone).filter(Boolean)));
}

/**
 * For one day: free bands (no stop in that part of the day) each with the best nearby pick,
 * plus a few more nearby ideas/places. Picks come from Ideas (pool stops) and Eat & drink,
 * in the same zone as the day's stops, best score first.
 */
export function daySuggestions(trip, dayNum) {
  const stops = dayStops(trip, dayNum);
  const zones = new Set(stops.map((s) => s.zone).filter(Boolean));
  if (!zones.size) return { gaps: [], nearby: [] };
  const used = stops.map((s) => `${s.title} ${s.place || ''} ${s.veg || ''}`.toLowerCase()).join(' | ');
  const bandsTaken = new Set(stops.map((s) => bandOf(stopHour(s) ?? -1)).filter(Boolean));
  const last = tripDayCount(trip);
  // Never suggest what clashes with the day: no dive on a hard-hike day (or a hike on a dive day), no dive before a flight.
  const dayText = `${stops.map((s) => s.title).join(' ')} ${trip.days?.[dayNum]?.base || ''}`;
  const nextText = `${dayStops(trip, dayNum + 1).map((s) => s.title).join(' ')} ${trip.days?.[dayNum + 1]?.base || ''}`;
  const clash = (title) => (DIVE_ONLY.test(title) && (HIKE.test(dayText) || FLIGHT.test(nextText) || FLIGHT.test(dayText)))
    || (HIKE.test(title) && DIVE_ONLY.test(dayText));
  const ideas = poolStops(trip).filter((s) => s.zone && zones.has(s.zone) && !s.notWanted && !s.droppedByUser && !clash(s.title)).map((s) => ({ type: 'stop', id: s.id, title: s.title, score: s.score, when: s.when, fit: fitScore(s.score) ?? 0 }));
  const places = (trip.places || []).filter((p) => p.zone && zones.has(p.zone) && !used.includes(String(p.name).toLowerCase().split(' (')[0].split(' & ')[0]))
    .map((p) => ({ type: 'place', id: p.id, title: p.name, kind: p.kind, score: p.score, when: p.when || '', fit: fitScore(p.score) ?? 0 }));
  const pool = [...ideas, ...places].sort((a, b) => b.fit - a.fit);
  const fits = (c, band) => {
    if (c.type === 'place') {
      if (c.when) return bandOf(stopHour(c) ?? -1) === band;
      return band === 'evening' || (band === 'afternoon' && c.kind !== 'bar');
    }
    const h = stopHour(c);
    return h == null || bandOf(h) === band;
  };
  const taken = new Set();
  const gaps = [];
  for (const b of BANDS) {
    if (bandsTaken.has(b.id)) continue;
    if (dayNum === 1 && b.id === 'morning') continue; // arrival
    if (dayNum === last && b.id !== 'morning') continue; // departure
    const pick = pool.find((c) => !taken.has(c.id) && fits(c, b.id));
    if (pick) taken.add(pick.id);
    gaps.push({ band: b.id, label: b.label, when: b.when, pick: pick || null });
  }
  const rest = pool.filter((c) => !taken.has(c.id));
  const nearby = [...rest.filter((c) => c.type === 'stop'), ...rest.filter((c) => c.type === 'place')].slice(0, 2);
  return { gaps, nearby };
}

/** Puts a stop into a day at the spot its time/when belongs (not just at the end). */
export function placeInDay(trip, id, dayNum, when = '', actor = 'Karan', ts = Date.now()) {
  if (!trip?.stops?.[id]) return trip;
  const next = structuredClone(trip);
  const s = next.stops[id];
  if (when && !s.time) s.when = when;
  if (s.day == null) { s.addedByUser = true; s.droppedByUser = false; }
  s.day = Number(dayNum);
  const h = stopHour(s) ?? 12;
  const others = dayStops(next, s.day).filter((x) => x.id !== id);
  const after = others.find((x) => (stopHour(x) ?? 12) > h);
  if (after) {
    const before = others[others.indexOf(after) - 1];
    s.order = before ? (Number(before.order) + Number(after.order)) / 2 : Number(after.order) - 1;
  } else {
    s.order = (others.length ? Math.max(...others.map((x) => Number(x.order) || 0)) : 0) + 1;
  }
  stamp(s, actor, ts);
  return next;
}

/** Adds an Eat & drink place to a day as a stop ("Dinner at X"), in the right part of the day. */
export function addPlaceToDay(trip, placeId, dayNum, band = 'evening', actor = 'Karan', ts = Date.now()) {
  const p = (trip.places || []).find((x) => x.id === placeId);
  if (!p) return trip;
  const verb = p.kind === 'bar' ? 'Drinks at' : band === 'morning' ? 'Breakfast at' : band === 'afternoon' ? 'Lunch at' : 'Dinner at';
  const when = band === 'morning' ? 'morning' : band === 'afternoon' ? 'midday' : p.kind === 'bar' ? 'night' : 'evening';
  let next = addStop(trip, { day: null, title: `${verb} ${p.name}`, when, place: p.query || p.name, veg: p.kind === 'bar' ? '' : p.name, note: p.dishes || '' }, actor, ts);
  const id = Object.keys(next.stops).find((k) => !trip.stops?.[k]);
  next.stops[id].score = p.score || null;
  next.stops[id].zone = p.zone || '';
  return placeInDay(next, id, dayNum, when, actor, ts);
}

// ---------------------------------------------------------------- food for a day
/** Where to eat near the day's stops (best first, not already on the day) and a must-try dish. */
export function dayFood(trip, dayNum) {
  const stops = dayStops(trip, dayNum);
  const zones = new Set(stops.map((s) => s.zone).filter(Boolean));
  const used = stops.map((s) => `${s.title} ${s.veg || ''}`.toLowerCase()).join(' | ');
  const first = (n) => String(n).toLowerCase().split(' (')[0].split(' & ')[0];
  const near = (trip.places || []).filter((p) => p.zone && zones.has(p.zone) && !used.includes(first(p.name)))
    .sort((a, b) => (fitScore(b.score) ?? 0) - (fitScore(a.score) ?? 0));
  const eat = near.filter((p) => p.kind !== 'bar').slice(0, 2);
  const bar = near.find((p) => p.kind === 'bar') || null;
  const dishes = dishPlan(trip)[dayNum] || [];
  return { eat, bar, dishes, dish: dishes[0] || null };
}

/**
 * Must-try dishes go only on days where a stop or a suggested place is genuinely good for them
 * (each dish's `at` keywords), each dish once, at most 3 a day. Days with no good match get none.
 */
const dishCache = new WeakMap();
export function dishPlan(trip) {
  if (dishCache.has(trip)) return dishCache.get(trip);
  const out = {};
  const list = trip?.mustTry || [];
  const days = tripDayCount(trip);
  const text = {};
  for (let d = 1; d <= days; d++) {
    const stops = dayStops(trip, d);
    const zones = new Set(stops.map((s) => s.zone).filter(Boolean));
    const places = (trip.places || []).filter((p) => p.zone && zones.has(p.zone) && p.kind !== 'bar')
      .sort((a, b) => (fitScore(b.score) ?? 0) - (fitScore(a.score) ?? 0)).slice(0, 2);
    const bar = (trip.places || []).find((p) => p.zone && zones.has(p.zone) && p.kind === 'bar');
    text[d] = [...stops.map((s) => `${s.title} ${s.veg || ''}`), ...places.map((p) => p.name), bar?.name || ''].join(' | ').toLowerCase();
  }
  // Most constrained dish first; each goes to its least-loaded matching day (max 3 a day).
  const cands = list.map((dish) => {
    const at = (dish.at || []).map((k) => String(k).toLowerCase());
    const ds = [];
    if (at.length) for (let d = 1; d <= days; d++) if (at.some((k) => text[d].includes(k))) ds.push(d);
    return { dish, ds };
  }).filter((c) => c.ds.length).sort((a, b) => a.ds.length - b.ds.length);
  for (const { dish, ds } of cands) {
    const open = ds.filter((d) => (out[d] || []).length < 3);
    if (!open.length) continue;
    const d = open.reduce((best, x) => ((out[x] || []).length < (out[best] || []).length ? x : best), open[0]);
    (out[d] = out[d] || []).push(dish);
  }
  for (const d of Object.keys(out)) out[d].sort((a, b) => list.indexOf(a) - list.indexOf(b));
  dishCache.set(trip, out);
  return out;
}

// ---------------------------------------------------------------- deal-breaker risks
const DIVE = /scuba|dive|diving|snorkel(?!ing tour)/i;
const DIVE_ONLY = /scuba|\bdives?\b|diving/i;
const HIKE = /hike|trek|summit|crest|trolltunga/i;
const BOAT_DAY = /boat|longtail|speedboat|ferry|island|scuba|dive|snorkel|kayak|sunrise tour|plankton|cruise/i;

/** Flights in the trip's bookings with a departure time: "11 Dec 01:40 DXB → 11:00 KBV · 24 Dec 12:00 KBV → …". */
export function flightLegs(trip) {
  const out = [];
  const year0 = Number(String(trip?.startDate || '').slice(0, 4)) || new Date().getFullYear();
  const startMonth = Number(String(trip?.startDate || '').slice(5, 7)) || 1;
  for (const b of trip?.bookings || []) {
    if (b.kind !== 'flight' || /cancel/i.test(b.status || '')) continue;
    const re = /(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{1,2}:\d{2})\s+([A-Z]{3})\s*(?:→|->|-)\s*(?:\d{1,2}:\d{2}\s+)?([A-Z]{3})/g;
    let m;
    while ((m = re.exec(String(b.dates || '')))) {
      const mon = MONTHS[m[2].toLowerCase()];
      if (!mon) continue;
      const year = mon < startMonth - 2 ? year0 + 1 : year0;
      const date = `${year}-${String(mon).padStart(2, '0')}-${String(Number(m[1])).padStart(2, '0')}`;
      const who = String(b.service || '').split('·')[1]?.trim();
      out.push({ bookingId: b.id, date, time: m[3], from: m[4], to: m[5], label: `${m[4]} → ${m[5]}${who ? ` (${who})` : ''}` });
    }
  }
  return out.sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
}
const FLIGHT = /\bflight\b|\bfly\b|flies|\bFZ ?\d|\bEK ?\d|airport|KBV|DXB/i;
/**
 * Only things that can break the trip: flying too soon after diving, a night with no bed,
 * a cancel/choose deadline about to pass, an overdue must-do task, a hard hike stacked on a dive day,
 * and heavy rain forecast on a top must-do. Max 4, most urgent first.
 */
export function tripRisks(trip, todayYmd, wx = {}, sea = {}) {
  const out = [];
  const n = tripDayCount(trip);
  if (!trip || !n) return out;
  // 0. Online check-in window (flydubai and most airlines: 48 h to 75 min before departure).
  for (const f of flightLegs(trip)) {
    if (f.date !== todayYmd && f.date !== addDays(todayYmd, 1)) continue;
    out.push({ level: 'high', kind: 'checkin', bookingId: f.bookingId, text: `Check in online for ${f.label}${f.time ? ` (${formatYmd(f.date)} ${f.time})` : ''}: opens 48 h before, closes 75 min before.` });
  }
  // 0b. Rough sea on a boat day (boats get cancelled or it is miserable above ~1.8 m waves).
  for (const [d, m] of Object.entries(sea || {})) {
    if (!(m?.waveMax >= 1.8)) continue;
    const boat = dayStops(trip, Number(d)).find((s) => !s.done && BOAT_DAY.test(s.title));
    if (boat && dayYmd(trip, Number(d)) >= todayYmd) out.push({ level: 'high', kind: 'sea', day: Number(d), text: `Waves up to ${m.waveMax.toFixed(1)} m on ${dayLabel(trip, Number(d))} (${boat.title.split(':')[0]}). Boats may cancel: confirm with the operator and keep a land plan.` });
  }
  // 1. Flying after diving (DAN: 18 h after multiple dives; we flag a flight the same or next day).
  for (let d = 1; d <= n; d++) {
    const dives = dayStops(trip, d).filter((s) => DIVE_ONLY.test(s.title) && !/pool/i.test(s.title));
    if (!dives.length) continue;
    for (const dd of [d, d + 1]) {
      const fl = dayStops(trip, dd).find((s) => FLIGHT.test(s.title) && !/arrival/i.test(s.title));
      const flyNote = String(trip.days?.[dd]?.base || '');
      if (fl || (/flies/i.test(flyNote) && dd > 0)) {
        out.push({ level: 'high', kind: 'dive-fly', day: d, text: `Diving on ${dayLabel(trip, d)} and a flight ${dd === d ? 'the same day' : 'the next day'}. Leave 18–24 h after the last dive before flying.` });
        break;
      }
    }
  }
  // 2. Hard hike on a dive day.
  for (let d = 1; d <= n; d++) {
    const st = dayStops(trip, d);
    const hard = st.find((s) => Number(s.score?.effort) >= 5 || /hike|trek|summit|crest|trolltunga/i.test(s.title));
    const dive = st.find((s) => DIVE_ONLY.test(s.title));
    if (hard && dive) out.push({ level: 'high', kind: 'hike-dive', day: d, text: `${hard.title} and ${dive.title} on the same day (${dayLabel(trip, d)}). Split them.` });
  }
  // 3. Nights with no bed booked (only for trips that have bookings).
  const stays = (trip.bookings || []).filter((b) => b.kind === 'stay' && b.checkIn && b.checkOut && !/cancel|action/i.test(b.status || ''));
  if (stays.length && !trip.tentative) {
    const gaps = [];
    for (let d = 1; d < n; d++) {
      const night = dayYmd(trip, d);
      if (night < todayYmd) continue;
      if (!stays.some((b) => b.checkIn <= night && night < b.checkOut && !/to cancel/i.test(b.status || ''))) gaps.push(night);
    }
    const pending = (trip.bookings || []).find((b) => b.kind === 'stay' && /action/i.test(b.status || ''));
    if (gaps.length) out.push({ level: 'high', kind: 'no-bed', text: `No bed booked for ${gaps.length} night${gaps.length === 1 ? '' : 's'} (${formatYmd(gaps[0])}${gaps.length > 1 ? ` – ${formatYmd(gaps.at(-1))}` : ''}).${pending ? ` ${pending.nextStep || ''}` : ''}`, bookingId: pending?.id || '' });
  }
  // 4. Cancel / choose deadlines within 48 h.
  const soon = addDays(todayYmd, 2);
  for (const b of trip.bookings || []) {
    if (!b.deadline || !isOpenBooking(b)) continue;
    const day = b.deadline.slice(0, 10);
    if (day >= todayYmd && day <= soon) out.push({ level: 'high', kind: 'deadline', bookingId: b.id, text: `${b.nextStep || b.service}: deadline ${formatYmd(day)} ${b.deadline.slice(11, 16)}.` });
  }
  // 5. Overdue to-dos.
  const late = (trip.todos || []).filter((x) => !x.done && x.due && x.due < todayYmd);
  if (late.length) out.push({ level: 'high', kind: 'overdue', text: `${late.length} overdue: ${late[0].text.length > 60 ? `${late[0].text.slice(0, 58).replace(/[\s,(]+\S*$/, "")}…` : late[0].text}${late.length > 1 ? ` (+${late.length - 1} more)` : ''}`, todoId: late[0].id });
  // 6. Heavy rain on a top must-do in the forecast.
  for (const [d, w] of Object.entries(wx || {})) {
    if (dayYmd(trip, Number(d)) < todayYmd || w.rain < 70) continue;
    const top = dayStops(trip, Number(d)).find((s) => Number(s.score?.must) >= 5 && !s.done && /hike|island|tour|beach|boat|dive|scuba|climb|viewpoint|lagoon|sunrise/i.test(s.title));
    if (top) out.push({ level: 'high', kind: 'rain', day: Number(d), text: `${w.rain}% rain forecast for ${top.title} (${dayLabel(trip, Number(d))}). Consider swapping days.` });
  }
  const rank = { checkin: 0, deadline: 1, 'dive-fly': 2, sea: 3, 'no-bed': 4, overdue: 5, 'hike-dive': 6, rain: 7 };
  return out.sort((a, b) => rank[a.kind] - rank[b.kind]).slice(0, 4);
}

// ---------------------------------------------------------------- taste (learned from what you keep, add and drop)
/**
 * Learns from every trip: stops you ticked done or pulled in from Ideas (kept), and stops you pushed
 * out to Ideas (dropped). Returns averages of the score dimensions and a plain summary. Needs a few signals.
 */
export function learnTaste(ws) {
  const kept = [];
  const dropped = [];
  for (const t of Object.values(ws?.trips || {})) {
    for (const s of Object.values(t.stops || {})) {
      if (!s.score) continue;
      if (s.droppedByUser && s.day == null) dropped.push(s.score);
      else if ((s.done && s.doneBy) || s.addedByUser) kept.push(s.score);
    }
  }
  const avg = (arr, k) => { const v = arr.map((x) => Number(x[k])).filter((x) => x > 0); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const dims = ['effort', 'cost', 'touristy', 'must', 'reviews'];
  const taste = { signals: kept.length + dropped.length, kept: {}, dropped: {}, notes: [] };
  for (const k of dims) { taste.kept[k] = avg(kept, k); taste.dropped[k] = avg(dropped, k); }
  if (taste.signals >= 3) {
    const diff = (k) => (taste.kept[k] != null && taste.dropped[k] != null ? taste.kept[k] - taste.dropped[k] : null);
    if ((diff('touristy') ?? 0) <= -0.8) taste.notes.push('You drop the touristy spots: crowds count against a place.');
    if ((diff('effort') ?? 0) <= -0.8) taste.notes.push('You skip the most tiring options: hard hikes score lower.');
    if ((diff('effort') ?? 0) >= 0.8) taste.notes.push('You go for the active options: effort is not a minus.');
    if ((diff('cost') ?? 0) <= -0.7) taste.notes.push('You drop pricey extras: cost counts more.');
    if ((diff('must') ?? 0) >= 0.8) taste.notes.push('You keep the true must-dos and cut fillers.');
  }
  return taste;
}

/** fitScore tuned to the learned taste (leans further the way your choices lean). */
export function personalFit(score, taste) {
  const base = fitScore(score);
  if (base == null || !taste || taste.signals < 3) return base;
  let adj = 0;
  const k = taste.kept;
  const d = taste.dropped;
  for (const dim of ['touristy', 'effort', 'cost']) {
    if (k[dim] == null || d[dim] == null || score[dim] == null) continue;
    const lean = d[dim] - k[dim]; // >0: you prefer lower values
    adj -= Math.max(-1, Math.min(1, lean / 2)) * (Number(score[dim]) - 3) * 0.25;
  }
  return Math.max(0, Math.min(10, Math.round((base + adj) * 10) / 10));
}

// ---------------------------------------------------------------- spend estimate
// Rough per-person THB for an activity by its cost tier, plus daily food and local transport.
const COST_TIER_THB = { 1: 150, 2: 600, 3: 1800, 4: 4000 };
/** Estimate of what the plan will still cost on the ground (not prepaid bookings), in AED. */
/**
 * Realistic estimate for one day, in the trip currency for the whole group:
 * food & drink, shopping, activities, local transport. Uses each stop's pricePP / fbPP / lunchIn
 * when the seed knows real prices, else the cost tier. A day's own `budget` (hand-edited) wins per category.
 */
export const EST_CATS = [
  { id: 'food', label: 'Food & drink', icon: '🍜' },
  { id: 'activity', label: 'Activities', icon: '🤿' },
  { id: 'shopping', label: 'Shopping', icon: '🛍️' },
  { id: 'transport', label: 'Transport', icon: '🛺' }
];
const SHOP_STOP = /night market|walking street|krabi town|market|mall|souk|bazaar|shopping/i;
export function dayEstimate(trip, dayNum) {
  const perAed = Number(trip?.currencyRates?.perAed) || 1;
  const thb = (trip?.currency || 'THB') === 'THB';
  // Per-person daily bases (local currency). THB from Krabi street/mid-range veg prices; others scale from AED.
  const base = thb ? { food: 1000, shopping: 150, transport: 400 } : { food: 70 * perAed, shopping: 20 * perAed, transport: 30 * perAed };
  const people = trip.soloFromDay && dayNum >= trip.soloFromDay ? 1 : (trip.travelers || ['a', 'b']).length;
  const day = trip.days?.[dayNum] || {};
  const lines = [];
  let food = base.food * people;
  let shopping = base.shopping * people;
  let activity = 0;
  let lunchIn = false;
  const hasPrice = (s) => s.pricePP !== '' && s.pricePP != null && Number.isFinite(Number(s.pricePP));
  // When the trip carries real prices, a stop without one is free (beach, viewpoint, walk).
  const priced = Object.values(trip.stops || {}).some(hasPrice);
  for (const s of dayStops(trip, dayNum)) {
    let amt = 0;
    if (hasPrice(s)) amt = Number(s.pricePP) * people;
    else if (!priced && !s.fbPP && Number(s.score?.cost)) amt = (thb ? COST_TIER_THB[s.score.cost] : COST_TIER_THB[s.score.cost] / 9.35 * perAed) * people;
    if (amt) { activity += amt; lines.push({ cat: 'activity', label: s.title, amt }); }
    if (Number(s.fbPP)) { food += Number(s.fbPP) * people; lines.push({ cat: 'food', label: s.title, amt: Number(s.fbPP) * people }); }
    if (s.lunchIn) lunchIn = true;
    if (SHOP_STOP.test(s.title)) { const extra = (thb ? 400 : 25 * perAed) * people; shopping += extra; lines.push({ cat: 'shopping', label: s.title, amt: extra }); }
  }
  if (lunchIn) food -= (thb ? 250 : 15 * perAed) * people;
  const transport = Number.isFinite(Number(day.transportEst)) && day.transportEst != null ? Number(day.transportEst) : base.transport * Math.max(1, people / 2) * 1;
  const est = { food: Math.round(food), shopping: Math.round(shopping), activity: Math.round(activity), transport: Math.round(transport) };
  const own = day.budget || {};
  const out = { people, lines, est, custom: {} };
  for (const c of EST_CATS) {
    const v = own[c.id];
    if (v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v))) { out[c.id] = Number(v); out.custom[c.id] = true; }
    else out[c.id] = est[c.id];
  }
  out.total = out.food + out.shopping + out.activity + out.transport;
  out.totalAed = out.total / perAed;
  return out;
}

/** Hand-set a day's budget per category (trip currency, whole group). Blank clears back to the estimate. */
export function setDayBudget(trip, dayNum, budget = {}, actor = 'Karan', ts = Date.now()) {
  const clean = {};
  for (const c of EST_CATS) {
    const v = budget[c.id];
    if (v !== undefined && v !== null && String(v).trim() !== '' && Number.isFinite(Number(v))) clean[c.id] = Math.max(0, Number(v));
  }
  return updateDayInfo(trip, dayNum, { budget: Object.keys(clean).length ? clean : null }, actor, ts);
}

/** Money actually logged per trip day by category (trip currency and AED), prepaid excluded. */
export function spendByDay(trip) {
  const out = {};
  const days = tripDayCount(trip);
  for (const ex of trip?.expenses || []) {
    if (ex.prepaid || !ex.date) continue;
    const d = diffDays(trip.startDate, ex.date) + 1;
    if (d < 1 || d > days) continue;
    const v = convertSpend(trip, ex.amount, ex.currency);
    const cat = ex.category === 'activity' ? 'activity' : ex.category;
    out[d] = out[d] || { aed: 0, local: 0, byCat: {} };
    out[d].aed += v.aed;
    out[d].local += v.aed * (Number(trip?.currencyRates?.perAed) || 1);
    out[d].byCat[cat] = (out[d].byCat[cat] || 0) + v.aed;
  }
  return out;
}

export function spendEstimate(trip, fromYmd = '') {
  const days = tripDayCount(trip);
  const perAed = Number(trip?.currencyRates?.perAed) || 1;
  const out = { activitiesAed: 0, foodAed: 0, transportAed: 0, shoppingAed: 0, totalAed: 0, days: 0 };
  for (let d = 1; d <= days; d++) {
    if (fromYmd && dayYmd(trip, d) < fromYmd) continue;
    const e = dayEstimate(trip, d);
    out.days++;
    out.activitiesAed += e.activity / perAed;
    out.foodAed += e.food / perAed;
    out.transportAed += e.transport / perAed;
    out.shoppingAed += e.shopping / perAed;
  }
  out.totalAed = out.activitiesAed + out.foodAed + out.transportAed + out.shoppingAed;
  return out;
}

// ---------------------------------------------------------------- travel time between stops
const ZONE_MIN = {
  'aonang|railay': 15, 'aonang|north': 35, 'aonang|town': 30, 'aonang|inland': 75, 'aonang|phiphi': 90, 'aonang|islands': 25,
  'north|railay': 45, 'north|town': 30, 'north|inland': 60, 'north|islands': 40, 'north|phiphi': 110,
  'railay|town': 45, 'railay|islands': 20, 'railay|phiphi': 90, 'town|inland': 60, 'town|islands': 45, 'town|phiphi': 90,
  'inland|islands': 90, 'inland|phiphi': 150, 'islands|phiphi': 60
};
const ZONE_HOW = { railay: 'longtail', phiphi: 'ferry', islands: 'boat' };
/** Rough door-to-door minutes between two zones (null when the same or unknown). */
export function zoneTravel(a, b) {
  if (!a || !b || a === b) return null;
  const min = ZONE_MIN[[a, b].sort().join('|')];
  if (!min) return null;
  const how = ZONE_HOW[a] || ZONE_HOW[b] || 'taxi';
  return { min, how };
}
/** For each stop in a day, the travel from the previous stop and a "leave by" when the stop has a clock time. */
export function dayLegs(trip, dayNum) {
  const stops = dayStops(trip, dayNum);
  const out = {};
  for (let i = 1; i < stops.length; i++) {
    const leg = zoneTravel(stops[i - 1].zone, stops[i].zone);
    if (!leg) continue;
    const m = String(stops[i].time || '').match(/^(\d{1,2}):(\d{2})$/);
    let leaveBy = '';
    if (m) {
      const t = Number(m[1]) * 60 + Number(m[2]) - leg.min - 10;
      if (t > 0) leaveBy = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    }
    out[stops[i].id] = { ...leg, leaveBy };
  }
  return out;
}

// ---------------------------------------------------------------- sunrise / sunset (NOAA, offline)
function tzOffsetMin(tz, ymdStr) {
  try {
    const d = new Date(`${ymdStr}T12:00:00Z`);
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(d);
    const m = (parts.find((p) => p.type === 'timeZoneName')?.value || '').match(/([+-])(\d{2}):?(\d{2})?/);
    return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0)) : 0;
  } catch { return 0; }
}
/** Local sunrise and sunset ("06:41") for a date at a place; null near the poles. */
export function sunTimes(lat, lon, ymdStr, tz = 'UTC') {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !ymdStr) return null;
  const [y, mo, d] = ymdStr.split('-').map(Number);
  const N = Math.floor((Date.UTC(y, mo - 1, d) - Date.UTC(y, 0, 0)) / 86400000);
  const rad = Math.PI / 180;
  const g = (2 * Math.PI / 365) * (N - 1);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const cosH = (Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl))) - Math.tan(lat * rad) * Math.tan(decl);
  if (cosH > 1 || cosH < -1) return null;
  const ha = Math.acos(cosH) / rad;
  const off = tzOffsetMin(tz, ymdStr);
  const fmt = (min) => { const t = ((Math.round(min) % 1440) + 1440) % 1440; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
  return { sunrise: fmt(720 - 4 * (lon + ha) - eqt + off), sunset: fmt(720 - 4 * (lon - ha) - eqt + off) };
}

/** Pastes a list (Google Keep note, WhatsApp, anything) into separate lines: strips bullets and checkboxes. */
export function splitPastedList(text = '') {
  return String(text).split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*•▪◦·]|\d+[.)]|\[[ xX]?\]|[☐☑✓✔︎✅□■]|-\s*\[[ xX]?\])\s*/u, '').replace(/^\s*(?:\[[ xX]?\]|[☐☑✓✔✅□])\s*/u, '').trim())
    .filter((l) => l && l.length <= 120 && !/^(packing|packing list|to pack|list)\s*:?$/i.test(l));
}

// ---------------------------------------------------------------- spend
export const SPEND_CATEGORIES = [
  { id: 'food', label: 'Food', icon: '🍜', words: /food|lunch|dinner|breakfast|brunch|cafe|coffee|meal|snack|drink|beer|juice|restaurant|market|smoothie|ice ?cream|water/i },
  { id: 'transport', label: 'Transport', icon: '🛺', words: /taxi|grab|bolt|tuk|songthaew|boat|ferry|longtail|speedboat|bus|train|flight|fuel|petrol|scooter|bike|transfer|uber|metro|parking/i },
  { id: 'activity', label: 'Activities', icon: '🤿', words: /dive|scuba|snorkel|tour|ticket|entry|park fee|kayak|massage|spa|class|show|museum|temple|island|hike|guide/i },
  { id: 'stay', label: 'Stays', icon: '🏨', words: /hotel|resort|hostel|airbnb|villa|room|night|stay|deposit/i },
  { id: 'shopping', label: 'Shopping', icon: '🛍️', words: /shop|souvenir|gift|clothes|pharmacy|sim|sunscreen|7-?eleven|mart|laundry/i },
  { id: 'other', label: 'Other', icon: '•', words: /$^/ }
];
const SPEND_CAT_IDS = new Set(SPEND_CATEGORIES.map((c) => c.id));

export function guessSpendCategory(text = '') {
  for (const c of SPEND_CATEGORIES) if (c.words.test(text)) return c.id;
  return 'other';
}

/** "450 taxi to Ao Nang", "฿1,200 dinner", "aed 85 sim", "dinner 640" → { amount, currency?, note, category }. */
export function parseSpendText(text = '', tripCurrency = '') {
  let rest = String(text).trim();
  let currency = '';
  const curWord = /\b(aed|dhs?|inr|rs\.?|thb|azn|try)\b|[₹฿₺₼]/i;
  const cm = rest.match(curWord);
  if (cm) {
    const w = cm[0].toLowerCase().replace('.', '');
    currency = { aed: 'AED', dh: 'AED', dhs: 'AED', inr: 'INR', rs: 'INR', '₹': 'INR', thb: 'THB', '฿': 'THB', azn: 'AZN', '₼': 'AZN', try: 'TRY', '₺': 'TRY' }[w] || '';
    rest = (rest.slice(0, cm.index) + ' ' + rest.slice(cm.index + cm[0].length)).trim();
  }
  // A number that stands alone ("7-Eleven" is a name, not 7). Prefer one at the end ("2 coffees 120"), then the start.
  const nums = [...rest.matchAll(/(?<![\w.-])(\d[\d,]*(?:\.\d+)?)\s*(k)?(?![\w-])/gi)];
  if (!nums.length) return null;
  const am = nums.find((m) => m.index + m[0].length === rest.length) || nums.find((m) => m.index === 0) || nums[0];
  let amount = Number(am[1].replace(/,/g, ''));
  if (am[2]) amount *= 1000;
  if (!(amount > 0)) return null;
  const note = (rest.slice(0, am.index) + ' ' + rest.slice(am.index + am[0].length)).replace(/\s+/g, ' ').replace(/^[\s\-–:,]+|[\s\-–:,]+$/g, '').trim();
  // Only the trip's own currency, AED and INR can be converted with the trip's rates.
  if (currency && tripCurrency && currency !== tripCurrency && !['AED', 'INR'].includes(currency)) currency = tripCurrency;
  return { amount, currency: currency || tripCurrency || 'AED', note, category: guessSpendCategory(note) };
}

/** Converts an amount to AED and INR with the trip's rates ({ perAed, inrPer100 } per local currency). */
export function convertSpend(trip, amount, currency) {
  const fx = trip?.currencyRates || {};
  const perAed = Number(fx.perAed) || 1;
  const inrPer100 = Number(fx.inrPer100) || 100;
  const local = currency === 'AED' ? amount * perAed : currency === 'INR' ? (amount / inrPer100) * 100 : amount;
  return { local, aed: local / perAed, inr: (local / 100) * inrPer100 };
}

export function addExpense(trip, fields, actor = 'Karan', ts = Date.now()) {
  const amount = Number(fields?.amount);
  if (!(amount > 0)) return trip;
  const next = structuredClone(trip);
  next.expenses = Array.isArray(next.expenses) ? next.expenses : [];
  next.expenses.push(stamp({
    id: newId('ex', ts),
    createdAt: ts,
    amount,
    currency: fields.currency || trip.currency || 'AED',
    category: SPEND_CAT_IDS.has(fields.category) ? fields.category : guessSpendCategory(fields.note),
    note: String(fields.note || '').trim(),
    date: fields.date || ymd(new Date(ts)),
    paidBy: fields.paidBy || actor,
    ...(fields.prepaid ? { prepaid: true } : {})
  }, actor, ts));
  return next;
}

export function updateExpense(trip, id, patch, actor = 'Karan', ts = Date.now()) {
  const next = structuredClone(trip);
  const ex = (next.expenses || []).find((x) => x.id === id);
  if (!ex) return trip;
  for (const k of ['amount', 'currency', 'category', 'note', 'date', 'paidBy']) {
    if (patch[k] === undefined) continue;
    if (k === 'amount') { const v = Number(patch.amount); if (v > 0) ex.amount = v; continue; }
    if (k === 'category' && !SPEND_CAT_IDS.has(patch.category)) continue;
    ex[k] = typeof patch[k] === 'string' ? patch[k].trim() : patch[k];
  }
  stamp(ex, actor, ts);
  return next;
}

export const deleteExpense = (trip, id) => deleteFromList(trip, 'expenses', 'deletedExpenseIds', id);

/** Totals in AED and INR: overall, today, per category, per payer, per date (newest first). */
export function spendSummary(trip, today = '') {
  const out = { aed: 0, inr: 0, count: 0, todayAed: 0, prepaidAed: 0, prepaid: [], byCategory: {}, byPayer: {}, byDate: [] };
  const dates = new Map();
  for (const ex of trip?.expenses || []) {
    const v = convertSpend(trip, ex.amount, ex.currency);
    out.aed += v.aed;
    out.inr += v.inr;
    out.count++;
    if (ex.date === today) out.todayAed += v.aed;
    out.byCategory[ex.category] = (out.byCategory[ex.category] || 0) + v.aed;
    out.byPayer[ex.paidBy] = (out.byPayer[ex.paidBy] || 0) + v.aed;
    if (ex.prepaid) { out.prepaidAed += v.aed; out.prepaid.push(ex); continue; }
    if (!dates.has(ex.date)) dates.set(ex.date, { date: ex.date, aed: 0, items: [] });
    const d = dates.get(ex.date);
    d.aed += v.aed;
    d.items.push(ex);
  }
  out.byDate = Array.from(dates.values()).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  for (const d of out.byDate) d.items.sort((a, b) => (b.createdAt || b.updatedAt || 0) - (a.createdAt || a.updatedAt || 0));
  if (Number(trip?.budgetAed) > 0) out.budgetAed = Number(trip.budgetAed);
  return out;
}

// ---------------------------------------------------------------- weather (Open-Meteo, free, no key)
export const WEATHER_DAILY = 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_gusts_10m_max,uv_index_max';

/** Forecast URL for the trip's dates that fall inside the next 16 days; null when none do. */
export function weatherUrl(trip, geo, todayYmd) {
  if (!trip || !geo || !Number.isFinite(geo.lat) || !Number.isFinite(geo.lon)) return null;
  const last = addDays(todayYmd, 15);
  const start = trip.startDate > todayYmd ? trip.startDate : todayYmd;
  const end = trip.endDate < last ? trip.endDate : last;
  if (start > end) return null;
  const tz = encodeURIComponent(trip.timezone || 'auto');
  return `https://api.open-meteo.com/v1/forecast?latitude=${geo.lat.toFixed(3)}&longitude=${geo.lon.toFixed(3)}&daily=${WEATHER_DAILY}&timezone=${tz}&start_date=${start}&end_date=${end}`;
}

export function weatherLook(code) {
  const c = Number(code);
  if (c === 0) return { icon: '☀️', label: 'Clear' };
  if (c <= 2) return { icon: '🌤️', label: 'Mostly sunny' };
  if (c === 3) return { icon: '☁️', label: 'Cloudy' };
  if (c === 45 || c === 48) return { icon: '🌫️', label: 'Fog' };
  if (c >= 51 && c <= 57) return { icon: '🌦️', label: 'Drizzle' };
  if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return { icon: '🌧️', label: 'Rain' };
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return { icon: '🌨️', label: 'Snow' };
  if (c >= 95) return { icon: '⛈️', label: 'Thunderstorms' };
  return { icon: '🌡️', label: '' };
}

/** Open-Meteo daily block → { [dayNum]: { max, min, rain, rainMm, gust, uv, icon, label } }. */
export function weatherByDay(trip, daily) {
  const out = {};
  const times = daily?.time || [];
  times.forEach((date, i) => {
    const d = diffDays(trip.startDate, date) + 1;
    if (d < 1 || d > tripDayCount(trip)) return;
    const look = weatherLook(daily.weather_code?.[i]);
    out[d] = {
      date,
      max: Math.round(daily.temperature_2m_max?.[i] ?? NaN),
      min: Math.round(daily.temperature_2m_min?.[i] ?? NaN),
      rain: Math.round(daily.precipitation_probability_max?.[i] ?? 0),
      rainMm: Number(daily.precipitation_sum?.[i] ?? 0),
      gust: Math.round(daily.wind_gusts_10m_max?.[i] ?? 0),
      uv: Number(daily.uv_index_max?.[i] ?? 0),
      ...look
    };
  });
  return out;
}

const OUTDOOR = /boat|island|sunrise|snorkel|dive|scuba|kayak|beach|hike|trek|view ?point|crest|peak|lagoon|longtail|speedboat|sunset|waterfall|hot spring|emerald|cruise|bay|cave|park|rock climb|zip/i;
const BOAT = /boat|island|snorkel|dive|scuba|kayak|longtail|speedboat|ferry|cruise|sail/i;

/** Plain advice for upcoming days: rain on an outdoor day (with the driest nearby day to swap to), rough sea, extreme heat. */
export function weatherAdvice(trip, wx, todayYmd) {
  const tips = [];
  const days = Object.keys(wx || {}).map(Number).filter((d) => dayYmd(trip, d) >= todayYmd).sort((a, b) => a - b);
  for (const d of days) {
    const w = wx[d];
    const stops = dayStops(trip, d).filter((x) => !x.done);
    const outdoor = stops.find((x) => OUTDOOR.test(x.title));
    const boat = stops.find((x) => BOAT.test(x.title));
    if (w.rain >= 60 && outdoor) {
      const alt = days.filter((x) => x !== d && wx[x].rain <= 30 && dayYmd(trip, x) > todayYmd).sort((a, b) => wx[a].rain - wx[b].rain || Math.abs(a - d) - Math.abs(b - d))[0];
      tips.push({ day: d, kind: 'rain', stopId: outdoor.id, swapDay: alt || null,
        text: `${w.rain}% chance of rain for ${outdoor.title}.${alt ? ` Driest nearby: ${dayLabel(trip, alt)} (${wx[alt].rain}%). Drag to swap.` : ' Keep an indoor backup.'}` });
    }
    if (w.gust >= 40 && boat) tips.push({ day: d, kind: 'wind', stopId: boat.id, text: `Gusts up to ${w.gust} km/h: ${boat.title} may be rough or cancelled. Check with the operator the evening before.` });
    if (w.max >= 35 && outdoor && !trip.heatBreak) tips.push({ day: d, kind: 'heat', stopId: outdoor.id, text: `${w.max}°C: do ${outdoor.title} before 11:00.` });
  }
  return tips;
}

/** Packing ideas from the forecast that are not already on either list. */
export function weatherPacking(wx, ws, trip) {
  const all = Object.values(wx || {});
  if (!all.length) return [];
  const have = [...(ws?.corePackingList || []), ...(trip?.packingExtras || [])].map((x) => String(x.text).toLowerCase()).join(' | ');
  const out = [];
  const add = (text, why, re) => { if (!re.test(have)) out.push({ text, why }); };
  const wet = all.filter((w) => w.rain >= 50).length;
  if (wet) add('Poncho or light rain jacket', `${wet} day${wet === 1 ? '' : 's'} likely wet`, /poncho|rain ?(jacket|shell|coat)|umbrella/);
  if (wet) add('Dry bag for phones', 'Rain and boats', /dry ?bag|waterproof/);
  if (all.some((w) => w.uv >= 9)) add('Reef-safe sunscreen SPF 50', `UV up to ${Math.round(Math.max(...all.map((w) => w.uv)))}`, /sunscreen|sun ?cream|spf/);
  if (all.some((w) => w.max >= 33)) add('Electrolyte sachets', `Up to ${Math.max(...all.map((w) => w.max))}°C`, /electrolyte|ors\b/);
  if (all.some((w) => w.min <= 12)) add('Warm layer', `Down to ${Math.min(...all.map((w) => w.min))}°C`, /fleece|jacket|sweater|hoodie|warm layer|jumper/);
  return out;
}

// ---------------------------------------------------------------- smart reshuffle
const FIXED_STOP = /arrival|flight|airport|check[ -]?in|ferry|speedboat|see .* off|leave for|departure|scuba|\bdives?\b|nomads|transfer/i;
const OUTDOOR_STOP = /island|tour|beach|hike|viewpoint|kayak|climb|lagoon|snorkel|boat|sunrise|trail|crest|rafting|atv|falls/i;
const stopLoad = (s) => {
  const e = Number(s.score?.effort) || 0;
  const m = String(s.time || '').match(/^(\d{1,2}):/);
  return (e >= 4 ? e : 0) + (m && Number(m[1]) < 6 ? 3 : 0);
};
export function dayLoad(trip, d) { return dayStops(trip, d).filter((s) => !s.done).reduce((a, s) => a + stopLoad(s), 0); }
const movableDay = (trip, d) => {
  const base = String(trip.days?.[d]?.base || '');
  return !base.includes('→') && !/flies|departure/i.test(base) && !dayStops(trip, d).some((s) => FIXED_STOP.test(s.title));
};

/**
 * One-tap fixes for a wet or over-full day: swap two days' plans when one is much drier,
 * or move the least important hard stop to a light day. Only days without fixed bookings move.
 */
export function reshuffleIdeas(trip, todayYmd, wx = {}) {
  const n = tripDayCount(trip);
  const out = [];
  const upcoming = [];
  for (let d = 1; d <= n; d++) if (dayYmd(trip, d) > todayYmd) upcoming.push(d);
  // Wet day with outdoor plans → swap with a drier movable day.
  for (const d of upcoming) {
    const w = wx[d];
    if (!(w?.rain >= 60) || !movableDay(trip, d)) continue;
    const outdoor = dayStops(trip, d).find((s) => !s.done && OUTDOOR_STOP.test(s.title));
    if (!outdoor) continue;
    const best = upcoming.filter((e) => e !== d && wx[e] && wx[e].rain <= w.rain - 30 && movableDay(trip, e))
      .sort((a, b) => wx[a].rain - wx[b].rain || Math.abs(a - d) - Math.abs(b - d))[0];
    if (!best) continue;
    out.push({ kind: 'swap-days', a: d, b: best, text: `${dayLabel(trip, d)} looks wet (${w.rain}%) for ${outdoor.title.split(':')[0]}. ${dayLabel(trip, best)} is drier (${wx[best].rain}%): swap the two days?` });
  }
  // Over-full day → move its least important hard stop to the lightest movable day.
  for (const d of upcoming) {
    if (dayLoad(trip, d) < 9) continue;
    const hard = dayStops(trip, d).filter((s) => !s.done && stopLoad(s) > 0 && !FIXED_STOP.test(s.title))
      .sort((a, b) => (Number(a.score?.must) || 0) - (Number(b.score?.must) || 0))[0];
    if (!hard) continue;
    const light = upcoming.filter((e) => e !== d && movableDay(trip, e) && dayLoad(trip, e) + stopLoad(hard) <= 8
      && (!hard.zone || dayStops(trip, e).some((s) => s.zone === hard.zone)))
      .sort((a, b) => dayLoad(trip, a) - dayLoad(trip, b) || Math.abs(a - d) - Math.abs(b - d))[0];
    if (!light) continue;
    out.push({ kind: 'move-stop', id: hard.id, to: light, from: d, text: `${dayLabel(trip, d)} is a heavy day. Move ${hard.title.split(':')[0]} to ${dayLabel(trip, light)}, which is lighter?` });
  }
  return out.slice(0, 2);
}

/** Swaps the open, movable stops of two days (done stops and fixed bookings stay put). */
export function swapDays(trip, a, b, actor = 'Karan', ts = Date.now()) {
  const next = structuredClone(trip);
  for (const s of Object.values(next.stops || {})) {
    if (s.done || FIXED_STOP.test(s.title)) continue;
    if (s.day === a) { s.day = b; stamp(s, actor, ts); }
    else if (s.day === b) { s.day = a; stamp(s, actor, ts); }
  }
  return next;
}

/** What the planned activities need, minus what is already on the lists. */
export function activityPacking(trip, ws) {
  const have = [...(ws?.corePackingList || []), ...(trip?.packingExtras || [])].map((x) => String(x.text).toLowerCase()).join(' | ');
  const stops = liveStops(trip).filter((s) => s.day != null);
  const text = stops.map((s) => s.title).join(' | ');
  const out = [];
  const add = (re, item, why, haveRe) => { if (re.test(text) && !haveRe.test(have)) out.push({ text: item, why }); };
  add(/scuba|dive|snorkel/i, 'Reef-safe sunscreen', 'Dives and snorkelling', /reef|sunscreen|spf/);
  add(/scuba|dive|snorkel|island|boat/i, 'Rash guard / UV swim top', 'Hours in the water and on boats', /rash|swim top|uv shirt/);
  add(/boat|island|ferry|speedboat|sunrise tour/i, 'Seasickness tablets', 'Boat days', /seasick|motion|dramamine|avomine/);
  add(/longtail|island|lagoon|railay|kayak/i, 'Water shoes or sport sandals', 'Wet landings and sharp rocks', /water shoe|reef shoe|sandal|aqua/);
  add(/hike|crest|trek|summit|viewpoint/i, 'Trail shoes with grip', 'Steep, muddy trails', /trail|hiking shoe|sneaker|trainer|boots/);
  add(/hike|crest|trek|summit/i, '1.5–2 L water bottle each', 'No water on the trail', /bottle|hydration|camelbak/);
  add(/climb/i, 'Light sports clothes for climbing', 'Rock climbing course', /sports|gym|activewear|leggings/);
  add(/kayak|mangrove|sunrise|jungle|emerald/i, 'Insect repellent', 'Mangroves and forest at dawn', /repellent|mosquito|deet|odomos/);
  add(/sunrise/i, 'Head torch / phone torch', 'Dark walk up before sunrise', /torch|headlamp|flashlight/);
  add(/temple|wat |mosque|church|cathedral/i, 'Scarf or cover for shoulders and knees', 'Temple and mosque dress codes', /scarf|sarong|shawl|cover/);
  // By trip type: beach, cold, city, desert.
  const types = tripTypes(trip);
  const typeAdd = (type, item, why, haveRe) => { if (types.includes(type) && !haveRe.test(have) && !out.some((o) => o.text === item)) out.push({ text: item, why }); };
  typeAdd('beach', 'Swimwear ×2 + beach cover-up', 'Beach trip', /swim|bikini|trunks/);
  typeAdd('beach', 'After-sun / aloe gel', 'Beach trip', /after.?sun|aloe/);
  typeAdd('cold', 'Thermal base layer', `Cold: ${trip.name} in ${MON[Number(String(trip.startDate).slice(5, 7)) - 1] || ''}`, /thermal|base layer/);
  typeAdd('cold', 'Warm jacket, gloves and beanie', `Cold: ${trip.name} in ${MON[Number(String(trip.startDate).slice(5, 7)) - 1] || ''}`, /jacket|coat|puffer|gloves|beanie/);
  typeAdd('city', 'Cross-body anti-theft bag', 'City days and crowds', /cross.?body|anti.?theft|sling/);
  typeAdd('desert', 'Light long sleeves + sun scarf', 'Desert sun', /long sleeve|sun scarf|shemagh/);
  return out;
}

/** What kind of trip this is, from where it is, when, and what is planned. */
export function tripTypes(trip) {
  const text = liveStops(trip).map((s) => s.title).join(' | ');
  const lat = Number(trip?.geo?.lat);
  const month = Number(String(trip?.startDate || '').slice(5, 7));
  const types = [];
  if (/beach|island|snorkel|lagoon|bay\b|swim/i.test(text)) types.push('beach');
  if (Number.isFinite(lat) && month) {
    const winterN = month >= 11 || month <= 3;
    const winterS = month >= 5 && month <= 9;
    if ((lat >= 35 && winterN) || (lat <= -35 && winterS) || Math.abs(lat) >= 58) types.push('cold');
  }
  if (/old town|museum|market|bazaar|cathedral|palace|walking street|city/i.test(text)) types.push('city');
  if (/desert|dune|wadi|sahara|wahiba/i.test(text)) types.push('desert');
  return types;
}

/** A day as plain text for WhatsApp: times, stops, stay and the Maps route. */
export function dayShareText(trip, dayNum) {
  const stops = dayStops(trip, dayNum);
  const base = String(trip.days?.[dayNum]?.base || '').split(' · ')[0];
  const lines = [`${trip.flag || ''} ${trip.name} · ${dayLabel(trip, dayNum)} (Day ${dayNum})${base ? ` · ${base}` : ''}`.trim()];
  for (const s of stops) lines.push(`${s.time || (s.when ? WHEN_LABEL[s.when] : '') || '•'}  ${s.title}${s.cash ? ` (${s.cash})` : ''}`);
  if (stops.length) lines.push('', `Route: ${dayRouteUrl(trip, dayNum)}`);
  return lines.join('\n');
}

// ---------------------------------------------------------------- tides & waves (Open-Meteo marine, free)
export function marineUrl(trip, geo, todayYmd) {
  if (!trip || !geo || !Number.isFinite(geo.lat) || !Number.isFinite(geo.lon)) return null;
  const last = addDays(todayYmd, 7);
  const start = trip.startDate > todayYmd ? trip.startDate : todayYmd;
  const end = trip.endDate < last ? trip.endDate : last;
  if (start > end) return null;
  const tz = encodeURIComponent(trip.timezone || 'auto');
  return `https://marine-api.open-meteo.com/v1/marine?latitude=${geo.lat.toFixed(3)}&longitude=${geo.lon.toFixed(3)}&hourly=sea_level_height_msl,wave_height&timezone=${tz}&start_date=${start}&end_date=${end}`;
}
/** Hourly marine data → per trip day: high/low tide times and the biggest wave. */
export function marineByDay(trip, hourly) {
  const out = {};
  const times = hourly?.time || [];
  const lvl = hourly?.sea_level_height_msl || [];
  const wave = hourly?.wave_height || [];
  times.forEach((iso, i) => {
    const date = String(iso).slice(0, 10);
    const d = diffDays(trip.startDate, date) + 1;
    if (d < 1 || d > tripDayCount(trip)) return;
    const o = (out[d] = out[d] || { highs: [], lows: [], waveMax: 0 });
    if (Number.isFinite(wave[i])) o.waveMax = Math.max(o.waveMax, wave[i]);
    const a = lvl[i - 1];
    const b = lvl[i];
    const c = lvl[i + 1];
    if (![a, b, c].every(Number.isFinite)) return;
    const hhmm = String(iso).slice(11, 16);
    if (b > a && b >= c) o.highs.push(hhmm);
    else if (b < a && b <= c) o.lows.push(hhmm);
  });
  return out;
}
export const TIDE_STOP = /kayak|longtail|lagoon|snorkel|railay|thalane|island|plankton|phra nang|tonsai|beach walk/i;

// ---------------------------------------------------------------- "tomorrow" & route
/**
 * Right now on a trip day: the next stop not done (by clock time when known), how long to get there,
 * when to leave, cash to carry and where to eat nearby. Also a flight today with a leave-for-airport time.
 */
export function nowNext(trip, todayYmd, hour = 12, minute = 0) {
  const n = tripDayCount(trip);
  const d = diffDays(trip.startDate, todayYmd) + 1;
  if (!trip || d < 1 || d > n) return null;
  const stops = dayStops(trip, d);
  const nowMin = hour * 60 + minute;
  const mins = (s) => { const m = String(s.time || '').match(/^(\d{1,2}):(\d{2})$/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  const open = stops.filter((s) => !s.done);
  // "Now" = the latest open stop whose clock time has passed (within 3 h); "next" = the open stop after it.
  let nowStop = null;
  for (const s of open) { const t = mins(s); if (t != null && t <= nowMin && nowMin - t <= 180) nowStop = s; }
  const after = nowStop ? open.slice(open.indexOf(nowStop) + 1) : open;
  const next = after.find((s) => mins(s) == null || mins(s) >= nowMin - 15) || after[0] || null;
  const legs = dayLegs(trip, d);
  const food = dayFood(trip, d);
  const flight = flightLegs(trip).find((f) => f.date === todayYmd);
  let airportBy = '';
  if (flight) {
    const t = mins(flight) - 150; // 2 h before an international flight + ~30 min to the airport
    if (t > 0) airportBy = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  }
  return { day: d, now: nowStop, next, leg: next ? legs[next.id] || null : null, left: open.length, total: stops.length, eat: food.eat[0] || null, flight: flight || null, airportBy };
}

/** What to know the evening before a day: first start, cash to carry, deadlines. */
export function dayBrief(trip, dayNum) {
  if (!trip || dayNum < 1 || dayNum > tripDayCount(trip)) return null;
  const date = dayYmd(trip, dayNum);
  const stops = dayStops(trip, dayNum);
  const first = stops.find((s) => s.time) || stops[0] || null;
  const cash = stops.filter((s) => s.cash).map((s) => ({ title: s.title, cash: s.cash }));
  const soon = (d) => d && d.slice(0, 10) >= addDays(date, -1) && d.slice(0, 10) <= addDays(date, 1);
  const deadlines = [
    ...(trip.bookings || []).filter((b) => isOpenBooking(b) && soon(b.deadline)).map((b) => ({ text: b.nextStep || b.service, at: b.deadline })),
    ...(trip.todos || []).filter((t) => !t.done && t.due === date).map((t) => ({ text: t.text, at: t.due }))
  ].sort((a, b) => String(a.at).localeCompare(String(b.at)))
    .filter((x, i, all) => { const k = (v) => String(v.text).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18); return all.findIndex((y) => k(y) === k(x)) === i; });
  return { dayNum, date, label: formatYmd(date), base: trip.days?.[dayNum]?.base || '', first, cash, deadlines, count: stops.length };
}

function placeQuery(trip, stop) {
  const p = stop.place || stop.title.replace(/\(.*?\)/g, '').split(/[:+&]/)[0].trim();
  const area = trip.mapArea || trip.destination || '';
  return area && !p.toLowerCase().includes(area.split(',')[0].toLowerCase()) ? `${p}, ${area}` : p;
}

export function mapsSearchUrl(trip, stop) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(placeQuery(trip, stop))}`;
}

/** Google Maps multi-stop route for a day (starts from the phone's location). */
export function dayRouteUrl(trip, dayNum) {
  const stops = dayStops(trip, dayNum).filter((s) => !s.noMap);
  if (!stops.length) return '';
  const q = stops.slice(0, 10).map((s) => placeQuery(trip, s));
  const dest = q[q.length - 1];
  const way = q.slice(0, -1);
  let url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
  if (way.length) url += `&waypoints=${encodeURIComponent(way.join('|'))}`;
  return url;
}

// ---------------------------------------------------------------- plan text importer
const ARROWS = ['→', '->', '⟶', '➔', '➜', '=>', ' > ', ' — '];

function splitOutsideParens(str) {
  const out = [];
  let depth = 0;
  let cur = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if (depth === 0) {
      const arrow = ARROWS.find((a) => str.startsWith(a, i));
      if (arrow) {
        out.push(cur);
        cur = '';
        i += arrow.length - 1;
        continue;
      }
    }
    cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim()).filter(Boolean);
}

function takeTrailingGroup(s) {
  if (!s.endsWith(')')) return null;
  let depth = 0;
  for (let i = s.length - 1; i >= 0; i--) {
    if (s[i] === ')') depth++;
    if (s[i] === '(') {
      depth--;
      if (depth === 0) return { inner: s.slice(i + 1, -1).trim(), rest: s.slice(0, i).trim() };
    }
  }
  return null;
}

const TIMEISH_WORDS = /\b(early|earliest|am|pm|morning|midday|mid-day|noon|lunch|afternoon|late|sunset|sunrise|evening|night|dawn|dusk|golden|hour|approx|around|by|from|to|until|till|start|starts|departure|depart|flight|boat)\b/gi;

/** "Tiger Cave Temple (Wat Tham Suea) (late afternoon/sunset)" -> { title, time, when, note }. */
export function parseStopText(seg) {
  let s = String(seg || '').trim().replace(/\s+/g, ' ');
  let time = '';
  let when = '';
  const notes = [];
  const lead = s.match(/^(\d{1,2}[:.]\d{2}(?:\s*[ap]\.?m\.?)?|\d{1,2}\s*[ap]\.?m\.?)\s*(?:[-–]\s*\d{1,2}[:.]\d{2})?\s+(.+)$/i);
  if (lead) {
    time = normTime(lead[1]);
    s = lead[2];
  }
  for (let guard = 0; guard < 4; guard++) {
    const g = takeTrailingGroup(s);
    if (!g || !g.rest) break;
    const tm = g.inner.match(/\b(\d{1,2}(?:[:.]\d{2})?\s*[ap]\.?m\.?)(?![a-z])|\b(\d{1,2}[:.]\d{2})\b/i);
    const w = whenFromText(g.inner.replace(/\b\d{1,2}([:.]\d{2})?\s*[ap]\.?m\.?(?![a-z])/gi, ' '));
    const residual = g.inner
      .replace(/\b\d{1,2}([:.]\d{2})?\s*[ap]\.?m\.?(?![a-z])/gi, ' ')
      .replace(/\b\d{1,2}[:.]\d{2}\b/g, ' ')
      .replace(TIMEISH_WORDS, ' ')
      .replace(/[\/,&+\-–~]/g, ' ')
      .trim();
    if (tm || w) {
      if (tm && !time) time = normTime(tm[1] || tm[2]);
      if (w && !when) when = w;
      if (residual) notes.unshift(g.inner);
      s = g.rest;
      continue;
    }
    if (g.inner.length > 28 || /[;]|removed|kept|instead|optional/i.test(g.inner)) {
      notes.unshift(g.inner);
      s = g.rest;
      continue;
    }
    break;
  }
  if (!when && !time) when = whenFromText(s);
  if (!when && time) {
    const h = Number(time.slice(0, 2));
    when = h < 7 ? 'early' : h < 12 ? 'morning' : h < 15 ? 'midday' : h < 18 ? 'afternoon' : h < 20 ? 'evening' : 'night';
  }
  return { title: s.replace(/[\s,;:.]+$/, ''), time, when, note: notes.join(' · ') };
}

function readBalanced(str) {
  // str starts with "(" -> returns { inner, rest }
  let depth = 0;
  for (let i = 0; i < str.length; i++) {
    if (str[i] === '(') depth++;
    if (str[i] === ')') {
      depth--;
      if (depth === 0) return { inner: str.slice(1, i).trim(), rest: str.slice(i + 1) };
    }
  }
  return { inner: str.slice(1).trim(), rest: '' };
}

const DAY_LINE = /^\s*(?:(?:mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)[a-z]*\.?,?\s+)?(?:(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3,9})\.?|([a-z]{3,9})\.?\s+(\d{1,2})(?!\d)(?:st|nd|rd|th)?)(?:,?\s+(\d{4}))?(?![\d])\s*(.*)$/i;
const DAYNUM_LINE = /^\s*day\s*(\d{1,2})\b\s*(.*)$/i;

/**
 * Parses a plan written like:
 *   Fri, 11 Dec (Holiday Inn Ao Nang): KBV Arrival (11:00) → Tiger Cave Temple (sunset) → Ao Nang Beach
 * Also accepts "Dec 11", "Day 3", an optional "# Trip name" line and bullet lines under a day.
 */
export function parsePlanText(text, { refYmd = new Date().toISOString().slice(0, 10), year = null } = {}) {
  const lines = String(text || '').split(/\r?\n/);
  const out = { name: '', days: [], errors: [] };
  let cur = null;
  let lastYmd = null;
  const refYear = Number(refYmd.slice(0, 4));

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const nameM = line.match(/^(?:#+\s*|trip\s*:\s*)(.+)$/i);
    if (nameM && !out.days.length) {
      out.name = nameM[1].trim();
      continue;
    }
    let dayDate = null;
    let dayNum = null;
    let rest = null;
    const m = line.match(DAY_LINE);
    const monKey = m ? String(m[2] || m[3] || '').slice(0, 4).toLowerCase() : '';
    const mon = MONTHS[monKey] || MONTHS[monKey.slice(0, 3)];
    if (m && mon) {
      const d = Number(m[1] || m[4]);
      let y = m[5] ? Number(m[5]) : year || null;
      if (!y) {
        y = refYear;
        if (lastYmd) {
          y = Number(lastYmd.slice(0, 4));
          if (ymd(y, mon, d) < lastYmd) y += 1;
        } else if (ymd(y, mon, d) < addDays(refYmd, -60)) {
          y += 1;
        }
      }
      const cand = ymd(y, mon, d);
      const valid = d >= 1 && d <= 31 && addDays(cand, 0) === cand;
      const plausible = !lastYmd || (diffDays(lastYmd, cand) >= -1 && diffDays(lastYmd, cand) <= 62);
      if (valid && plausible) {
        dayDate = cand;
        rest = m[6];
      }
    } else {
      const dn = line.match(DAYNUM_LINE);
      if (dn) {
        dayNum = Number(dn[1]);
        rest = dn[2];
      }
    }

    if (rest !== null) {
      let r = rest.trim();
      let base = '';
      if (r.startsWith('(')) {
        const b = readBalanced(r);
        base = b.inner;
        r = b.rest.trim();
      }
      r = r.replace(/^[:\-–—|]\s*/, '');
      cur = { date: dayDate, dayNum, base, stops: splitOutsideParens(r).map(parseStopText).filter((s) => s.title) };
      out.days.push(cur);
      if (dayDate) lastYmd = dayDate;
      continue;
    }

    const bullet = line.match(/^[-*•]\s+(.+)$/);
    if (cur && bullet) {
      cur.stops.push(...splitOutsideParens(bullet[1]).map(parseStopText).filter((s) => s.title));
      continue;
    }
    out.errors.push(line);
  }
  return out;
}

function titleKey(t) {
  return String(t || '')
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9À-ɏ ]+/g, ' ')
    .split(' ')
    .filter((w) => w.length > 2 && !['the', 'and', 'tour', 'day', 'trip', 'visit'].includes(w))
    .slice(0, 3)
    .join(' ');
}

function resolveDayNum(trip, pd) {
  if (pd.dayNum) return pd.dayNum;
  if (pd.date && trip.startDate) return diffDays(trip.startDate, pd.date) + 1;
  return null;
}

/**
 * Applies a parsed plan to a trip. Matching stops keep their id, done tick and notes;
 * new ones are added; stops no longer listed for a day move to the pool (never deleted).
 */
export function applyPlanToTrip(trip, parsed, actor = 'Karan', ts = Date.now(), opts = {}) {
  let next = structuredClone(trip);
  next.stops = next.stops || {};
  next.days = next.days || {};
  const summary = { added: 0, updated: 0, kept: 0, toPool: 0, days: 0 };

  // Grow the trip's date range if the plan covers new dates.
  const dates = parsed.days.map((d) => d.date).filter(Boolean).sort();
  if (dates.length) {
    if (!next.startDate || dates[0] < next.startDate) {
      const shift = next.startDate ? diffDays(dates[0], next.startDate) : 0;
      if (shift > 0) {
        for (const s of Object.values(next.stops)) {
          if (s.day != null) {
            s.day += shift;
            stamp(s, actor, ts);
          }
        }
        const days = {};
        for (const [k, v] of Object.entries(next.days)) days[Number(k) + shift] = stamp({ ...v }, actor, ts);
        next.days = days;
      }
      next.startDate = dates[0];
      touchMeta(next, 'startDate', ts);
    }
    if (!next.endDate || dates[dates.length - 1] > next.endDate) {
      next.endDate = dates[dates.length - 1];
      touchMeta(next, 'endDate', ts);
    }
  }

  const planned = new Set();
  for (const pd of parsed.days) {
    const dn = resolveDayNum(next, pd);
    for (const ps of pd.stops) planned.add(`${dn}|${titleKey(ps.title)}`);
  }
  const used = new Set();
  for (const pd of parsed.days) {
    const dayNum = resolveDayNum(next, pd);
    if (!dayNum || dayNum < 1) continue;
    summary.days++;
    if (pd.base && pd.base !== next.days[dayNum]?.base) {
      next.days[dayNum] = { ...(next.days[dayNum] || {}), base: pd.base, updatedAt: ts, updatedBy: actor };
    }
    const existing = dayStops(next, dayNum);
    const pool = poolStops(next);
    pd.stops.forEach((ps, idx) => {
      const key = titleKey(ps.title);
      const match = existing.find((s) => !used.has(s.id) && titleKey(s.title) === key)
        || pool.find((s) => !used.has(s.id) && titleKey(s.title) === key)
        || liveStops(next).find((s) => !used.has(s.id) && s.day != null && s.day !== dayNum
          && titleKey(s.title) === key && !planned.has(`${s.day}|${key}`));
      if (match) {
        used.add(match.id);
        const s = next.stops[match.id];
        const changed = s.title !== ps.title || s.day !== dayNum || s.order !== idx + 1
          || (ps.time && s.time !== ps.time) || (ps.when && s.when !== ps.when) || (ps.note && s.note !== ps.note);
        s.title = ps.title;
        s.day = dayNum;
        s.order = idx + 1;
        if (ps.time) s.time = ps.time;
        if (ps.when) s.when = ps.when;
        if (ps.note) s.note = ps.note;
        if (changed) {
          stamp(s, actor, ts);
          summary.updated++;
        } else {
          summary.kept++;
        }
      } else {
        const id = opts.idFor ? opts.idFor(dayNum, idx + 1) : newId('st', ts + idx);
        next.stops[id] = stamp({
          id, title: ps.title, day: dayNum, order: idx + 1, time: ps.time, when: ps.when,
          note: ps.note, cash: '', place: '', veg: '', done: false, doneBy: null
        }, actor, ts);
        used.add(id);
        summary.added++;
      }
    });
    let poolOrder = maxOrder(next, null);
    for (const s of existing) {
      if (!used.has(s.id) && next.stops[s.id].day === dayNum) {
        const t = next.stops[s.id];
        t.day = null;
        t.order = ++poolOrder;
        stamp(t, actor, ts);
        summary.toPool++;
      }
    }
  }
  next.updatedAt = ts;
  next.updatedBy = actor;
  return { trip: next, summary };
}

function slugify(s) {
  return String(s || 'trip').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'trip';
}

export function createTripFromPlan(parsed, meta = {}, actor = 'Karan', ts = Date.now(), opts = {}) {
  const dates = parsed.days.map((d) => d.date).filter(Boolean).sort();
  const startDate = meta.startDate || dates[0];
  if (!startDate) throw new Error('The plan needs dates, e.g. "Fri, 11 Dec (Hotel): Stop A → Stop B".');
  const endDate = meta.endDate || dates[dates.length - 1] || startDate;
  const name = meta.name || parsed.name || 'New trip';
  const base = {
    id: meta.id || `${slugify(name)}-${startDate.slice(0, 4)}`,
    name,
    destination: meta.destination || name,
    mapArea: meta.mapArea || meta.destination || '',
    flag: meta.flag || '🌍',
    startDate,
    endDate,
    timezone: meta.timezone || 'UTC',
    currency: meta.currency || '',
    currencyRates: meta.currencyRates || null,
    geo: meta.geo || null,
    seedVersion: meta.seedVersion || 0,
    travelers: meta.travelers || ['Karan', 'Radhika'],
    soloFromDay: meta.soloFromDay || null,
    heatBreak: Boolean(meta.heatBreak),
    days: {},
    stops: {},
    deletedStopIds: [],
    bookings: [],
    todos: [],
    packingExtras: [],
    vegZones: [],
    chefCards: [],
    emergency: meta.emergency || null,
    updatedAt: ts,
    updatedBy: actor
  };
  return applyPlanToTrip(base, parsed, actor, ts, opts).trip;
}

/** Writes a trip back out in the same text format the importer reads. */
export function tripToPlanText(trip) {
  const lines = [`# ${trip.name}`];
  for (let d = 1; d <= tripDayCount(trip); d++) {
    const date = dayYmd(trip, d);
    const dt = new Date(`${date}T00:00:00Z`);
    const head = `${DOW[dt.getUTCDay()]}, ${dt.getUTCDate()} ${MON[dt.getUTCMonth()]} ${dt.getUTCFullYear()}`;
    const base = trip.days?.[d]?.base ? ` (${trip.days[d].base})` : '';
    const stops = dayStops(trip, d).map((s) => {
      const t = s.time || (s.when ? WHEN_LABEL[s.when].toLowerCase() : '');
      return t ? `${s.title} (${t})` : s.title;
    });
    lines.push(`${head}${base}: ${stops.join(' → ')}`);
  }
  return lines.join('\n');
}

// ---------------------------------------------------------------- AI planning prompt
export function buildPlanPrompt({ destination, startDate, days, preferences = [], existingPlan = '' }) {
  const prefs = preferences.length ? preferences.map((p) => `- ${p}`).join('\n') : '- (none saved)';
  return [
    `Plan a ${days}-day trip to ${destination}${startDate ? ` starting ${formatYmd(startDate, { year: true })}` : ''}.`,
    '',
    'Our travel preferences:',
    prefs,
    '',
    'Research opening hours, travel times between stops, park fees and the best time of day for each stop, and order each day to minimise travel and avoid midday heat where relevant.',
    existingPlan ? `\nCurrent plan to improve:\n${existingPlan}\n` : '',
    'Reply with ONLY the plan, one line per day, exactly in this format (no other text):',
    'Fri, 11 Dec 2026 (Hotel or area): Stop A (08:00) → Stop B (midday) → Stop C (sunset)'
  ].join('\n');
}

// ---------------------------------------------------------------- booking email parser
export function parseBookingText(rawText = '') {
  const text = String(rawText || '').trim();
  if (!text) return null;
  const lower = text.toLowerCase();
  const providers = [
    ['makemytrip', 'MakeMyTrip'], ['ihg', 'IHG'], ['holiday inn', 'IHG'], ['crowne plaza', 'IHG'], ['airbnb', 'Airbnb'],
    ['hostelworld', 'Hostelworld'], ['booking.com', 'Booking.com'], ['agoda', 'Agoda'], ['flydubai', 'flydubai'],
    ['air arabia', 'Air Arabia'], ['wizz', 'Wizz Air'], ['turkish airlines', 'Turkish Airlines'], ['indigo', 'IndiGo'], ['emirates', 'Emirates']
  ];
  const provider = (providers.find(([k]) => lower.includes(k)) || [null, 'Email'])[1];
  let kind = 'stay';
  if (/\b(flight|pnr|boarding|airline|depart(ure)?)\b/i.test(text) && !/\b(check-in date|hotel|resort|villa|nights?)\b/i.test(lower)) kind = 'flight';
  else if (/\b(ferry|transfer|speedboat|shuttle)\b/i.test(lower)) kind = 'transport';
  else if (/\b(tour|dive|scuba|ticket|excursion|class)\b/i.test(lower)) kind = 'activity';

  const codeM = text.match(/\b(?:PNR|booking\s*(?:id|ref(?:erence)?|no\.?|number)|confirmation\s*(?:no\.?|number|#|code)?|reservation\s*(?:no\.?|number)?)\s*[:#]?\s*([A-Z0-9][A-Z0-9_-]{4,})/i)
    || text.match(/\b(AH\d{10,})\b/);
  const amtM = text.match(/\b(AED|THB|AZN|EUR|TRY|USD|INR)\s*([\d,]+(?:\.\d{1,2})?)/i) || text.match(/([\d,]+(?:\.\d{1,2})?)\s*(AED|THB|AZN|EUR|TRY|USD|INR)\b/i);
  const amount = amtM ? (/^[A-Z]/i.test(amtM[1]) ? `${amtM[1].toUpperCase()} ${amtM[2]}` : `${amtM[2].toUpperCase()} ${amtM[1]}`) : '';
  const dateM = text.match(/\b(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*(?:\s+\d{4})?(?:\s*(?:-|–|to)\s*\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*(?:\s+\d{4})?)?)/i);
  const cancelM = text.match(/free\s+cancel(?:lation)?[^\n.;]{0,80}/i);
  const propM = text.match(/(?:hotel|resort|property|staying at|accommodation|hostel)\s*(?:name)?\s*:\s*([^\n,;]{3,60})/i);
  const firstLine = text.split('\n').map((l) => l.trim()).find((l) => l.length >= 4) || provider;
  const service = (propM ? propM[1] : firstLine).trim().slice(0, 60);
  return {
    service,
    kind,
    provider,
    dates: dateM ? dateM[1] : '',
    code: codeM ? codeM[1] : '',
    amount,
    status: 'Confirmed',
    details: [provider, cancelM ? cancelM[0].trim() : ''].filter(Boolean).join(' · ')
  };
}

// ---------------------------------------------------------------- workspace & merge
export const DEFAULT_PREFERENCES = [
  'We are both strict vegetarians; list a veg-friendly place near each stop.',
  'Flexible number of stops per day; keep a midday heat break in hot places.',
  'Never put a strenuous hike and scuba diving on the same day.',
  'Mix one big highlight per day with easy beach or food time; sunsets matter.',
  'Base in walkable areas; avoid long transfers on arrival and departure days.',
  'Karan sometimes stays on solo for a few days after Radhika flies home: hostels and social nights are fine then.'
];

export function createWorkspace(seedTrips = []) {
  const trips = {};
  for (const t of seedTrips) if (t?.id) trips[t.id] = structuredClone(t);
  return {
    schemaVersion: SCHEMA_VERSION,
    revision: 1,
    trips,
    deletedTripIds: [],
    corePackingList: structuredClone(DEFAULT_CORE_PACKING),
    deletedCorePackingIds: [],
    preferences: { items: [...DEFAULT_PREFERENCES], updatedAt: 0 }
  };
}

const untouched = (x) => !x?.updatedBy || x.updatedBy === 'seed';
/** True when no one has edited anything in the trip by hand (every item still from the seed). */
export function tripUntouched(trip) {
  if (!untouched(trip)) return false;
  const lists = [Object.values(trip.stops || {}), Object.values(trip.days || {}), trip.bookings, trip.todos, trip.packingExtras, trip.places, trip.expenses];
  return lists.every((l) => (l || []).every(untouched));
}

/**
 * Brings a stored seed trip up to a newer seed plan (server side, once per seedVersion).
 * Items nobody edited by hand take the new seed; hand-edited items stay; seed items that
 * left the plan are tombstoned. Everything changed is stamped `ts` so phones adopt it.
 */
export function refreshSeedTrip(stored, fresh, ts = Date.now()) {
  const out = structuredClone(stored);
  const stampSeed = (x) => ({ ...structuredClone(x), updatedAt: ts, updatedBy: 'seed' });
  const same = (a, b) => {
    const strip = ({ updatedAt, updatedBy, ...rest }) => rest;
    return JSON.stringify(strip(a)) === JSON.stringify(strip(b));
  };

  out.stops = out.stops || {};
  const deadStops = new Set(out.deletedStopIds || []);
  for (const [id, f] of Object.entries(fresh.stops || {})) {
    if (deadStops.has(id)) continue;
    const cur = out.stops[id];
    if (!cur || (untouched(cur) && !same(cur, f)) || (!untouched(cur) && cur.title !== f.title)) out.stops[id] = stampSeed(f);
  }
  for (const [id, cur] of Object.entries(out.stops)) {
    if (!fresh.stops?.[id] && untouched(cur)) { delete out.stops[id]; deadStops.add(id); }
  }
  out.deletedStopIds = Array.from(deadStops);

  out.days = out.days || {};
  for (const [k, f] of Object.entries(fresh.days || {})) {
    const cur = out.days[k];
    if (!cur || (untouched(cur) && !same(cur, f))) out.days[k] = stampSeed(f);
  }

  for (const [list, tomb] of [['bookings', 'deletedBookingIds'], ['todos', 'deletedTodoIds'], ['packingExtras', 'deletedPackingExtraIds'], ['places', 'deletedPlaceIds']]) {
    const dead = new Set(out[tomb] || []);
    const freshById = new Map((fresh[list] || []).map((x) => [x.id, x]));
    const next = [];
    for (const cur of out[list] || []) {
      const f = freshById.get(cur.id);
      if (!f) { if (untouched(cur)) dead.add(cur.id); else next.push(cur); continue; }
      next.push(untouched(cur) && !same(cur, f) ? stampSeed(f) : cur);
      freshById.delete(cur.id);
    }
    for (const f of freshById.values()) if (!dead.has(f.id)) next.push(stampSeed(f));
    out[list] = next;
    out[tomb] = Array.from(dead);
  }

  out.metaUpdatedAt = { ...(out.metaUpdatedAt || {}) };
  // Reference lists that only the seed writes (must-try dishes), and any trip field the stored copy
  // never had, follow the seed.
  for (const k of TRIP_META_KEYS) {
    if (fresh[k] === undefined || k === 'seedVersion') continue;
    if (k === 'mustTry' || out[k] === undefined) { out[k] = structuredClone(fresh[k]); out.metaUpdatedAt[k] = ts; }
  }
  out.seedVersion = fresh.seedVersion || 0;
  out.metaUpdatedAt.seedVersion = ts;
  out.updatedAt = Math.max(ts, out.updatedAt || 0);
  return out;
}

/** Refreshes every stored seed trip whose seedVersion is behind the code. Returns { ws, changed }. */
export function upgradeSeedTrips(ws, seedTrips = [], ts = Date.now(), retiredIds = []) {
  let changed = false;
  const next = structuredClone(ws);
  // Retired trip ideas: drop the stored copy once, only if it is still an idea nobody touched.
  for (const id of retiredIds) {
    const cur = next.trips?.[id];
    if (!cur || !cur.tentative || !tripUntouched(cur)) continue;
    delete next.trips[id];
    next.deletedTripIds = Array.from(new Set([...(next.deletedTripIds || []), id]));
    changed = true;
  }
  for (const seed of seedTrips) {
    if ((next.deletedTripIds || []).includes(seed.id)) continue;
    const cur = next.trips?.[seed.id];
    if (!cur) {
      // A seed trip that is new in the code (e.g. a trip idea): add it once.
      next.trips[seed.id] = { ...structuredClone(seed), updatedAt: Math.max(seed.updatedAt || 0, ts) };
      changed = true;
      continue;
    }
    if ((seed.seedVersion || 0) > (cur.seedVersion || 0)) {
      const out = refreshSeedTrip(cur, seed, ts);
      // A trip idea (still tentative) follows its refined draft: new name, dates and notes too.
      if (cur.tentative && seed.tentative) {
        for (const k of ['name', 'destination', 'mapArea', 'flag', 'timezone', 'currency', 'startDate', 'endDate', 'draft', 'travelers', 'heatBreak']) {
          if (seed[k] === undefined) continue;
          out[k] = structuredClone(seed[k]);
          out.metaUpdatedAt = { ...(out.metaUpdatedAt || {}), [k]: ts };
        }
      }
      next.trips[seed.id] = out;
      changed = true;
    }
  }
  return { ws: next, changed };
}

/** Makes sure a stored workspace is v4; anything older is replaced by the seeds. */
export function ensureWorkspace(ws, seedTrips = []) {
  if (!ws || typeof ws !== 'object' || Number(ws.schemaVersion) !== SCHEMA_VERSION || !ws.trips) {
    return createWorkspace(seedTrips);
  }
  const next = structuredClone(ws);
  next.deletedTripIds = Array.isArray(next.deletedTripIds) ? next.deletedTripIds : [];
  next.corePackingList = Array.isArray(next.corePackingList) ? next.corePackingList : structuredClone(DEFAULT_CORE_PACKING);
  next.deletedCorePackingIds = Array.isArray(next.deletedCorePackingIds) ? next.deletedCorePackingIds : [];
  if (!next.preferences || !Array.isArray(next.preferences.items)) next.preferences = { items: [...DEFAULT_PREFERENCES], updatedAt: 0 };
  for (const id of next.deletedTripIds) delete next.trips[id];
  return next;
}

function lww(cur, inc) {
  if (!cur) return inc;
  if (!inc) return cur;
  return (inc.updatedAt || 0) > (cur.updatedAt || 0) ? inc : cur;
}

function mergeList(curArr = [], incArr = [], dead = new Set()) {
  const byId = new Map();
  for (const x of curArr || []) if (x?.id && !dead.has(x.id)) byId.set(x.id, x);
  for (const x of incArr || []) if (x?.id && !dead.has(x.id)) byId.set(x.id, lww(byId.get(x.id), x));
  return Array.from(byId.values()).map((x) => structuredClone(x));
}

const TRIP_META_KEYS = ['name', 'destination', 'mapArea', 'flag', 'startDate', 'endDate', 'timezone', 'currency',
  'currencyRates', 'budgetAed', 'geo', 'seedVersion', 'tentative', 'draft', 'travelers', 'soloFromDay', 'heatBreak', 'dietaryMode', 'vegZones', 'chefCards', 'scubaCenters', 'emergency', 'mustTry'];

export function mergeTrip(a, b) {
  if (!a) return structuredClone(b);
  if (!b) return structuredClone(a);
  const newer = (b.updatedAt || 0) > (a.updatedAt || 0) ? b : a;
  const out = structuredClone(a);
  out.metaUpdatedAt = {};
  for (const k of TRIP_META_KEYS) {
    const ta = a.metaUpdatedAt?.[k] ?? 0;
    const tb = b.metaUpdatedAt?.[k] ?? 0;
    const pick = tb > ta ? b : ta > tb ? a : newer;
    if (pick[k] !== undefined) out[k] = structuredClone(pick[k]);
    if (Math.max(ta, tb)) out.metaUpdatedAt[k] = Math.max(ta, tb);
  }
  out.updatedAt = Math.max(a.updatedAt || 0, b.updatedAt || 0);
  out.updatedBy = newer.updatedBy || out.updatedBy;

  const deadStops = new Set([...(a.deletedStopIds || []), ...(b.deletedStopIds || [])]);
  out.deletedStopIds = Array.from(deadStops);
  out.stops = {};
  for (const id of new Set([...Object.keys(a.stops || {}), ...Object.keys(b.stops || {})])) {
    if (deadStops.has(id)) continue;
    out.stops[id] = structuredClone(lww(a.stops?.[id], b.stops?.[id]));
  }

  out.days = {};
  for (const k of new Set([...Object.keys(a.days || {}), ...Object.keys(b.days || {})])) {
    out.days[k] = structuredClone(lww(a.days?.[k], b.days?.[k]));
  }

  for (const [list, tomb] of [['bookings', 'deletedBookingIds'], ['todos', 'deletedTodoIds'], ['packingExtras', 'deletedPackingExtraIds'], ['expenses', 'deletedExpenseIds'], ['places', 'deletedPlaceIds']]) {
    const dead = new Set([...(a[tomb] || []), ...(b[tomb] || [])]);
    out[tomb] = Array.from(dead);
    out[list] = mergeList(a[list], b[list], dead);
  }
  return out;
}

export function mergeWorkspace(server, client) {
  if (!server) return structuredClone(client);
  if (!client) return structuredClone(server);
  const out = structuredClone(server);
  out.schemaVersion = SCHEMA_VERSION;
  const deadTrips = new Set([...(server.deletedTripIds || []), ...(client.deletedTripIds || [])]);
  out.deletedTripIds = Array.from(deadTrips);
  out.trips = {};
  for (const id of new Set([...Object.keys(server.trips || {}), ...Object.keys(client.trips || {})])) {
    if (deadTrips.has(id)) continue;
    out.trips[id] = mergeTrip(server.trips?.[id], client.trips?.[id]);
  }
  const deadCore = new Set([...(server.deletedCorePackingIds || []), ...(client.deletedCorePackingIds || [])]);
  out.deletedCorePackingIds = Array.from(deadCore);
  out.corePackingList = mergeList(server.corePackingList, client.corePackingList, deadCore);
  out.preferences = structuredClone(lww(server.preferences, client.preferences) || { items: [...DEFAULT_PREFERENCES], updatedAt: 0 });
  out.revision = Math.max(server.revision || 1, client.revision || 1);
  return out;
}

export function setPreferences(ws, items, actor = 'Karan', ts = Date.now()) {
  const next = structuredClone(ws);
  next.preferences = { items: items.map((x) => String(x).trim()).filter(Boolean), updatedAt: ts, updatedBy: actor };
  return next;
}

export function deleteTrip(ws, tripId) {
  const next = structuredClone(ws);
  delete next.trips[tripId];
  next.deletedTripIds = Array.from(new Set([...(next.deletedTripIds || []), tripId]));
  return next;
}

/** Short fingerprint of everything that can change; equal digests mean nothing to send. */
const tripDigestCache = new WeakMap();
function tripDigestParts(tid, t) {
  const hit = tripDigestCache.get(t);
  if (hit && hit.tid === tid) return hit.parts;
  const parts = [];
  parts.push(`${tid}:${t.updatedAt || 0}`);
  for (const [k, v] of Object.entries(t.metaUpdatedAt || {})) parts.push(`m${tid}${k}:${v}`);
  for (const s of Object.values(t.stops || {})) parts.push(`s${s.id}:${s.updatedAt || 0}`);
  for (const [k, d] of Object.entries(t.days || {})) parts.push(`d${tid}${k}:${d?.updatedAt || 0}`);
  for (const key of ['bookings', 'todos', 'packingExtras', 'expenses', 'places']) for (const x of t[key] || []) parts.push(`${key[0]}${key[1]}${x.id}:${x.updatedAt || 0}`);
  parts.push(`x${(t.deletedStopIds || []).length}.${(t.deletedTodoIds || []).length}.${(t.deletedPackingExtraIds || []).length}.${(t.deletedBookingIds || []).length}.${(t.deletedExpenseIds || []).length}.${(t.deletedPlaceIds || []).length}`);
  // Trips are replaced (never edited in place) on every change, so the object is a safe cache key.
  const h = `${tid}#${djb2(parts.sort().join('|'))}`;
  tripDigestCache.set(t, { tid, parts: h });
  return h;
}
function djb2(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

export function workspaceDigest(ws) {
  const parts = [];
  for (const [tid, t] of Object.entries(ws?.trips || {})) parts.push(tripDigestParts(tid, t));
  for (const c of ws?.corePackingList || []) parts.push(`c${c.id}:${c.updatedAt || 0}`);
  parts.push(`p${ws?.preferences?.updatedAt || 0}`);
  parts.push(`X${(ws?.deletedTripIds || []).length}.${(ws?.deletedCorePackingIds || []).length}`);
  return djb2(parts.sort().join('|'));
}

// ---------------------------------------------------------------- legacy (v3) seed conversion
/** Converts a v3 trip (slotsById + daySchedule AM/MID/PM) into the v4 stop model. */
export function tripFromLegacy(old, overrides = {}) {
  const ts = old.updatedAt || 0;
  const stops = {};
  const whenMap = { AM: 'morning', MID: 'midday', PM: 'afternoon' };
  for (const [day, wins] of Object.entries(old.daySchedule || {})) {
    let order = 0;
    for (const w of ['AM', 'MID', 'PM']) {
      const s = old.slotsById?.[wins[w]];
      if (!s) continue;
      order++;
      stops[s.id] = {
        id: s.id, title: s.title, day: Number(day), order, time: normTime(String(s.timeRange || '').split(/[–-]/)[0]),
        when: whenMap[w], note: s.details || '', cash: s.cashAlert || '', place: s.mapsQuery || '', veg: s.vegSpot || '',
        done: Boolean(s.done), doneBy: s.doneBy || null, updatedAt: ts, updatedBy: 'seed'
      };
    }
  }
  (old.poolIds || []).forEach((id, i) => {
    const s = old.slotsById?.[id];
    if (!s) return;
    stops[s.id] = {
      id: s.id, title: s.title, day: null, order: i + 1, time: '', when: '', note: s.details || '', cash: s.cashAlert || '',
      place: s.mapsQuery || '', veg: s.vegSpot || '', done: false, doneBy: null, updatedAt: ts, updatedBy: 'seed'
    };
  });
  const days = {};
  for (const [d, m] of Object.entries(old.daysMeta || {})) days[d] = { base: m.hotelSummary || '', updatedAt: ts };
  return {
    id: old.id, name: old.name, destination: old.destination, flag: old.flag, startDate: old.startDate, endDate: old.endDate,
    timezone: old.timezone, currency: old.currency, currencyRates: old.currencyRates || null, travelers: old.travelers,
    soloFromDay: old.soloFromDay || null, heatBreak: false, dietaryMode: old.dietaryMode || '',
    days, stops, deletedStopIds: [], bookings: old.bookings || [], todos: old.todos || [], packingExtras: old.packingExtras || [],
    vegZones: old.vegZones || [], chefCards: old.chefCards || [], scubaCenters: old.scubaCenters || [], emergency: null,
    updatedAt: ts, updatedBy: 'seed', ...overrides
  };
}
