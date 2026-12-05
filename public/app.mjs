import * as E from '/lib/engine.mjs';
import { getSeedTrips } from '/data/seeds.mjs';

const seedTrips = () => getSeedTrips();

const LS = { ws: 'travel_os_ws_v4', prefs: 'travel_os_prefs_v4', dirty: 'travel_os_dirty_v4', rev: 'travel_os_rev_v4', synced: 'travel_os_synced_v4' };
const POLL_MS = 2000;

// ------------------------------------------------------------------ state
const defaultPrefs = { who: 'Karan', tripId: 'krabi-2026', tab: 'plan', theme: 'auto', packSeg: 'todo', kitSeg: 'spend', chef: '', openPast: {}, openCats: {}, poolOpen: true };
let prefs = load(LS.prefs, defaultPrefs);
prefs = { ...defaultPrefs, ...prefs };
let ws = E.ensureWorkspace(load(LS.ws, null), seedTrips());
let rev = Number(localStorage.getItem(LS.rev) || 0);
let dirtyGen = Number(localStorage.getItem(LS.dirty) || 0);
const ui = {
  sync: navigator.onLine ? 'busy' : 'off',
  lastSyncAt: Number(localStorage.getItem(LS.synced) || 0),
  inFlight: false,
  drag: null,
  needsRender: false,
  addingDay: null,
  sheet: null,
  importDraft: null,
  drafts: []
};
const simToday = new URLSearchParams(location.search).get('today');

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : structuredClone(fallback);
  } catch {
    return structuredClone(fallback);
  }
}
let saveTimer = 0;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 250);
}
function saveNow() {
  clearTimeout(saveTimer);
  try {
    localStorage.setItem(LS.ws, JSON.stringify(ws));
    localStorage.setItem(LS.dirty, String(dirtyGen));
    localStorage.setItem(LS.rev, String(rev));
  } catch {}
}
function savePrefs() {
  try { localStorage.setItem(LS.prefs, JSON.stringify(prefs)); } catch {}
}

function freshTripId(id) {
  const taken = (x) => ws.trips[x] || (ws.deletedTripIds || []).includes(x);
  if (!taken(id)) return id;
  let n = 2;
  while (taken(`${id}-${n}`)) n++;
  return `${id}-${n}`;
}
const tzForFlag = E.tzForFlag;

function trip() {
  return ws.trips[prefs.tripId] || Object.values(ws.trips)[0];
}
function today(t = trip()) {
  const now = E.nowInZone(t?.timezone || 'UTC');
  if (simToday && /^\d{4}-\d{2}-\d{2}$/.test(simToday)) return { ...now, ymd: simToday };
  return now;
}
const who = () => prefs.who;

// ------------------------------------------------------------------ helpers
const $ = (sel, root = document) => root.querySelector(sel);
function esc(s = '') {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
let toastTimer = null;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2400);
}
async function copy(text, label = 'Copied') {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch {}
    ta.remove();
  }
  toast(label);
}
function safeUrl(u) {
  return /^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '';
}
function fmtDeadline(iso) {
  if (!iso) return '';
  const [d, t] = String(iso).split('T');
  return `${E.formatYmd(d)}${t ? ` ${t.slice(0, 5)}` : ''}`;
}
function daysUntil(iso) {
  if (!iso) return null;
  return E.diffDays(today().ymd, String(iso).slice(0, 10));
}
function relDays(n) {
  if (n == null) return '';
  if (n < 0) return `${-n} day${n === -1 ? '' : 's'} ago`;
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  return `in ${n} days`;
}
function tripDates(t) {
  if (!t?.startDate) return '';
  const a = E.formatYmd(t.startDate, { weekday: false });
  const b = E.formatYmd(t.endDate, { weekday: false, year: true });
  return `${a} – ${b}`;
}
const icon = {
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  handle: '<svg viewBox="0 0 16 16"><circle cx="5" cy="3" r="1.4"/><circle cx="11" cy="3" r="1.4"/><circle cx="5" cy="8" r="1.4"/><circle cx="11" cy="8" r="1.4"/><circle cx="5" cy="13" r="1.4"/><circle cx="11" cy="13" r="1.4"/></svg>',
  mapPin: '<svg viewBox="0 0 24 24"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg>',
  route: '<svg viewBox="0 0 24 24"><circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="6" r="2.2"/><path d="M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  map: '<svg viewBox="0 0 24 24"><path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/></svg>'
};

// ------------------------------------------------------------------ commits & sync
// Trips changed since the last good sync: a push sends only these (plus the small shared lists),
// so the upload stays small however many trips there are. Empty set + dirty = send everything.
const dirtyTrips = new Set();
let dirtyAll = false;
function commitTrip(next, msg) {
  if (!next || next === trip()) return;
  ws.trips[next.id] = next;
  dirtyTrips.add(next.id);
  markDirty();
  if (msg) toast(msg);
}
function commitWs(next, msg) {
  if (!next || next === ws) return;
  ws = next;
  dirtyAll = true;
  markDirty();
  if (msg) toast(msg);
}
function markDirty() {
  dirtyGen++;
  save();
  render();
  schedulePush();
}

let pushTimer = null;
function schedulePush(delay = 400) {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(push, delay);
}

function adoptRemote(remote, remoteRev) {
  const before = E.workspaceDigest(ws);
  const merged = E.mergeWorkspace(remote, ws);
  const mergedDigest = E.workspaceDigest(merged);
  const needsPush = mergedDigest !== E.workspaceDigest(remote);
  ui.remoteChanged = mergedDigest !== before;
  ws = ui.remoteChanged ? E.ensureWorkspace(merged, []) : ws;
  rev = remoteRev || rev;
  ui.lastSyncAt = Date.now();
  localStorage.setItem(LS.synced, String(ui.lastSyncAt));
  if (needsPush) { dirtyAll = true; if (!dirtyGen) dirtyGen = 1; }
  save();
  return needsPush;
}

function pushPayload() {
  if (dirtyAll || !dirtyTrips.size) return ws;
  const trips = {};
  for (const id of dirtyTrips) if (ws.trips[id]) trips[id] = ws.trips[id];
  return { ...ws, trips };
}

async function push() {
  if (ui.inFlight) { schedulePush(600); return; }
  if (!dirtyGen) return;
  ui.inFlight = true;
  const sentGen = dirtyGen;
  ui.sync = 'busy';
  renderSync();
  try {
    const res = await fetch('/api/sync', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ workspace: pushPayload() })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'sync failed');
    const stillNeeds = adoptRemote(data.workspace, data.revision);
    if (dirtyGen === sentGen && !stillNeeds) { dirtyGen = 0; dirtyTrips.clear(); dirtyAll = false; }
    save();
    ui.sync = 'ok';
    if (ui.remoteChanged) softRender();
    if (dirtyGen) schedulePush(300);
  } catch {
    ui.sync = 'off';
    schedulePush(5000);
  } finally {
    ui.inFlight = false;
    renderSync();
  }
}

async function pull(full = false) {
  if (ui.inFlight) return;
  try {
    const url = full || !rev ? '/api/sync' : `/api/events?digest=${encodeURIComponent(E.workspaceDigest(ws))}`;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.ok) throw new Error('bad');
    if (data.workspace && !ui.inFlight) {
      const needsPush = adoptRemote(data.workspace, data.revision);
      if (ui.remoteChanged) softRender();
      if (needsPush || dirtyGen) schedulePush(100);
    } else {
      ui.lastSyncAt = Date.now();
      if (dirtyGen) schedulePush(100);
    }
    ui.sync = dirtyGen ? 'wait' : 'ok';
  } catch {
    ui.sync = 'off';
  }
  renderSync();
}

function startSync() {
  pull(true);
  setInterval(() => { if (!document.hidden) pull(); }, POLL_MS);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); else pull(true); });
  window.addEventListener('pagehide', saveNow);
  window.addEventListener('online', () => pull(true));
  window.addEventListener('offline', () => { ui.sync = 'off'; renderSync(); });
}

function renderSync() {
  const dot = $('#sync-dot');
  const lbl = $('#sync-label');
  dot.className = 'sync-dot';
  if (ui.sync === 'off') {
    dot.classList.add(dirtyGen ? 'is-wait' : 'is-off');
    lbl.textContent = dirtyGen ? 'Offline · saved on phone' : 'Offline';
  } else if (ui.sync === 'busy' || ui.inFlight) {
    dot.classList.add('is-busy');
    lbl.textContent = 'Syncing';
  } else if (dirtyGen) {
    dot.classList.add('is-wait');
    lbl.textContent = 'Saving…';
  } else {
    lbl.textContent = 'Live';
  }
}

// ------------------------------------------------------------------ render
function canRenderNow() {
  if (ui.drag || pending) return false;
  const a = document.activeElement;
  if (a && a.closest && a.closest('#main') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return false;
  return true;
}
function softRender() {
  if (canRenderNow()) render();
  else ui.needsRender = true;
}

function render() {
  ui.needsRender = false;
  const t = trip();
  if (!t) return;
  document.documentElement.dataset.theme = prefs.theme === 'auto' ? '' : prefs.theme;
  if (prefs.theme === 'auto') delete document.documentElement.dataset.theme;
  $('#trip-flag').textContent = t.flag || '🌍';
  $('#trip-name').textContent = t.name;
  $('#trip-dates').textContent = tripDates(t);
  $('#who-pill').textContent = who().slice(0, 1);
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('is-active', b.dataset.tab === prefs.tab));
  document.querySelectorAll('.view').forEach((v) => { v.hidden = v.dataset.view !== prefs.tab; });

  const openBookings = (t.bookings || []).filter(E.isOpenBooking).length;
  const openTodos = (t.todos || []).filter((x) => !x.done).length;
  setBadge('#badge-stays', openBookings);
  setBadge('#badge-pack', openTodos);

  const view = $(`#view-${prefs.tab}`);
  const renderers = { plan: renderPlan, stays: renderStays, pack: renderPack, kit: renderKit, more: renderMore };
  view.innerHTML = renderers[prefs.tab](t);
  if (ui.focusSpend) {
    ui.focusSpend = false;
    view.querySelector('.spend-add input')?.focus();
  }
  if (ui.focusAdd) {
    ui.focusAdd = false;
    const inp = view.querySelector('.add-stop input');
    if (inp) inp.focus();
  }
  renderSync();
}
function setBadge(sel, n) {
  const el = $(sel);
  el.hidden = !n;
  el.textContent = n > 9 ? '9+' : String(n);
}

// ---------- Plan
// ---------- photos (Wikipedia / Wikimedia Commons, free, cached per phone)
const PHOTO_KEY = 'travel_os_photos_v1';
let photoCache = (() => { try { return JSON.parse(localStorage.getItem(PHOTO_KEY) || '{}'); } catch { return {}; } })();
const photoQueue = [];
const photoQueued = new Set();
let photoActive = 0;
let photoSaveTimer = null;
let photoRenderTimer = null;
const GENERIC = new Set(['tour', 'tours', 'hike', 'trip', 'beach', 'island', 'islands', 'bar', 'cafe', 'restaurant', 'the', 'and', 'with', 'half', 'day', 'course', 'night', 'walk', 'swim', 'boat', 'sunset', 'sunrise', 'krabi', 'thailand']);
function photoBase(item) {
  const raw = item.query || item.place || item.title || item.name || '';
  return String(raw).split(/[:(]/)[0].replace(/[+&·,]/g, ' ').replace(/\s+/g, ' ').trim();
}
function photoQuery(t, item) {
  if (!item || item.noMap) return '';
  const base = photoBase(item);
  if (!base) return '';
  const city = String(t.mapArea || t.destination || '').split(',')[0].trim();
  return city && !base.toLowerCase().includes(city.toLowerCase()) ? `${base} ${city}` : base;
}
function keyWords(q) {
  return String(q).toLowerCase().split(/[^a-z0-9à-ÿ]+/).filter((w) => w.length >= 4 && !GENERIC.has(w));
}
function relevant(q, title) {
  const words = keyWords(q);
  if (!words.length) return true;
  const tt = String(title || '').toLowerCase();
  return words.some((w) => tt.includes(w));
}
function photoFor(q) {
  if (!q) return null;
  const c = photoCache[q];
  if (c) return c.u ? c : null;
  if (!photoQueued.has(q) && navigator.onLine) { photoQueued.add(q); photoQueue.push(q); pumpPhotos(); }
  return null;
}
async function pumpPhotos() {
  while (photoActive < 3 && photoQueue.length) {
    const q = photoQueue.shift();
    photoActive++;
    fetchPhoto(q).then((r) => {
      photoCache[q] = r ? { ...r, t: Date.now() } : { t: Date.now() };
      clearTimeout(photoSaveTimer);
      photoSaveTimer = setTimeout(() => { try { localStorage.setItem(PHOTO_KEY, JSON.stringify(photoCache)); } catch { /* full */ } }, 800);
      if (r) { clearTimeout(photoRenderTimer); photoRenderTimer = setTimeout(softRender, 350); }
    }).catch(() => { photoQueued.delete(q); }).finally(() => { photoActive--; pumpPhotos(); });
  }
}
async function fetchPhoto(q) {
  const enc = encodeURIComponent(q);
  const wiki = await fetch(`https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=3&gsrsearch=${enc}&prop=pageimages|info&piprop=thumbnail&pithumbsize=240&inprop=url`).then((r) => r.json());
  const pages = Object.values(wiki?.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
  const page = pages.find((pg) => pg.thumbnail?.source && relevant(q, pg.title));
  if (page) return { u: page.thumbnail.source, p: page.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title)}`, s: 'Wikipedia' };
  const com = await fetch(`https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=3&gsrsearch=${enc}&prop=imageinfo&iiprop=url&iiurlwidth=240`).then((r) => r.json());
  const files = Object.values(com?.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
  const file = files.find((f) => f.imageinfo?.[0]?.thumburl && relevant(q, f.title) && !/\.(pdf|svg|tif|djvu)$/i.test(f.title));
  if (file) return { u: file.imageinfo[0].thumburl, p: file.imageinfo[0].descriptionurl, s: 'Wikimedia Commons' };
  return null;
}
function thumbHtml(t, item, cls = 'thumb') {
  const ph = photoFor(photoQuery(t, item));
  return ph ? `<img class="${cls}" src="${esc(ph.u)}" alt="" loading="lazy" decoding="async" crossorigin="anonymous" referrerpolicy="no-referrer" />` : '';
}
let tasteCache = { key: '', taste: null };
function taste() {
  const key = E.workspaceDigest(ws);
  if (tasteCache.key !== key) tasteCache = { key, taste: E.learnTaste(ws) };
  return tasteCache.taste;
}
function scoreChip(score) {
  const f = E.personalFit(score, taste());
  if (f == null) return '';
  return `<span class="score ${f >= 8 ? 's-hi' : f >= 6.5 ? 's-mid' : 's-lo'}" title="Score out of 10">${f.toFixed(1)}</span>`;
}
const dots = (n, max) => '●'.repeat(Math.round(n || 0)) + '○'.repeat(Math.max(0, max - Math.round(n || 0)));
function scoreBreakdown(score) {
  if (!score) return '';
  const cost = '฿'.repeat(Math.round(score.cost || 0)) || '–';
  return `<div class="score-grid">
    <div><span class="muted small">Must-do</span><b>${dots(score.must, 5)}</b></div>
    <div><span class="muted small">Reviews</span><b>${score.reviews ? `≈${Number(score.reviews).toFixed(1)}★` : '–'}</b></div>
    <div><span class="muted small">Touristy</span><b>${dots(score.touristy, 5)}</b></div>
    <div><span class="muted small">Effort</span><b>${dots(score.effort, 5)}</b></div>
    <div><span class="muted small">Cost</span><b>${cost}</b></div>
  </div>`;
}
function scoreEditor(score, attr) {
  const sc = score || {};
  const opt = (key, max, step = 1) => {
    const vals = step === 1 ? Array.from({ length: max }, (_, i) => i + 1) : [3.5, 3.8, 4, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 5];
    return `<select ${attr}="${key}"><option value="">–</option>${vals.map((v) => `<option ${Number(sc[key]) === v ? 'selected' : ''}>${v}</option>`).join('')}</select>`;
  };
  return `<details class="zone score-edit"><summary><span class="small">Edit score</span><span class="muted small">▾</span></summary>
    <div class="score-inputs">
      <label>Must-do ${opt('must', 5)}</label><label>Reviews ★ ${opt('reviews', 5, 0.1)}</label>
      <label>Touristy ${opt('touristy', 5)}</label><label>Effort ${opt('effort', 5)}</label><label>Cost ${opt('cost', 4)}</label>
    </div></details>`;
}

function renderNow(t) {
  const n = today(t);
  const x = E.nowNext(t, n.ymd, n.hour ?? 12, n.minute ?? 0);
  if (!x || (!x.next && !x.now && !x.flight)) return '';
  const line = (label, s) => (s ? `<div class="now-line"><span class="now-label">${label}</span><button class="link-btn now-stop" data-act="open-stop" data-id="${esc(s.id)}">${esc(s.title)}</button>${s.time ? `<span class="muted small">${esc(s.time)}</span>` : ''}</div>` : '');
  const bits = [];
  if (x.leg) bits.push(`${x.leg.how === 'longtail' ? '🛶' : x.leg.how === 'ferry' ? '⛴️' : x.leg.how === 'boat' ? '🚤' : '🚕'} ~${x.leg.min} min${x.leg.leaveBy ? `, leave by <b>${x.leg.leaveBy}</b>` : ''}`);
  if (x.next?.cash) bits.push(`💵 ${esc(x.next.cash)}`);
  if (x.eat) bits.push(`🥗 <button class="link-btn" data-act="place" data-id="${esc(x.eat.id)}">${esc(String(x.eat.name).split(' (')[0])}</button>`);
  const key = (x.next?.intel || []).find((i) => i.key);
  return `<div class="card now-card">
    <div class="now-head"><span>Day ${x.day} · ${x.total - x.left}/${x.total} done</span>${x.next && !x.next.noMap ? `<a class="btn btn-sm" href="${esc(E.mapsSearchUrl(t, x.next))}" target="_blank" rel="noopener">Go ↗</a>` : ''}</div>
    ${x.flight ? `<div class="now-line"><span class="now-label">Flight</span><span>${esc(x.flight.label)} ${esc(x.flight.time)}${x.airportBy ? ` · leave for the airport by <b>${x.airportBy}</b>` : ''}</span></div>` : ''}
    ${line('Now', x.now)}${line('Next', x.next)}
    ${bits.length ? `<div class="now-bits">${bits.join('<span class="dot">·</span>')}</div>` : ''}
    ${key ? `<div class="now-tip">💡 ${esc(key.tip)}</div>` : ''}
  </div>`;
}

function renderReshuffle(t, now) {
  const ideas = E.reshuffleIdeas(t, now, tripWx(t));
  if (!ideas.length) return '';
  return `<div class="card reshuffle"><div class="risks-head" style="color:var(--accent)">Smart reshuffle</div>${ideas.map((x) => `<div class="reshuffle-row"><span class="grow">${x.kind === 'swap-days' ? '🔁' : '🧘'} ${esc(x.text)}</span><button class="btn btn-sm btn-primary" data-act="reshuffle" data-kind="${x.kind}" data-a="${x.a || ''}" data-b="${x.b || ''}" data-id="${esc(x.id || '')}" data-to="${x.to || ''}">${x.kind === 'swap-days' ? 'Swap' : 'Move'}</button></div>`).join('')}</div>`;
}

function renderRisks(risks) {
  if (!risks.length) return '';
  const icon = { checkin: '🎫', deadline: '⏰', 'dive-fly': '✈️', sea: '🌊', 'no-bed': '🛏', overdue: '📋', 'hike-dive': '⚠️', rain: '🌧️' };
  return `<div class="card risks"><div class="risks-head">Heads-up</div>${risks.map((r) => `<button class="risk" data-act="risk" data-kind="${r.kind}" data-booking="${esc(r.bookingId || '')}" data-day="${r.day || ''}"><span>${icon[r.kind] || '⚠️'}</span><span class="grow">${esc(r.text)}</span><span class="go">›</span></button>`).join('')}</div>`;
}

function renderTripInfo(t) {
  if (!t.tentative || !t.draft) return '';
  const d = t.draft;
  const row = (label, v) => (v ? `<div class="brief-line"><span class="muted small" style="min-width:64px">${label}</span><span>${esc(v)}</span></div>` : '');
  return `<details class="card trip-info"><summary><span><b>About this trip</b> · dates not booked yet</span><span class="muted small">▾</span></summary>
    ${row('Why', d.whyTheseDates)}${row('Season', d.bestSeason)}${row('Flights', d.flights)}${row('Budget', d.budgetNote)}${row('Veg', d.vegNotes)}${row('Visa', d.visaNote)}
    <div class="actions" style="padding:0 14px 12px"><button class="btn btn-sm" data-act="trip-confirm">Tickets booked</button></div>
  </details>`;
}

function renderPlan(t) {
  const { ymd: now, hour } = today(t);
  const { upcoming, past } = E.orderedDays(t, now);
  const sea = tripSea(t);
  const risks = E.tripRisks(t, now, tripWx(t), sea);
  let html = renderRisks(risks) + renderReshuffle(t, now) + renderNow(t) + renderTripInfo(t);

  const open = (t.bookings || []).filter(E.isOpenBooking);
  const riskShowsBookings = risks.some((r) => r.bookingId);
  if (open.length && !riskShowsBookings) {
    const soonest = open.filter((b) => b.deadline).sort((a, b) => a.deadline.localeCompare(b.deadline))[0];
    html += `<button class="nudge" data-act="tab" data-tab="stays">⚠️ ${open.length} booking${open.length === 1 ? '' : 's'} to sort${soonest ? ` · next by ${esc(E.formatYmd(soonest.deadline.slice(0, 10)))}` : ''}<span class="arrow">›</span></button>`;
  }

  // Evening brief for tomorrow (or the day before the trip starts).
  let briefDay = null;
  const n = E.tripDayCount(t);
  if (now === E.addDays(t.startDate, -1)) briefDay = 1;
  else if (now >= t.startDate && now <= t.endDate && hour >= 17) {
    const d = E.diffDays(t.startDate, now) + 2;
    if (d <= n) briefDay = d;
  }
  if (briefDay) html += renderBrief(t, briefDay);

  if (!upcoming.length && past.length) html += `<div class="card card-pad"><b>Trip finished</b><div class="muted small">Welcome home. Plan the next one from More.</div></div>`;

  const wx = tripWx(t);
  const tips = E.weatherAdvice(t, wx, now);
  let prevBase = '';
  for (let d = 1; d <= n; d++) {
    if (upcoming.includes(d)) html += renderDay(t, d, E.dayStatus(t, d, now), prevBase, now, wx, tips, sea);
    prevBase = baseOf(t, d) || prevBase;
  }

  html += renderPool(t);
  html += renderEat(t);

  if (past.length) {
    html += `<div class="section-label">Finished days</div>`;
    for (const d of past) html += renderPastDay(t, d);
  }
  return html;
}

function baseOf(t, d) {
  return String(t.days?.[d]?.base || '').split(' · ')[0].trim();
}

function renderBrief(t, d) {
  const b = E.dayBrief(t, d);
  if (!b) return '';
  const first = b.first ? `${b.first.time || E.WHEN_LABEL[b.first.when] || ''} ${b.first.title}` : 'Free day';
  return `
    <div class="card brief">
      <div class="brief-head"><span class="brief-title">Tomorrow · ${esc(b.label)}</span><span class="muted small">${b.count} stop${b.count === 1 ? '' : 's'}</span></div>
      <div class="brief-line">⏰ <span><b>${esc(first.trim())}</b></span></div>
      ${b.cash.length ? `<div class="brief-line">💵 <span>${b.cash.map((c) => esc(c.cash)).join(' · ')}</span></div>` : ''}
      ${E.dayStops(t, d).flatMap((s) => (s.intel || []).filter((x) => x.key)).slice(0, 2).map((x) => `<div class="brief-line">💡 <span>${esc(x.tip)}</span></div>`).join('')}
      ${b.deadlines.map((x) => `<div class="brief-line">⚠️ <span>${esc(x.text)} <span class="muted">(${esc(fmtDeadline(x.at))})</span></span></div>`).join('')}
    </div>`;
}

function renderDay(t, d, status, prevBase, now, wx = {}, tips = [], sea = {}) {
  const stops = E.dayStops(t, d);
  const w = wx[d];
  const wxChip = w ? `<span class="wx" title="${esc(w.label)}">${w.icon} ${w.max}°${w.rain >= 20 ? ` · ${w.rain}%` : ''}</span>` : '';
  const tipHtml = tips.filter((x) => x.day === d).map((x) => `<div class="wx-tip">${x.kind === 'rain' ? '🌧️' : x.kind === 'wind' ? '💨' : '🥵'} ${esc(x.text)}</div>`).join('');
  const meta = String(t.days?.[d]?.base || '');
  const [base, ...notes] = meta.split(' · ').map((s) => s.trim()).filter(Boolean);
  const showBase = base && (d === 1 || base !== prevBase || base.includes('→'));
  const pill = status === 'today' ? '<span class="pill pill-accent">Today</span>'
    : E.dayYmd(t, d) === E.addDays(now, 1) ? '<span class="pill pill-soft">Tomorrow</span>' : '';
  const heat = E.heatBreakIndex(t, stops);
  const legs = E.dayLegs(t, d);
  const sun = t.geo ? E.sunTimes(t.geo.lat, t.geo.lon, E.dayYmd(t, d), t.timezone) : null;
  const rows = stops.map((s, i) => (i === heat ? '<div class="divider">☀️ Midday heat break</div>' : '') + legHtml(legs[s.id]) + renderStop(t, s, sun)).join('');
  const est = E.dayEstimate(t, d);
  const sym = t.currencyRates?.symbol || '';
  const estPill = `<button class="pill pill-btn" data-act="day-budget" data-day="${d}" title="Estimated spend this day">≈ ${sym}${fmtNum(est.total)}</button>`;
  const sunPill = sun && stops.some((s) => /sunrise|sunset/i.test(`${s.title} ${s.time} ${s.when}`)) ? `<span class="pill">🌅 ${sun.sunrise} · 🌇 ${sun.sunset}</span>` : '';
  const tide = (sea || {})[d];
  const tidePill = tide && (tide.highs.length || tide.lows.length) && stops.some((s) => E.TIDE_STOP.test(s.title))
    ? `<span class="pill" title="Tide (approximate)">🌊 High ${tide.highs.join(', ') || '–'} · Low ${tide.lows.join(', ') || '–'}</span>` : '';
  const sub = `<div class="day-sub">${showBase ? `<span>${base.includes('→') ? '🧳' : '🛏'} ${esc(base)}</span>` : ''}${notes.map((x) => `<span class="pill">${esc(x)}</span>`).join('')}${sunPill}${tidePill}${estPill}</div>`;
  return `
    <article class="card day ${status === 'today' ? 'is-today' : ''}" data-zone="day" data-day="${d}">
      <div class="day-head">
        <div class="grow"><span class="day-date">${esc(E.dayLabel(t, d))}</span> <span class="day-num">Day ${d}</span></div>
        ${wxChip}${pill}
        <button class="icon-btn" data-act="add-stop" data-day="${d}" aria-label="Add a stop" title="Add a stop">${icon.plus}</button>
        ${stops.length ? `<button class="icon-btn" data-act="day-map" data-day="${d}" aria-label="Map of this day" title="Map of this day">${icon.mapPin}</button>` : ''}
      </div>
      ${sub}${tipHtml}
      <div class="day-body">${rows || '<div class="empty">Nothing planned yet. Tap + or drag an idea here.</div>'}</div>
      ${renderGaps(t, d)}
      ${renderDayFood(t, d)}
      ${ui.addingDay === d ? renderAddRow(d) : ''}
    </article>`;
}

function renderEat(t) {
  const { food, bar } = E.placesByKind(t);
  const row = (p) => `<button class="place" data-act="place" data-id="${esc(p.id)}">
      ${thumbHtml(t, { ...p, title: p.name }, 'thumb')}
      <span class="place-text"><span class="place-name">${esc(p.name)}</span>
        <span class="place-sub">${scoreChip(p.score)}${p.area ? `<span>${esc(p.area)}</span>` : ''}</span>
        ${p.dishes ? `<span class="place-dishes">${esc(p.dishes)}</span>` : ''}</span>
    </button>`;
  return `<div class="section-label">Eat &amp; drink <button data-act="place-new">+ Add</button></div>
    <div class="card eat">
      ${food.length ? `<div class="eat-head">🥗 Veg food</div>${food.map(row).join('')}` : ''}
      ${bar.length ? `<div class="eat-head">🍹 Bars</div>${bar.map(row).join('')}` : ''}
      ${!food.length && !bar.length ? '<div class="empty">Add restaurants and bars you want to try.</div>' : ''}
    </div>`;
}

// Ideas that score higher than this stop, with a one-tap swap.
function swapHtml(t, s) {
  if (s.day == null || s.done || s.noMap) return '';
  const mine = E.fitScore(s.score) ?? 0;
  const better = E.poolStops(t).filter((x) => !x.notWanted && !x.droppedByUser && (E.fitScore(x.score) ?? 0) > mine + 0.3).sort((a, b) => E.fitScore(b.score) - E.fitScore(a.score)).slice(0, 3);
  if (!better.length) return '';
  return `<div class="field"><label>Better-scoring ideas</label><div class="card" style="box-shadow:none;border:1px solid var(--line)">${better.map((x) => `<div class="contact"><span class="grow">${scoreChip(x.score)} ${esc(x.title)}</span><button class="btn btn-sm" data-act="swap-idea" data-id="${esc(s.id)}" data-other="${esc(x.id)}">Swap</button></div>`).join('')}</div></div>`;
}

function placeSheet(id) {
  const t = trip();
  const p = (t.places || []).find((x) => x.id === id) || { id: '', kind: 'food', name: '', area: '', dishes: '', note: '' };
  const ph = p.id ? photoFor(photoQuery(t, { ...p, title: p.name })) : null;
  openSheet(`
    ${ph ? `<img class="sheet-photo" src="${esc(ph.u)}" alt="" referrerpolicy="no-referrer" />` : ''}
    <h2>${p.id ? esc(p.name) : 'Add a place'}</h2>
    ${p.score ? `${scoreChip(p.score)}${scoreBreakdown(p.score)}` : ''}
    <div class="field"><label>Name</label><input data-pl="name" value="${esc(p.name)}" /></div>
    <div class="field-row">
      <div class="field" style="flex:0 0 110px"><label>Type</label><select data-pl="kind"><option value="food" ${p.kind !== 'bar' ? 'selected' : ''}>Food</option><option value="bar" ${p.kind === 'bar' ? 'selected' : ''}>Bar</option></select></div>
      <div class="field"><label>Area</label><input data-pl="area" value="${esc(p.area || '')}" /></div>
    </div>
    <div class="field"><label>What to order</label><textarea data-pl="dishes">${esc(p.dishes || '')}</textarea></div>
    <div class="field"><label>Notes</label><input data-pl="note" value="${esc(p.note || '')}" /></div>
    ${scoreEditor(p.score, 'data-pls')}
    <div class="actions">
      ${p.id ? `<a class="btn btn-primary" href="${esc(E.mapsSearchUrl(t, { title: p.name, place: p.query || p.name }))}" target="_blank" rel="noopener">Open in Maps</a>` : ''}
      ${ph ? `<a class="btn" href="${esc(ph.p)}" target="_blank" rel="noopener">More photos</a>` : ''}
      <button class="btn ${p.id ? '' : 'btn-primary'}" data-act="place-save" data-id="${esc(p.id)}">Save</button>
      ${p.id ? `<button class="btn btn-danger" data-act="place-del" data-id="${esc(p.id)}">Delete</button>` : ''}
    </div>
  `, `place:${p.id}`);
}

function renderDayFood(t, d) {
  const f = E.dayFood(t, d);
  if (!f.eat.length && !f.bar && !f.dishes.length) return '';
  const short = (n) => esc(String(n).split(' (')[0].split(' & ')[0]);
  const chips = [
    ...f.eat.map((p) => `<button class="food-chip" data-act="place" data-id="${esc(p.id)}">🥗 ${short(p.name)}</button>`),
    ...(f.bar ? [`<button class="food-chip" data-act="place" data-id="${esc(f.bar.id)}">🍹 ${short(f.bar.name)}</button>`] : []),
    ...f.dishes.map((x) => `<button class="food-chip dish" data-act="dish" data-i="${(t.mustTry || []).indexOf(x)}">⭐ ${esc(x.dish)}</button>`)
  ];
  return `<div class="nearby food-row"><span class="muted small">Eat</span>${chips.join('')}</div>`;
}

function renderGaps(t, d) {
  const { gaps, nearby } = E.daySuggestions(t, d);
  const addBtn = (c, band) => `<button class="gap-add" data-act="gap-add" data-day="${d}" data-kind="${c.type}" data-id="${esc(c.id)}" data-band="${band}">+ Add</button>`;
  const label = (c) => `${c.type === 'place' ? (c.kind === 'bar' ? '🍹 ' : '🥗 ') : ''}${esc(c.title.length > 34 ? `${c.title.slice(0, 33)}…` : c.title)}`;
  let html = gaps.map((g) => `<div class="gap gap-${g.band}"><span class="gap-label">${esc(g.label)}</span>${g.pick ? `<span class="gap-pick">${scoreChip(g.pick.score)} ${label(g.pick)}</span>${addBtn(g.pick, g.band)}` : `<button class="gap-add" data-act="add-stop" data-day="${d}">+ Add</button>`}</div>`).join('');
  if (nearby.length) html += `<div class="nearby"><span class="muted small">Nearby</span>${nearby.map((c) => `<button class="near-chip" data-act="gap-add" data-day="${d}" data-kind="${c.type}" data-id="${esc(c.id)}" data-band="${c.type === 'place' ? 'evening' : ''}">${scoreChip(c.score)} ${label(c)} <b>+</b></button>`).join('')}</div>`;
  return html;
}

function renderAddRow(d) {
  const key = d == null ? 'pool' : d;
  if (ui.addingDay === key) {
    return `<form class="add-stop" data-form="add-stop" data-day="${key}">
      <input type="text" name="title" placeholder="${d == null ? 'Add an idea' : 'Add a stop, e.g. Night market (19:00)'}" autocomplete="off" enterkeyhint="done" />
      <button class="btn btn-sm btn-primary" type="submit">Add</button>
    </form>`;
  }
  return `<button class="add-link" data-act="add-stop" data-day="${key}">+ Add ${d == null ? 'idea' : 'stop'}</button>`;
}

function legHtml(leg) {
  if (!leg) return '';
  const icon = { longtail: '🛶', ferry: '⛴️', boat: '🚤', taxi: '🚕' }[leg.how] || '🚕';
  return `<div class="leg">${icon} ~${leg.min} min ${esc(leg.how)}${leg.leaveBy ? ` · leave by <b>${leg.leaveBy}</b>` : ''}</div>`;
}

function renderStop(t, s, sun = null) {
  let when = s.time || (s.when ? E.WHEN_LABEL[s.when] : '');
  if (sun && /^sunset$/i.test(when)) when = `Sunset ${sun.sunset}`;
  else if (sun && /^sunrise$/i.test(when)) when = `Sunrise ${sun.sunrise}`;
  const bits = [];
  const chip = scoreChip(s.score);
  if (chip) bits.push(chip);
  if (when) bits.push(`<span class="t">${esc(when)}</span>`);
  if (s.cash) bits.push(`<span>💵 ${esc(s.cash.length > 22 ? `${s.cash.slice(0, 21)}…` : s.cash)}</span>`);
  if (s.veg) bits.push('<span>🥗</span>');
  if (s.note) bits.push('<span>ⓘ</span>');
  if (s.intel?.length) bits.push('<span title="Traveller tips">💡</span>');
  return `
    <div class="stop ${s.done ? 'is-done' : ''}" data-stop="${esc(s.id)}">
      <button class="check" data-act="toggle-stop" data-id="${esc(s.id)}" aria-label="${s.done ? 'Mark not done' : 'Mark done'}">${icon.check}</button>
      <button class="stop-main" data-act="open-stop" data-id="${esc(s.id)}">
        <span class="stop-text"><div class="stop-title">${esc(s.title)}</div>
        ${bits.length ? `<div class="stop-meta">${bits.join('')}</div>` : ''}</span>
        ${thumbHtml(t, s)}
      </button>
      ${s.day == null && !s.noMap ? `<a class="mini-link" href="${esc(E.mapsSearchUrl(t, s))}" target="_blank" rel="noopener" aria-label="Open in Maps">↗</a>` : ''}
      <span class="handle" data-handle aria-label="Drag to move">${icon.handle}</span>
    </div>`;
}

function renderPool(t) {
  const pool = E.poolStops(t).sort((a, b) => (E.fitScore(b.score) ?? -1) - (E.fitScore(a.score) ?? -1));
  return `
    <div class="section-label">Ideas <button data-act="toggle-pool">${prefs.poolOpen ? 'Hide' : `Show ${pool.length}`}</button></div>
    ${prefs.poolOpen ? `
    <article class="card pool" data-zone="pool">
      <div class="day-body">
        ${pool.length ? `<div class="pool-hint" style="padding-top:10px">Best first (score out of 10). Drag an idea onto a stop to swap, or onto a day to add it.</div>` : '<div class="empty">Drag a stop here to set it aside.</div>'}
        ${pool.map((s) => renderStop(t, s)).join('')}
      </div>
      ${renderAddRow(null)}
    </article>` : `<article class="card pool" data-zone="pool"><div class="empty">Drop here to set a stop aside.</div></article>`}`;
}

function renderPastDay(t, d) {
  const stops = E.dayStops(t, d);
  const done = stops.filter((s) => s.done).length;
  const open = Boolean(prefs.openPast[`${t.id}:${d}`]);
  return `
    <article class="card day is-past" data-zone="day" data-day="${d}">
      <button class="past-toggle" data-act="toggle-past" data-day="${d}">
        <span class="grow"><span class="day-date">${esc(E.dayLabel(t, d))}</span> <span class="day-num">Day ${d}</span></span>
        <span class="pill ${done === stops.length && stops.length ? 'pill-ok' : ''}">${done}/${stops.length} done</span>
      </button>
      ${open ? `<div class="day-body">${stops.map((s) => renderStop(t, s)).join('') || '<div class="empty">No stops</div>'}</div>` : ''}
    </article>`;
}

// ---------- Stays
function renderStays(t) {
  const all = E.sortedBookings(t);
  const open = all.filter(E.isOpenBooking).sort((a, b) => String(a.deadline || '9').localeCompare(String(b.deadline || '9')));
  const cancelled = all.filter((b) => /cancel/i.test(b.status) && !E.isOpenBooking(b));
  const rest = all.filter((b) => !E.isOpenBooking(b) && !cancelled.includes(b));
  const flights = rest.filter((b) => b.kind === 'flight');
  const stays = rest.filter((b) => b.kind !== 'flight');
  let html = '';
  if (open.length) html += `<div class="section-label">To sort</div><div class="card">${open.map(renderBooking).join('')}</div>`;
  if (flights.length) html += `<div class="section-label">Flights</div><div class="card">${flights.map(renderBooking).join('')}</div>`;
  html += `<div class="section-label">Stays & bookings <button data-act="add-booking">+ Add</button></div>`;
  html += stays.length ? `<div class="card">${stays.map(renderBooking).join('')}</div>` : '<div class="card empty">No bookings yet. Tap + Add and paste a confirmation email.</div>';
  if (cancelled.length) html += `<div class="section-label">Cancelled</div><div class="card">${cancelled.map(renderBooking).join('')}</div>`;
  return html;
}

function renderBooking(b) {
  const isOpen = E.isOpenBooking(b);
  const statusCls = /cancel/i.test(b.status) && !isOpen ? 'pill' : isOpen ? (/cancel/i.test(b.status) ? 'pill-danger' : 'pill-warn') : 'pill-ok';
  const left = daysUntil(b.deadline);
  let actions = '';
  if (/to cancel/i.test(b.status)) {
    actions = `<button class="btn btn-sm btn-primary" data-act="bk-status" data-id="${esc(b.id)}" data-status="Cancelled">Mark cancelled</button>`;
  } else if (/pick/i.test(b.status)) {
    actions = `<button class="btn btn-sm btn-primary" data-act="bk-status" data-id="${esc(b.id)}" data-status="Confirmed">Keep this one</button>
      <button class="btn btn-sm" data-act="bk-status" data-id="${esc(b.id)}" data-status="Cancelled">Cancelled it</button>`;
  } else if (isOpen) {
    actions = `<button class="btn btn-sm btn-primary" data-act="edit-booking" data-id="${esc(b.id)}" data-booked="1">Mark booked</button>`;
  }
  if (safeUrl(b.linkUrl)) actions += `<a class="btn btn-sm btn-ghost" href="${esc(safeUrl(b.linkUrl))}" target="_blank" rel="noopener">${isOpen && !b.code ? 'Search' : 'Open'} ↗</a>`;
  return `
    <div class="booking">
      <div class="booking-top" data-act="edit-booking" data-id="${esc(b.id)}" role="button" title="Edit">
        <div class="grow"><div class="booking-name">${esc(b.service)} <span class="muted small">✎</span></div><div class="booking-dates">${esc(b.dates || '')}</div></div>
        <span class="pill ${statusCls}">${esc(b.status || 'Confirmed')}</span>
      </div>
      ${isOpen && b.nextStep ? `<div class="booking-next">${esc(b.nextStep)}</div>` : ''}
      ${isOpen && b.deadline ? `<div class="booking-deadline">By ${esc(fmtDeadline(b.deadline))} · ${esc(relDays(left))}</div>` : ''}
      ${b.code ? `<button class="code" data-act="copy" data-text="${esc(b.code)}" title="Tap to copy">${esc(b.code)} <span class="muted">⧉</span></button>` : ''}
      ${b.details || b.amount ? `<div class="booking-details">${esc(b.details || '')}${b.amount ? ` <span class="muted">· ${esc(b.amount)}</span>` : ''}</div>` : ''}
      ${actions ? `<div class="actions">${actions}</div>` : ''}
    </div>`;
}

// ---------- To-do & packing
function renderPack(t) {
  const seg = prefs.packSeg;
  let html = `<div class="seg"><button class="${seg === 'todo' ? 'is-on' : ''}" data-act="pack-seg" data-seg="todo">To-do</button><button class="${seg === 'pack' ? 'is-on' : ''}" data-act="pack-seg" data-seg="pack">Packing</button></div>`;
  if (seg === 'todo') {
    const todos = [...(t.todos || [])].sort((a, b) => Number(a.done) - Number(b.done) || String(a.due || '9999').localeCompare(String(b.due || '9999')));
    html += `<div class="card" style="margin-top:12px">
      ${todos.map((x) => {
        const n = daysUntil(x.due);
        const late = !x.done && n != null && n < 0;
        return `<div class="item ${x.done ? 'is-done' : ''}">
          <button class="check" data-act="toggle-todo" data-id="${esc(x.id)}" aria-label="Done">${icon.check}</button>
          <div class="grow"><div class="item-title">${esc(x.text)}</div>${safeUrl(x.link) && !x.done ? `<a class="todo-link" href="${esc(safeUrl(x.link))}" target="_blank" rel="noopener">${esc(x.linkLabel || 'Open link')} ↗</a>` : ''}${x.due ? `<div class="item-meta" style="${late ? 'color:var(--danger);font-weight:600' : ''}">${x.done && x.doneBy ? `Done by ${esc(x.doneBy)}` : `By ${esc(E.formatYmd(x.due))} · ${esc(relDays(n))}`}</div>` : x.done && x.doneBy ? `<div class="item-meta">Done by ${esc(x.doneBy)}</div>` : ''}</div>
          <button class="x-btn" data-act="del-todo" data-id="${esc(x.id)}" aria-label="Delete">×</button>
        </div>`;
      }).join('') || '<div class="empty">Nothing to do. Nice.</div>'}
      <form class="inline-add" data-form="add-todo">
        <input name="text" placeholder="Add a to-do" autocomplete="off" required />
        <input name="due" type="date" style="flex:0 0 140px" aria-label="Due date" />
        <button class="btn btn-primary" type="submit">Add</button>
      </form>
    </div>`;
    return html;
  }
  const core = ws.corePackingList || [];
  const extras = t.packingExtras || [];
  const total = core.length + extras.length;
  const packed = core.filter((x) => x.packed).length + extras.filter((x) => x.done).length;
  html += `<div class="section-label">Packed ${packed}/${total}</div><div class="progress" style="margin:0 4px 12px"><i style="width:${total ? Math.round((packed / total) * 100) : 0}%"></i></div>`;
  const wxPack = [...E.weatherPacking(tripWx(t), ws, t).map((x) => ({ ...x, icon: '🌦️' })), ...E.activityPacking(t, ws).map((x) => ({ ...x, icon: '🎒' }))]
    .filter((x, i, all) => all.findIndex((y) => y.text === x.text) === i);
  if (wxPack.length) {
    html += `<div class="section-label">Your plan and the forecast suggest <button data-act="pack-all">Add all ${wxPack.length}</button></div><div class="card">${wxPack.map((x) => `<div class="item"><span style="width:24px;text-align:center">${x.icon}</span><div class="grow"><div class="item-title">${esc(x.text)}</div><div class="item-meta">${esc(x.why)}</div></div><button class="btn btn-sm" data-act="wx-pack" data-text="${esc(x.text)}">+ Add</button></div>`).join('')}</div>`;
  }
  html += `<div class="section-label">For ${esc(t.name)}</div><div class="card">
    ${extras.map((x) => `<div class="item ${x.done ? 'is-done' : ''}">
      <button class="check" data-act="toggle-extra" data-id="${esc(x.id)}" aria-label="Packed">${icon.check}</button>
      <div class="grow item-title">${esc(x.text)}</div>
      <button class="x-btn" data-act="del-extra" data-id="${esc(x.id)}" aria-label="Delete">×</button></div>`).join('') || '<div class="empty">No trip-specific items.</div>'}
    <form class="inline-add" data-form="add-extra"><input name="text" placeholder="Add an item for this trip" autocomplete="off" required /><button class="btn btn-primary" type="submit">Add</button></form>
    <button class="add-link" data-act="paste-list">📋 Paste a list (Google Keep, Notes, WhatsApp)</button>
  </div>`;
  const cats = Array.from(new Set(core.map((x) => x.category || 'Other')));
  html += `<div class="section-label">Every trip <button data-act="reset-pack">Untick all</button></div><div class="card">`;
  for (const c of cats) {
    const items = core.filter((x) => (x.category || 'Other') === c);
    const done = items.filter((x) => x.packed).length;
    const open = prefs.openCats[c] ?? done < items.length;
    html += `<button class="cat-head" data-act="toggle-cat" data-cat="${esc(c)}"><span>${esc(c)}</span><span class="muted small">${done}/${items.length} ${open ? '▾' : '▸'}</span></button>`;
    if (open) {
      html += items.map((x) => `<div class="item ${x.packed ? 'is-done' : ''}">
        <button class="check" data-act="toggle-core" data-id="${esc(x.id)}" aria-label="Packed">${icon.check}</button>
        <div class="grow item-title">${esc(x.text)}</div>
        <button class="x-btn" data-act="del-core" data-id="${esc(x.id)}" aria-label="Delete">×</button></div>`).join('');
    }
  }
  html += `<form class="inline-add" data-form="add-core"><input name="text" placeholder="Add to every trip" autocomplete="off" required />
    <select name="category">${cats.map((c) => `<option>${esc(c)}</option>`).join('')}</select><button class="btn btn-primary" type="submit">Add</button></form></div>`;
  return html;
}

// ---------- Kit
// ---------- Spend
const fmtNum = (n, dp = 0) => Number(n || 0).toLocaleString('en-GB', { maximumFractionDigits: dp, minimumFractionDigits: 0 });
function money(amount, currency, t = trip()) {
  const sym = currency === t.currency ? t.currencyRates?.symbol : { AED: 'AED ', INR: '₹' }[currency];
  const dp = amount % 1 ? 2 : 0;
  return sym ? `${sym}${fmtNum(amount, dp)}` : `${fmtNum(amount, dp)} ${currency}`;
}
const catOf = (id) => E.SPEND_CATEGORIES.find((c) => c.id === id) || E.SPEND_CATEGORIES.at(-1);

function settleLine(t, sum) {
  const people = t.travelers || [];
  if (people.length !== 2) return '';
  const [a, b] = people;
  const half = sum.aed / 2;
  const diff = (sum.byPayer[a] || 0) - half;
  if (Math.abs(diff) < 1) return '<div class="muted small" style="margin-top:4px">Even split: all square.</div>';
  const [from, to] = diff > 0 ? [b, a] : [a, b];
  return `<div class="small" style="margin-top:4px">To split 50/50: <b>${esc(from)} → ${esc(to)} AED ${fmtNum(Math.abs(diff))}</b></div>`;
}

function renderDayBudgets(t, td) {
  const n = E.tripDayCount(t);
  if (!n) return '';
  const spent = E.spendByDay(t);
  const sym = t.currencyRates?.symbol || '';
  const k = (v) => (v >= 10000 ? `${fmtNum(v / 1000, 1)}k` : fmtNum(v));
  let rows = '';
  let estTotal = 0;
  for (let d = 1; d <= n; d++) {
    const e = E.dayEstimate(t, d);
    estTotal += e.totalAed;
    const sp = spent[d];
    const past = E.dayYmd(t, d) < td;
    const own = Object.keys(e.custom).length;
    rows += `<button class="list-btn day-budget ${past ? 'is-past' : ''}" data-act="day-budget" data-day="${d}">
      <span class="grow"><div><b>${esc(E.dayLabel(t, d))}</b>${own ? ' <span class="muted small">✎</span>' : ''}</div>
      <div class="sub">🍜 ${sym}${k(e.food)} · 🤿 ${sym}${k(e.activity)} · 🛍️ ${sym}${k(e.shopping)} · 🛺 ${sym}${k(e.transport)}</div></span>
      <span class="amt"><b>${sym}${fmtNum(e.total)}</b><span class="sub">${sp ? `spent AED ${fmtNum(sp.aed)}` : `≈ AED ${fmtNum(e.totalAed)}`}</span></span></button>`;
  }
  return `<div class="section-label">Day by day<span class="muted small" style="text-transform:none;letter-spacing:0">≈ AED ${fmtNum(estTotal)} on the ground</span></div>
    <div class="card"><details class="zone" ${prefs.openBudget !== false ? 'open' : ''} data-remember="openBudget"><summary><span class="small">Estimate per day: food & drink, activities, shopping, transport. Tap a day to set your own.</span><span class="muted small">▾</span></summary>${rows}</details></div>`;
}

function dayBudgetSheet(d) {
  const t = trip();
  const e = E.dayEstimate(t, d);
  const sym = t.currencyRates?.symbol || '';
  const own = t.days?.[d]?.budget || {};
  openSheet(`<h2>${esc(E.dayLabel(t, d))} · budget</h2>
    <p class="muted small" style="margin-top:-6px">For ${e.people === 1 ? 'one person' : `${e.people} people`}, in ${esc(t.currency || 'AED')}. Leave a box empty to use the estimate.</p>
    ${E.EST_CATS.map((c) => `<div class="field"><label>${c.icon} ${esc(c.label)} <span class="muted small">estimate ${sym}${fmtNum(e.est[c.id])}</span></label><input type="number" inputmode="decimal" data-bud="${c.id}" value="${own[c.id] ?? ''}" placeholder="${e.est[c.id]}" /></div>`).join('')}
    ${e.lines.length ? `<div class="muted small" style="margin:4px 0 10px">${e.lines.map((l) => `${esc(l.label.split(':')[0])} ${sym}${fmtNum(l.amt)}`).join(' · ')}</div>` : ''}
    <div class="actions"><button class="btn btn-primary" data-act="day-budget-save" data-day="${d}">Save</button>${Object.keys(own).length ? `<button class="btn" data-act="day-budget-reset" data-day="${d}">Use estimate</button>` : ''}</div>`, 'budget');
}

function renderSpend(t) {
  const td = today(t).ymd;
  const sum = E.spendSummary(t, td);
  const cur = t.currency || 'AED';
  let html = `<div class="card card-pad spend-top">
    <div class="spend-total"><span class="muted small">Paid so far</span><b>AED ${fmtNum(sum.aed)}</b><span class="muted small">₹${fmtNum(sum.inr)}${sum.prepaidAed ? ` · AED ${fmtNum(sum.prepaidAed)} booked ahead` : ''}${sum.todayAed ? ` · today AED ${fmtNum(sum.todayAed)}` : ''}</span></div>
    ${(() => {
      const est = E.spendEstimate(t, td);
      if (!est.days) return '';
      const total = sum.aed + est.totalAed;
      return `<div class="estimate"><div class="estimate-row"><span>Still to spend (estimate)</span><b>≈ AED ${fmtNum(est.totalAed, 0)}</b></div>
        <div class="muted small">Food & drink ${fmtNum(est.foodAed)} · activities ${fmtNum(est.activitiesAed)} · shopping ${fmtNum(est.shoppingAed)} · transport ${fmtNum(est.transportAed)}, for ${est.days} day${est.days === 1 ? '' : 's'} left</div>
        <div class="estimate-row" style="margin-top:4px"><span>Whole trip</span><b>≈ AED ${fmtNum(total)}</b></div></div>`;
    })()}
    ${sum.budgetAed ? `<div class="budget"><div class="budget-bar"><i style="width:${Math.min(100, (sum.aed / sum.budgetAed) * 100).toFixed(1)}%;${sum.aed > sum.budgetAed ? 'background:var(--danger)' : ''}"></i></div>
      <button class="link-btn small" data-act="spend-budget">${sum.aed > sum.budgetAed ? `AED ${fmtNum(sum.aed - sum.budgetAed)} over` : `AED ${fmtNum(sum.budgetAed - sum.aed)} left`} of AED ${fmtNum(sum.budgetAed)}</button></div>`
      : `<button class="link-btn small" data-act="spend-budget">Set a budget</button>`}
    <form class="spend-add" data-form="add-spend" autocomplete="off">
      <input name="text" placeholder="450 taxi · ฿1200 dinner · aed 85 sim" enterkeyhint="done" aria-label="Add a spend" />
      <button class="btn btn-primary" type="submit">Add</button>
    </form>
    <div class="muted small">In ${esc(cur)} unless you type AED or ₹. Paid by ${esc(who())}.</div>
  </div>`;
  html += renderDayBudgets(t, td);
  if (sum.count) {
    const cats = Object.entries(sum.byCategory).sort((a, b) => b[1] - a[1]);
    const top = cats[0]?.[1] || 1;
    html += `<div class="section-label">Where it went</div><div class="card card-pad">${cats.map(([id, v]) => `<div class="cat-row"><span>${catOf(id).icon}</span><span class="cat-name">${esc(catOf(id).label)}</span><span class="cat-bar"><i style="width:${((v / top) * 100).toFixed(1)}%"></i></span><b>AED ${fmtNum(v)}</b></div>`).join('')}
      ${Object.keys(sum.byPayer).length > 1 ? `<div class="muted small" style="margin-top:8px">${Object.entries(sum.byPayer).map(([n, v]) => `${esc(n)} paid AED ${fmtNum(v)}`).join(' · ')}</div>` : ''}${settleLine(t, sum)}</div>`;
    if (sum.prepaid.length) {
      html += `<div class="section-label">Booked ahead<span class="muted small" style="text-transform:none;letter-spacing:0">AED ${fmtNum(sum.prepaidAed)}</span></div><div class="card"><details class="zone"><summary><span class="small">${sum.prepaid.length} flights and stays</span><span class="muted small">Show ▾</span></summary>
        ${sum.prepaid.map((x) => `<button class="list-btn" data-act="spend-edit" data-id="${esc(x.id)}"><span>${catOf(x.category).icon}</span><span class="grow"><div><b>${esc(x.note || catOf(x.category).label)}</b></div></span><span class="amt"><b>${esc(money(x.amount, x.currency, t))}</b>${x.currency !== 'AED' ? `<span class="sub">AED ${fmtNum(E.convertSpend(t, x.amount, x.currency).aed, 0)}</span>` : ''}</span></button>`).join('')}
      </details></div>`;
    }
    for (const d of sum.byDate) {
      html += `<div class="section-label">${esc(d.date === td ? 'Today' : E.formatYmd(d.date))}<span class="muted small" style="text-transform:none;letter-spacing:0">AED ${fmtNum(d.aed)}</span></div><div class="card">
        ${d.items.map((x) => `<button class="list-btn" data-act="spend-edit" data-id="${esc(x.id)}"><span>${catOf(x.category).icon}</span><span class="grow"><div><b>${esc(x.note || catOf(x.category).label)}</b></div>${x.paidBy !== who() ? `<div class="sub">${esc(x.paidBy)} paid</div>` : ''}</span><span class="amt"><b>${esc(money(x.amount, x.currency, t))}</b>${x.currency !== 'AED' ? `<span class="sub">AED ${fmtNum(E.convertSpend(t, x.amount, x.currency).aed, 1)}</span>` : ''}</span></button>`).join('')}
      </div>`;
    }
  } else {
    html += `<div class="empty" style="margin-top:12px">Type what you paid, like “450 taxi”. It is filed by type and day, and totalled in AED and rupees.</div>`;
  }
  return html;
}

function spendSheet(id) {
  const t = trip();
  const x = (t.expenses || []).find((e) => e.id === id);
  if (!x) return;
  const curs = Array.from(new Set([t.currency, 'AED', 'INR'].filter(Boolean)));
  openSheet(`
    <h2>Edit spend</h2>
    <div class="field-row">
      <div class="field"><label>Amount</label><input inputmode="decimal" data-ex="amount" value="${esc(x.amount)}" /></div>
      <div class="field" style="flex:0 0 96px"><label>Currency</label><select data-ex="currency">${curs.map((c) => `<option ${c === x.currency ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
    </div>
    <div class="field"><label>What</label><input data-ex="note" value="${esc(x.note)}" /></div>
    <div class="field"><label>Type</label><div class="chips">${E.SPEND_CATEGORIES.map((c) => `<button class="chip ${c.id === x.category ? 'is-on' : ''}" data-act="spend-cat" data-cat="${c.id}">${c.icon} ${esc(c.label)}</button>`).join('')}</div></div>
    <div class="field-row">
      <div class="field"><label>Date</label><input type="date" data-ex="date" value="${esc(x.date)}" /></div>
      <div class="field"><label>Paid by</label><select data-ex="paidBy">${(t.travelers || ['Karan', 'Radhika']).map((n) => `<option ${n === x.paidBy ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
    </div>
    <div class="actions"><button class="btn btn-primary" data-act="spend-save" data-id="${esc(id)}">Save</button><button class="btn btn-danger" data-act="spend-del" data-id="${esc(id)}">Delete</button></div>
  `, `spend:${id}`);
  ui.spendCat = x.category;
}

function renderKit(t) {
  const kseg = prefs.kitSeg === 'kit' ? 'kit' : 'spend';
  const segHtml = `<div class="seg"><button class="${kseg === 'spend' ? 'is-on' : ''}" data-act="kit-seg" data-seg="spend">Spend</button><button class="${kseg === 'kit' ? 'is-on' : ''}" data-act="kit-seg" data-seg="kit">Kit</button></div>`;
  if (kseg === 'spend') return segHtml + `<div style="margin-top:12px">${renderSpend(t)}</div>`;
  return segHtml + renderKitBody(t);
}

function renderKitBody(t) {
  const chefs = t.chefCards || [];
  const chef = chefs.find((c) => c.id === prefs.chef) || chefs[0];
  const fx = t.currencyRates || { perAed: 1, inrPer100: 100, symbol: '' };
  const cur = t.currency || 'Local';
  const sample = Math.round(fx.perAed * 100);
  let html = '';
  if (chef) {
    html += `<div class="section-label">Show the chef ${chefs.length > 1 ? `<span class="chips">${chefs.map((c) => `<button class="chip ${c.id === chef.id ? 'is-on' : ''}" data-act="chef" data-id="${esc(c.id)}">${esc(c.badge.split(' (')[0])}</button>`).join('')}</span>` : ''}</div>
      <div class="card chef" data-act="chef-full" role="button">
        <div class="chef-thai">${esc(chef.headline)}</div>
        <ul class="chef-rules">${(chef.rulesThai || []).map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
        <div class="chef-eng">${esc(chef.englishSummary)}</div>
        <div class="muted small" style="margin-top:8px">Tap to show full screen</div>
      </div>`;
  }
  html += `<div class="section-label">Money</div>
    <div class="card"><div class="fx-grid" style="padding-top:14px">
      <div class="field"><label>${esc(cur)} ${esc(fx.symbol || '')}</label><input inputmode="decimal" data-fx="local" value="${sample}" /></div>
      <div class="field"><label>AED</label><input inputmode="decimal" data-fx="aed" value="100" /></div>
      <div class="field"><label>INR ₹</label><input inputmode="decimal" data-fx="inr" value="${Math.round((sample / 100) * fx.inrPer100)}" /></div>
    </div>
    <details class="zone"><summary><span class="small">Rates · 1 AED = ${fx.perAed} ${esc(cur)} · 100 ${esc(cur)} = ₹${fx.inrPer100}</span><span class="muted small">Edit</span></summary>
      <div class="fx-grid" style="grid-template-columns:1fr 1fr">
        <div class="field"><label>${esc(cur)} per 1 AED</label><input inputmode="decimal" data-rate="perAed" value="${fx.perAed}" /></div>
        <div class="field"><label>INR per 100 ${esc(cur)}</label><input inputmode="decimal" data-rate="inrPer100" value="${fx.inrPer100}" /></div>
      </div></details></div>`;

  const em = t.emergency || {};
  html += `<div class="section-label">Emergency & drivers <button data-act="add-address">+ Address</button></div><div class="card">
    ${(em.contacts || []).map((c) => `<div class="contact"><span>${esc(c.label)}</span><a href="tel:${esc(String(c.phone).replace(/\s+/g, ''))}">${esc(c.phone)}</a></div>`).join('')}
    ${(em.addresses || []).map((a) => `<div class="contact"><button class="grow" style="text-align:left" data-act="driver-full" data-id="${esc(a.id)}"><div><b>${esc(a.label)}</b></div><div class="muted small">${esc(a.local || a.address || '')}</div></button><button class="btn btn-sm btn-ghost" data-act="edit-address" data-id="${esc(a.id)}">Edit</button></div>`).join('')}
    ${!(em.addresses || []).length ? `<div class="contact"><span class="muted small">${esc(em.note || 'Add your hotel address in the local language to show drivers.')}</span></div>` : ''}
  </div>`;


  if ((t.scubaCenters || []).length) {
    html += `<div class="section-label">Dive shops</div><div class="card">${t.scubaCenters.map((s) => `<div class="contact"><div class="grow"><b>${esc(s.name)}</b><div class="muted small">${esc(s.price || '')}</div></div>${s.phone ? `<a href="tel:${esc(s.phone.replace(/\s+/g, ''))}">${esc(s.phone)}</a>` : ''}</div>`).join('')}</div>`;
  }
  return html;
}

function tripGroups(openId, cardStyle = '') {
  const all = Object.values(ws.trips).sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)));
  const row = (x) => `<button class="list-btn" data-act="switch-trip" data-id="${esc(x.id)}"><span style="font-size:22px">${esc(x.flag || '🌍')}</span>
    <span class="grow"><div><b>${esc(x.name)}</b></div><div class="sub">${esc(tripDates(x))}${x.tentative ? ' · dates not booked' : ''}</div></span>${x.id === openId ? '<span class="pill pill-accent">Open</span>' : '<span class="go">›</span>'}</button>`;
  const st = cardStyle ? ` style="${cardStyle}"` : '';
  return `<div class="card"${st}>${all.map(row).join('')}</div>`;
}

// ---------- More
function renderMore(t) {
  const prefsList = ws.preferences?.items || [];
  const last = ui.lastSyncAt ? new Date(ui.lastSyncAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'never';
  let html = `<div class="section-label">Trips <button data-act="import" data-mode="new">+ New</button></div>${tripGroups(t.id)}`;
  html += `<div class="section-label">Plan</div><div class="card">
    <button class="list-btn" data-act="import" data-mode="update"><span>📝</span><span class="grow"><div><b>Update this trip from text</b></div><div class="sub">Paste a plan like “Fri, 11 Dec (Hotel): A (09:00) → B → C”</div></span><span class="go">›</span></button>
    <button class="list-btn" data-act="ai-plan"><span>✨</span><span class="grow"><div><b>Plan a trip with AI</b></div><div class="sub">Builds a research prompt from your preferences</div></span><span class="go">›</span></button>
    <button class="list-btn" data-act="copy-plan"><span>⧉</span><span class="grow"><div><b>Copy this trip as text</b></div><div class="sub">To share or edit elsewhere</div></span></button>
  </div>`;
  const tst = taste();
  html += `<div class="section-label">What the app has learned</div><div class="card card-pad">${tst.notes.length ? `<ul class="pref-list">${tst.notes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><div class="muted small">From ${tst.signals} choices. Scores and suggestions now lean this way, and it goes into every new trip plan.</div>` : `<div class="muted small">Learns from what you tick done, add from Ideas and drag out. ${tst.signals ? `${tst.signals} choice${tst.signals === 1 ? '' : 's'} so far; ` : ''}after a few it starts tuning scores and future trips to you.</div>`}</div>`;
  {
    const all = Object.values(t.stops || {}).filter((s) => s.day != null && !s.noMap);
    const found = all.filter((s) => cachedLL(t, s)).length;
    const sw = Boolean(navigator.serviceWorker?.controller);
    const ago = ui.lastSyncAt ? Math.max(0, Math.round((Date.now() - ui.lastSyncAt) / 60000)) : null;
    const row = (ok, title, sub, btn = '') => `<div class="contact"><span>${ok ? '✅' : '⬜️'}</span><span class="grow"><div><b>${title}</b></div><div class="sub">${sub}</div></span>${btn}</div>`;
    html += `<div class="section-label">Ready offline</div><div class="card card-pad">
      ${row(sw, 'App saved on this phone', sw ? 'Opens with no signal' : 'Open the app once online, then reopen it')}
      ${row(true, 'Plans, bookings and codes', ago == null ? 'Saved on this phone' : `Saved on this phone · synced ${ago < 1 ? 'just now' : `${ago} min ago`}`)}
      ${row(found === all.length && all.length > 0, `Map pins: ${found}/${all.length} stops`, 'Map tiles you have opened stay saved too', found < all.length ? '<button class="btn btn-sm" data-act="prep-maps">Prepare</button>' : '')}
      ${row(Object.values(photoCache || {}).some((x) => x?.u), 'Photos', `${Object.values(photoCache || {}).filter((x) => x?.u).length} saved`)}
      ${row(false, 'Google Maps offline area', 'For turn-by-turn with no signal', `<a class="btn btn-sm" href="https://support.google.com/maps/answer/6291838" target="_blank" rel="noopener">How</a>`)}
    </div>`;
  }
  html += `<div class="section-label">Connect</div><div class="card">
    <button class="list-btn" data-act="gmail"><span>✉️</span><span class="grow"><div><b>Import bookings from Gmail</b></div><div class="sub">${prefs.googleClientId ? 'Ready on this phone' : 'One-time Google setup'}</div></span><span class="go">›</span></button>
    <button class="list-btn" data-act="tab" data-tab="pack"><span>📋</span><span class="grow"><div><b>Packing from Google Keep</b></div><div class="sub">Copy the note, then Packing › Paste a list</div></span><span class="go">›</span></button>
  </div>`;
  html += `<div class="section-label">Our travel preferences <button data-act="edit-prefs">Edit</button></div><div class="card"><ul class="pref-list" style="padding-top:8px">${prefsList.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>`;
  html += `<div class="section-label">This phone</div><div class="card card-pad">
    <div class="field"><label>Who is using it</label><div class="chips">${(t.travelers || ['Karan', 'Radhika']).map((n) => `<button class="chip ${who() === n ? 'is-on' : ''}" data-act="who" data-name="${esc(n)}">${esc(n)}</button>`).join('')}</div></div>
    <div class="field" style="margin:0"><label>Look</label><div class="chips">${['auto', 'light', 'dark'].map((m) => `<button class="chip ${prefs.theme === m ? 'is-on' : ''}" data-act="theme" data-mode="${m}">${m[0].toUpperCase() + m.slice(1)}</button>`).join('')}</div></div>
  </div>`;
  html += `<div class="section-label">Sync & backup</div><div class="card">
    <div class="contact"><span>Last synced</span><span class="muted">${esc(last)}${dirtyGen ? ' · changes waiting' : ''}</span></div>
    <button class="list-btn" data-act="sync-now"><span>↻</span><span class="grow"><b>Sync now</b></span></button>
    <button class="list-btn" data-act="export"><span>⬇︎</span><span class="grow"><b>Download a backup</b><div class="sub">All trips as a JSON file</div></span></button>
    ${t.id !== 'krabi-2026' ? `<button class="list-btn" data-act="delete-trip"><span>🗑</span><span class="grow" style="color:var(--danger)"><b>Delete ${esc(t.name)}</b></span></button>` : ''}
  </div>`;
  return html;
}

// ------------------------------------------------------------------ sheets
function openSheet(html, kind = '') {
  ui.sheet = kind;
  $('#sheet-body').innerHTML = html;
  $('#sheet-root').hidden = false;
}
let sheetSaveTimer = null;
function flushStopSheet() {
  clearTimeout(sheetSaveTimer);
  if (!ui.sheet?.startsWith('stop:')) return;
  const id = ui.sheet.slice(5);
  const cur = trip().stops?.[id];
  if (!cur) return;
  const patch = {};
  document.querySelectorAll('#sheet-body [data-sf]').forEach((f) => {
    const v = f.value.trim();
    if ((cur[f.dataset.sf] || '') !== v) patch[f.dataset.sf] = f.value;
  });
  if (Object.keys(patch).length) commitTrip(E.updateStop(trip(), id, patch, who()));
}
function closeSheet() {
  flushStopSheet();
  ui.sheet = null;
  $('#sheet-root').hidden = true;
  $('#sheet-body').innerHTML = '';
  if (ui.needsRender) render();
}

function stopSheet(id) {
  flushStopSheet();
  const t = trip();
  const s = t.stops?.[id];
  if (!s) return;
  const n = E.tripDayCount(t);
  const dayOpts = [`<option value="pool" ${s.day == null ? 'selected' : ''}>Ideas (no day)</option>`]
    .concat(Array.from({ length: n }, (_, i) => `<option value="${i + 1}" ${s.day === i + 1 ? 'selected' : ''}>${esc(E.dayLabel(t, i + 1))} · Day ${i + 1}</option>`)).join('');
  const ph = photoFor(photoQuery(t, s));
  const vegPlace = s.veg ? (t.places || []).find((p) => p.kind !== 'bar' && s.veg.toLowerCase().startsWith(p.name.toLowerCase().split(' (')[0].split(' & ')[0])) : null;
  openSheet(`
    ${ph ? `<img class="sheet-photo" src="${esc(ph.u)}" alt="" referrerpolicy="no-referrer" />` : ''}
    <input class="sheet-title-input" data-sf="title" value="${esc(s.title)}" aria-label="Title" />
    ${s.score ? `<div class="sheet-score">${scoreChip(s.score)}${scoreBreakdown(s.score)}</div>` : ''}
    ${vegPlace?.dishes ? `<div class="dish-box">🥗 <b>${esc(vegPlace.name)}</b><div class="small">${esc(vegPlace.dishes)}</div></div>` : ''}
    ${s.intel?.length ? `<div class="intel"><div class="intel-head">💡 Travellers say</div>${s.intel.map((x) => `<div class="intel-tip">${esc(x.tip)}${x.src ? ` <a href="${esc(x.src)}" target="_blank" rel="noopener">source</a>` : ''}</div>`).join('')}</div>` : ''}
    ${Number.isFinite(Number(s.pricePP)) && s.pricePP != null ? `<p class="muted small">Budget: about ${esc(t.currencyRates?.symbol || '')}${fmtNum(s.pricePP)} per person${s.lunchIn ? ', lunch included' : ''}.</p>` : ''}
    <div class="field"><label>When</label><div class="chips">${E.WHEN_ORDER.map((w) => `<button class="chip ${s.when === w ? 'is-on' : ''}" data-act="stop-when" data-id="${esc(id)}" data-when="${w}">${E.WHEN_LABEL[w]}</button>`).join('')}</div></div>
    <div class="field-row">
      <div class="field"><label>Time</label><input type="time" data-sf="time" value="${esc(s.time || '')}" /></div>
      <div class="field"><label>Day</label><select data-act-change="stop-day" data-id="${esc(id)}">${dayOpts}</select></div>
    </div>
    <div class="field"><label>Notes</label><textarea data-sf="note" placeholder="Tips, booking info, what to bring">${esc(s.note || '')}</textarea></div>
    <div class="field-row">
      <div class="field"><label>Cash to carry</label><input data-sf="cash" value="${esc(s.cash || '')}" placeholder="e.g. 300 THB park fee" /></div>
      <div class="field"><label>Veg food nearby</label><input data-sf="veg" value="${esc(s.veg || '')}" /></div>
    </div>
    <div class="field"><label>Map search</label><input data-sf="place" value="${esc(s.place || '')}" placeholder="${esc(s.title)}" /></div>
    ${swapHtml(t, s)}
    ${scoreEditor(s.score, 'data-ss')}
    <div class="actions">
      ${ph ? `<a class="btn" href="${esc(ph.p)}" target="_blank" rel="noopener">Photos &amp; info</a>` : ''}
      <a class="btn btn-primary" href="${esc(E.mapsSearchUrl(t, s))}" target="_blank" rel="noopener">${icon.map.replace('<svg', '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"')} Open in Maps</a>
      <button class="btn" data-act="toggle-stop" data-id="${esc(id)}" data-keep-sheet="1">${s.done ? 'Mark not done' : 'Mark done'}</button>
      <button class="btn btn-danger" data-act="del-stop" data-id="${esc(id)}">Delete</button>
    </div>
    ${s.done && s.doneBy ? `<p class="muted small">Done by ${esc(s.doneBy)}</p>` : ''}
  `, `stop:${id}`);
}

function bookingSheet(id, markBooked = false) {
  const t = trip();
  const b = (t.bookings || []).find((x) => x.id === id) || { id: '', kind: 'stay', status: 'Confirmed' };
  const statuses = ['Confirmed', 'Action needed', 'Pick one', 'To cancel', 'Cancelled'];
  const status = markBooked ? 'Confirmed' : b.status;
  openSheet(`
    <h2>${b.id ? 'Edit booking' : 'Add booking'}</h2>
    ${!b.id ? `<div class="field"><label>Paste a confirmation email (optional)</label><textarea data-bk="paste" placeholder="Paste the email text, then tap Fill in"></textarea></div>
      <button class="btn btn-sm" data-act="bk-parse" style="margin:-4px 0 12px">Fill in from email</button>` : ''}
    <div class="field"><label>Name</label><input data-bk="service" value="${esc(b.service || '')}" /></div>
    <div class="field-row">
      <div class="field"><label>Type</label><select data-bk="kind">${['stay', 'flight', 'transport', 'activity'].map((k) => `<option ${b.kind === k ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
      <div class="field"><label>Status</label><select data-bk="status">${statuses.map((s) => `<option ${status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
    </div>
    <div class="field"><label>Dates</label><input data-bk="dates" value="${esc(b.dates || '')}" placeholder="e.g. 21–24 Dec · 3 nights" /></div>
    <div class="field-row">
      <div class="field"><label>Check-in</label><input type="date" data-bk="checkIn" value="${esc(b.checkIn || '')}" /></div>
      <div class="field"><label>Check-out</label><input type="date" data-bk="checkOut" value="${esc(b.checkOut || '')}" /></div>
    </div>
    <div class="field"><label>Booking code / PNR</label><input data-bk="code" value="${esc(b.code || '')}" /></div>
    <div class="field-row">
      <div class="field"><label>Amount</label><input data-bk="amount" value="${esc(b.amount || '')}" /></div>
      <div class="field"><label>Deadline</label><input type="datetime-local" data-bk="deadline" value="${esc(b.deadline || '')}" /></div>
    </div>
    <div class="field"><label>Next step</label><input data-bk="nextStep" value="${esc(b.nextStep || '')}" placeholder="Shown while it needs action" /></div>
    <div class="field"><label>Details</label><textarea data-bk="details">${esc(b.details || '')}</textarea></div>
    <div class="field"><label>Link</label><input data-bk="linkUrl" value="${esc(b.linkUrl || '')}" inputmode="url" /></div>
    <div class="actions"><button class="btn btn-primary" data-act="bk-save" data-id="${esc(b.id)}">Save</button>${b.id ? `<button class="btn btn-danger" data-act="bk-delete" data-id="${esc(b.id)}">Delete</button>` : ''}</div>
  `, 'booking');
}

function importSheet(mode, prefill = '') {
  const t = trip();
  ui.importDraft = { mode, parsed: null };
  openSheet(`
    <h2>${mode === 'new' ? 'New trip from a plan' : `Update ${esc(t.name)}`}</h2>
    <p class="muted small" style="margin-top:-6px">One line per day: <b>Fri, 11 Dec 2026 (Hotel): Stop A (09:00) → Stop B (midday) → Stop C (sunset)</b>. ${mode === 'update' ? 'Done ticks and notes are kept; stops you leave out move to Ideas.' : ''}</p>
    ${mode === 'new' ? `<div class="field-row"><div class="field" style="flex:0 0 70px"><label>Flag</label><input data-imp="flag" value="🌍" /></div><div class="field"><label>Trip name</label><input data-imp="name" placeholder="e.g. Porto & Azores" /></div></div>
      <div class="field"><label>Destination (for maps)</label><input data-imp="destination" placeholder="e.g. Porto, Portugal" /></div>` : ''}
    <div class="field"><label>Plan</label><textarea class="code-area" data-imp="text" placeholder="Fri, 11 Dec 2026 (Holiday Inn): Arrival (11:00) → Beach (sunset)">${esc(prefill)}</textarea></div>
    <div id="imp-preview"></div>
    <div class="actions"><button class="btn" data-act="imp-preview">Preview</button><button class="btn btn-primary" data-act="imp-apply">${mode === 'new' ? 'Create trip' : 'Apply changes'}</button>
    ${mode === 'update' ? '<button class="btn btn-ghost" data-act="imp-fill">Start from current plan</button>' : ''}</div>
  `, 'import');
}

function previewImport() {
  const text = $('[data-imp="text"]')?.value || '';
  const parsed = E.parsePlanText(text, { refYmd: today().ymd });
  ui.importDraft.parsed = parsed;
  const box = $('#imp-preview');
  if (!parsed.days.length) {
    box.innerHTML = '<div class="preview" style="background:var(--danger-soft);color:var(--danger)">No days found. Start each line with a date like “Fri, 11 Dec”.</div>';
    return null;
  }
  const stops = parsed.days.reduce((n, d) => n + d.stops.length, 0);
  let extra = '';
  if (ui.importDraft.mode === 'update') {
    const { summary } = E.applyPlanToTrip(trip(), parsed, who());
    extra = ` · ${summary.added} new, ${summary.updated} changed, ${summary.kept} unchanged, ${summary.toPool} to Ideas`;
  }
  box.innerHTML = `<div class="preview">✓ ${parsed.days.length} days, ${stops} stops${extra}${parsed.errors.length ? `<div class="muted small" style="margin-top:6px">Skipped ${parsed.errors.length} line(s): ${esc(parsed.errors.slice(0, 2).join(' | ').slice(0, 120))}</div>` : ''}</div>`;
  return parsed;
}

function applyImport() {
  const parsed = previewImport();
  if (!parsed) return;
  if (ui.importDraft.mode === 'new') {
    const name = $('[data-imp="name"]').value.trim() || parsed.name || 'New trip';
    const destination = $('[data-imp="destination"]').value.trim() || name;
    try {
      const flag = $('[data-imp="flag"]').value.trim() || '🌍';
      let tr = E.createTripFromPlan(parsed, { name, destination, mapArea: destination, flag, timezone: tzForFlag(flag) }, who());
      tr = { ...tr, id: freshTripId(tr.id) };
      const next = structuredClone(ws);
      next.trips[tr.id] = tr;
      prefs.tripId = tr.id;
      prefs.tab = 'plan';
      savePrefs();
      closeSheet();
      commitWs(next, `Created ${tr.name}`);
    } catch (err) {
      toast(err.message);
    }
  } else {
    const { trip: next, summary } = E.applyPlanToTrip(trip(), parsed, who());
    closeSheet();
    prefs.tab = 'plan';
    savePrefs();
    commitTrip(next, `Updated: ${summary.added} new, ${summary.updated} changed`);
  }
}

function aiSheet() {
  const t = trip();
  openSheet(`
    <h2>Plan a trip with AI</h2>
    <p class="muted small" style="margin-top:-6px">Copy the prompt into ChatGPT, Gemini or Claude. Paste the reply into “New trip from a plan”.</p>
    <div class="field"><label>Destination</label><input data-ai="dest" value="" placeholder="e.g. Porto & the Azores" /></div>
    <div class="field-row"><div class="field"><label>Start date</label><input type="date" data-ai="start" /></div><div class="field" style="flex:0 0 90px"><label>Days</label><input type="number" min="1" max="45" data-ai="days" value="7" /></div></div>
    <label class="row small" style="margin-bottom:12px"><input type="checkbox" data-ai="improve" /> Improve the current trip (${esc(t.name)}) instead</label>
    <div class="actions"><button class="btn btn-primary" data-act="ai-copy">Copy prompt</button>${navigator.share ? '<button class="btn" data-act="ai-share">Share…</button>' : ''}<button class="btn btn-ghost" data-act="import" data-mode="new">Paste a reply</button></div>
  `, 'ai');
}
function buildAiPrompt() {
  const t = trip();
  const improve = $('[data-ai="improve"]')?.checked;
  if (improve) {
    return E.buildPlanPrompt({ destination: t.destination || t.name, startDate: t.startDate, days: E.tripDayCount(t), preferences: [...(ws.preferences?.items || []), ...(taste()?.notes || [])], existingPlan: E.tripToPlanText(t) });
  }
  return E.buildPlanPrompt({
    destination: $('[data-ai="dest"]').value.trim() || 'somewhere new',
    startDate: $('[data-ai="start"]').value,
    days: Number($('[data-ai="days"]').value || 7),
    preferences: ws.preferences?.items || []
  });
}

function prefsSheet() {
  openSheet(`
    <h2>Our travel preferences</h2>
    <p class="muted small" style="margin-top:-6px">One per line. Used for every new trip plan.</p>
    <div class="field"><textarea data-prefs style="min-height:220px">${esc((ws.preferences?.items || []).join('\n'))}</textarea></div>
    <button class="btn btn-primary btn-block" data-act="save-prefs">Save</button>
  `, 'prefs');
}

function addressSheet(id) {
  const t = trip();
  const a = (t.emergency?.addresses || []).find((x) => x.id === id) || { id: '', label: '', local: '' };
  openSheet(`
    <h2>${a.id ? 'Edit address' : 'Address for drivers'}</h2>
    <div class="field"><label>Name (English)</label><input data-addr="label" value="${esc(a.label)}" placeholder="e.g. Blue Tara Hotel, Ao Nang Soi 8" /></div>
    <div class="field"><label>Name & address in the local language</label><textarea data-addr="local" placeholder="Copy it from the hotel's page or Google Maps">${esc(a.local || '')}</textarea></div>
    <div class="actions"><button class="btn btn-primary" data-act="addr-save" data-id="${esc(a.id)}">Save</button>${a.id ? `<button class="btn btn-danger" data-act="addr-del" data-id="${esc(a.id)}">Delete</button>` : ''}</div>
  `, 'address');
}

function draftSheet(id) {
  const d = ui.drafts.find((x) => x.id === id);
  if (!d) return;
  const lines = [d.flights && `✈️ ${d.flights}`, d.budgetNote && `💰 ${d.budgetNote}`, d.vegNotes && `🥗 ${d.vegNotes}`].filter(Boolean);
  openSheet(`
    <h2>${esc(d.flag || '')} ${esc(d.name)}</h2>
    <p class="muted small" style="margin-top:-6px">${esc([d.destination, d.bestSeason && `Best ${d.bestSeason}`, d.idealNights && `${d.idealNights} nights`].filter(Boolean).join(' · '))}</p>
    ${lines.map((l) => `<p class="small">${esc(l)}</p>`).join('')}
    ${(d.notes || []).length ? `<ul class="pref-list">${d.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
    ${(d.bookingTips || []).length ? `<p class="small"><b>Booking tips</b></p><ul class="pref-list">${d.bookingTips.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
    <div class="actions">${d.planText && d.startDate ? `<button class="btn btn-primary" data-act="draft-start" data-id="${esc(d.id)}">Add to my trips</button>` : ''}
      <button class="btn" data-act="draft-ai" data-id="${esc(d.id)}">Copy AI planning prompt</button></div>
  `, 'draft');
}

function fullscreen(html) {
  const el = $('#fullscreen');
  el.innerHTML = `${html}<div class="hint">Tap anywhere to close</div>`;
  el.hidden = false;
}

// ------------------------------------------------------------------ events
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act], [data-close-sheet]');
  if (!el) return;
  if (el.hasAttribute('data-close-sheet')) { closeSheet(); return; }
  if (ui.dragJustEnded) return;
  const act = el.dataset.act;
  const id = el.dataset.id;
  const t = trip();
  switch (act) {
    case 'tab': prefs.tab = el.dataset.tab; savePrefs(); window.scrollTo(0, 0); render(); break;
    case 'toggle-stop': {
      commitTrip(E.toggleStopDone(t, id, who()));
      navigator.vibrate?.(8);
      if (el.dataset.keepSheet) stopSheet(id);
      break;
    }
    case 'open-stop': stopSheet(id); break;
    case 'stop-when': {
      const cur = t.stops[id];
      commitTrip(E.updateStop(t, id, { when: cur.when === el.dataset.when ? '' : el.dataset.when }, who()));
      stopSheet(id);
      break;
    }
    case 'del-stop': commitTrip(E.deleteStop(t, id), 'Deleted'); closeSheet(); break;
    case 'add-stop': ui.addingDay = el.dataset.day === 'pool' ? 'pool' : Number(el.dataset.day); ui.focusAdd = true; render(); break;
    case 'toggle-pool': prefs.poolOpen = !prefs.poolOpen; savePrefs(); render(); break;
    case 'toggle-past': { const k = `${t.id}:${el.dataset.day}`; prefs.openPast[k] = !prefs.openPast[k]; savePrefs(); render(); break; }
    case 'copy': copy(el.dataset.text, 'Copied'); break;
    case 'undo': applyUndo(); break;
    case 'bk-status': {
      const b = t.bookings.find((x) => x.id === id);
      commitTrip(E.upsertBooking(t, { id, status: el.dataset.status, nextStep: '' }, who()), el.dataset.status === 'Cancelled' ? `Marked cancelled: ${b.service}` : `Kept: ${b.service}`);
      break;
    }
    case 'edit-booking': bookingSheet(id, Boolean(el.dataset.booked)); break;
    case 'add-booking': bookingSheet(''); break;
    case 'bk-parse': {
      const parsed = E.parseBookingText($('[data-bk="paste"]').value);
      if (!parsed) { toast('Paste the email text first'); break; }
      for (const k of ['service', 'kind', 'dates', 'code', 'amount', 'details', 'status']) {
        const f = $(`[data-bk="${k}"]`);
        if (f && parsed[k]) f.value = parsed[k];
      }
      toast('Filled in. Check and save.');
      break;
    }
    case 'bk-save': {
      const patch = {};
      document.querySelectorAll('[data-bk]').forEach((f) => { if (f.dataset.bk !== 'paste') patch[f.dataset.bk] = f.value.trim(); });
      if (!patch.service) { toast('Add a name'); break; }
      if (id) patch.id = id;
      if (!E.isOpenBooking(patch)) patch.nextStep = patch.nextStep || '';
      closeSheet();
      commitTrip(E.upsertBooking(t, patch, who()), 'Saved');
      break;
    }
    case 'bk-delete': closeSheet(); commitTrip(E.deleteBooking(t, id), 'Deleted'); break;
    case 'pack-seg': prefs.packSeg = el.dataset.seg; savePrefs(); render(); break;
    case 'place': placeSheet(id); break;
    case 'reshuffle': {
      const before = Object.values(t.stops).map((s) => ({ id: s.id, day: s.day, order: s.order }));
      const next = el.dataset.kind === 'swap-days'
        ? E.swapDays(t, Number(el.dataset.a), Number(el.dataset.b), who())
        : E.moveStop(t, el.dataset.id, Number(el.dataset.to), who());
      commitTrip(next);
      offerUndo(el.dataset.kind === 'swap-days' ? 'Days swapped' : 'Stop moved', { tripId: t.id, places: before.filter((p) => next.stops[p.id]?.day !== p.day) });
      break;
    }
    case 'swap-idea': {
      const other = el.dataset.other;
      const undo = { tripId: t.id, places: [id, other].map((x) => ({ id: x, day: t.stops[x].day, order: t.stops[x].order })) };
      flushStopSheet();
      commitTrip(E.swapStops(trip(), id, other, who()));
      closeSheet();
      offerUndo(`Swapped in ${t.stops[other].title.slice(0, 24)}`, undo);
      break;
    }
    case 'place-new': placeSheet(''); break;
    case 'place-save': {
      const v = (k) => $(`#sheet-body [data-pl="${k}"]`)?.value ?? '';
      const score = {};
      document.querySelectorAll('#sheet-body [data-pls]').forEach((f) => { if (f.value !== '') score[f.dataset.pls] = Number(f.value); });
      const cur = (t.places || []).find((x) => x.id === id);
      const next = E.upsertPlace(t, { ...(id ? { id } : {}), name: v('name').trim(), kind: v('kind'), area: v('area'), dishes: v('dishes'), note: v('note'), score: Object.keys(score).length ? { ...(cur?.score || {}), ...score } : cur?.score || null }, who());
      if (next === t) { toast('Add a name'); break; }
      closeSheet();
      commitTrip(next, 'Saved');
      break;
    }
    case 'place-del': closeSheet(); commitTrip(E.deletePlace(t, id), 'Deleted'); break;
    case 'trip-confirm': commitTrip(E.setTripMeta(t, { tentative: false }, who()), 'Marked as booked. Update the dates from More › Update this trip if they changed.'); break;
    case 'paste-list':
      openSheet(`<h2>Paste a packing list</h2>
        <p class="muted small" style="margin-top:-6px">In Google Keep, open Karan's note › ⋮ › Copy, or select all and copy. Paste it here: one item per line, checkboxes and bullets are cleaned up, items already on the list are skipped.</p>
        <div class="field"><textarea data-paste="text" class="code-area" placeholder="☐ Sunscreen&#10;☐ Dry bag&#10;☐ Chargers"></textarea></div>
        <div class="field"><label>Add to</label><div class="chips"><button class="chip is-on" data-act="paste-target" data-target="trip">This trip</button><button class="chip" data-act="paste-target" data-target="core">Every trip</button></div></div>
        <div class="actions"><button class="btn btn-primary" data-act="paste-save">Add items</button></div>`, 'paste');
      ui.pasteTarget = 'trip';
      break;
    case 'paste-target':
      ui.pasteTarget = el.dataset.target;
      document.querySelectorAll('#sheet-body [data-act="paste-target"]').forEach((c) => c.classList.toggle('is-on', c === el));
      break;
    case 'paste-save': {
      const lines = E.splitPastedList($('#sheet-body [data-paste="text"]')?.value || '');
      const have = new Set([...(ws.corePackingList || []), ...(t.packingExtras || [])].map((x) => String(x.text).toLowerCase().trim()));
      const fresh = lines.filter((l) => !have.has(l.toLowerCase()));
      if (!fresh.length) { toast(lines.length ? 'All already on the list' : 'Nothing to add'); break; }
      closeSheet();
      if (ui.pasteTarget === 'core') {
        let next = ws;
        fresh.forEach((l, i) => { next = E.addCorePacking(next, { text: l, category: 'From Keep' }, who(), Date.now() + i); });
        commitWs(next, `Added ${fresh.length} item${fresh.length === 1 ? '' : 's'}`);
      } else {
        let next = t;
        fresh.forEach((l, i) => { next = E.addExtra(next, l, who(), Date.now() + i); });
        commitTrip(next, `Added ${fresh.length} item${fresh.length === 1 ? '' : 's'}`);
      }
      break;
    }
    case 'gap-add': {
      const day = Number(el.dataset.day);
      const band = el.dataset.band || 'evening';
      const next = el.dataset.kind === 'place' ? E.addPlaceToDay(t, id, day, band, who()) : E.placeInDay(t, id, day, '', who());
      commitTrip(next, `Added to ${E.dayLabel(t, day)}`);
      break;
    }
    case 'day-budget': dayBudgetSheet(Number(el.dataset.day)); break;
    case 'day-map': mapSheet(Number(el.dataset.day)); break;
    case 'prep-maps': prepareMaps(); break;
    case 'share-day': {
      const text = E.dayShareText(t, Number(el.dataset.day));
      if (navigator.share) navigator.share({ text }).catch(() => {});
      else navigator.clipboard?.writeText(text).then(() => toast('Day copied: paste it in WhatsApp'), () => toast('Could not copy'));
      break;
    }
    case 'day-budget-save': {
      const b = {};
      document.querySelectorAll('#sheet-body [data-bud]').forEach((i) => { b[i.dataset.bud] = i.value; });
      closeSheet();
      commitTrip(E.setDayBudget(t, Number(el.dataset.day), b, who()), 'Day budget saved');
      break;
    }
    case 'day-budget-reset': closeSheet(); commitTrip(E.setDayBudget(t, Number(el.dataset.day), {}, who()), 'Back to the estimate'); break;
    case 'risk': {
      if (el.dataset.booking) { prefs.tab = 'stays'; savePrefs(); render(); bookingSheet(el.dataset.booking); break; }
      if (el.dataset.kind === 'overdue') { prefs.tab = 'pack'; prefs.packSeg = 'todo'; savePrefs(); window.scrollTo(0, 0); render(); break; }
      if (el.dataset.day) document.querySelector(`.day[data-day="${el.dataset.day}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      break;
    }
    case 'dish': {
      const x = (t.mustTry || [])[Number(el.dataset.i)];
      if (x) openSheet(`<h2>${esc(x.dish)}</h2><p>${esc(x.tip || '')}</p>${x.where ? `<p class="muted small">Good at: ${esc(x.where)}</p>` : ''}<p class="muted small">Show the chef card (Kit › Kit) so they make it without fish or oyster sauce.</p>`, 'dish');
      break;
    }
    case 'gmail': gmailSheet(); break;
    case 'gmail-save-id': {
      const v = ($('#sheet-body [data-gid]')?.value || '').trim();
      prefs.googleClientId = v; savePrefs(); gmailSheet(); break;
    }
    case 'gmail-scan': gmailScan(); break;
    case 'gmail-add': gmailAdd(); break;
    case 'wx-pack': commitTrip(E.addExtra(t, el.dataset.text, who()), 'Added to packing'); break;
    case 'pack-all': {
      let next = t;
      const items = [...E.weatherPacking(tripWx(t), ws, t), ...E.activityPacking(t, ws)].map((x) => x.text).filter((x, i, all) => all.indexOf(x) === i);
      items.forEach((text, i) => { next = E.addExtra(next, text, who(), Date.now() + i); });
      commitTrip(next, `Added ${items.length} to packing`);
      break;
    }
    case 'kit-seg': prefs.kitSeg = el.dataset.seg; savePrefs(); render(); break;
    case 'spend-edit': spendSheet(id); break;
    case 'spend-cat':
      ui.spendCat = el.dataset.cat;
      document.querySelectorAll('#sheet-body [data-act="spend-cat"]').forEach((c) => c.classList.toggle('is-on', c === el));
      break;
    case 'spend-save': {
      const v = (k) => $(`#sheet-body [data-ex="${k}"]`)?.value;
      const amt = Number(String(v('amount')).replace(/,/g, ''));
      if (!(amt > 0)) { toast('Enter an amount'); break; }
      const next = E.updateExpense(t, id, { amount: amt, currency: v('currency'), note: v('note'), date: v('date'), paidBy: v('paidBy'), category: ui.spendCat }, who());
      closeSheet();
      commitTrip(next, 'Saved');
      break;
    }
    case 'spend-del': closeSheet(); commitTrip(E.deleteExpense(t, id), 'Deleted'); break;
    case 'spend-budget': {
      const cur = t.budgetAed ? String(t.budgetAed) : '';
      const ans = prompt('Trip budget in AED (leave empty to remove)', cur);
      if (ans === null) break;
      const n = Number(String(ans).replace(/[^\d.]/g, ''));
      commitTrip(E.setTripMeta(t, { budgetAed: n > 0 ? n : 0 }, who()), n > 0 ? 'Budget saved' : 'Budget removed');
      break;
    }
    case 'toggle-todo': commitTrip(E.toggleTodo(t, id, who())); break;
    case 'del-todo': commitTrip(E.deleteTodo(t, id)); break;
    case 'toggle-extra': commitTrip(E.toggleExtra(t, id, who())); break;
    case 'del-extra': commitTrip(E.deleteExtra(t, id)); break;
    case 'toggle-core': commitWs(E.toggleCorePacking(ws, id, who())); break;
    case 'del-core': commitWs(E.deleteCorePacking(ws, id)); break;
    case 'toggle-cat': {
      const c = el.dataset.cat;
      const items = (ws.corePackingList || []).filter((x) => (x.category || 'Other') === c);
      const cur = prefs.openCats[c] ?? items.some((x) => !x.packed);
      prefs.openCats[c] = !cur;
      savePrefs();
      render();
      break;
    }
    case 'reset-pack': if (confirm('Untick every “every trip” item?')) commitWs(E.resetCorePacking(ws, who()), 'All unticked'); break;
    case 'chef': prefs.chef = id; savePrefs(); render(); break;
    case 'chef-full': {
      const chef = (t.chefCards || []).find((c) => c.id === prefs.chef) || (t.chefCards || [])[0];
      if (chef) fullscreen(`<div class="big">${esc(chef.headline)}</div><div class="mid">${(chef.rulesThai || []).map(esc).join('<br>')}</div>`);
      break;
    }
    case 'add-address': addressSheet(''); break;
    case 'edit-address': addressSheet(id); break;
    case 'addr-save': {
      const label = $('[data-addr="label"]').value.trim();
      const local = $('[data-addr="local"]').value.trim();
      if (!label && !local) { toast('Add a name or address'); break; }
      const em = structuredClone(t.emergency || { contacts: [] });
      em.addresses = em.addresses || [];
      const aid = id || `addr-${Date.now().toString(36)}`;
      const idx = em.addresses.findIndex((a) => a.id === aid);
      const rec = { id: aid, label, local };
      if (idx >= 0) em.addresses[idx] = rec; else em.addresses.push(rec);
      closeSheet();
      commitTrip(E.setTripMeta(t, { emergency: em }, who()), 'Saved');
      break;
    }
    case 'addr-del': {
      const em = structuredClone(t.emergency || {});
      em.addresses = (em.addresses || []).filter((a) => a.id !== id);
      closeSheet();
      commitTrip(E.setTripMeta(t, { emergency: em }, who()), 'Deleted');
      break;
    }
    case 'driver-full': {
      const a = (t.emergency?.addresses || []).find((x) => x.id === id);
      if (a) fullscreen(`<div class="big">${esc(a.local || a.label)}</div><div class="mid">${esc(a.label)}</div>`);
      break;
    }
    case 'switch-trip': prefs.tripId = id; prefs.tab = 'plan'; savePrefs(); closeSheet(); window.scrollTo(0, 0); render(); loadWeather(); break;
    case 'import': importSheet(el.dataset.mode); break;
    case 'imp-preview': previewImport(); break;
    case 'imp-apply': applyImport(); break;
    case 'imp-fill': $('[data-imp="text"]').value = E.tripToPlanText(t); previewImport(); break;
    case 'copy-plan': copy(E.tripToPlanText(t), 'Plan copied as text'); break;
    case 'ai-plan': aiSheet(); break;
    case 'ai-copy': copy(buildAiPrompt(), 'Prompt copied'); break;
    case 'ai-share': navigator.share?.({ text: buildAiPrompt() }).catch(() => {}); break;
    case 'edit-prefs': prefsSheet(); break;
    case 'save-prefs': {
      const items = $('[data-prefs]').value.split('\n');
      closeSheet();
      commitWs(E.setPreferences(ws, items, who()), 'Preferences saved');
      break;
    }
    case 'who': prefs.who = el.dataset.name; savePrefs(); render(); break;
    case 'theme': prefs.theme = el.dataset.mode; savePrefs(); render(); break;
    case 'sync-now': pull(true); toast('Syncing…'); break;
    case 'export': {
      const blob = new Blob([JSON.stringify(ws, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `travel-os-backup-${today().ymd}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      break;
    }
    case 'delete-trip': {
      if (!confirm(`Delete ${t.name} on both phones?`)) break;
      const next = E.deleteTrip(ws, t.id);
      prefs.tripId = 'krabi-2026';
      savePrefs();
      commitWs(next, 'Trip deleted');
      break;
    }
    case 'draft': draftSheet(id); break;
    case 'draft-start': {
      const d = ui.drafts.find((x) => x.id === id);
      try {
        const tr = E.createTripFromPlan(E.parsePlanText(d.planText, { refYmd: today().ymd }), {
          id: freshTripId(d.id),
          name: d.name, destination: d.destination, mapArea: d.destination, flag: d.flag, currency: d.currency, travelers: d.travelers,
          timezone: d.timezone || tzForFlag(d.flag), heatBreak: /°C/.test(d.bestSeason || '') && /3\d°C|hot/i.test(d.bestSeason || '')
        }, who());
        tr.todos = (d.bookingTips || []).map((x, i) => ({ id: `${tr.id}-tip-${i}`, text: x, due: '', done: false, doneBy: null, updatedAt: Date.now() }));
        const next = structuredClone(ws);
        next.trips[tr.id] = tr;
        prefs.tripId = tr.id;
        prefs.tab = 'plan';
        savePrefs();
        closeSheet();
        commitWs(next, `Added ${tr.name}`);
      } catch (err) { toast(err.message); }
      break;
    }
    case 'draft-ai': {
      const d = ui.drafts.find((x) => x.id === id);
      copy(E.buildPlanPrompt({ destination: d.destination || d.name, startDate: d.startDate, days: d.idealNights ? d.idealNights + 1 : 7, preferences: ws.preferences?.items || [], existingPlan: d.planText || '' }), 'Prompt copied');
      break;
    }
    default: break;
  }
});

document.addEventListener('change', (ev) => {
  const el = ev.target;
  if (el.dataset.sf && ui.sheet?.startsWith('stop:')) {
    flushStopSheet();
    return;
  }
  if (el.dataset.ss && ui.sheet?.startsWith('stop:')) {
    const id = ui.sheet.slice(5);
    const v = el.value === '' ? null : Number(el.value);
    flushStopSheet();
    commitTrip(E.updateStop(trip(), id, { score: { [el.dataset.ss]: v } }, who()));
    return;
  }
  if (el.dataset.actChange === 'stop-day') {
    const t = trip();
    const target = el.value === 'pool' ? null : Number(el.value);
    commitTrip(E.moveStop(t, el.dataset.id, target, who()), target == null ? 'Moved to Ideas' : `Moved to ${E.dayLabel(t, target)}`);
    stopSheet(el.dataset.id);
    return;
  }
  if (el.dataset.rate) {
    const t = trip();
    const v = Number(el.value);
    if (!(v > 0)) return;
    commitTrip(E.setTripMeta(t, { currencyRates: { ...(t.currencyRates || {}), [el.dataset.rate]: v } }, who()), 'Rate saved');
  }
});

document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el.dataset.sf) {
    clearTimeout(sheetSaveTimer);
    sheetSaveTimer = setTimeout(flushStopSheet, 600);
    return;
  }
  if (!el.dataset.fx) return;
  const fx = trip().currencyRates || { perAed: 1, inrPer100: 100 };
  const v = Number(el.value) || 0;
  const local = el.dataset.fx === 'local' ? v : el.dataset.fx === 'aed' ? v * fx.perAed : (v / fx.inrPer100) * 100;
  const set = (k, val, dp = 0) => { const f = $(`[data-fx="${k}"]`); if (f && f !== el) f.value = val.toFixed(dp); };
  set('local', local, fx.perAed < 2 ? 2 : 0);
  set('aed', local / fx.perAed, 1);
  set('inr', (local / 100) * fx.inrPer100, 0);
});

document.addEventListener('submit', (ev) => {
  const form = ev.target;
  const kind = form.dataset.form;
  if (!kind) return;
  ev.preventDefault();
  const data = Object.fromEntries(new FormData(form).entries());
  const t = trip();
  if (kind === 'add-stop') {
    const ps = E.parseStopText(data.title || '');
    if (!ps.title) return;
    const day = form.dataset.day === 'pool' ? null : Number(form.dataset.day);
    commitTrip(E.addStop(t, { day, title: ps.title, time: ps.time, when: ps.when, note: ps.note }, who()));
    ui.addingDay = form.dataset.day === 'pool' ? 'pool' : day;
    ui.focusAdd = true;
    render();
  } else if (kind === 'add-spend') {
    const ps = E.parseSpendText(data.text || '', t.currency || 'AED');
    if (!ps) { toast('Start with the amount, like “450 taxi”'); return; }
    commitTrip(E.addExpense(t, { ...ps, date: today(t).ymd, paidBy: who() }, who()), `Added ${money(ps.amount, ps.currency, t)} · ${catOf(ps.category).label}`);
    ui.focusSpend = true;
  } else if (kind === 'add-todo') {
    commitTrip(E.addTodo(t, { text: data.text, due: data.due }, who()));
  } else if (kind === 'add-extra') {
    commitTrip(E.addExtra(t, data.text, who()));
  } else if (kind === 'add-core') {
    commitWs(E.addCorePacking(ws, { text: data.text, category: data.category }, who()));
  }
});

document.addEventListener('focusout', (ev) => {
  if (ev.target.closest?.('.add-stop')) {
    setTimeout(() => {
      const a = document.activeElement;
      if (!a || !a.closest('.add-stop')) {
        ui.addingDay = null;
        render();
      }
    }, 150);
  } else if (ui.needsRender) {
    setTimeout(() => { if (canRenderNow()) render(); }, 50);
  }
});

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') {
    if (!$('#fullscreen').hidden) $('#fullscreen').hidden = true;
    else if (ui.sheet) closeSheet();
    else if (ui.addingDay != null) { ui.addingDay = null; render(); }
  }
});

$('#fullscreen').addEventListener('click', () => { $('#fullscreen').hidden = true; });
document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => { prefs.tab = b.dataset.tab; savePrefs(); window.scrollTo(0, 0); render(); }));
$('#trip-pill').addEventListener('click', () => {
  openSheet(`<h2>Trips</h2>${tripGroups(trip().id, 'box-shadow:none;border:1px solid var(--line)')}
    <button class="btn btn-block" data-act="import" data-mode="new">+ New trip from a plan</button>`, 'trips');
});
$('#who-pill').addEventListener('click', () => {
  const list = trip().travelers || ['Karan', 'Radhika'];
  prefs.who = list[(list.indexOf(prefs.who) + 1) % list.length] || list[0];
  savePrefs();
  render();
  toast(`This phone is ${prefs.who}`);
});
$('#sync-pill').addEventListener('click', () => { pull(true); });

// ------------------------------------------------------------------ drag and drop
// Long-press a stop (or grab its handle) and drop it on another stop to swap places,
// on a day to add it there, or on Ideas to set it aside.
const LONG_PRESS_MS = 280;
let pending = null;

document.addEventListener('pointerdown', (ev) => {
  if (ev.button !== 0 && ev.pointerType === 'mouse') return;
  const row = ev.target.closest('.stop');
  if (!row || ev.target.closest('.check')) return;
  const onHandle = Boolean(ev.target.closest('[data-handle]'));
  pending = { row, id: row.dataset.stop, x: ev.clientX, y: ev.clientY, pointerId: ev.pointerId, onHandle, type: ev.pointerType };
  if (onHandle && ev.pointerType === 'mouse') {
    ev.preventDefault();
    startDrag(ev);
  } else if (onHandle) {
    ev.preventDefault();
    pending.timer = setTimeout(() => { if (pending) startDrag({ clientX: pending.x, clientY: pending.y }); }, 150);
  } else if (ev.pointerType !== 'mouse') {
    pending.timer = setTimeout(() => { if (pending) startDrag({ clientX: pending.x, clientY: pending.y }); }, LONG_PRESS_MS);
  }
});

document.addEventListener('pointermove', (ev) => {
  if (ui.drag) {
    ev.preventDefault();
    moveDrag(ev.clientX, ev.clientY);
    return;
  }
  if (!pending) return;
  const dist = Math.hypot(ev.clientX - pending.x, ev.clientY - pending.y);
  if (pending.type === 'mouse' && dist > 6) startDrag(ev);
  else if (pending.onHandle && dist > 4) startDrag({ clientX: pending.x, clientY: pending.y });
  else if (pending.type !== 'mouse' && dist > 10) cancelPending();
}, { passive: false });

document.addEventListener('pointerup', () => {
  if (ui.drag) endDrag();
  cancelPending();
});
document.addEventListener('pointercancel', () => {
  if (ui.drag) endDrag(true);
  cancelPending();
});
document.addEventListener('touchmove', (ev) => { if (ui.drag) ev.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', (ev) => { if (ui.drag || ev.target.closest('.stop')) ev.preventDefault(); });

function cancelPending() {
  if (pending?.timer) clearTimeout(pending.timer);
  pending = null;
}

function startDrag(ev) {
  if (!pending || ui.drag) return;
  const { row, id } = pending;
  if (pending.timer) clearTimeout(pending.timer);
  const rect = row.getBoundingClientRect();
  const ghost = row.cloneNode(true);
  ghost.classList.add('drag-ghost');
  ghost.style.width = `${rect.width}px`;
  ghost.style.left = `${rect.left}px`;
  ghost.style.top = `${rect.top}px`;
  document.body.appendChild(ghost);
  row.classList.add('is-drag-source');
  document.body.classList.add('is-dragging');
  ui.drag = { id, ghost, row, offX: (ev.clientX ?? rect.left) - rect.left, offY: (ev.clientY ?? rect.top) - rect.top, target: null, y: ev.clientY ?? rect.top };
  pending = null;
  navigator.vibrate?.(12);
  autoScroll();
}

function moveDrag(x, y) {
  const d = ui.drag;
  d.x = x;
  d.y = y;
  d.ghost.style.top = `${y - d.offY}px`;
  const under = document.elementFromPoint(x, y);
  let target = null;
  const stopEl = under?.closest?.('.stop');
  if (stopEl && stopEl !== d.row && !stopEl.classList.contains('drag-ghost')) {
    target = { type: 'stop', id: stopEl.dataset.stop, el: stopEl };
  } else {
    const zone = under?.closest?.('[data-zone]');
    if (zone) target = { type: zone.dataset.zone, day: zone.dataset.day ? Number(zone.dataset.day) : null, el: zone };
  }
  if (d.target?.el !== target?.el) {
    d.target?.el.classList.remove('is-drop-target', 'drop-target-zone');
    if (target) target.el.classList.add(target.type === 'stop' ? 'is-drop-target' : 'drop-target-zone');
  }
  d.target = target;
}

function autoScroll() {
  if (!ui.drag) return;
  const y = ui.drag.y;
  const h = window.innerHeight;
  const edge = 90;
  const before = window.scrollY;
  if (y < edge + 40) window.scrollBy(0, -Math.ceil((edge + 40 - y) / 6));
  else if (y > h - edge - 64) window.scrollBy(0, Math.ceil((y - (h - edge - 64)) / 6));
  if (window.scrollY !== before && ui.drag.x != null) moveDrag(ui.drag.x, ui.drag.y);
  requestAnimationFrame(autoScroll);
}

function endDrag(cancelled = false) {
  const d = ui.drag;
  ui.drag = null;
  d.ghost.remove();
  d.row.classList.remove('is-drag-source');
  d.target?.el.classList.remove('is-drop-target', 'drop-target-zone');
  document.body.classList.remove('is-dragging');
  ui.dragJustEnded = true;
  setTimeout(() => { ui.dragJustEnded = false; }, 60);
  const t = trip();
  const src = t.stops?.[d.id];
  if (cancelled || !d.target || !src) { if (ui.needsRender) render(); return; }
  const remember = (ids) => ({ tripId: t.id, places: ids.map((x) => ({ id: x, day: t.stops[x].day, order: t.stops[x].order })) });
  if (d.target.type === 'stop') {
    const other = t.stops[d.target.id];
    const undo = remember([d.id, d.target.id]);
    commitTrip(E.swapStops(t, d.id, d.target.id, who()));
    offerUndo(`Swapped with ${other.title.slice(0, 26)}`, undo);
  } else if (d.target.type === 'pool' && src.day != null) {
    const undo = remember([d.id]);
    commitTrip(E.moveStop(t, d.id, null, who()));
    offerUndo('Moved to Ideas', undo);
  } else if (d.target.type === 'day' && d.target.day !== src.day) {
    const undo = remember([d.id]);
    commitTrip(E.moveStop(t, d.id, d.target.day, who()));
    offerUndo(`Moved to ${E.dayLabel(t, d.target.day)}`, undo);
  } else if (ui.needsRender) {
    render();
  }
}

// ------------------------------------------------------------------ day map (Leaflet + OpenStreetMap)
// Stops are found once with OpenStreetMap's geocoder (1 request a second, as its rules ask) and kept on
// this phone; map tiles you have seen are kept by the service worker, so an opened day works offline.
const GEO_KEY = 'travel_os_geo_v1';
let geoCache = (() => { try { return JSON.parse(localStorage.getItem(GEO_KEY) || '{}'); } catch { return {}; } })();
let geoQueue = Promise.resolve();
const geoQuery = (t, s) => `${String(s.place || s.title).split(':')[0].split(' (')[0].trim()}, ${t.mapArea || t.destination || ''}`;
function cachedLL(t, s) { return s.ll || geoCache[geoQuery(t, s)] || null; }
function geocodeStop(t, s) {
  if (s.ll) return Promise.resolve(s.ll);
  const q = geoQuery(t, s);
  if (q in geoCache) return Promise.resolve(geoCache[q]);
  if (!navigator.onLine) return Promise.resolve(null);
  const run = async () => {
    if (q in geoCache) return geoCache[q];
    const g = t.geo;
    const box = g ? `&viewbox=${g.lon - 1.2},${g.lat + 1.2},${g.lon + 1.2},${g.lat - 1.2}&bounded=1` : '';
    const ask = async (text) => {
      await new Promise((r) => setTimeout(r, 1100));
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=en&q=${encodeURIComponent(text)}${box}`);
      const j = r.ok ? await r.json() : [];
      return j?.[0] ? [Number(j[0].lat), Number(j[0].lon)] : null;
    };
    let ll = null;
    try {
      ll = await ask(q);
      if (!ll && s.place) ll = await ask(`${String(s.title).split(':')[0].split(' (')[0]}, ${t.mapArea || t.destination || ''}`);
    } catch { return null; }
    geoCache[q] = ll;
    try { localStorage.setItem(GEO_KEY, JSON.stringify(geoCache)); } catch { /* full */ }
    return ll;
  };
  const p = geoQueue.then(run, run);
  geoQueue = p.catch(() => null);
  return p;
}
let leafletLoading = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve();
  if (leafletLoading) return leafletLoading;
  leafletLoading = new Promise((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = '/vendor/leaflet/leaflet.css';
    document.head.appendChild(css);
    const sc = document.createElement('script');
    sc.src = '/vendor/leaflet/leaflet.js';
    sc.onload = resolve; sc.onerror = () => { leafletLoading = null; reject(new Error('map failed to load')); };
    document.head.appendChild(sc);
  });
  return leafletLoading;
}
async function mapSheet(d) {
  const t = trip();
  const stops = E.dayStops(t, d).filter((s) => !s.noMap);
  const legs = E.dayLegs(t, d);
  openSheet(`<h2>${esc(E.dayLabel(t, d))} · Day ${d}</h2>
    <div id="day-map" class="day-map"><div class="muted small" style="padding:12px">Loading map…</div></div>
    <ol class="map-list">${stops.map((s, i) => `<li data-ml="${esc(s.id)}"><span class="map-num">${i + 1}</span><span class="grow"><b>${esc(s.title)}</b>${s.time ? ` <span class="muted small">${esc(s.time)}</span>` : ''}${legs[s.id] ? `<div class="muted small">~${legs[s.id].min} min ${esc(legs[s.id].how)} from the stop before</div>` : ''}</span><span class="map-state muted small">${cachedLL(t, s) ? '' : '…'}</span></li>`).join('')}</ol>
    <div class="actions"><a class="btn btn-primary" href="${esc(E.dayRouteUrl(t, d))}" target="_blank" rel="noopener">Navigate in Google Maps</a><button class="btn" data-act="share-day" data-day="${d}">Share day</button></div>
    <p class="muted small">Map data © OpenStreetMap contributors. A map you open once stays on this phone for no-signal use.</p>`, `map:${d}`);
  try { await loadLeaflet(); } catch { $('#day-map').innerHTML = '<div class="muted small" style="padding:12px">The map needs one online visit first.</div>'; return; }
  const el = $('#day-map');
  if (!el || ui.sheet !== `map:${d}`) return;
  el.innerHTML = '';
  const L = window.L;
  const map = L.map(el, { zoomControl: false }).setView(t.geo ? [t.geo.lat, t.geo.lon] : [20, 0], t.geo ? 11 : 2);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, crossOrigin: true, attribution: '© OpenStreetMap' }).addTo(map);
  setTimeout(() => map.invalidateSize(), 250);
  const pts = [];
  const line = L.polyline([], { color: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#0d9488', weight: 3, dashArray: '6 6' }).addTo(map);
  for (const [i, s] of stops.entries()) {
    const ll = await geocodeStop(t, s);
    if (ui.sheet !== `map:${d}`) return;
    const row = document.querySelector(`[data-ml="${CSS.escape(s.id)}"] .map-state`);
    if (row) row.textContent = ll ? '' : 'not found';
    if (!ll) continue;
    pts.push(ll);
    L.marker(ll, { icon: L.divIcon({ className: 'map-pin', html: `<span>${i + 1}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] }) }).addTo(map).bindPopup(esc(s.title));
    line.setLatLngs(pts);
    if (pts.length === 1) map.setView(ll, 13); else map.fitBounds(pts, { padding: [28, 28], maxZoom: 14 });
  }
}
async function prepareMaps() {
  const t = trip();
  const all = Object.values(t.stops || {}).filter((s) => s.day != null && !s.noMap);
  const todo = all.filter((s) => !cachedLL(t, s));
  if (!todo.length) { toast('Every stop is already on the map'); return; }
  if (!navigator.onLine) { toast('Needs a connection once'); return; }
  toast(`Finding ${todo.length} places (about ${Math.ceil(todo.length * 1.2)} s)…`);
  for (const s of todo) await geocodeStop(t, s);
  toast('Maps ready for offline');
  softRender();
}

// ------------------------------------------------------------------ Gmail import (read-only, on this phone)
// Uses Google's own sign-in (Google Identity Services) with gmail.readonly. Needs a Google OAuth
// client ID made once in Google Cloud (free). The token stays in memory on this phone only.
let gmailToken = null;
let gmailFound = [];
function gmailSheet() {
  const t = trip();
  const id = prefs.googleClientId || '';
  openSheet(`<h2>Import bookings from Gmail</h2>
    ${id ? `<p class="muted small" style="margin-top:-6px">Signs in with Google on this phone (read-only), finds booking emails for ${esc(t.name)}, and lets you pick what to add to Stays and Spend. Nothing is sent anywhere else.</p>
      <div class="actions"><button class="btn btn-primary" data-act="gmail-scan">Sign in and scan</button></div>
      <div id="gmail-results"></div>
      <details class="zone"><summary><span class="small">Google client ID</span><span class="muted small">▾</span></summary><div style="padding:8px 14px"><input data-gid value="${esc(id)}" /><button class="btn btn-sm" data-act="gmail-save-id" style="margin-top:8px">Save</button></div></details>`
    : `<p class="small">One-time setup (5 minutes, free), done by whoever owns the Gmail:</p>
      <ol class="small setup">
        <li>Open <a href="https://console.cloud.google.com/apis/library/gmail.googleapis.com" target="_blank" rel="noopener">Google Cloud › Gmail API</a> and tap <b>Enable</b> (create a project if asked).</li>
        <li>Go to <a href="https://console.cloud.google.com/auth/branding" target="_blank" rel="noopener">Google Auth Platform</a> › Get started. App name "Travel OS", audience <b>External</b>. Under <b>Audience › Test users</b>, add Karan's and Radhika's Gmail.</li>
        <li><a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener">Clients › Create client</a> › Web application. Authorised JavaScript origin: <b>${esc(location.origin)}</b>.</li>
        <li>Copy the <b>Client ID</b> and paste it here.</li>
      </ol>
      <div class="field"><label>Google client ID</label><input data-gid placeholder="1234-abc.apps.googleusercontent.com" /></div>
      <div class="actions"><button class="btn btn-primary" data-act="gmail-save-id">Save</button></div>`}`, 'gmail');
}
function loadGis() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const sc = document.createElement('script');
    sc.src = 'https://accounts.google.com/gsi/client';
    sc.onload = resolve;
    sc.onerror = () => reject(new Error('Could not load Google sign-in'));
    document.head.appendChild(sc);
  });
}
function gmailAuth() {
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: prefs.googleClientId,
      scope: 'https://www.googleapis.com/auth/gmail.readonly',
      callback: (r) => (r.error ? reject(new Error(r.error)) : resolve(r.access_token))
    });
    client.requestAccessToken();
  });
}
const b64 = (d) => { try { return decodeURIComponent(escape(atob(String(d).replace(/-/g, '+').replace(/_/g, '/')))); } catch { return ''; } };
function mailText(payload) {
  const parts = [];
  const walk = (p) => { if (!p) return; if (p.body?.data && /text\/(plain|html)/.test(p.mimeType || '')) parts.push({ type: p.mimeType, text: b64(p.body.data) }); (p.parts || []).forEach(walk); };
  walk(payload);
  const plain = parts.find((x) => x.type === 'text/plain');
  if (plain) return plain.text;
  const html = parts.find((x) => x.type === 'text/html');
  return html ? html.text.replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, '\n').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\n\s*\n+/g, '\n') : '';
}
async function gmailScan() {
  const box = $('#gmail-results');
  const t = trip();
  try {
    box.innerHTML = '<p class="muted small">Signing in…</p>';
    await loadGis();
    gmailToken = gmailToken || await gmailAuth();
    const place = String(t.destination || t.name).split(/[,&]/)[0].trim();
    const q = `(booking OR confirmation OR confirmed OR itinerary OR e-ticket OR reservation OR voucher) (${place} OR ${t.name.split(' ')[0]}) newer_than:1y`;
    box.innerHTML = '<p class="muted small">Searching your inbox…</p>';
    const H = { Authorization: `Bearer ${gmailToken}` };
    const list = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=25&q=${encodeURIComponent(q)}`, { headers: H }).then((r) => r.json());
    if (list.error) throw new Error(list.error.message);
    const codes = new Set((t.bookings || []).map((b) => String(b.code || '').toUpperCase()).join(' ').split(/[^A-Z0-9]+/).filter((x) => x.length >= 5));
    gmailFound = [];
    for (const m of list.messages || []) {
      const msg = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=full`, { headers: H }).then((r) => r.json());
      const subject = (msg.payload?.headers || []).find((h) => /^subject$/i.test(h.name))?.value || '';
      const parsed = E.parseBookingText(`${subject}\n${mailText(msg.payload)}`);
      if (!parsed || (!parsed.code && !parsed.amount)) continue;
      const known = parsed.code && codes.has(String(parsed.code).toUpperCase());
      gmailFound.push({ ...parsed, subject, known, id: m.id });
    }
    box.innerHTML = gmailFound.length ? `<div class="card" style="box-shadow:none;border:1px solid var(--line)">${gmailFound.map((x, i) => `<label class="contact"><input type="checkbox" data-gm="${i}" ${x.known ? '' : 'checked'} /><span class="grow"><b>${esc(x.service || x.subject)}</b><div class="muted small">${esc([x.dates, x.code, x.amount].filter(Boolean).join(' · '))}${x.known ? ' · already in Stays' : ''}</div></span></label>`).join('')}</div>
      <div class="field" style="margin-top:10px"><label><input type="checkbox" data-gm-spend checked /> Also add amounts to Spend (as booked ahead)</label></div>
      <div class="actions"><button class="btn btn-primary" data-act="gmail-add">Add selected</button></div>` : '<p class="muted small">No booking emails found for this trip.</p>';
  } catch (err) {
    gmailToken = null;
    box.innerHTML = `<p class="small" style="color:var(--danger)">${esc(err.message || 'Gmail scan failed')}. Check the client ID and that this Gmail is a test user.</p>`;
  }
}
function gmailAdd() {
  let t = trip();
  const withSpend = $('#sheet-body [data-gm-spend]')?.checked;
  let n = 0;
  document.querySelectorAll('#sheet-body [data-gm]').forEach((cb) => {
    if (!cb.checked) return;
    const x = gmailFound[Number(cb.dataset.gm)];
    t = E.upsertBooking(t, { kind: x.kind || 'stay', service: x.service || x.subject, dates: x.dates, code: x.code, amount: x.amount, status: 'Confirmed', details: x.details }, who());
    if (withSpend && x.amount) {
      const m = String(x.amount).match(/([A-Z]{3})\s*([\d,.]+)/);
      if (m) {
        const cur = ['AED', 'INR', t.currency].includes(m[1]) ? m[1] : null;
        if (cur) t = E.addExpense(t, { amount: Number(m[2].replace(/,/g, '')), currency: cur, note: x.service || x.subject, category: x.kind === 'flight' ? 'transport' : 'stay', date: t.startDate, prepaid: true }, who());
      }
    }
    n++;
  });
  closeSheet();
  if (n) commitTrip(t, `Added ${n} booking${n === 1 ? '' : 's'} from Gmail`);
}

// ------------------------------------------------------------------ weather
// Forecast is per phone (not synced): cached 3 hours, fetched straight from Open-Meteo (free, no key).
const WX_TTL = 3 * 3600 * 1000;
const wxKey = (id) => `travel_os_wx_v1:${id}`;
function wxCache(id) {
  try { return JSON.parse(localStorage.getItem(wxKey(id)) || 'null'); } catch { return null; }
}
function tripWx(t) {
  const c = wxCache(t.id);
  if (!c?.daily) return {};
  return E.weatherByDay(t, c.daily);
}
function tripSea(t) {
  const c = wxCache(t.id);
  return c?.marine ? E.marineByDay(t, c.marine) : {};
}
const wxLoading = new Set();
async function loadWeather(t = trip(), force = false) {
  if (!t || wxLoading.has(t.id) || !navigator.onLine) return;
  const c = wxCache(t.id) || {};
  if (!force && c.fetchedAt && Date.now() - c.fetchedAt < WX_TTL && c.forStart === t.startDate) return;
  wxLoading.add(t.id);
  try {
    let geo = t.geo || c.geo;
    if (!geo && (t.mapArea || t.destination)) {
      const q = String(t.mapArea || t.destination).split(',')[0].trim();
      const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(q)}`);
      const g = (await r.json())?.results?.[0];
      if (g) geo = { lat: g.latitude, lon: g.longitude };
    }
    const url = E.weatherUrl(t, geo, today(t).ymd);
    if (!url) { localStorage.setItem(wxKey(t.id), JSON.stringify({ geo, fetchedAt: Date.now(), forStart: t.startDate, daily: null })); return; }
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    let marine = null;
    const murl = E.marineUrl(t, geo, today(t).ymd);
    if (murl) { try { const mr = await fetch(murl); if (mr.ok) marine = (await mr.json()).hourly || null; } catch { /* inland or offline */ } }
    localStorage.setItem(wxKey(t.id), JSON.stringify({ geo, fetchedAt: Date.now(), forStart: t.startDate, daily: data.daily || null, marine }));
    softRender();
  } catch {
    // Offline or blocked: keep whatever forecast we had.
  } finally {
    wxLoading.delete(t.id);
  }
}

let lastUndo = null;
function offerUndo(msg, undo) {
  lastUndo = undo;
  const el = $('#toast');
  el.innerHTML = `${esc(msg)} <button class="toast-undo" data-act="undo">Undo</button>`;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; lastUndo = null; }, 5000);
}
function applyUndo() {
  if (!lastUndo) return;
  const t = ws.trips[lastUndo.tripId];
  if (!t) return;
  const next = structuredClone(t);
  const ts = Date.now();
  for (const p of lastUndo.places) {
    const s = next.stops[p.id];
    if (!s) continue;
    s.day = p.day;
    s.order = p.order;
    s.updatedAt = ts;
    s.updatedBy = who();
  }
  lastUndo = null;
  $('#toast').hidden = true;
  commitTrip(next);
}

// ------------------------------------------------------------------ boot
async function loadDrafts() {
  try {
    const mod = await import('/data/drafts/index.mjs');
    ui.drafts = Array.isArray(mod.draftTrips) ? mod.draftTrips : [];
    if (prefs.tab === 'more') render();
  } catch {
    ui.drafts = [];
  }
}

if (!ws.trips[prefs.tripId]) prefs.tripId = Object.keys(ws.trips)[0];
render();
startSync();
loadWeather();
document.addEventListener("visibilitychange", () => { if (!document.hidden) loadWeather(); });
document.addEventListener('toggle', (e) => { const k = e.target?.dataset?.remember; if (k) { prefs[k] = e.target.open; savePrefs(); } }, true);
loadDrafts();
