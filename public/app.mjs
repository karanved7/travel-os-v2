import {
  WINDOWS,
  WINDOW_META,
  createWorkspaceDefaults,
  swapTripSlots,
  toggleSlotDone,
  setSlotFeedback,
  updateSlotNotes,
  addCustomSlot,
  upsertBooking,
  mergeWorkspaceState,
  computeTravelDna,
  buildPhoneAiPrompt,
  parseAiImportPayload,
  applyAiPatchToTrip,
  hydrateTripFromCompactSchema,
  exportTripToCsv,
  normalizeSlotWindow,
  maskWorkspaceForPin,
  mergeLockedRemoteState,
  upgradeWorkspaceSchema,
  createDefaultConnectorPermissions,
  createDefaultConnectedFeed,
  toggleCorePackingItem,
  addCorePackingItem,
  deleteCorePackingItem,
  resetCorePackingTicks,
  toggleTripExtraPacking,
  addTripExtraPacking,
  toggleTripTodo,
  addTripTodo,
  deleteTripTodo,
  updateSlotInline,
  getSmartSuggestionsForSlot,
  applySmartSuggestion,
  parseBookingConfirmationText,
  exportTripToIcs,
  isExtraPacked
} from '/lib/engine.mjs';
import { createKrabi2026Trip } from '/data/krabi-2026.mjs';
import { createBaku2027Trip } from '/data/baku-2027.mjs';
import { createAntalya2027Trip } from '/data/antalya-2027.mjs';

function getSeedTrips() {
  return [createKrabi2026Trip(), createBaku2027Trip(), createAntalya2027Trip()];
}

const STORAGE_KEY = 'travel_os_workspace_v2';
const PREFS_KEY = 'travel_os_prefs_v2';

const DEFAULT_PREFS = {
  actor: 'Karan',
  theme: 'light',
  pin: '',
  activeTab: 'board',
  boardMode: 'matrix',
  phaseFilter: 'ALL',
  poolPrioFilter: 'ALL',
  showRoutes: true,
  hideDone: false,
  simDay: 'live',
  aiPreset: 'rain_heat',
  aiDayNum: 1,
  aiNewDest: 'Bali, Indonesia',
  aiNewDays: 7,
  chefMode: 'jay',
  rates: { thbPerAed: 9.35, inrPer100Thb: 248 }
};

let prefs = loadPrefs();
let workspace = loadWorkspace();
let uiState = {
  locked: !prefs.pin,
  syncStatus: navigator.onLine ? 'syncing' : 'offline',
  pendingSync: false,
  swapSource: null, // { type: 'day', day, window, slotId } | { type: 'pool', slotId }
  moveVegWithSwap: true,
  collapsedDays: new Set(),
  pendingAiPreview: null,
  lastCompiledPrompt: ''
};

// ---------------- Storage & Initialization ----------------
function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return structuredClone(DEFAULT_PREFS);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_PREFS),
      ...parsed,
      rates: { ...DEFAULT_PREFS.rates, ...(parsed.rates || {}) }
    };
  } catch {
    return structuredClone(DEFAULT_PREFS);
  }
}

function savePrefs() {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {}
}

function loadWorkspace() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.trips && Object.keys(parsed.trips).length) {
        return upgradeWorkspaceSchema(parsed, getSeedTrips());
      }
    }
  } catch {}
  return upgradeWorkspaceSchema(createWorkspaceDefaults(getSeedTrips(), '1224'), getSeedTrips());
}

function saveWorkspaceLocal() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
  } catch {}
}

function getRawActiveTrip() {
  return workspace.trips[workspace.activeTripId] || Object.values(workspace.trips)[0];
}

function getActiveTrip() {
  const rawTrip = getRawActiveTrip();
  if (uiState.locked) {
    const masked = maskWorkspaceForPin({ passcode: workspace.passcode || '1224', trips: { [rawTrip.id]: rawTrip } }, '');
    return masked.workspace.trips[rawTrip.id];
  }
  return rawTrip;
}

// ---------------- Helpers ----------------
function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function mapsUrl(query = '') {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function prioClass(priority = '') {
  if (priority.includes('MUST')) return 'prio-must';
  if (priority.includes('HIGH')) return 'prio-high';
  if (priority.includes('NICE')) return 'prio-nice';
  return 'prio-opt';
}

function showToast(msg) {
  const area = document.getElementById('toast-area');
  if (!area) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  area.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 2600);
}

async function copyText(text, label = 'Copied!') {
  try {
    await navigator.clipboard.writeText(text);
    showToast(label);
    return true;
  } catch {
    // Fallback textarea copy
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(label);
      return true;
    } catch {
      showToast('Copy failed — long press text to copy.');
      return false;
    } finally {
      ta.remove();
    }
  }
}

// ---------------- Cloud Sync Engine (Workers KV + Offline Queue) ----------------
let syncTimer = null;
let pollTimer = null;

function updateSyncPill() {
  const dot = document.getElementById('sync-dot');
  const lbl = document.getElementById('sync-label');
  if (!dot || !lbl) return;

  dot.classList.remove('is-offline', 'is-syncing');
  if (uiState.syncStatus === 'offline') {
    dot.classList.add('is-offline');
    lbl.textContent = uiState.pendingSync ? 'Offline · Q' : 'Offline';
  } else if (uiState.syncStatus === 'syncing') {
    dot.classList.add('is-syncing');
    lbl.textContent = 'Syncing…';
  } else if (uiState.locked) {
    lbl.textContent = `🔒 r${workspace.revision || 1}`;
  } else {
    lbl.textContent = `Live r${workspace.revision || 1}`;
  }
}

async function pullRemoteWorkspace() {
  let data = null;
  try {
    const headers = {};
    let url = '/api/sync';
    if (prefs.pin) {
      headers['x-travel-pin'] = prefs.pin;
      url = `/api/sync?pin=${encodeURIComponent(prefs.pin)}`;
    }
    const res = await fetch(url, { headers, cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
  } catch (err) {
    console.warn('[TravelOS] pullRemoteWorkspace failed:', err?.message || err);
    uiState.syncStatus = 'offline';
    updateSyncPill();
    return;
  }

  if (data?.ok && data.workspace) {
    uiState.locked = Boolean(data.locked);
    const localRev = workspace.revision || 1;
    const hadPending = uiState.pendingSync;
    if (data.locked) {
      workspace = mergeLockedRemoteState(workspace, data.workspace);
    } else {
      workspace = mergeWorkspaceState(data.workspace, hadPending ? workspace : null);
    }
    workspace = upgradeWorkspaceSchema(workspace, getSeedTrips());
    workspace.revision = data.revision || localRev;
    saveWorkspaceLocal();
    uiState.syncStatus = 'live';
    updateSyncPill();
    renderAll();
    if (hadPending && !uiState.locked) {
      pushWorkspaceNow();
    }
  }
}

async function pushWorkspaceNow(explicitPayload = null) {
  saveWorkspaceLocal();
  if (!prefs.pin) {
    uiState.pendingSync = true;
    uiState.syncStatus = uiState.locked ? 'live' : 'offline';
    updateSyncPill();
    return;
  }
  uiState.syncStatus = 'syncing';
  updateSyncPill();

  let res;
  let data;
  try {
    const payload = { ...(explicitPayload || { workspace }), pin: prefs.pin };
    res = await fetch(`/api/sync?pin=${encodeURIComponent(prefs.pin)}`, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'content-type': 'application/json',
        'x-travel-pin': prefs.pin
      },
      body: JSON.stringify(payload)
    });
    if (res.status === 401) {
      uiState.locked = true;
      uiState.syncStatus = 'live';
      updateSyncPill();
      showToast('Enter Trip PIN (default 1224) in Bookings to sync edits to both phones.');
      return;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
  } catch (err) {
    console.warn('[TravelOS] pushWorkspaceNow failed:', err?.message || err);
    uiState.pendingSync = true;
    uiState.syncStatus = 'offline';
    updateSyncPill();
    return;
  }

  if (data?.ok && data.workspace) {
    const activeId = workspace.activeTripId;
    workspace = data.workspace;
    if (workspace.trips[activeId]) workspace.activeTripId = activeId;
    uiState.locked = false;
    uiState.pendingSync = false;
    uiState.syncStatus = 'live';
    saveWorkspaceLocal();
    updateSyncPill();
    renderAll();
  }
}

function schedulePush() {
  saveWorkspaceLocal();
  uiState.pendingSync = true;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    pushWorkspaceNow();
  }, 240);
}

function startLivePolling() {
  clearInterval(pollTimer);
  pollTimer = setInterval(async () => {
    if (document.hidden) return;
    if (uiState.pendingSync && prefs.pin) {
      await pushWorkspaceNow();
      return;
    }
    try {
      const headers = prefs.pin ? { 'x-travel-pin': prefs.pin } : {};
      const pinQs = prefs.pin ? `&pin=${encodeURIComponent(prefs.pin)}` : '';
      const res = await fetch(`/api/events?sinceRev=${workspace.revision || 0}${pinQs}`, { headers, cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data.ok && data.changed && data.workspace) {
        const curActive = workspace.activeTripId;
        uiState.locked = Boolean(data.locked);
        if (data.locked) {
          workspace = mergeLockedRemoteState(workspace, data.workspace);
        } else {
          workspace = mergeWorkspaceState(data.workspace, null);
        }
        workspace.revision = data.revision;
        if (workspace.trips[curActive]) workspace.activeTripId = curActive;
        saveWorkspaceLocal();
        uiState.syncStatus = 'live';
        updateSyncPill();
        renderAll();
      } else if (data.ok) {
        uiState.syncStatus = 'live';
        updateSyncPill();
      }
    } catch (err) {
      console.warn('[TravelOS] poll failed:', err?.message || err);
      uiState.syncStatus = 'offline';
      updateSyncPill();
    }
  }, 2000);
}

function mutateActiveTrip(updater) {
  const trip = getRawActiveTrip();
  const nextTrip = updater(trip);
  workspace.trips[nextTrip.id] = nextTrip;
  renderAll();
  schedulePush();
  if (uiState.locked && !uiState.remindedPin) {
    uiState.remindedPin = true;
    showToast('Saved locally! Enter Trip PIN (1224) in Bookings to sync with Radhika.');
  }
}

// ---------------- Destination Clock & Now / Next Strip ----------------
function getDestinationTimeParts(trip) {
  const now = new Date();
  let formattedTime = now.toTimeString().slice(0, 5);
  let ymd = now.toISOString().slice(0, 10);
  let tzShort = trip.timezone === 'Asia/Bangkok' ? 'ICT UTC+7' : trip.timezone || 'LOCAL';
  try {
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: trip.timezone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
    const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
    formattedTime = `${parts.hour}:${parts.minute}`;
    ymd = `${parts.year}-${parts.month}-${parts.day}`;
  } catch {}
  return { formattedTime, ymd, tzShort };
}

function renderNowStrip() {
  const trip = getActiveTrip();
  const { formattedTime, ymd, tzShort } = getDestinationTimeParts(trip);
  document.getElementById('now-clock').textContent = formattedTime;
  document.getElementById('now-tz-label').textContent = tzShort;

  const dayNums = Object.keys(trip.daySchedule || {}).map(Number).sort((a, b) => a - b);
  const simSelect = document.getElementById('select-sim-day');
  if (simSelect) {
    const prevVal = String(prefs.simDay);
    simSelect.innerHTML = `<option value="live">Live Date</option>` +
      dayNums.map((d) => `<option value="${d}">Sim Day ${d}</option>`).join('');
    simSelect.value = dayNums.includes(Number(prevVal)) ? prevVal : 'live';
  }

  let activeDayNum = null;
  if (prefs.simDay !== 'live' && trip.daySchedule?.[Number(prefs.simDay)]) {
    activeDayNum = Number(prefs.simDay);
  } else if (trip.startDate && trip.endDate && ymd >= trip.startDate && ymd <= trip.endDate) {
    const startMs = Date.parse(`${trip.startDate}T00:00:00Z`);
    const curMs = Date.parse(`${ymd}T00:00:00Z`);
    activeDayNum = Math.floor((curMs - startMs) / 86400000) + 1;
  }

  const headlineEl = document.getElementById('now-headline');
  const subEl = document.getElementById('now-subline');

  if (activeDayNum && trip.daySchedule?.[activeDayNum]) {
    const hour = Number(formattedTime.split(':')[0] || 9);
    const win = hour < 12 ? 'AM' : hour < 16 ? 'MID' : 'PM';
    const slot = trip.slotsById?.[trip.daySchedule[activeDayNum][win]];
    const meta = trip.daysMeta?.[activeDayNum];
    headlineEl.textContent = `${prefs.simDay !== 'live' ? '[Simulated] ' : ''}Day ${activeDayNum} · ${WINDOW_META[win].short}: ${slot ? slot.title : ''}`;
    subEl.textContent = slot
      ? `🥗 ${slot.vegSpot}${slot.cashAlert ? ` · 💵 ${slot.cashAlert}` : ''} · 🏨 ${meta?.hotelSummary || ''}`
      : '';
  } else if (trip.startDate && ymd < trip.startDate) {
    const diffDays = Math.ceil((Date.parse(`${trip.startDate}T00:00:00Z`) - Date.parse(`${ymd}T00:00:00Z`)) / 86400000);
    const actionCount = (trip.bookings || []).filter((b) => b.status === 'Action Needed').length;
    headlineEl.textContent = `${diffDays} day${diffDays === 1 ? '' : 's'} to ${trip.flag || ''} takeoff (${trip.startDate})`;
    subEl.textContent = actionCount
      ? `⚠️ ${actionCount} stays still marked Action Needed in Bookings · Preview any Day via the dropdown →`
      : `All stays confirmed! Preview any trip day via the dropdown →`;
  } else {
    const dna = computeTravelDna(workspace.trips, trip.id);
    headlineEl.textContent = `${trip.name} — ${dna.totalDone}/${dna.totalScheduled} completed (${dna.completionPct}%)`;
    subEl.textContent = `Check Travel OS tab to evolve your Travel DNA rules for the next trip.`;
  }
}

// ---------------- Rendering Views ----------------
function renderTopBar() {
  const trip = getActiveTrip();
  document.getElementById('trip-flag').textContent = trip.flag || '🌍';
  document.getElementById('trip-title').textContent = trip.name;

  const actorPill = document.getElementById('btn-actor-toggle');
  actorPill.dataset.actor = prefs.actor;
  document.getElementById('actor-avatar').textContent = prefs.actor.slice(0, 1).toUpperCase();
  document.getElementById('actor-name').textContent = prefs.actor;

  document.documentElement.setAttribute('data-theme', prefs.theme);
  document.getElementById('btn-theme-toggle').textContent = prefs.theme === 'dark' ? '☀️' : '🌙';

  const actionCount = (trip.bookings || []).filter((b) => b.status === 'Action Needed').length;
  for (const id of ['nav-bk-badge', 'bt-bk-badge']) {
    const el = document.getElementById(id);
    if (!el) continue;
    if (actionCount > 0) {
      el.textContent = String(actionCount);
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  }

  const openTasks = (trip.todos || []).filter((t) => !t.done).length;
  for (const id of ['nav-pk-badge', 'bt-pk-badge']) {
    const el = document.getElementById(id);
    if (!el) continue;
    if (openTasks > 0) {
      el.textContent = String(openTasks);
      el.title = `${openTasks} open action task${openTasks === 1 ? '' : 's'}`;
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  }
  updateSyncPill();
}

function renderSwapBanner() {
  const banner = document.getElementById('swap-banner');
  const chk = document.getElementById('chk-move-veg');
  chk.checked = uiState.moveVegWithSwap;

  if (!uiState.swapSource) {
    banner.classList.add('hidden');
    return;
  }
  const trip = getActiveTrip();
  const srcSlot = trip.slotsById?.[uiState.swapSource.slotId];
  const loc = uiState.swapSource.type === 'day'
    ? `Day ${uiState.swapSource.day} ${WINDOW_META[uiState.swapSource.window].short}`
    : 'Swap Pool';
  document.getElementById('swap-source-label').textContent =
    `Selected [${loc}]: "${srcSlot?.title || ''}" — tap ⇄ on any other slot or Pool card to trade`;
  banner.classList.remove('hidden');
}

function getFilteredDays(trip) {
  const dayNums = Object.keys(trip.daySchedule || {}).map(Number).sort((a, b) => a - b);
  return dayNums.filter((d) => {
    const meta = trip.daysMeta?.[d] || {};
    if (prefs.phaseFilter === 'TOGETHER' && trip.soloFromDay && d >= trip.soloFromDay) return false;
    if (prefs.phaseFilter === 'SOLO' && trip.soloFromDay && d < trip.soloFromDay) return false;
    if (prefs.phaseFilter.startsWith('PHASE:')) {
      const targetPhase = prefs.phaseFilter.slice(6);
      if (meta.phase !== targetPhase) return false;
    }
    if (prefs.hideDone) {
      const allDone = WINDOWS.every((w) => trip.slotsById?.[trip.daySchedule[d][w]]?.done);
      if (allDone) return false;
    }
    return true;
  });
}

function renderBoardView() {
  const trip = getActiveTrip();
  const dayNums = Object.keys(trip.daySchedule || {}).map(Number).sort((a, b) => a - b);
  let totalSlots = 0, doneSlots = 0, mustTotal = 0, mustDone = 0;
  for (const d of dayNums) {
    for (const w of WINDOWS) {
      const s = trip.slotsById?.[trip.daySchedule[d][w]];
      if (!s) continue;
      totalSlots++;
      if (s.done) doneSlots++;
      if (s.priority === '1·MUST') {
        mustTotal++;
        if (s.done) mustDone++;
      }
    }
  }
  const pct = totalSlots ? Math.round((doneSlots / totalSlots) * 100) : 0;
  const actionBooks = (trip.bookings || []).filter((b) => b.status === 'Action Needed').length;

  document.getElementById('kpi-strip').innerHTML = `
    <div class="kpi-tile"><div class="kpi-val">${doneSlots}/${totalSlots} (${pct}%)</div><div class="kpi-lbl">Slots Done</div></div>
    <div class="kpi-tile"><div class="kpi-val">${mustDone}/${mustTotal}</div><div class="kpi-lbl">1·MUST Hit Rate</div></div>
    <div class="kpi-tile"><div class="kpi-val">${(trip.poolIds || []).length}</div><div class="kpi-lbl">Swap Pool Ready</div></div>
    <div class="kpi-tile"><div class="kpi-val">${actionBooks > 0 ? `⚠️ ${actionBooks}` : '✅ All Set'}</div><div class="kpi-lbl">Open Bookings</div></div>
  `;

  // Phase & Traveler Chips
  const phases = Array.from(new Set(dayNums.map((d) => trip.daysMeta?.[d]?.phase).filter(Boolean)));
  const chips = [
    { id: 'ALL', label: `All ${dayNums.length}d` },
    ...phases.map((p) => ({ id: `PHASE:${p}`, label: p.replace(/^Phase \d+\s*·\s*/, '') })),
    ...(trip.soloFromDay ? [
      { id: 'TOGETHER', label: `👫 Together (D1–${trip.soloFromDay - 1})` },
      { id: 'SOLO', label: `🎒 Karan Solo (D${trip.soloFromDay}–${dayNums[dayNums.length - 1]})` }
    ] : [])
  ];
  document.getElementById('phase-chips').innerHTML = chips
    .map((c) => `<button class="chip ${prefs.phaseFilter === c.id ? 'is-active' : ''}" data-phase="${esc(c.id)}" type="button">${esc(c.label)}</button>`)
    .join('');

  document.getElementById('btn-mode-matrix').classList.toggle('is-active', prefs.boardMode === 'matrix');
  document.getElementById('btn-mode-cards').classList.toggle('is-active', prefs.boardMode === 'cards');
  const routeBtn = document.getElementById('btn-toggle-routes');
  routeBtn.classList.toggle('is-on', prefs.showRoutes);
  routeBtn.textContent = `🧭 Routes: ${prefs.showRoutes ? 'ON' : 'OFF'}`;
  const hideBtn = document.getElementById('btn-toggle-hide-done');
  hideBtn.classList.toggle('is-on', prefs.hideDone);

  const visibleDays = getFilteredDays(trip);
  const boardContainer = document.getElementById('board-container');

  if (!visibleDays.length) {
    boardContainer.innerHTML = `<div class="panel-card">No days match current filter. Tap <strong>All</strong> or turn off <strong>Hide Done</strong>.</div>`;
  } else if (prefs.boardMode === 'matrix') {
    boardContainer.innerHTML = `<div class="matrix-list">${visibleDays.map((d) => renderMatrixDayRow(trip, d)).join('')}</div>`;
  } else {
    boardContainer.innerHTML = `<div class="days-stack">${visibleDays.map((d) => renderDayCard(trip, d, true)).join('')}</div>`;
  }

  // Render Pool
  const poolSlots = (trip.poolIds || [])
    .map((id) => trip.slotsById?.[id])
    .filter(Boolean)
    .filter((s) => prefs.poolPrioFilter === 'ALL' || s.priority === prefs.poolPrioFilter);

  document.getElementById('pool-count-pill').textContent = String((trip.poolIds || []).length);
  document.querySelectorAll('#pool-priority-chips .chip').forEach((el) => {
    el.classList.toggle('is-active', el.dataset.prio === prefs.poolPrioFilter);
  });

  document.getElementById('pool-container').innerHTML = poolSlots.map((s) => {
    const isSrc = uiState.swapSource?.slotId === s.id;
    return `
      <article class="pool-card ${isSrc ? 'is-swap-src' : ''}" data-slot-id="${esc(s.id)}">
        <div>
          <div class="slot-meta-row">
            <div class="slot-badges">
              <span class="prio-dot ${prioClass(s.priority)}">${esc(s.priority)}</span>
              <span class="win-pill">${esc(WINDOW_META[normalizeSlotWindow(s.recommendedWindow)].short)}</span>
            </div>
            ${s.cashAlert ? `<span class="cash-pill">💵 ${esc(s.cashAlert)}</span>` : ''}
          </div>
          <h3 class="slot-title" style="margin-top:6px;">
            <button class="cell-title-btn" style="-webkit-line-clamp:3; font-size:13.5px;" data-action="inspect-slot" data-slot-id="${esc(s.id)}" type="button">${esc(s.title)}</button>
          </h3>
          <div class="slot-zone-line" style="margin-top:4px;">📍 ${esc(s.zone)}</div>
          ${s.notes ? `<p style="margin:6px 0 0; font-size:12px; color:var(--text-muted);">${esc(s.notes)}</p>` : ''}
        </div>
        <div>
          <div class="veg-pair-box" style="margin-bottom:8px;">
            <div class="veg-pair-txt"><span class="veg-pair-spot">🥗 ${esc(s.vegSpot)}</span>${s.vegDishes ? ` — ${esc(s.vegDishes)}` : ''}</div>
          </div>
          <div class="slot-cta-group">
            <button class="btn btn-sm ${uiState.swapSource && !isSrc ? 'btn-accent' : 'btn-soft'}" data-action="swap-pool" data-slot-id="${esc(s.id)}" type="button">
              ${isSrc ? 'Selected ✓' : uiState.swapSource ? '⇄ Swap Here' : '⇄ Swap Into Trip'}
            </button>
            <button class="slot-ai-btn" data-action="smart-suggest" data-slot-id="${esc(s.id)}" type="button" title="AI swap ideas &amp; quick edit">✨</button>
            <a class="btn btn-sm btn-ghost" href="${mapsUrl(s.mapsQuery)}" target="_blank" rel="noopener">📍 Map</a>
            ${s.sourceUrl ? `<a class="btn btn-sm btn-ghost" href="${esc(s.sourceUrl)}" target="_blank" rel="noopener">🔗 Guide</a>` : ''}
          </div>
        </div>
      </article>
    `;
  }).join('');
}

function renderMatrixDayRow(trip, dayNum) {
  const meta = trip.daysMeta?.[dayNum] || {};
  const isUnbooked = /action needed/i.test(meta.hotelSummary || '');
  const cellsHtml = WINDOWS.map((w) => {
    const sid = trip.daySchedule[dayNum][w];
    const s = trip.slotsById?.[sid];
    if (!s) return `<div class="matrix-cell">—</div>`;
    const isSrc = uiState.swapSource?.slotId === s.id;
    const isTgt = Boolean(uiState.swapSource) && !isSrc;
    return `
      <div class="matrix-cell ${w === 'MID' ? 'is-mid' : ''} ${s.done ? 'is-done' : ''} ${isSrc ? 'is-swap-src' : ''} ${isTgt ? 'is-swap-target' : ''}" data-day="${dayNum}" data-win="${w}" data-slot-id="${esc(s.id)}">
        <div>
          <div class="cell-top">
            <span class="cell-win">${WINDOW_META[w].icon} ${w}</span>
            <span class="prio-dot ${prioClass(s.priority)}">${esc(s.priority.replace('·', ''))}</span>
          </div>
          <button class="cell-title-btn" data-action="inspect-slot" data-slot-id="${esc(s.id)}" data-day="${dayNum}" data-win="${w}" type="button" title="${esc(s.title)}">${esc(s.title)}</button>
        </div>
        <div>
          <div class="cell-veg" title="${esc(s.vegSpot)}">🥗 ${esc(s.vegSpot)}</div>
          <div class="cell-actions">
            <button class="mini-btn ${s.done ? 'is-checked' : ''}" data-action="toggle-done" data-slot-id="${esc(s.id)}" type="button" aria-label="Toggle done">${s.done ? '✓' : '○'}</button>
            <button class="mini-btn is-swap" data-action="swap-day" data-day="${dayNum}" data-win="${w}" data-slot-id="${esc(s.id)}" type="button" title="Swap this slot">${isTgt ? 'Place' : '⇄'}</button>
            <button class="slot-ai-btn" data-action="smart-suggest" data-slot-id="${esc(s.id)}" data-day="${dayNum}" data-win="${w}" type="button" title="AI swap ideas &amp; quick edit" aria-label="AI suggestions">✨</button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  return `
    <article class="matrix-day" id="matrix-day-${dayNum}">
      <div class="matrix-day-head">
        <div class="matrix-day-title">
          <span class="day-num-badge">D${dayNum}</span>
          <span>${esc(meta.dateLabel || '')}</span>
          ${meta.soloMode ? '<span class="prio-dot prio-nice">Solo</span>' : ''}
        </div>
        <div class="matrix-day-meta" style="${isUnbooked ? 'color:var(--warning);font-weight:800;' : ''}">
          ${isUnbooked ? '⚠️ ' : '🏨 '}${esc((meta.hotelSummary || '').split('(')[0].trim())}
        </div>
      </div>
      ${prefs.showRoutes && meta.routeLoop ? `<div class="matrix-route">🧭 ${esc(meta.routeLoop)}</div>` : ''}
      <div class="matrix-cols">${cellsHtml}</div>
    </article>
  `;
}

function renderDayCard(trip, dayNum, compactBoardMode = false) {
  const meta = trip.daysMeta?.[dayNum] || {};
  const isCollapsed = !compactBoardMode && uiState.collapsedDays.has(dayNum);
  const isUnbooked = /action needed/i.test(meta.hotelSummary || '');
  const doneCount = WINDOWS.filter((w) => trip.slotsById?.[trip.daySchedule[dayNum][w]]?.done).length;

  const slotsHtml = isCollapsed ? '' : `
    <div class="day-slots-list">
      ${WINDOWS.map((w) => {
        const sid = trip.daySchedule[dayNum][w];
        const s = trip.slotsById?.[sid];
        if (!s) return '';
        const isSrc = uiState.swapSource?.slotId === s.id;
        return `
          <div class="slot-row ${w === 'MID' ? 'is-mid' : ''} ${s.done ? 'is-done' : ''} ${isSrc ? 'is-swap-src' : ''}">
            <div class="slot-meta-row">
              <div class="slot-badges">
                <span class="win-pill">${esc(WINDOW_META[w].label)}</span>
                <span class="mono" style="font-size:11.5px; color:var(--text-muted);">${esc(s.timeRange)}</span>
                <span class="prio-dot ${prioClass(s.priority)}">${esc(s.priority)}</span>
                ${s.cashAlert ? `<span class="cash-pill">💵 ${esc(s.cashAlert)}</span>` : ''}
              </div>
              <div class="slot-cta-group">
                <button class="mini-btn ${s.done ? 'is-checked' : ''}" data-action="toggle-done" data-slot-id="${esc(s.id)}" type="button">
                  ${s.done ? `✓ ${esc(s.doneBy || 'Done')}` : '○ Mark Done'}
                </button>
                <button class="mini-btn is-swap" data-action="swap-day" data-day="${dayNum}" data-win="${w}" data-slot-id="${esc(s.id)}" type="button">
                  ${uiState.swapSource && !isSrc ? '⇄ Swap Here' : '⇄ Swap'}
                </button>
                <button class="slot-ai-btn" data-action="smart-suggest" data-slot-id="${esc(s.id)}" data-day="${dayNum}" data-win="${w}" type="button" title="AI swap ideas &amp; quick edit">✨ AI / Edit</button>
              </div>
            </div>

            <h3 class="slot-title">${esc(s.title)}</h3>
            <div class="slot-zone-line">
              <span>📍 ${esc(s.zone)}</span>
              ${s.sourceUrl ? `<a href="${esc(s.sourceUrl)}" target="_blank" rel="noopener">🔗 ${esc(s.sourceLabel || 'Guide')} ↗</a>` : ''}
              <a href="${mapsUrl(s.mapsQuery)}" target="_blank" rel="noopener">🗺️ Google Maps ↗</a>
            </div>

            <div class="veg-pair-box">
              <div class="veg-pair-txt">
                <span class="veg-pair-spot">🥗 ${esc(s.vegSpot)}</span>${s.vegDishes ? ` — ${esc(s.vegDishes)}` : ''}
              </div>
              <a class="btn btn-sm btn-ghost" href="${mapsUrl(s.vegMapsQuery)}" target="_blank" rel="noopener">📍 Veg Map</a>
            </div>

            <div class="slot-footer">
              <div class="vibe-chips" aria-label="Quick feedback tags">
                ${[
                  { id: 'loved', label: '🔥 Loved' },
                  { id: 'too_hot', label: '🥵 Too Hot' },
                  { id: 'tiring', label: '😴 Tiring' },
                  { id: 'great_veg', label: '🥗 Great Veg' }
                ].map((fb) => `
                  <button class="vibe-btn ${s.feedback === fb.id ? 'is-active' : ''}" data-action="set-feedback" data-slot-id="${esc(s.id)}" data-fb="${fb.id}" type="button">${fb.label}</button>
                `).join('')}
              </div>
              <button class="btn btn-sm btn-ghost" data-action="inspect-slot" data-slot-id="${esc(s.id)}" data-day="${dayNum}" data-win="${w}" type="button">📝 Notes &amp; Details</button>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;

  return `
    <article class="day-card" id="day-card-${dayNum}">
      <div class="day-card-head">
        <div class="day-head-left">
          <span class="day-num-badge">Day ${dayNum}</span>
          <div>
            <div class="day-title-txt">${esc(meta.dateLabel || '')} · ${doneCount}/3 Done</div>
            <div class="day-hotel-txt ${isUnbooked ? 'is-warn' : ''}">${isUnbooked ? '⚠️ ' : '🏨 '}${esc(meta.hotelSummary || '')}</div>
          </div>
        </div>
        <div class="slot-cta-group">
          <button class="btn btn-sm btn-soft" data-action="ai-day" data-day="${dayNum}" type="button">✨ Phone AI</button>
          ${compactBoardMode ? '' : `<button class="btn btn-sm btn-ghost" data-action="toggle-collapse-day" data-day="${dayNum}" type="button">${isCollapsed ? 'Expand ▾' : 'Collapse ▴'}</button>`}
        </div>
      </div>
      ${prefs.showRoutes && meta.routeLoop ? `<div class="matrix-route">🧭 <strong>Loop:</strong> ${esc(meta.routeLoop)}</div>` : ''}
      ${slotsHtml}
    </article>
  `;
}

function renderDaysView() {
  const trip = getActiveTrip();
  const dayNums = Object.keys(trip.daySchedule || {}).map(Number).sort((a, b) => a - b);

  document.getElementById('day-jump-strip').innerHTML = dayNums.map((d) => {
    const done = WINDOWS.filter((w) => trip.slotsById?.[trip.daySchedule[d][w]]?.done).length;
    const isWarn = /action needed/i.test(trip.daysMeta?.[d]?.hotelSummary || '');
    return `<button class="jump-pill ${done === 3 ? 'is-complete' : ''} ${isWarn ? 'is-warn' : ''}" data-action="jump-day" data-day="${d}" type="button">D${d}${isWarn ? ' ⚠️' : done === 3 ? ' ✓' : ''}</button>`;
  }).join('');

  document.getElementById('days-container').innerHTML = dayNums.map((d) => renderDayCard(trip, d, false)).join('');
}

function renderBookingsView() {
  const trip = getActiveTrip();
  const pinBanner = document.getElementById('pin-banner');

  if (uiState.locked) {
    pinBanner.innerHTML = `
      <div>
        <strong>🔒 Sensitive PNRs, Hostel PINs &amp; Host Numbers Protected</strong>
        <div style="font-size:12px; color:var(--text-muted); margin-top:2px;">Enter your 4-digit Trip PIN once per phone (default: <span class="mono">1224</span>) to reveal codes and enable multi-phone KV write sync.</div>
      </div>
      <form id="form-unlock-pin" class="pin-form">
        <input id="input-trip-pin" class="input-sm mono" type="password" inputmode="numeric" maxlength="12" placeholder="PIN (1224)" value="${esc(prefs.pin)}" style="width:118px;" />
        <button class="btn btn-sm btn-primary" type="submit">Unlock</button>
      </form>
    `;
  } else {
    pinBanner.innerHTML = `
      <div>
        <strong>🔓 Bookings Unlocked &amp; Sync Armed</strong>
        <div style="font-size:12px; color:var(--text-muted); margin-top:2px;">Tap any PNR or hostel PIN to copy. Changes sync across Karan &amp; Radhika's phones via Workers KV.</div>
      </div>
      <button id="btn-lock-pin" class="btn btn-sm btn-ghost" type="button">🔒 Lock Screen</button>
    `;
  }

  const actionBookings = (trip.bookings || []).filter((b) => b.status === 'Action Needed');
  const otherBookings = (trip.bookings || []).filter((b) => b.status !== 'Action Needed');

  const icsBar = `
    <div class="slot-cta-group" style="margin:0 0 12px; justify-content:flex-end;">
      <button class="btn btn-sm btn-soft" data-action="export-ics" type="button" title="Download itinerary + bookings as a calendar file">📅 Export .ics</button>
    </div>
  `;

  document.getElementById('bookings-action-section').innerHTML = icsBar + (actionBookings.length
    ? `<h2 class="section-title" style="margin-bottom:8px;">⚠️ Action Needed (${actionBookings.length})</h2>
       <div class="booking-grid">${actionBookings.map((b) => renderBookingCard(b)).join('')}</div>`
    : `<div class="panel-card" style="margin-bottom:14px; background:var(--bg-sage-soft);">✅ All stays &amp; flights confirmed!</div>`);

  document.getElementById('bookings-confirmed-section').innerHTML = `
    <h2 class="section-title" style="margin-bottom:8px;">Confirmed &amp; Reference Records (${otherBookings.length})</h2>
    <div class="booking-grid">${otherBookings.map((b) => renderBookingCard(b)).join('')}</div>
  `;
}

function renderBookingCard(b) {
  const isAction = b.status === 'Action Needed';
  const isCancelled = /cancelled/i.test(b.status || '');
  return `
    <article class="booking-card ${isAction ? 'is-action' : ''} ${isCancelled ? 'is-cancelled' : ''}">
      <div class="slot-meta-row">
        <span class="prio-dot ${isAction ? 'prio-must' : isCancelled ? 'prio-opt' : 'prio-high'}">${esc(b.status)}</span>
        <span class="mono" style="font-size:12px; font-weight:700;">${esc(b.amount || '')}</span>
      </div>
      <div>
        <h3 class="slot-title">${esc(b.service)}</h3>
        <div style="font-size:12px; color:var(--text-muted); margin-top:2px;">📅 ${esc(b.dates)}</div>
      </div>
      <div class="code-box">
        <span style="overflow:hidden; text-overflow:ellipsis;">${esc(b.code)}</span>
        <button class="mini-btn" data-action="copy-text" data-text="${esc(b.code)}" type="button">📋 Copy</button>
      </div>
      <div style="font-size:12.5px; color:var(--text-muted);">${esc(b.details)}</div>
      <div class="slot-cta-group">
        ${isAction ? `<button class="btn btn-sm btn-primary" data-action="edit-booking" data-id="${esc(b.id)}" type="button">✏️ Log Confirmed Booking</button>` : `<button class="btn btn-sm btn-ghost" data-action="edit-booking" data-id="${esc(b.id)}" type="button">✏️ Edit</button>`}
        ${isAction ? `<button class="btn btn-sm btn-soft" data-action="ai-preset" data-preset="unbooked_stays" type="button">✨ Ask Phone AI</button>` : ''}
        ${b.linkUrl ? `<a class="btn btn-sm btn-ghost" href="${esc(b.linkUrl)}" target="_blank" rel="noopener">🔗 ${esc(b.linkLabel || 'Open')} ↗</a>` : ''}
      </div>
    </article>
  `;
}

function renderVegAndKitView() {
  const trip = getActiveTrip();
  const chefCards = trip.chefCards && trip.chefCards.length ? trip.chefCards : [
    {
      id: 'jay',
      badge: 'Strict Vegetarian / Vegan',
      headline: trip.dietaryMode || 'Strict Vegetarian / Vegan',
      subHeadline: 'Offline Dietary Card',
      rulesThai: ['No meat, poultry, fish, seafood, or animal stock.'],
      englishSummary: 'Please prepare strictly vegetarian without meat or seafood broths.'
    }
  ];
  const activeChef = chefCards.find((c) => c.id === prefs.chefMode) || chefCards[0];

  // Collect cash/fee slots across scheduled itinerary
  const cashAlerts = [];
  for (const d of Object.keys(trip.daySchedule || {}).map(Number).sort((a, b) => a - b)) {
    for (const w of WINDOWS) {
      const s = trip.slotsById?.[trip.daySchedule[d][w]];
      if (s?.cashAlert) {
        cashAlerts.push({ day: d, win: w, title: s.title, alert: s.cashAlert });
      }
    }
  }

  const fx = getTripRateConfig(trip);
  const localRate = fx.perAed;
  const inrRate = fx.inrPer100;
  const sampleLocal = fx.sampleLocal;
  const localDecimals = localRate < 2 ? 2 : 0;

  document.getElementById('veg-kit-container').innerHTML = `
    <!-- Thai Show-to-Chef Card -->
    <article class="panel-card">
      <div class="section-head" style="margin-bottom:8px;">
        <div>
          <h2 class="section-title">🙏 Show-to-Chef Offline Dietary Card</h2>
          <p class="section-sub">Works 100% offline on longtail islands &amp; street stalls</p>
        </div>
        <div class="slot-cta-group">
          ${chefCards.map((c) => `<button class="btn btn-sm ${activeChef.id === c.id ? 'btn-primary' : 'btn-ghost'}" data-action="chef-mode" data-mode="${esc(c.id)}" type="button">${esc(c.badge)}</button>`).join('')}
          <button class="btn btn-sm btn-accent" data-action="chef-fullscreen" type="button">⛶ Fullscreen</button>
        </div>
      </div>
      <div class="chef-card-box">
        <div class="chef-thai-head">${esc(activeChef.headline)}</div>
        <ul class="chef-thai-list">
          ${(activeChef.rulesThai || []).map((r) => `<li>${esc(r)}</li>`).join('')}
        </ul>
        <div class="chef-eng">${esc(activeChef.englishSummary)}</div>
      </div>
    </article>

    <!-- Offline Currency Converter -->
    <article class="panel-card">
      <div class="section-head" style="margin-bottom:6px;">
        <div>
          <h2 class="section-title">💱 Offline ${esc(fx.currency)} ↔ AED ↔ INR Converter</h2>
          <p class="section-sub">Edit rates anytime offline (default: 1 AED = ${localRate} ${esc(fx.currency)} · 100 ${esc(fx.currency)} = ${inrRate} INR)</p>
        </div>
      </div>
      <div class="chip-scroll" style="margin-bottom:8px;">
        ${fx.presets.map((v) => `<button class="chip" data-action="conv-preset" data-thb="${v}" type="button">${esc(fx.symbol)}${v.toLocaleString('en-US')}</button>`).join('')}
      </div>
      <div class="conv-grid">
        <div class="field-group">
          <label for="conv-thb">${esc(fx.currency)} (${esc(fx.symbol)})</label>
          <input id="conv-thb" class="input-full mono" type="number" step="any" value="${sampleLocal}" />
        </div>
        <div class="field-group">
          <label for="conv-aed">AED (د.إ)</label>
          <input id="conv-aed" class="input-full mono" type="number" step="any" value="${localRate > 0 ? (sampleLocal / localRate).toFixed(1) : '0.0'}" />
        </div>
        <div class="field-group">
          <label for="conv-inr">INR (₹)</label>
          <input id="conv-inr" class="input-full mono" type="number" step="any" value="${Math.round((sampleLocal / 100) * inrRate)}" />
        </div>
      </div>
      <div class="rate-grid">
        <div class="field-group">
          <label for="rate-thb-aed">Rate: 1 AED → ${esc(fx.currency)}</label>
          <input id="rate-thb-aed" class="input-sm mono" type="number" step="${localDecimals ? '0.001' : '0.05'}" value="${localRate}" />
        </div>
        <div class="field-group">
          <label for="rate-inr-thb">Rate: 100 ${esc(fx.currency)} → INR</label>
          <input id="rate-inr-thb" class="input-sm mono" type="number" step="1" value="${inrRate}" />
        </div>
      </div>
    </article>

    <!-- Cash & Park Fee Checklist -->
    <article class="panel-card">
      <h2 class="section-title" style="margin-bottom:6px;">💵 Cash-Only &amp; National Park Fees (${cashAlerts.length})</h2>
      <div style="display:flex; flex-direction:column; gap:6px;">
        ${cashAlerts.map((c) => `
          <div style="display:flex; justify-content:space-between; gap:8px; padding:7px 9px; border-radius:8px; background:var(--bg-amber-soft); font-size:12.5px;">
            <span><strong>Day ${c.day} ${WINDOW_META[c.win].icon}:</strong> ${esc(c.title.split(':')[0])}</span>
            <span class="mono" style="font-weight:700; white-space:nowrap;">${esc(c.alert)}</span>
          </div>
        `).join('')}
      </div>
    </article>

    <!-- Vegetarian Dining Zones -->
    ${(trip.vegZones || []).length ? `
      <article class="panel-card">
        <h2 class="section-title" style="margin-bottom:8px;">📍 Location-Paired Vegetarian Guide</h2>
        <div style="display:flex; flex-direction:column; gap:12px;">
          ${trip.vegZones.map((z) => `
            <div>
              <h3 style="margin:0 0 6px; font-size:14px; color:var(--primary);">${esc(z.zone)}</h3>
              <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(260px, 1fr)); gap:8px;">
                ${z.places.map((p) => `
                  <div class="veg-pair-box" style="margin:0;">
                    <div class="veg-pair-txt">
                      <div class="veg-pair-spot">${esc(p.name)}</div>
                      <div style="margin-top:3px;">${esc(p.dishes)}</div>
                    </div>
                    <a class="btn btn-sm btn-ghost" href="${mapsUrl(p.mapsQuery || p.name)}" target="_blank" rel="noopener">📍 Map</a>
                  </div>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </article>
    ` : ''}

    <!-- 2-Day Ao Nang Scuba Hub -->
    ${(trip.scubaCenters || []).length ? `
      <article class="panel-card">
        <h2 class="section-title" style="margin-bottom:6px;">🤿 2-Day Ao Nang PADI 5★ Scuba Hub</h2>
        <p class="section-sub" style="margin-bottom:10px;">Pool Try-Dive (14 Dec) + 2 Reef Boat Dives (15 Dec)</p>
        <div class="booking-grid" style="margin-bottom:0;">
          ${trip.scubaCenters.map((sc) => `
            <div class="booking-card">
              <div class="slot-meta-row">
                <strong>${esc(sc.name)}</strong>
                <span class="prio-dot prio-high">${esc(sc.price)}</span>
              </div>
              <div style="font-size:12px; color:var(--text-muted);">${esc(sc.address)}</div>
              <div style="font-size:12.5px;">${esc(sc.plan)}</div>
              <div class="slot-cta-group">
                ${sc.phone ? `<a class="btn btn-sm btn-soft" href="tel:${esc(sc.phone.replace(/\s+/g, ''))}">📞 ${esc(sc.phone)}</a>` : ''}
                <a class="btn btn-sm btn-ghost" href="${mapsUrl(sc.name + ' Ao Nang Krabi')}" target="_blank" rel="noopener">📍 Map</a>
                ${sc.url ? `<a class="btn btn-sm btn-ghost" href="${esc(sc.url)}" target="_blank" rel="noopener">🔗 Site ↗</a>` : ''}
              </div>
            </div>
          `).join('')}
        </div>
      </article>
    ` : ''}
  `;
}

function renderOsView() {
  const trip = getActiveTrip();
  const dna = computeTravelDna(workspace.trips, trip.id);
  const dayNums = Object.keys(trip.daySchedule || {}).map(Number).sort((a, b) => a - b);

  const presets = [
    { id: 'rain_heat', title: '🌧️ Rain / Heat Reshuffle', desc: 'Instant indoor & shaded backup plan' },
    { id: 'low_energy', title: '😴 Slept Late / Recovery', desc: 'Gentle start + protect highlights' },
    { id: 'veg_finder', title: '🥗 Nearby Veg / Jay Finder', desc: 'Open strict-veg spots near today' },
    { id: 'unbooked_stays', title: '🏨 Pick Unbooked Stays', desc: 'Lock Phi Phi & Dec 22–24 base' },
    { id: 'new_trip', title: '🚀 Build Future Trip', desc: 'Generate full JSON trip from DNA' },
    { id: 'dna_retro', title: '🧬 Evolve Travel DNA', desc: 'Upgrade rules from trip feedback' }
  ];

  const compiled = buildPhoneAiPrompt(trip, dna, prefs.aiPreset, {
    dayNum: prefs.aiDayNum,
    newDestination: prefs.aiNewDest,
    newDays: prefs.aiNewDays
  });
  uiState.lastCompiledPrompt = compiled;

  const allTrips = Object.values(workspace.trips || {});
  const perms = workspace.connectorPermissions || createDefaultConnectorPermissions(0);
  const feed = workspace.connectedAppsFeed || createDefaultConnectedFeed();
  const enabledCount = ['gmail', 'gcalendar', 'gdrive', 'notion'].filter((k) => perms[k]?.enabled).length;

  const connectorRows = [
    { id: 'gmail', icon: '✉️', name: 'Gmail Reservations & Vouchers', desc: 'Read-only scan for MakeMyTrip, IHG, Wizz Air, Turkish Airlines & Airbnb confirmations.' },
    { id: 'gcalendar', icon: '📅', name: 'Google Calendar Conflict Check', desc: 'Read-only check across trip dates for overlaps, flights & visa appointments.' },
    { id: 'gdrive', icon: '📄', name: 'Google Drive & Sheets Budgets', desc: 'Read-only reference lookup — never overwrites your sheets or docs.' },
    { id: 'notion', icon: '🗂️', name: 'Notion Trip Pages & Checklists', desc: 'Read-only lookup of Notion notes & linked trip databases.' }
  ];

  document.getElementById('os-container').innerHTML = `
    <!-- Connected Apps & Explicit User Permissions -->
    <article class="panel-card">
      <div class="section-head" style="margin-bottom:6px;">
        <div>
          <h2 class="section-title">🔌 Connected Apps &amp; User Permissions (${enabledCount}/4 Active)</h2>
          <p class="section-sub">Grant or revoke read-only access per app. Live scans run only for switches you enable.</p>
        </div>
        <button id="btn-sync-connectors" class="btn btn-sm btn-primary" data-action="sync-connectors-now" type="button" ${uiState.connectorBusy ? 'disabled' : ''}>
          ${uiState.connectorBusy ? '⏳ Scanning…' : '🔄 Sync Live Now'}
        </button>
      </div>

      <div class="perm-grid">
        ${connectorRows.map((c) => {
          const isOn = Boolean(perms[c.id]?.enabled);
          return `
            <div class="perm-row">
              <div class="perm-info">
                <div class="perm-title"><span>${c.icon} ${esc(c.name)}</span><span class="win-pill">${isOn ? '✓ Permitted (Read-Only)' : 'Blocked'}</span></div>
                <div class="perm-desc">${esc(c.desc)}</div>
              </div>
              <label class="perm-toggle" aria-label="Toggle ${esc(c.name)} permission">
                <input type="checkbox" data-action="toggle-connector-perm" data-channel="${c.id}" ${isOn ? 'checked' : ''} />
                <span class="perm-slider"></span>
              </label>
            </div>
          `;
        }).join('')}
      </div>

      ${(feed.conflicts || []).length ? `
        <div class="feed-list">
          ${(feed.conflicts || []).map((cf) => `
            <div class="feed-item is-conflict">
              <strong>⚠️ ${esc(cf.title)}</strong>
              <div style="margin-top:2px; color:var(--text-muted);">${esc(cf.detail)}</div>
            </div>
          `).join('')}
        </div>
      ` : ''}

      <details style="margin-top:10px;">
        <summary style="font-size:12.5px; font-weight:700; cursor:pointer; color:var(--primary);">📥 Verified Connected Discoveries (${(feed.items || []).length}) · Last sync ${esc((feed.lastSyncAt || '').slice(0, 16).replace('T', ' '))}</summary>
        <div class="feed-list">
          ${(feed.items || []).slice(0, 8).map((it) => `
            <div class="feed-item">
              <div style="display:flex; justify-content:space-between; gap:6px;">
                <strong>${esc(it.title)}</strong>
                <span class="win-pill">${esc(it.source)}</span>
              </div>
              <div style="margin-top:2px; color:var(--text-muted);">${esc(it.detail)}</div>
            </div>
          `).join('')}
        </div>
      </details>

      <hr style="border:none; border-top:1px solid var(--border); margin:12px 0;" />

      <form id="form-parse-voucher" style="display:flex; flex-direction:column; gap:8px;">
        <label for="input-parse-voucher" style="font-size:12.5px; font-weight:700;">✉️ Instant Email / Voucher Confirmation Extractor</label>
        <textarea id="input-parse-voucher" class="textarea-full" style="min-height:70px; font-family:var(--font-sans);" placeholder="Paste any MakeMyTrip, IHG, Wizz Air, Turkish Airlines or Airbnb confirmation email text here..."></textarea>
        <div class="inline-form" style="margin-top:0;">
          <select id="select-parse-target-trip" class="input-sm">
            <option value="AUTO">Auto-Detect Destination Trip</option>
            ${allTrips.map((t) => `<option value="${esc(t.id)}" ${t.id === trip.id ? 'selected' : ''}>${esc(t.flag || '')} ${esc(t.name)}</option>`).join('')}
          </select>
          <button class="btn btn-sm btn-accent" type="submit">⚡ Extract &amp; Add to Stays</button>
        </div>
      </form>
    </article>

    <!-- Native Phone AI Bridge -->
    <article class="panel-card">
      <h2 class="section-title">📲 Native Phone AI Bridge (Zero-Bloat Companion)</h2>
      <p class="section-sub">Uses your phone's ChatGPT / Gemini / Claude app directly via Share Sheet or Clipboard — pre-packed with your live itinerary &amp; Travel DNA.</p>

      <div class="preset-grid">
        ${presets.map((p) => `
          <button class="preset-btn ${prefs.aiPreset === p.id ? 'is-active' : ''}" data-action="select-ai-preset" data-preset="${p.id}" type="button">
            <span class="preset-title">${esc(p.title)}</span>
            <span class="preset-desc">${esc(p.desc)}</span>
          </button>
        `).join('')}
      </div>

      <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
        ${prefs.aiPreset === 'new_trip' ? `
          <div class="field-group" style="flex:1 1 180px;">
            <label for="ai-new-dest">Destination</label>
            <input id="ai-new-dest" class="input-full" type="text" value="${esc(prefs.aiNewDest)}" placeholder="e.g. Kyoto & Tokyo, Japan" />
          </div>
          <div class="field-group" style="width:100px;">
            <label for="ai-new-days">Days</label>
            <input id="ai-new-days" class="input-full mono" type="number" min="2" max="30" value="${Number(prefs.aiNewDays || 7)}" />
          </div>
        ` : `
          <div class="field-group" style="min-width:160px;">
            <label for="ai-day-select">Target Day Context</label>
            <select id="ai-day-select" class="input-full">
              ${dayNums.map((d) => `<option value="${d}" ${Number(prefs.aiDayNum) === d ? 'selected' : ''}>Day ${d} — ${esc(trip.daysMeta?.[d]?.dateLabel || '')}</option>`).join('')}
            </select>
          </div>
        `}
      </div>

      <div class="field-group">
        <label for="ai-prompt-preview">Compiled Smart Prompt (Ready to Share or Copy)</label>
        <textarea id="ai-prompt-preview" class="textarea-full" readonly>${esc(compiled)}</textarea>
      </div>

      <div class="ai-actions-row">
        <button id="btn-share-phone-ai" class="btn btn-primary" type="button">📲 Share to Phone AI</button>
        <button id="btn-copy-phone-ai" class="btn btn-soft" type="button">📋 Copy Smart Prompt</button>
        <a class="btn btn-sm btn-ghost" href="https://chatgpt.com/" target="_blank" rel="noopener">ChatGPT ↗</a>
        <a class="btn btn-sm btn-ghost" href="https://gemini.google.com/" target="_blank" rel="noopener">Gemini ↗</a>
        <a class="btn btn-sm btn-ghost" href="https://claude.ai/" target="_blank" rel="noopener">Claude ↗</a>
      </div>

      <hr style="border:none; border-top:1px solid var(--border); margin:14px 0;" />

      <div class="field-group">
        <label for="ai-paste-input">1-Tap Paste Phone AI Reply (Auto-Detects Swaps, Edits, Bookings, or Brand-New Trips)</label>
        <textarea id="ai-paste-input" class="textarea-full" placeholder="Paste your phone AI's response containing a \`\`\`json block here..."></textarea>
      </div>
      <div class="ai-actions-row">
        <button id="btn-preview-ai-import" class="btn btn-accent" type="button">⚡ Preview &amp; Apply AI Reply</button>
      </div>
      ${uiState.pendingAiPreview ? `
        <div style="margin-top:10px; padding:10px; border-radius:10px; background:var(--bg-teal-soft); border:1px solid var(--primary);">
          <strong>Ready to Apply:</strong> ${esc(uiState.pendingAiPreview.summary)}
          <div class="ai-actions-row">
            <button id="btn-confirm-ai-import" class="btn btn-sm btn-primary" type="button">✓ Confirm &amp; Sync</button>
            <button id="btn-discard-ai-import" class="btn btn-sm btn-ghost" type="button">Discard</button>
          </div>
        </div>
      ` : ''}
    </article>

    <!-- Self-Evolving Travel DNA -->
    <article class="panel-card">
      <h2 class="section-title">🧬 Learned Travel DNA (${dna.tripCount} Trip${dna.tripCount === 1 ? '' : 's'})</h2>
      <div class="kpi-strip" style="margin:10px 0;">
        <div class="kpi-tile"><div class="kpi-val">${dna.windowRates.AM}%</div><div class="kpi-lbl">☀️ AM Hit Rate</div></div>
        <div class="kpi-tile"><div class="kpi-val">${dna.windowRates.MID}%</div><div class="kpi-lbl">❄️ Midday AC</div></div>
        <div class="kpi-tile"><div class="kpi-val">${dna.windowRates.PM}%</div><div class="kpi-lbl">🌅 PM Hit Rate</div></div>
        <div class="kpi-tile"><div class="kpi-val">🔥${dna.feedbackCounts.loved} · 🥵${dna.feedbackCounts.too_hot}</div><div class="kpi-lbl">Vibe Signals</div></div>
      </div>

      ${dna.recommendations.length ? `
        <div style="display:flex; flex-direction:column; gap:6px; margin-bottom:10px;">
          ${dna.recommendations.map((rec) => `
            <div style="padding:8px 10px; border-radius:10px; background:${rec.severity === 'warn' ? 'var(--bg-amber-soft)' : 'var(--bg-soft)'}; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px;">
              <div style="font-size:12.5px;">
                <strong>${esc(rec.title)}:</strong> ${esc(rec.detail)}
              </div>
              ${rec.targetTab ? `<button class="btn btn-sm btn-ghost" data-action="go-tab" data-tab="${rec.targetTab}" type="button">${esc(rec.actionLabel)}</button>` : ''}
              ${rec.presetId ? `<button class="btn btn-sm btn-soft" data-action="select-ai-preset" data-preset="${rec.presetId}" type="button">${esc(rec.actionLabel)}</button>` : ''}
            </div>
          `).join('')}
        </div>
      ` : ''}

      <h3 style="margin:8px 0 4px; font-size:13.5px;">Evolved Rules Applied to Future Trips</h3>
      <ul style="margin:0; padding-left:18px; font-size:12.5px; color:var(--text-muted); display:flex; flex-direction:column; gap:4px;">
        ${dna.rules.map((r) => `<li>${esc(r)}</li>`).join('')}
      </ul>
    </article>

    <!-- Multi-Trip Workspace & Google Sheets CSV / Calendar / JSON Backup -->
    <article class="panel-card">
      <div class="section-head" style="margin-bottom:8px;">
        <div>
          <h2 class="section-title">🌍 Multi-Trip Switcher &amp; Backups</h2>
          <p class="section-sub">Switch trips anytime or export Calendar (.ics), CSV &amp; JSON</p>
        </div>
        <button id="btn-create-trip-os" class="btn btn-sm btn-primary" type="button">+ New Trip</button>
      </div>
      <div style="display:flex; flex-direction:column; gap:6px; margin-bottom:12px;">
        ${allTrips.map((t) => `
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 10px; border-radius:10px; border:1px solid ${t.id === trip.id ? 'var(--primary)' : 'var(--border)'}; background:${t.id === trip.id ? 'var(--bg-teal-soft)' : 'var(--bg-soft)'};">
            <div>
              <strong>${esc(t.flag || '🌍')} ${esc(t.name)}</strong>
              <div style="font-size:11.5px; color:var(--text-muted);">${esc(t.startDate)} → ${esc(t.endDate)} · ${Object.keys(t.daySchedule || {}).length} days</div>
            </div>
            <div class="slot-cta-group">
              ${t.id === trip.id ? `<span class="prio-dot prio-high">Active</span>` : `<button class="btn btn-sm btn-primary" data-action="switch-trip" data-id="${esc(t.id)}" type="button">Open</button>`}
            </div>
          </div>
        `).join('')}
      </div>

      <div class="ai-actions-row">
        <button class="btn btn-sm btn-primary" data-action="export-ics" type="button">📅 Export Calendar (.ics)</button>
        <button id="btn-export-csv" class="btn btn-sm btn-soft" type="button">📄 Export CSV</button>
        <button id="btn-export-json" class="btn btn-sm btn-soft" type="button">💾 Export Full JSON</button>
        ${trip.sourceSheetUrl ? `<a class="btn btn-sm btn-ghost" href="${esc(trip.sourceSheetUrl)}" target="_blank" rel="noopener">📊 Google Sheet ↗</a>` : ''}
        <button id="btn-change-pin" class="btn btn-sm btn-ghost" type="button">🔐 Change Trip PIN</button>
        <button class="btn btn-sm btn-ghost" data-action="reset-active-trip-v2" type="button">↺ Reset Current Trip</button>
      </div>
    </article>

    <!-- Recent Multi-Phone Activity Feed -->
    <article class="panel-card">
      <h2 class="section-title" style="margin-bottom:6px;">🔄 Two-Phone Sync Log</h2>
      <div style="display:flex; flex-direction:column; gap:5px; font-size:12px;">
        ${(trip.activityFeed || []).slice(0, 12).map((item) => `
          <div style="display:flex; justify-content:space-between; gap:8px; padding:5px 0; border-bottom:1px solid var(--border);">
            <span><strong>${esc(item.actor)}:</strong> ${esc(item.summary)}</span>
            <span class="mono" style="color:var(--text-faint); white-space:nowrap;">${new Date(item.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
        `).join('')}
      </div>
    </article>
  `;
}

function renderActiveTab() {
  document.querySelectorAll('.tab-view').forEach((el) => {
    el.classList.toggle('is-active', el.id === `view-${prefs.activeTab}`);
  });
  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.tab === prefs.activeTab);
  });

  if (prefs.activeTab === 'board') renderBoardView();
  else if (prefs.activeTab === 'days') renderDaysView();
  else if (prefs.activeTab === 'pack') renderPackView();
  else if (prefs.activeTab === 'bookings') renderBookingsView();
  else if (prefs.activeTab === 'veg') renderVegAndKitView();
  else if (prefs.activeTab === 'os') renderOsView();
}

function renderAll() {
  ensureWorkspaceUpgraded();
  renderQuickTripStrip();
  renderTopBar();
  renderSwapBanner();
  renderNowStrip();
  renderActiveTab();
}

// ---------------- Modals ----------------
function openModal(title, html) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = html;
  document.getElementById('modal-backdrop').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modal-backdrop').classList.add('hidden');
}

function openSlotDetailModal(slotId, dayNum = null, win = null) {
  const trip = getActiveTrip();
  const s = trip.slotsById?.[slotId];
  if (!s) return;
  const locText = dayNum && win ? `Day ${dayNum} · ${WINDOW_META[win].label}` : 'Swap-In Backup Pool';
  openModal(s.title, `
    <div class="slot-badges">
      <span class="win-pill">${esc(locText)}</span>
      <span class="mono" style="font-size:12px;">${esc(s.timeRange)}</span>
      <span class="prio-dot ${prioClass(s.priority)}">${esc(s.priority)}</span>
      ${s.cashAlert ? `<span class="cash-pill">💵 ${esc(s.cashAlert)}</span>` : ''}
    </div>
    <div style="font-size:13px; color:var(--text-muted);">📍 <strong>Zone:</strong> ${esc(s.zone)}</div>
    ${s.details ? `<div style="font-size:13px;">${esc(s.details)}</div>` : ''}
    <div class="veg-pair-box">
      <div class="veg-pair-txt">
        <div class="veg-pair-spot">🥗 Paired Veg: ${esc(s.vegSpot)}</div>
        ${s.vegDishes ? `<div style="margin-top:3px;">${esc(s.vegDishes)}</div>` : ''}
      </div>
      <a class="btn btn-sm btn-soft" href="${mapsUrl(s.vegMapsQuery)}" target="_blank" rel="noopener">📍 Veg Map</a>
    </div>
    <div class="field-group">
      <label for="modal-slot-notes">Personal Notes (Synced across both phones)</label>
      <textarea id="modal-slot-notes" class="textarea-full" style="min-height:76px; font-family:var(--font-sans);" placeholder="Add driver phone, ferry booking ref, meeting point...">${esc(s.notes || '')}</textarea>
    </div>
    <div class="ai-actions-row">
      <button id="modal-save-note" class="btn btn-primary" data-slot-id="${esc(s.id)}" type="button">💾 Save Note</button>
      <button id="modal-toggle-done" class="btn btn-soft" data-slot-id="${esc(s.id)}" type="button">${s.done ? 'Reopen Slot' : '✓ Mark Done'}</button>
      <a class="btn btn-ghost" href="${mapsUrl(s.mapsQuery)}" target="_blank" rel="noopener">🗺️ Activity Map</a>
      ${s.sourceUrl ? `<a class="btn btn-ghost" href="${esc(s.sourceUrl)}" target="_blank" rel="noopener">🔗 Guide ↗</a>` : ''}
    </div>
  `);
}

function openAddCustomSlotModal() {
  const trip = getActiveTrip();
  const dayNums = Object.keys(trip.daySchedule || {}).map(Number).sort((a, b) => a - b);
  openModal('Add Custom Activity & Paired Veg Dish', `
    <form id="form-add-custom" style="display:flex; flex-direction:column; gap:10px;">
      <div class="field-group">
        <label for="add-target-day">Destination</label>
        <select id="add-target-day" class="input-full">
          <option value="POOL">Add to Swap-In Priority Pool</option>
          ${dayNums.map((d) => `<option value="${d}">Day ${d} — ${esc(trip.daysMeta?.[d]?.dateLabel || '')}</option>`).join('')}
        </select>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
        <div class="field-group">
          <label for="add-window">Window</label>
          <select id="add-window" class="input-full">
            <option value="AM">☀️ Half 1 (AM)</option>
            <option value="MID">❄️ Midday AC</option>
            <option value="PM">🌅 Half 2 (PM)</option>
          </select>
        </div>
        <div class="field-group">
          <label for="add-prio">Priority</label>
          <select id="add-prio" class="input-full">
            <option value="1·MUST">1·MUST DO</option>
            <option value="2·HIGH" selected>2·HIGH</option>
            <option value="3·NICE">3·NICE</option>
            <option value="4·OPT">4·OPTIONAL</option>
          </select>
        </div>
      </div>
      <div class="field-group">
        <label for="add-title">Activity Title &amp; Details *</label>
        <input id="add-title" class="input-full" required placeholder="e.g. Emerald Lagoon Kayaking + Sunset Dip" />
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
        <div class="field-group">
          <label for="add-time">Time Window</label>
          <input id="add-time" class="input-full" placeholder="e.g. 08:00–11:30" value="Flexible" />
        </div>
        <div class="field-group">
          <label for="add-zone">Zone / Area</label>
          <input id="add-zone" class="input-full" placeholder="e.g. Ao Nang / Railay" />
        </div>
      </div>
      <div class="field-group">
        <label for="add-veg-spot">Paired Vegetarian Spot</label>
        <input id="add-veg-spot" class="input-full" placeholder="e.g. PLANT-ERIAN Ao Nang" />
      </div>
      <div class="field-group">
        <label for="add-veg-dishes">Must-Try Veg Dishes</label>
        <input id="add-veg-dishes" class="input-full" placeholder="e.g. Vegan Khao Soi, Crispy Tofu Bao" />
      </div>
      <button class="btn btn-primary" type="submit">✓ Save &amp; Sync</button>
    </form>
  `);
}

function openTripSwitcherModal() {
  const allTrips = Object.values(workspace.trips || {});
  openModal('Switch or Add Trip', `
    <div style="display:flex; flex-direction:column; gap:8px;">
      ${allTrips.map((t) => `
        <button class="btn ${t.id === workspace.activeTripId ? 'btn-primary' : 'btn-soft'}" style="justify-content:space-between;" data-action="switch-trip-modal" data-id="${esc(t.id)}" type="button">
          <span>${esc(t.flag || '🌍')} ${esc(t.name)}</span>
          <span style="font-size:11.5px; opacity:0.85;">${esc(t.startDate)} (${Object.keys(t.daySchedule || {}).length}d)</span>
        </button>
      `).join('')}
    </div>
    <hr style="border:none; border-top:1px solid var(--border);" />
    <h4 style="margin:0;">Create a New Trip</h4>
    <form id="form-new-trip" style="display:flex; flex-direction:column; gap:8px;">
      <div class="field-group">
        <label for="new-trip-name">Trip Title *</label>
        <input id="new-trip-name" class="input-full" required placeholder="e.g. Bali & Nusa Penida 2027" />
      </div>
      <div style="display:grid; grid-template-columns:2fr 1fr; gap:8px;">
        <div class="field-group">
          <label for="new-trip-dest">Destination *</label>
          <input id="new-trip-dest" class="input-full" required placeholder="Bali, Indonesia" />
        </div>
        <div class="field-group">
          <label for="new-trip-days">Days</label>
          <input id="new-trip-days" class="input-full mono" type="number" min="1" max="21" value="5" />
        </div>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
        <div class="field-group">
          <label for="new-trip-start">Start Date</label>
          <input id="new-trip-start" class="input-full" type="date" value="2027-03-10" />
        </div>
        <div class="field-group">
          <label for="new-trip-currency">Currency</label>
          <input id="new-trip-currency" class="input-full mono" value="IDR" />
        </div>
      </div>
      <div class="ai-actions-row">
        <button class="btn btn-primary" type="submit">✓ Create Starter Trip</button>
        <button id="btn-modal-ai-new-trip" class="btn btn-soft" type="button">✨ Generate Full Trip via Phone AI</button>
      </div>
    </form>
  `);
}

function openEditBookingModal(bookingId) {
  const trip = getRawActiveTrip();
  const b = (trip.bookings || []).find((x) => x.id === bookingId);
  if (!b) return;
  if (uiState.locked && b.status === 'Confirmed') {
    prefs.activeTab = 'bookings';
    savePrefs();
    renderActiveTab();
    showToast('Unlock with Trip PIN (1224) first to edit confirmed PNRs.');
    document.getElementById('input-trip-pin')?.focus();
    return;
  }
  openModal(`Update Booking: ${b.service}`, `
    <form id="form-edit-booking" data-id="${esc(b.id)}" style="display:flex; flex-direction:column; gap:10px;">
      <div class="field-group">
        <label for="bk-service">Property / Airline</label>
        <input id="bk-service" class="input-full" required value="${esc(b.service)}" />
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
        <div class="field-group">
          <label for="bk-status">Status</label>
          <select id="bk-status" class="input-full">
            <option value="Confirmed" ${b.status === 'Confirmed' ? 'selected' : ''}>Confirmed</option>
            <option value="Action Needed" ${b.status === 'Action Needed' ? 'selected' : ''}>Action Needed</option>
            <option value="Cancelled & Refunded" ${b.status === 'Cancelled & Refunded' ? 'selected' : ''}>Cancelled &amp; Refunded</option>
          </select>
        </div>
        <div class="field-group">
          <label for="bk-amount">Amount</label>
          <input id="bk-amount" class="input-full" value="${esc(b.amount || '')}" />
        </div>
      </div>
      <div class="field-group">
        <label for="bk-code">Confirmation / PNR / PIN</label>
        <input id="bk-code" class="input-full mono" required value="${esc(b.code || '')}" placeholder="e.g. Booking #98421 / PIN 4410" />
      </div>
      <div class="field-group">
        <label for="bk-details">Room / Check-in / Notes</label>
        <textarea id="bk-details" class="textarea-full" style="min-height:70px; font-family:var(--font-sans);">${esc(b.details || '')}</textarea>
      </div>
      <button class="btn btn-primary" type="submit">✓ Save &amp; Sync Booking</button>
    </form>
  `);
}

function openChefFullscreenModal() {
  const trip = getActiveTrip();
  const chefCards = trip.chefCards || [];
  const activeChef = chefCards.find((c) => c.id === prefs.chefMode) || chefCards[0];
  if (!activeChef) return;
  openModal('Show to Kitchen Staff', `
    <div class="chef-card-box" style="margin-top:0; padding:22px;">
      <div class="chef-thai-head" style="font-size:26px;">${esc(activeChef.headline)}</div>
      <ul class="chef-thai-list" style="font-size:19px;">
        ${(activeChef.rulesThai || []).map((r) => `<li>${esc(r)}</li>`).join('')}
      </ul>
      <div class="chef-eng" style="font-size:14px;">${esc(activeChef.englishSummary)}</div>
    </div>
  `);
}

// ---------------- Event Handling ----------------
function bindEvents() {
  // Tab switching (Desktop + Bottom mobile)
  document.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn && tabBtn.dataset.tab) {
      prefs.activeTab = tabBtn.dataset.tab;
      savePrefs();
      renderActiveTab();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const phaseBtn = e.target.closest('[data-phase]');
    if (phaseBtn) {
      prefs.phaseFilter = phaseBtn.dataset.phase;
      savePrefs();
      renderBoardView();
      return;
    }

    const prioBtn = e.target.closest('#pool-priority-chips [data-prio]');
    if (prioBtn) {
      prefs.poolPrioFilter = prioBtn.dataset.prio;
      savePrefs();
      renderBoardView();
      return;
    }

    // Whole-cell tap during Swap Mode in 3-Col Matrix
    if (uiState.swapSource && !e.target.closest('[data-action="toggle-done"]') && !e.target.closest('[data-action="swap-day"]') && !e.target.closest('[data-action="smart-suggest"]')) {
      const cell = e.target.closest('.matrix-cell[data-day][data-win]');
      if (cell && cell.dataset.slotId) {
        handleSwapClick({
          type: 'day',
          day: Number(cell.dataset.day),
          window: cell.dataset.win,
          slotId: cell.dataset.slotId
        });
        return;
      }
    }

    const actBtn = e.target.closest('[data-action]');
    if (!actBtn) return;
    const action = actBtn.dataset.action;

    if (action === 'toggle-done') {
      const slotId = actBtn.dataset.slotId;
      mutateActiveTrip((t) => toggleSlotDone(t, slotId, { actor: prefs.actor }));
      showToast(`Updated by ${prefs.actor}`);
    } else if (action === 'set-feedback') {
      const slotId = actBtn.dataset.slotId;
      const fb = actBtn.dataset.fb;
      mutateActiveTrip((t) => setSlotFeedback(t, slotId, fb, { actor: prefs.actor }));
    } else if (action === 'swap-day') {
      const day = Number(actBtn.dataset.day);
      const win = actBtn.dataset.win;
      const slotId = actBtn.dataset.slotId;
      handleSwapClick({ type: 'day', day, window: win, slotId });
    } else if (action === 'swap-pool') {
      const slotId = actBtn.dataset.slotId;
      handleSwapClick({ type: 'pool', slotId });
    } else if (action === 'inspect-slot') {
      openSlotDetailModal(
        actBtn.dataset.slotId,
        actBtn.dataset.day ? Number(actBtn.dataset.day) : null,
        actBtn.dataset.win || null
      );
    } else if (action === 'toggle-collapse-day') {
      const d = Number(actBtn.dataset.day);
      if (uiState.collapsedDays.has(d)) uiState.collapsedDays.delete(d);
      else uiState.collapsedDays.add(d);
      renderDaysView();
    } else if (action === 'jump-day') {
      const d = Number(actBtn.dataset.day);
      uiState.collapsedDays.delete(d);
      renderDaysView();
      document.getElementById(`day-card-${d}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (action === 'ai-day') {
      prefs.aiDayNum = Number(actBtn.dataset.day || 1);
      prefs.aiPreset = 'rain_heat';
      prefs.activeTab = 'os';
      savePrefs();
      renderActiveTab();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (action === 'ai-preset' || action === 'select-ai-preset') {
      prefs.aiPreset = actBtn.dataset.preset || 'rain_heat';
      prefs.activeTab = 'os';
      savePrefs();
      renderActiveTab();
    } else if (action === 'copy-text') {
      copyText(actBtn.dataset.text || '', 'Copied code to clipboard!');
    } else if (action === 'edit-booking') {
      openEditBookingModal(actBtn.dataset.id);
    } else if (action === 'chef-mode') {
      prefs.chefMode = actBtn.dataset.mode;
      savePrefs();
      renderVegAndKitView();
    } else if (action === 'chef-fullscreen') {
      openChefFullscreenModal();
    } else if (action === 'conv-preset') {
      updateCurrencyInputs('thb', Number(actBtn.dataset.thb), true);
    } else if (action === 'go-tab') {
      prefs.activeTab = actBtn.dataset.tab;
      savePrefs();
      renderActiveTab();
    } else if (action === 'switch-trip' || action === 'switch-trip-modal') {
      const id = actBtn.dataset.id;
      if (workspace.trips[id]) {
        workspace.activeTripId = id;
        uiState.swapSource = null;
        saveWorkspaceLocal();
        closeModal();
        renderAll();
        showToast(`Switched to ${workspace.trips[id].name}`);
      }
    }
  });

  // Top bar & controls
  document.getElementById('btn-actor-toggle').addEventListener('click', () => {
    const trip = getActiveTrip();
    const list = trip.travelers && trip.travelers.length >= 2 ? trip.travelers : ['Karan', 'Radhika'];
    const nextIdx = (list.indexOf(prefs.actor) + 1) % list.length;
    prefs.actor = list[nextIdx];
    savePrefs();
    renderTopBar();
    showToast(`Editing as ${prefs.actor}`);
  });

  document.getElementById('btn-theme-toggle').addEventListener('click', () => {
    prefs.theme = prefs.theme === 'dark' ? 'light' : 'dark';
    savePrefs();
    renderTopBar();
  });

  document.getElementById('btn-sync-pill').addEventListener('click', () => {
    if (uiState.locked) {
      prefs.activeTab = 'bookings';
      savePrefs();
      renderActiveTab();
      showToast('Enter Trip PIN (1224) to unlock & sync');
    } else {
      pullRemoteWorkspace().then(() => showToast('Synced with cloud KV'));
    }
  });

  document.getElementById('btn-trip-switcher').addEventListener('click', openTripSwitcherModal);
  document.getElementById('btn-new-trip-top').addEventListener('click', openTripSwitcherModal);

  document.getElementById('btn-cancel-swap').addEventListener('click', () => {
    uiState.swapSource = null;
    renderAll();
  });

  document.getElementById('chk-move-veg').addEventListener('change', (e) => {
    uiState.moveVegWithSwap = e.target.checked;
  });

  document.getElementById('select-sim-day').addEventListener('change', (e) => {
    prefs.simDay = e.target.value;
    savePrefs();
    renderNowStrip();
  });

  document.getElementById('btn-now-ai').addEventListener('click', () => {
    if (prefs.simDay !== 'live') prefs.aiDayNum = Number(prefs.simDay);
    prefs.activeTab = 'os';
    savePrefs();
    renderActiveTab();
  });

  document.getElementById('btn-mode-matrix').addEventListener('click', () => {
    prefs.boardMode = 'matrix';
    savePrefs();
    renderBoardView();
  });

  document.getElementById('btn-mode-cards').addEventListener('click', () => {
    prefs.boardMode = 'cards';
    savePrefs();
    renderBoardView();
  });

  document.getElementById('btn-toggle-routes').addEventListener('click', () => {
    prefs.showRoutes = !prefs.showRoutes;
    savePrefs();
    renderBoardView();
    if (prefs.activeTab === 'days') renderDaysView();
  });

  document.getElementById('btn-toggle-hide-done').addEventListener('click', () => {
    prefs.hideDone = !prefs.hideDone;
    savePrefs();
    renderBoardView();
  });

  document.getElementById('btn-open-add-modal').addEventListener('click', openAddCustomSlotModal);

  document.getElementById('btn-expand-all-days').addEventListener('click', () => {
    uiState.collapsedDays.clear();
    renderDaysView();
  });

  document.getElementById('btn-collapse-done-days').addEventListener('click', () => {
    const trip = getActiveTrip();
    for (const d of Object.keys(trip.daySchedule || {}).map(Number)) {
      if (WINDOWS.every((w) => trip.slotsById?.[trip.daySchedule[d][w]]?.done)) {
        uiState.collapsedDays.add(d);
      }
    }
    renderDaysView();
  });

  // Modal backdrop & buttons
  document.getElementById('btn-close-modal').addEventListener('click', closeModal);
  document.getElementById('modal-backdrop').addEventListener('click', (e) => {
    if (e.target.id === 'modal-backdrop') closeModal();
  });

  // Delegated dynamic click/submit/input inside tabs & modals
  document.addEventListener('click', async (e) => {
    const id = e.target.id;
    if (id === 'btn-lock-pin') {
      prefs.pin = '';
      uiState.locked = true;
      savePrefs();
      pullRemoteWorkspace();
    } else if (id === 'modal-save-note') {
      const slotId = e.target.dataset.slotId;
      const val = document.getElementById('modal-slot-notes')?.value || '';
      mutateActiveTrip((t) => updateSlotNotes(t, slotId, val, { actor: prefs.actor }));
      closeModal();
      showToast('Note saved & queued for sync');
    } else if (id === 'modal-toggle-done') {
      const slotId = e.target.dataset.slotId;
      mutateActiveTrip((t) => toggleSlotDone(t, slotId, { actor: prefs.actor }));
      closeModal();
    } else if (id === 'btn-modal-ai-new-trip') {
      prefs.aiPreset = 'new_trip';
      prefs.activeTab = 'os';
      savePrefs();
      closeModal();
      renderActiveTab();
    } else if (id === 'btn-share-phone-ai') {
      const text = document.getElementById('ai-prompt-preview')?.value || uiState.lastCompiledPrompt;
      if (navigator.share) {
        try {
          await navigator.share({ title: `${getActiveTrip().name} — Travel OS Prompt`, text });
          showToast('Shared to Phone AI!');
          return;
        } catch (err) {
          if (err?.name === 'AbortError') return;
        }
      }
      await copyText(text, 'Smart Prompt copied! Paste directly into ChatGPT, Gemini, or Claude.');
    } else if (id === 'btn-copy-phone-ai') {
      const text = document.getElementById('ai-prompt-preview')?.value || uiState.lastCompiledPrompt;
      copyText(text, 'Smart Prompt copied! Paste into your Phone AI app.');
    } else if (id === 'btn-preview-ai-import') {
      const raw = document.getElementById('ai-paste-input')?.value || '';
      try {
        uiState.pendingAiPreview = parseAiImportPayload(raw);
        renderOsView();
      } catch (err) {
        showToast(err.message);
      }
    } else if (id === 'btn-confirm-ai-import') {
      const prev = uiState.pendingAiPreview;
      if (!prev) return;
      if (prev.kind === 'new_trip') {
        workspace.trips[prev.trip.id] = prev.trip;
        workspace.activeTripId = prev.trip.id;
        uiState.pendingAiPreview = null;
        renderAll();
        schedulePush();
        showToast(`Created "${prev.trip.name}"!`);
      } else if (prev.kind === 'patch') {
        mutateActiveTrip((t) => applyAiPatchToTrip(t, prev, { actor: prefs.actor }));
        uiState.pendingAiPreview = null;
        renderOsView();
        showToast('Applied AI itinerary patch!');
      } else if (prev.kind === 'workspace_backup') {
        workspace = mergeWorkspaceState(workspace, prev.workspace);
        uiState.pendingAiPreview = null;
        renderAll();
        schedulePush();
        showToast('Merged workspace backup!');
      }
    } else if (id === 'btn-discard-ai-import') {
      uiState.pendingAiPreview = null;
      renderOsView();
    } else if (id === 'btn-create-trip-os') {
      openTripSwitcherModal();
    } else if (id === 'btn-export-csv') {
      const trip = getActiveTrip();
      const csv = exportTripToCsv(trip);
      downloadFile(`${trip.id}.csv`, csv, 'text/csv;charset=utf-8');
      showToast(uiState.locked ? 'Exported CSV (PNRs masked — unlock PIN 1224 for full codes)' : 'Exported Google-Sheets CSV!');
    } else if (id === 'btn-export-json') {
      const payload = uiState.locked ? maskWorkspaceForPin(workspace, '').workspace : workspace;
      const json = JSON.stringify(payload, null, 2);
      downloadFile(`travel-os-backup.json`, json, 'application/json');
      showToast(uiState.locked ? 'Exported JSON (PNRs masked — unlock PIN 1224 for full codes)' : 'Exported full multi-trip backup!');
    } else if (id === 'btn-change-pin') {
      const nextPin = prompt('Enter new Trip PIN (min 4 digits/chars):', prefs.pin || '1224');
      if (nextPin && nextPin.trim().length >= 4) {
        const cleanPin = nextPin.trim();
        pushWorkspaceNow({ action: 'update_pin', newPin: cleanPin }).then(() => {
          prefs.pin = cleanPin;
          savePrefs();
          showToast('Trip PIN updated!');
        });
      }
    } else if (id === 'btn-reset-krabi') {
      if (confirm('Reset Krabi 2026 to the original verified Google Sheet defaults?')) {
        workspace.trips['krabi-2026'] = createKrabi2026Trip();
        workspace.activeTripId = 'krabi-2026';
        renderAll();
        pushWorkspaceNow({ action: 'reset_krabi' });
        showToast('Krabi reset to Sheet defaults');
      }
    }
  });

  document.addEventListener('submit', async (e) => {
    if (e.target.id === 'form-unlock-pin') {
      e.preventDefault();
      const pinVal = document.getElementById('input-trip-pin')?.value?.trim() || '';
      if (!pinVal) return;
      prefs.pin = pinVal;
      savePrefs();
      let unlockedData = null;
      let serverResponded = false;
      try {
        const res = await fetch(`/api/sync?pin=${encodeURIComponent(pinVal)}`, {
          headers: { 'x-travel-pin': pinVal },
          cache: 'no-store'
        });
        if (res.ok) {
          unlockedData = await res.json();
          serverResponded = true;
        }
      } catch (err) {
        console.warn('[TravelOS] unlock fetch failed:', err?.message || err);
        uiState.syncStatus = 'offline';
      }

      if (serverResponded && unlockedData) {
        if (unlockedData.ok && !unlockedData.locked) {
          const hadPending = uiState.pendingSync;
          workspace = mergeWorkspaceState(unlockedData.workspace, hadPending ? workspace : null);
          workspace.revision = unlockedData.revision;
          uiState.locked = false;
          uiState.syncStatus = 'live';
          saveWorkspaceLocal();
          renderAll();
          showToast('PNRs unlocked & cloud sync ready!');
          if (hadPending) pushWorkspaceNow();
          return;
        }
        showToast('Incorrect Trip PIN. Try 1224.');
        return;
      }

      // Offline local unlock fallback (only when server unreachable)
      if (pinVal === (workspace.passcode || '1224')) {
        uiState.locked = false;
        renderAll();
        showToast('Unlocked offline!');
      } else {
        showToast('Incorrect PIN (default: 1224)');
      }
    } else if (e.target.id === 'form-add-custom') {
      e.preventDefault();
      const targetVal = document.getElementById('add-target-day').value;
      mutateActiveTrip((t) =>
        addCustomSlot(t, {
          targetDay: targetVal === 'POOL' ? null : Number(targetVal),
          targetWindow: document.getElementById('add-window').value,
          recommendedWindow: document.getElementById('add-window').value,
          priority: document.getElementById('add-prio').value,
          title: document.getElementById('add-title').value,
          timeRange: document.getElementById('add-time').value,
          zone: document.getElementById('add-zone').value,
          vegSpot: document.getElementById('add-veg-spot').value,
          vegDishes: document.getElementById('add-veg-dishes').value
        }, { actor: prefs.actor })
      );
      closeModal();
      showToast('Added custom activity + veg pairing!');
    } else if (e.target.id === 'form-new-trip') {
      e.preventDefault();
      const name = document.getElementById('new-trip-name').value.trim();
      const dest = document.getElementById('new-trip-dest').value.trim();
      const daysCount = Math.max(1, Math.min(21, Number(document.getElementById('new-trip-days').value || 5)));
      const startDate = document.getElementById('new-trip-start').value;
      const currency = document.getElementById('new-trip-currency').value.trim() || 'USD';
      const starterDays = Array.from({ length: daysCount }, (_, i) => ({
        day: i + 1,
        dateLabel: `Day ${i + 1}`,
        hotelSummary: `${dest} Base Stay`,
        routeLoop: `${dest} Day ${i + 1} Loop`,
        slots: {
          AM: { title: `Sunrise / Morning Exploration (${dest})`, zone: dest, vegSpot: 'Local Veg Breakfast Cafe', priority: '1·MUST' },
          MID: { title: `Midday Heat Break: AC Cafe & Room Rest`, zone: `${dest} Indoors`, vegSpot: 'Shaded Specialty Cafe', priority: '2·HIGH' },
          PM: { title: `Sunset Walk & Local Evening Market`, zone: dest, vegSpot: 'Local Vegetarian Dinner Spot', priority: '1·MUST' }
        }
      }));
      const tripObj = hydrateTripFromCompactSchema({
        name,
        destination: dest,
        flag: '✈️',
        startDate,
        currency,
        travelers: ['Karan', 'Radhika'],
        days: starterDays,
        pool: [
          { title: `${dest} Backup Culinary Tour / Cooking Class`, zone: dest, vegSpot: 'Organic Garden Kitchen', priority: '1·MUST', recommendedWindow: 'PM' }
        ]
      });
      workspace.trips[tripObj.id] = tripObj;
      workspace.activeTripId = tripObj.id;
      saveWorkspaceLocal();
      closeModal();
      renderAll();
      schedulePush();
      showToast(`Created trip "${name}"!`);
    } else if (e.target.id === 'form-edit-booking') {
      e.preventDefault();
      const id = e.target.dataset.id;
      mutateActiveTrip((t) =>
        upsertBooking(t, {
          id,
          service: document.getElementById('bk-service').value.trim(),
          status: document.getElementById('bk-status').value,
          amount: document.getElementById('bk-amount').value.trim(),
          code: document.getElementById('bk-code').value.trim(),
          details: document.getElementById('bk-details').value.trim()
        }, { actor: prefs.actor })
      );
      closeModal();
      showToast('Booking updated & synced!');
    }
  });

  document.addEventListener('change', (e) => {
    if (e.target.id === 'ai-day-select') {
      prefs.aiDayNum = Number(e.target.value || 1);
      savePrefs();
      renderOsView();
    }
  });

  document.addEventListener('input', (e) => {
    if (e.target.id === 'conv-thb') updateCurrencyInputs('thb', Number(e.target.value));
    else if (e.target.id === 'conv-aed') updateCurrencyInputs('aed', Number(e.target.value));
    else if (e.target.id === 'conv-inr') updateCurrencyInputs('inr', Number(e.target.value));
    else if (e.target.id === 'rate-thb-aed' || e.target.id === 'rate-inr-thb') {
      // Per-currency rate persistence is handled in bindV2Events()
    } else if (e.target.id === 'ai-new-dest' || e.target.id === 'ai-new-days') {
      if (e.target.id === 'ai-new-dest') prefs.aiNewDest = e.target.value;
      else prefs.aiNewDays = Number(e.target.value || 7);
      savePrefs();
      const trip = getActiveTrip();
      const dna = computeTravelDna(workspace.trips, trip.id);
      const compiled = buildPhoneAiPrompt(trip, dna, prefs.aiPreset, {
        dayNum: prefs.aiDayNum,
        newDestination: prefs.aiNewDest,
        newDays: prefs.aiNewDays
      });
      uiState.lastCompiledPrompt = compiled;
      const previewEl = document.getElementById('ai-prompt-preview');
      if (previewEl) previewEl.value = compiled;
    }
  });

  window.addEventListener('storage', (ev) => {
    if (ev.key === STORAGE_KEY && ev.newValue) {
      try {
        const parsed = JSON.parse(ev.newValue);
        if (parsed && parsed.trips) {
          workspace = mergeWorkspaceState(workspace, parsed);
          workspace.revision = Math.max(workspace.revision || 1, parsed.revision || 1);
          renderAll();
        }
      } catch {}
    }
  });
  window.addEventListener('online', () => {
    uiState.syncStatus = 'syncing';
    updateSyncPill();
    pullRemoteWorkspace();
    showToast('Back online — syncing changes!');
  });
  window.addEventListener('offline', () => {
    uiState.syncStatus = 'offline';
    updateSyncPill();
    showToast('Offline mode active — edits saved safely on device');
  });
}

function handleSwapClick(ref) {
  if (!uiState.swapSource) {
    uiState.swapSource = ref;
    renderSwapBanner();
    renderActiveTab();
    return;
  }
  if (uiState.swapSource.slotId === ref.slotId) {
    uiState.swapSource = null;
    renderSwapBanner();
    renderActiveTab();
    return;
  }
  const src = uiState.swapSource;
  uiState.swapSource = null;
  mutateActiveTrip((t) => swapTripSlots(t, src, ref, {
    moveVeg: uiState.moveVegWithSwap,
    actor: prefs.actor
  }));
  showToast(uiState.moveVegWithSwap ? 'Swapped activities + paired veg dishes!' : 'Swapped activities (kept veg meals in place)!');
}

function updateCurrencyInputs(source, val, forceUpdateSource = false) {
  if (!Number.isFinite(val)) return;
  const activeTrip = getActiveTrip();
  const cfg = getTripRateConfig(activeTrip);
  const rateAedEl = document.getElementById('rate-thb-aed');
  const rateInrEl = document.getElementById('rate-inr-thb');
  const localPerAed = Number(rateAedEl?.value || cfg.perAed || 1);
  const inrPer100Local = Number(rateInrEl?.value || cfg.inrPer100 || 248);

  let localAmt = Number(val || 0);
  if (source === 'aed') localAmt = localAmt * localPerAed;
  else if (source === 'inr') localAmt = inrPer100Local > 0 ? (localAmt / inrPer100Local) * 100 : localAmt;

  const thbEl = document.getElementById('conv-thb');
  const aedEl = document.getElementById('conv-aed');
  const inrEl = document.getElementById('conv-inr');
  const decimals = localPerAed < 2 ? 2 : 0;
  if (thbEl && (source !== 'thb' || forceUpdateSource)) thbEl.value = localAmt.toFixed(decimals);
  if (aedEl && (source !== 'aed' || forceUpdateSource)) aedEl.value = localPerAed > 0 ? (localAmt / localPerAed).toFixed(1) : '0.0';
  if (inrEl && (source !== 'inr' || forceUpdateSource)) inrEl.value = Math.round((localAmt / 100) * inrPer100Local);
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------------- Travel OS v2 Helpers & Views ----------------
function ensureWorkspaceUpgraded() {
  if (
    !workspace ||
    Number(workspace.schemaVersion || 1) < 3 ||
    !workspace.trips?.['baku-2027'] ||
    !workspace.trips?.['antalya-2027'] ||
    !Array.isArray(workspace.corePackingList) ||
    !workspace.connectorPermissions ||
    !workspace.connectedAppsFeed
  ) {
    workspace = upgradeWorkspaceSchema(workspace, getSeedTrips());
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {}
  }
}

function getTripRateConfig(trip) {
  const currency = trip?.currency || 'THB';
  const symbolMap = { THB: '฿', AZN: '₼', TRY: '₺', EUR: '€', USD: '$', GBP: '£', AED: 'د.إ', JPY: '¥' };
  const presetsMap = {
    THB: [100, 300, 400, 650, 1000, 2500],
    AZN: [10, 20, 50, 100, 185, 360],
    TRY: [100, 300, 500, 1000, 2000, 5000]
  };
  const base = trip?.currencyRates || {};
  const saved = prefs.ratesByCurrency?.[currency] || (currency === 'THB' ? { perAed: prefs.rates?.thbPerAed, inrPer100: prefs.rates?.inrPer100Thb } : {});
  const perAed = Number(saved.perAed || base.perAed || (currency === 'AZN' ? 0.463 : currency === 'TRY' ? 10.2 : 9.35));
  const inrPer100 = Number(saved.inrPer100 || base.inrPer100 || (currency === 'AZN' ? 4980 : currency === 'TRY' ? 244 : 248));
  return {
    currency,
    symbol: base.symbol || symbolMap[currency] || currency,
    perAed,
    inrPer100,
    presets: presetsMap[currency] || [50, 100, 250, 500, 1000, 2500],
    sampleLocal: currency === 'AZN' ? 100 : 1000
  };
}

async function commitWorkspaceV2(nextWorkspace, toastMsg = '') {
  workspace = upgradeWorkspaceSchema(nextWorkspace, getSeedTrips());
  workspace.revision = Number(workspace.revision || 1) + 1;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
  } catch {}
  renderAll();
  if (toastMsg) showToast(toastMsg);

  if (uiState.locked || !prefs.pin) {
    uiState.pendingSync = true;
    uiState.syncStatus = 'pending_pin';
    updateSyncPill();
    return;
  }

  try {
    uiState.syncStatus = 'syncing';
    updateSyncPill();
    const res = await fetch('/api/sync', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-travel-pin': prefs.pin
      },
      body: JSON.stringify({ pin: prefs.pin, workspace })
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.ok && data.workspace) {
        workspace = upgradeWorkspaceSchema(data.workspace, getSeedTrips());
        workspace.revision = data.revision || workspace.revision;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
        uiState.pendingSync = false;
        uiState.syncStatus = 'live';
        renderAll();
        return;
      }
    }
    uiState.pendingSync = true;
    uiState.syncStatus = res.status === 401 ? 'locked' : 'offline';
    updateSyncPill();
  } catch {
    uiState.pendingSync = true;
    uiState.syncStatus = 'offline';
    updateSyncPill();
  }
}

function renderQuickTripStrip() {
  const strip = document.getElementById('quick-trip-strip');
  if (!strip) return;
  const trips = Object.values(workspace.trips || {});
  const fmtRange = (s = '', e = '') => {
    if (!s) return '';
    try {
      const sd = new Date(`${s}T00:00:00Z`);
      const ed = new Date(`${e}T00:00:00Z`);
      const m1 = sd.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
      const d1 = sd.getUTCDate();
      const d2 = ed.getUTCDate();
      return `${d1}–${d2} ${m1}`;
    } catch {
      return s;
    }
  };
  strip.innerHTML = [
    ...trips.map((t) => {
      const active = t.id === workspace.activeTripId;
      const shortTitle = String(t.name || t.id).split('&')[0].replace(/\s+202\d$/, '').trim();
      return `
        <button class="trip-chip ${active ? 'is-active' : ''}" data-action="switch-quick-trip" data-id="${esc(t.id)}" type="button">
          <span>${esc(t.flag || '🌍')} ${esc(shortTitle)}</span>
          <span class="trip-chip-dates">${esc(fmtRange(t.startDate, t.endDate))}</span>
        </button>
      `;
    }),
    `<button class="trip-chip" data-action="open-new-trip-v2" type="button">+ New Trip</button>`
  ].join('');
}

function renderPackView() {
  const container = document.getElementById('pack-container');
  if (!container) return;
  const trip = getActiveTrip();
  const coreList = Array.isArray(workspace.corePackingList) ? workspace.corePackingList : [];
  const coreTotal = coreList.length;
  const corePacked = coreList.filter((i) => i.packed).length;
  const corePct = coreTotal ? Math.round((corePacked / coreTotal) * 100) : 0;

  const extras = Array.isArray(trip.packingExtras) ? trip.packingExtras : [];
  const extrasPacked = extras.filter((i) => isExtraPacked(i)).length;

  const todos = Array.isArray(trip.todos) ? trip.todos : [];
  const sortedTodos = [...todos].sort((a, b) => {
    if (Boolean(a.done) !== Boolean(b.done)) return a.done ? 1 : -1;
    const aHigh = a.tag === 'Urgent' || a.priority === 'high';
    const bHigh = b.tag === 'Urgent' || b.priority === 'high';
    if (aHigh !== bHigh) return aHigh ? -1 : 1;
    return 0;
  });
  const openTodos = todos.filter((t) => !t.done).length;

  const visibleCore = prefs.packShowUnpackedOnly ? coreList.filter((i) => !i.packed) : coreList;
  const categories = Array.from(new Set(visibleCore.map((i) => i.category || 'Custom')));

  container.innerHTML = `
    <div class="kpi-strip">
      <div class="kpi-tile"><div class="kpi-val">${corePacked}/${coreTotal} (${corePct}%)</div><div class="kpi-lbl">Universal Core Packed</div></div>
      <div class="kpi-tile"><div class="kpi-val">${extrasPacked}/${extras.length}</div><div class="kpi-lbl">${esc(trip.flag || '')} Trip Extras</div></div>
      <div class="kpi-tile"><div class="kpi-val">${openTodos}</div><div class="kpi-lbl">Open Action Tasks</div></div>
      <div class="kpi-tile"><div class="kpi-val">${Object.keys(workspace.trips || {}).length} Trips</div><div class="kpi-lbl">Shared Core Active</div></div>
    </div>

    <!-- Action Tasks & Deadlines -->
    <article class="pack-card">
      <div class="section-head" style="margin-bottom:8px;">
        <div>
          <h2 class="section-title">🎯 ${esc(trip.flag || '')} Action Tasks &amp; Deadlines (${openTodos} open)</h2>
          <p class="section-sub">Urgent hotel overlaps, flights, visas &amp; bookings synced across both phones</p>
        </div>
      </div>

      <div class="pack-list">
        ${sortedTodos.length ? sortedTodos.map((td) => {
          const label = td.text || td.title || '';
          const tag = td.tag || (td.priority === 'high' ? 'Urgent' : 'Prep');
          const isHigh = tag === 'Urgent' || td.priority === 'high';
          return `
            <div class="todo-row ${td.done ? 'is-done' : ''} ${isHigh ? 'is-high' : ''}">
              <button class="pack-check-btn" style="${td.done ? 'background:var(--teal);color:#fff;' : ''}" data-action="toggle-todo" data-id="${esc(td.id)}" type="button" aria-label="Toggle task">${td.done ? '✓' : ''}</button>
              <div class="pack-body" data-action="toggle-todo" data-id="${esc(td.id)}">
                <div class="todo-title">${esc(label)}</div>
                <div class="todo-badges">
                  ${isHigh ? `<span class="pill-prio-high">⚠️ ${esc(tag)}</span>` : `<span class="win-pill">${esc(tag)}</span>`}
                  ${td.owner ? `<span class="prio-dot prio-nice">👤 ${esc(td.owner)}</span>` : ''}
                  ${td.due ? `<span class="prio-dot prio-opt">📅 ${esc(td.due)}</span>` : ''}
                  ${td.done && td.doneBy ? `<span class="prio-dot prio-high">✓ ${esc(td.doneBy)}</span>` : ''}
                </div>
              </div>
              <button class="mini-btn" data-action="delete-todo" data-id="${esc(td.id)}" type="button" title="Delete task">✕</button>
            </div>
          `;
        }).join('') : `<div style="font-size:12.5px; color:var(--text-muted);">No tasks yet for this trip — add one below.</div>`}
      </div>

      <form id="form-add-todo" class="inline-form">
        <input id="input-todo-text" class="input-sm" type="text" required placeholder="Add action task (e.g. Confirm airport pickup)..." />
        <select id="select-todo-tag" class="input-sm" style="flex:0 0 110px;">
          <option value="Prep">Prep</option>
          <option value="Urgent">Urgent</option>
          <option value="Hotel">Hotel</option>
          <option value="Flight">Flight</option>
          <option value="Visa">Visa</option>
        </select>
        <button class="btn btn-sm btn-primary" type="submit">+ Add Task</button>
      </form>
    </article>

    <!-- Shared Universal Core Packing List -->
    <article class="pack-card">
      <div class="section-head" style="margin-bottom:4px;">
        <div>
          <h2 class="section-title">🧳 Universal Core Packing List <span class="count-pill">${corePacked}/${coreTotal}</span></h2>
          <p class="section-sub">Common checklist shared across Krabi, Baku, Antalya &amp; every future trip — tap to check &amp; strike off</p>
        </div>
        <div class="slot-cta-group">
          <button class="chip-toggle ${prefs.packShowUnpackedOnly ? 'is-on' : ''}" data-action="toggle-pack-unpacked" type="button">
            ${prefs.packShowUnpackedOnly ? 'Showing Unpacked' : 'Unpacked Only'}
          </button>
          <button class="btn btn-sm btn-ghost" data-action="reset-core-ticks" type="button" title="Untick all core items when starting your next trip">↺ Reset Ticks</button>
        </div>
      </div>

      <div class="pack-progress-bar">
        <div class="pack-progress-fill" style="width:${corePct}%;"></div>
      </div>

      ${categories.length ? categories.map((cat) => {
        const items = visibleCore.filter((i) => (i.category || 'Custom') === cat);
        return `
          <div class="pack-cat-head">
            <span>${esc(cat)}</span>
            <span>${items.filter((i) => i.packed).length}/${items.length}</span>
          </div>
          <div class="pack-list">
            ${items.map((item) => `
              <div class="pack-row ${item.packed ? 'is-packed' : ''}">
                <button class="pack-check-btn" data-action="toggle-core-pack" data-id="${esc(item.id)}" type="button" aria-label="Toggle packed">${item.packed ? '✓' : ''}</button>
                <div class="pack-body" data-action="toggle-core-pack" data-id="${esc(item.id)}">
                  <div class="pack-text">${esc(item.text)}</div>
                  ${item.packed && item.updatedBy ? `<div class="pack-meta">Packed by ${esc(item.updatedBy)}</div>` : ''}
                </div>
                <button class="mini-btn" data-action="delete-core-pack" data-id="${esc(item.id)}" type="button" title="Remove from universal core">✕</button>
              </div>
            `).join('')}
          </div>
        `;
      }).join('') : `<div style="font-size:13px; color:var(--primary); font-weight:600; padding:8px 0;">🎉 Every universal core item is packed!</div>`}

      <form id="form-add-core-pack" class="inline-form">
        <input id="input-core-pack-text" class="input-sm" type="text" required placeholder="Add reusable core item across all future trips..." />
        <select id="select-core-pack-cat" class="input-sm" style="flex:0 0 140px;">
          <option value="Docs & Money">Docs &amp; Money</option>
          <option value="Tech & Power">Tech &amp; Power</option>
          <option value="Wardrobe">Wardrobe</option>
          <option value="Toiletries & Meds">Toiletries &amp; Meds</option>
          <option value="Veg & Daypack">Veg &amp; Daypack</option>
          <option value="Custom">Custom</option>
        </select>
        <button class="btn btn-sm btn-primary" type="submit">+ Add to Core</button>
      </form>
    </article>

    <!-- Destination-Specific Packing Add-Ons -->
    <article class="pack-card">
      <h2 class="section-title">${esc(trip.flag || '🌍')} ${esc(trip.name)} Add-Ons (${extrasPacked}/${extras.length})</h2>
      <p class="section-sub" style="margin-bottom:8px;">Destination-only items layered cleanly on top of your universal core</p>
      <div class="pack-list">
        ${extras.length ? extras.map((ex) => `
          <div class="pack-row ${isExtraPacked(ex) ? 'is-packed' : ''}">
            <button class="pack-check-btn" data-action="toggle-extra-pack" data-id="${esc(ex.id)}" type="button" aria-label="Toggle extra item">${isExtraPacked(ex) ? '✓' : ''}</button>
            <div class="pack-body" data-action="toggle-extra-pack" data-id="${esc(ex.id)}">
              <div class="pack-text">${esc(ex.text)}</div>
              ${isExtraPacked(ex) && (ex.doneBy || ex.updatedBy) ? `<div class="pack-meta">Packed by ${esc(ex.doneBy || ex.updatedBy)}</div>` : ''}
            </div>
          </div>
        `).join('') : `<div style="font-size:12.5px; color:var(--text-muted);">No destination extras added yet.</div>`}
      </div>
      <form id="form-add-extra-pack" class="inline-form">
        <input id="input-extra-pack-text" class="input-sm" type="text" required placeholder="Add ${esc(trip.destination || 'trip')}-specific item..." />
        <button class="btn btn-sm btn-soft" type="submit">+ Add Extra</button>
      </form>
    </article>
  `;
}

function openSmartSuggestModal(slotId, dayNum = null, win = null) {
  const trip = getActiveTrip();
  const s = trip.slotsById?.[slotId];
  if (!s) return;

  let resolvedDay = dayNum;
  let resolvedWin = win || s.recommendedWindow || 'AM';
  if (!resolvedDay) {
    for (const [d, row] of Object.entries(trip.daySchedule || {})) {
      for (const w of WINDOWS) {
        if (row?.[w] === slotId) {
          resolvedDay = Number(d);
          resolvedWin = w;
        }
      }
    }
  }

  const suggestions = getSmartSuggestionsForSlot(trip, slotId);
  uiState.modalSlotSuggestions = { slotId, suggestions };

  const undoBannerHtml = uiState.lastSlotUndo && uiState.lastSlotUndo.tripId === trip.id && uiState.lastSlotUndo.slotId === slotId
    ? `
      <div class="undo-bar">
        <span><strong>Replaced just now</strong> — want the previous activity back?</span>
        <button class="btn btn-sm btn-primary" data-action="undo-slot-replace" type="button">↺ Undo</button>
      </div>
    `
    : '';

  const locLabel = resolvedDay ? `Day ${resolvedDay} · ${WINDOW_META[resolvedWin]?.label || resolvedWin}` : 'Swap-In Backup Pool';

  openModal(`✨ AI Swap & Edit · ${s.title}`, `
    ${undoBannerHtml}
    <div style="font-size:12px; color:var(--text-muted); margin-bottom:8px;">
      <span class="win-pill">${esc(locLabel)}</span> · Current Veg: <strong>🥗 ${esc(s.vegSpot || 'Custom')}</strong>
    </div>

    <h4 style="margin:4px 0 4px;">⚡ 1-Click Smart Replacements (Swap Pool + Local Picks)</h4>
    <div class="suggestion-list">
      ${suggestions.map((sug, idx) => `
        <div class="suggestion-card">
          <div class="suggestion-head">
            <div class="suggestion-title">${esc(sug.title)}</div>
            <span class="suggestion-source">${sug.source === 'pool' ? '⇄ From Swap Pool' : '✨ AI Local Pick'}</span>
          </div>
          <div class="suggestion-why">${esc(sug.why || sug.details || '')}</div>
          <div class="suggestion-meta">
            <span>📍 ${esc(sug.zone || sug.area || '')}</span>
            <span>🥗 ${esc(sug.vegSpot || sug.vegTag || '')}</span>
            ${sug.cashAlert ? `<span>💵 ${esc(sug.cashAlert)}</span>` : ''}
          </div>
          <div class="slot-cta-group" style="margin-top:4px;">
            <button class="btn btn-sm btn-primary" data-action="apply-smart-suggestion" data-slot-id="${esc(slotId)}" data-sug-idx="${idx}" type="button">⚡ Replace With This</button>
          </div>
        </div>
      `).join('')}
    </div>

    <hr style="border:none; border-top:1px solid var(--border); margin:14px 0;" />

    <h4 style="margin:0 0 8px;">✏️ Modify This Slot Directly</h4>
    <form id="form-inline-edit-slot" data-slot-id="${esc(slotId)}" style="display:flex; flex-direction:column; gap:8px;">
      <div class="field-group">
        <label for="edit-slot-title">Activity Title *</label>
        <input id="edit-slot-title" class="input-full" required value="${esc(s.title)}" />
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
        <div class="field-group">
          <label for="edit-slot-zone">Area / Zone</label>
          <input id="edit-slot-zone" class="input-full" value="${esc(s.zone || '')}" />
        </div>
        <div class="field-group">
          <label for="edit-slot-time">Time Range</label>
          <input id="edit-slot-time" class="input-full" value="${esc(s.timeRange || '')}" />
        </div>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
        <div class="field-group">
          <label for="edit-slot-veg">Paired Veg Spot</label>
          <input id="edit-slot-veg" class="input-full" value="${esc(s.vegSpot || '')}" />
        </div>
        <div class="field-group">
          <label for="edit-slot-cash">Cash / Fee Alert</label>
          <input id="edit-slot-cash" class="input-full" value="${esc(s.cashAlert || '')}" placeholder="e.g. ฿400 cash" />
        </div>
      </div>
      <div class="field-group">
        <label for="edit-slot-details">Plan &amp; Notes</label>
        <textarea id="edit-slot-details" class="textarea-full" style="min-height:66px; font-family:var(--font-sans);">${esc(s.details || s.notes || '')}</textarea>
      </div>
      <div class="ai-actions-row">
        <button class="btn btn-primary" type="submit">✓ Save Slot Changes</button>
        <button class="btn btn-soft" data-action="ask-phone-ai-for-slot" data-day="${resolvedDay || 1}" type="button">📲 Ask Phone AI</button>
      </div>
    </form>
  `);
}

async function toggleConnectorPermission(channel, enabled) {
  ensureWorkspaceUpgraded();
  const now = Date.now();
  const next = structuredClone(workspace);
  next.connectorPermissions = next.connectorPermissions || createDefaultConnectorPermissions(0);
  if (channel === 'autoSyncOnOpen') {
    next.connectorPermissions.autoSyncOnOpen = Boolean(enabled);
    next.connectorPermissions.updatedAt = now;
  } else {
    next.connectorPermissions[channel] = {
      ...(next.connectorPermissions[channel] || { scope: 'readonly' }),
      enabled: Boolean(enabled),
      updatedAt: now
    };
    next.connectorPermissions.updatedAt = now;
  }

  await commitWorkspaceV2(
    next,
    `${channel === 'autoSyncOnOpen' ? 'Auto-sync on open' : channel.toUpperCase()} ${enabled ? 'enabled (read-only)' : 'revoked'}`
  );

  if (!uiState.locked && prefs.pin) {
    try {
      await fetch('/api/connectors', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-travel-pin': prefs.pin },
        body: JSON.stringify({
          action: 'set_permissions',
          pin: prefs.pin,
          permissions: { [channel]: Boolean(enabled) }
        })
      });
    } catch {}
  }
}

async function syncLiveConnectorsNow() {
  ensureWorkspaceUpgraded();
  const perms = workspace.connectorPermissions || {};
  const enabledList = ['gmail', 'gcalendar', 'gdrive', 'notion'].filter((k) => perms[k]?.enabled);
  if (!enabledList.length) {
    showToast('Enable at least one app permission toggle first (e.g. Gmail or Calendar).');
    return;
  }
  if (uiState.locked || !prefs.pin) {
    showToast('Unlock with Trip PIN (1224) in Bookings/Top bar to run live sync.');
    return;
  }

  uiState.connectorBusy = true;
  renderOsView();
  try {
    // First push latest permission flags cleanly
    await fetch('/api/connectors', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-travel-pin': prefs.pin },
      body: JSON.stringify({
        action: 'set_permissions',
        pin: prefs.pin,
        permissions: {
          gmail: Boolean(perms.gmail?.enabled),
          gcalendar: Boolean(perms.gcalendar?.enabled),
          gdrive: Boolean(perms.gdrive?.enabled),
          notion: Boolean(perms.notion?.enabled)
        }
      })
    });

    const res = await fetch('/api/connectors', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-travel-pin': prefs.pin },
      body: JSON.stringify({ action: 'sync_live', pin: prefs.pin })
    });
    const data = await res.json();
    if (!res.ok || !data?.ok) {
      showToast(data?.error || 'Live sync failed.');
    } else if (data.workspace) {
      workspace = upgradeWorkspaceSchema(data.workspace, getSeedTrips());
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
      showToast(`Synced read-only: ${enabledList.join(', ')}`);
      renderAll();
    }
  } catch {
    showToast('Offline — showing last cached connected feed.');
  } finally {
    uiState.connectorBusy = false;
    if (prefs.activeTab === 'os') renderOsView();
  }
}

async function handleParseVoucherSubmit(rawText, selectedTripId) {
  const clean = String(rawText || '').trim();
  if (!clean) {
    showToast('Paste a confirmation email or voucher snippet first.');
    return;
  }
  const parsed = parseBookingConfirmationText(clean);
  if (!parsed) {
    showToast('Could not detect booking details.');
    return;
  }
  const targetTripId = selectedTripId && selectedTripId !== 'AUTO'
    ? selectedTripId
    : (parsed.tripIdGuess || workspace.activeTripId);

  const next = structuredClone(workspace);
  const targetTrip = next.trips?.[targetTripId] || next.trips?.[workspace.activeTripId];
  if (targetTrip) {
    targetTrip.bookings = Array.isArray(targetTrip.bookings) ? targetTrip.bookings : [];
    const exists = targetTrip.bookings.some((b) => b.code === parsed.booking.code && b.service === parsed.booking.service);
    if (!exists) {
      targetTrip.bookings.unshift(parsed.booking);
      targetTrip.activityFeed = [
        {
          id: `ev-mail-${Date.now()}`,
          actor: prefs.actor,
          ts: Date.now(),
          summary: `Imported voucher: ${parsed.title}`
        },
        ...(targetTrip.activityFeed || [])
      ].slice(0, 40);
    }
  }
  next.connectedAppsFeed = next.connectedAppsFeed || createDefaultConnectedFeed();
  next.connectedAppsFeed.items = [
    {
      id: `feed-imp-${Date.now()}`,
      source: 'gmail',
      tripId: targetTrip?.id || workspace.activeTripId,
      title: `${parsed.provider}: ${parsed.title}`,
      detail: `${parsed.code} · ${parsed.dates}${parsed.amount ? ` · ${parsed.amount}` : ''}`,
      date: new Date().toISOString().slice(0, 10),
      kind: parsed.type.toLowerCase(),
      updatedAt: Date.now()
    },
    ...(next.connectedAppsFeed.items || [])
  ].slice(0, 30);
  next.connectedAppsFeed.updatedAt = Date.now();
  next.activeTripId = targetTrip?.id || next.activeTripId;

  uiState.parsedVoucherRaw = '';
  uiState.parsedVoucherPreview = parsed;
  await commitWorkspaceV2(next, `Added "${parsed.title}" to ${targetTrip?.flag || ''} Stays!`);
}

function bindV2Events() {
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === 'switch-quick-trip') {
      const nextId = btn.dataset.id;
      if (!nextId || !workspace.trips?.[nextId]) return;
      workspace.activeTripId = nextId;
      prefs.phaseFilter = 'ALL';
      prefs.poolPrioFilter = 'ALL';
      prefs.simDay = 'live';
      prefs.aiDayNum = 1;
      uiState.swapSource = null;
      savePrefs();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
      renderAll();
      if (document.getElementById('view-veg').classList.contains('is-active')) {
        updateCurrencyInputs('thb', getTripRateConfig(getActiveTrip()).sampleLocal, true);
      }
      return;
    }

    if (action === 'open-new-trip-v2') {
      openTripSwitcherModal();
      return;
    }

    if (action === 'smart-suggest') {
      openSmartSuggestModal(btn.dataset.slotId, btn.dataset.day ? Number(btn.dataset.day) : null, btn.dataset.win || null);
      return;
    }

    if (action === 'apply-smart-suggestion') {
      const slotId = btn.dataset.slotId;
      const idx = Number(btn.dataset.sugIdx);
      const sug = uiState.modalSlotSuggestions?.slotId === slotId ? uiState.modalSlotSuggestions.suggestions[idx] : null;
      if (!sug) return;
      const trip = getActiveTrip();
      uiState.lastSlotUndo = {
        tripId: trip.id,
        slotId,
        previousTrip: structuredClone(trip)
      };
      const updatedTrip = applySmartSuggestion(trip, slotId, sug, prefs.actor);
      const nextWs = structuredClone(workspace);
      nextWs.trips[trip.id] = updatedTrip;
      await commitWorkspaceV2(nextWs, `Applied "${sug.title.slice(0, 32)}"! (Undo inside AI modal)`);
      openSmartSuggestModal(slotId);
      return;
    }

    if (action === 'undo-slot-replace') {
      if (!uiState.lastSlotUndo?.previousTrip) return;
      const { tripId, slotId, previousTrip } = uiState.lastSlotUndo;
      const nextWs = structuredClone(workspace);
      nextWs.trips[tripId] = structuredClone(previousTrip);
      uiState.lastSlotUndo = null;
      await commitWorkspaceV2(nextWs, 'Reverted slot back to previous activity.');
      openSmartSuggestModal(slotId);
      return;
    }

    if (action === 'ask-phone-ai-for-slot') {
      prefs.activeTab = 'os';
      prefs.aiPreset = 'rain_heat';
      prefs.aiDayNum = Number(btn.dataset.day || 1);
      savePrefs();
      closeModal();
      renderAll();
      return;
    }

    if (action === 'toggle-core-pack') {
      const nextWs = toggleCorePackingItem(workspace, btn.dataset.id, prefs.actor);
      await commitWorkspaceV2(nextWs);
      return;
    }

    if (action === 'delete-core-pack') {
      const nextWs = deleteCorePackingItem(workspace, btn.dataset.id);
      await commitWorkspaceV2(nextWs, 'Removed item from Universal Core.');
      return;
    }

    if (action === 'reset-core-ticks') {
      const nextWs = resetCorePackingTicks(workspace, prefs.actor);
      await commitWorkspaceV2(nextWs, 'Reset all ticks for your next trip (all core items kept).');
      return;
    }

    if (action === 'toggle-pack-unpacked') {
      prefs.packShowUnpackedOnly = !prefs.packShowUnpackedOnly;
      savePrefs();
      renderPackView();
      return;
    }

    if (action === 'toggle-extra-pack') {
      const trip = getActiveTrip();
      const nextWs = structuredClone(workspace);
      nextWs.trips[trip.id] = toggleTripExtraPacking(trip, btn.dataset.id, prefs.actor);
      await commitWorkspaceV2(nextWs);
      return;
    }

    if (action === 'toggle-todo') {
      const trip = getActiveTrip();
      const nextWs = structuredClone(workspace);
      nextWs.trips[trip.id] = toggleTripTodo(trip, btn.dataset.id, prefs.actor);
      await commitWorkspaceV2(nextWs);
      return;
    }

    if (action === 'delete-todo') {
      const trip = getActiveTrip();
      const nextWs = structuredClone(workspace);
      nextWs.trips[trip.id] = deleteTripTodo(trip, btn.dataset.id);
      await commitWorkspaceV2(nextWs, 'Task removed.');
      return;
    }

    if (action === 'export-ics') {
      const trip = getActiveTrip();
      const ics = exportTripToIcs(trip);
      downloadFile(`${trip.id || 'trip'}-itinerary.ics`, ics, 'text/calendar;charset=utf-8');
      showToast(`Exported ${trip.name} Calendar (.ics)`);
      return;
    }

    if (action === 'sync-connectors-now') {
      await syncLiveConnectorsNow();
      return;
    }

    if (action === 'reset-active-trip-v2') {
      const trip = getActiveTrip();
      const fresh = getSeedTrips().find((t) => t.id === trip.id);
      if (!fresh) return;
      const nextWs = structuredClone(workspace);
      nextWs.trips[trip.id] = fresh;
      await commitWorkspaceV2(nextWs, `Reset ${fresh.name} to latest verified seed.`);
    }
  });

  document.addEventListener('change', async (e) => {
    const toggle = e.target.closest('[data-action="toggle-connector-perm"]');
    if (toggle) {
      await toggleConnectorPermission(toggle.dataset.channel, Boolean(toggle.checked));
    }
  });

  document.addEventListener('input', (e) => {
    const id = e.target?.id;
    if (id === 'rate-thb-aed' || id === 'rate-inr-thb') {
      const trip = getActiveTrip();
      const cur = trip?.currency || 'THB';
      const perAed = Number(document.getElementById('rate-thb-aed')?.value || 0);
      const inrPer100 = Number(document.getElementById('rate-inr-thb')?.value || 0);
      prefs.ratesByCurrency = prefs.ratesByCurrency || {};
      prefs.ratesByCurrency[cur] = {
        perAed: perAed > 0 ? perAed : getTripRateConfig(trip).perAed,
        inrPer100: inrPer100 > 0 ? inrPer100 : getTripRateConfig(trip).inrPer100
      };
      if (cur === 'THB') {
        prefs.rates.thbPerAed = prefs.ratesByCurrency[cur].perAed;
        prefs.rates.inrPer100Thb = prefs.ratesByCurrency[cur].inrPer100;
      }
      savePrefs();
      const curLocal = Number(document.getElementById('conv-thb')?.value || getTripRateConfig(trip).sampleLocal);
      updateCurrencyInputs('thb', curLocal, true);
    }
  });

  document.addEventListener('submit', async (e) => {
    const form = e.target;
    if (!form) return;

    if (form.id === 'form-add-core-pack') {
      e.preventDefault();
      const textEl = document.getElementById('input-core-pack-text');
      const catEl = document.getElementById('select-core-pack-cat');
      const nextWs = addCorePackingItem(
        workspace,
        { text: textEl?.value || '', category: catEl?.value || 'Custom' },
        prefs.actor
      );
      if (textEl) textEl.value = '';
      await commitWorkspaceV2(nextWs, 'Added to Universal Core Packing List.');
      return;
    }

    if (form.id === 'form-add-extra-pack') {
      e.preventDefault();
      const trip = getActiveTrip();
      const textEl = document.getElementById('input-extra-pack-text');
      const nextWs = structuredClone(workspace);
      nextWs.trips[trip.id] = addTripExtraPacking(trip, { text: textEl?.value || '' }, prefs.actor);
      if (textEl) textEl.value = '';
      await commitWorkspaceV2(nextWs, `Added to ${trip.flag || ''} extras.`);
      return;
    }

    if (form.id === 'form-add-todo') {
      e.preventDefault();
      const textEl = document.getElementById('input-todo-text');
      const tagEl = document.getElementById('select-todo-tag');
      const trip = getActiveTrip();
      const nextWs = structuredClone(workspace);
      nextWs.trips[trip.id] = addTripTodo(
        trip,
        { text: textEl?.value || '', tag: tagEl?.value || 'Prep', priority: tagEl?.value === 'Urgent' ? 'high' : 'normal' },
        prefs.actor
      );
      if (textEl) textEl.value = '';
      await commitWorkspaceV2(nextWs, 'Action task added.');
      return;
    }

    if (form.id === 'form-inline-edit-slot') {
      e.preventDefault();
      const slotId = form.dataset.slotId;
      const trip = getActiveTrip();
      uiState.lastSlotUndo = {
        tripId: trip.id,
        slotId,
        previousTrip: structuredClone(trip)
      };
      const updatedTrip = updateSlotInline(
        trip,
        slotId,
        {
          title: document.getElementById('edit-slot-title')?.value,
          zone: document.getElementById('edit-slot-zone')?.value,
          timeRange: document.getElementById('edit-slot-time')?.value,
          vegSpot: document.getElementById('edit-slot-veg')?.value,
          cashAlert: document.getElementById('edit-slot-cash')?.value,
          details: document.getElementById('edit-slot-details')?.value
        },
        prefs.actor
      );
      const nextWs = structuredClone(workspace);
      nextWs.trips[trip.id] = updatedTrip;
      closeModal();
      await commitWorkspaceV2(nextWs, 'Slot updated & synced!');
      return;
    }

    if (form.id === 'form-parse-voucher') {
      e.preventDefault();
      const txt = document.getElementById('input-parse-voucher')?.value || '';
      const target = document.getElementById('select-parse-target-trip')?.value || 'AUTO';
      await handleParseVoucherSubmit(txt, target);
    }
  });
}

// ---------------- Boot ----------------
function boot() {
  ensureWorkspaceUpgraded();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
  bindEvents();
  bindV2Events();
  renderAll();
  pullRemoteWorkspace();
  startLivePolling();
  setInterval(renderNowStrip, 30000);
}

boot();

