import {
  createWorkspaceDefaults,
  mergeWorkspaceState,
  maskWorkspaceForPin,
  hydrateTripFromCompactSchema,
  upgradeWorkspaceSchema
} from '../../public/lib/engine.mjs';
import { createKrabi2026Trip } from '../../public/data/krabi-2026.mjs';
import { createBaku2027Trip } from '../../public/data/baku-2027.mjs';
import { createAntalya2027Trip } from '../../public/data/antalya-2027.mjs';

const KV_KEY = 'workspace:v1';

export function getSeedTrips() {
  return [createKrabi2026Trip(), createBaku2027Trip(), createAntalya2027Trip()];
}

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...extraHeaders
    }
  });
}

export async function loadOrSeedWorkspace(env) {
  const seeds = getSeedTrips();
  let ws = null;
  if (env?.TRAVEL_OS_KV) {
    ws = await env.TRAVEL_OS_KV.get(KV_KEY, 'json');
  }
  if (!ws || !ws.trips) {
    ws = createWorkspaceDefaults(seeds, env?.DEFAULT_TRIP_PIN || '1224');
    if (env?.TRAVEL_OS_KV) {
      await env.TRAVEL_OS_KV.put(KV_KEY, JSON.stringify(ws));
    }
  } else if (
    Number(ws.schemaVersion || 1) < 3 ||
    !ws.trips['baku-2027'] ||
    !ws.trips['antalya-2027'] ||
    !Array.isArray(ws.corePackingList) ||
    !ws.connectorPermissions
  ) {
    ws = upgradeWorkspaceSchema(ws, seeds);
    if (env?.TRAVEL_OS_KV) {
      await env.TRAVEL_OS_KV.put(KV_KEY, JSON.stringify(ws));
    }
  }
  return ws;
}

export async function onRequestGet({ request, env }) {
  try {
    const providedPin = request.headers.get('x-travel-pin') || new URL(request.url).searchParams.get('pin') || '';
    const ws = await loadOrSeedWorkspace(env);
    const { locked, workspace } = maskWorkspaceForPin(ws, providedPin);
    return jsonResponse({
      ok: true,
      locked,
      revision: ws.revision || 1,
      workspace
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || 'Failed to load workspace' }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const urlPin = new URL(request.url).searchParams.get('pin');
    const providedPin = request.headers.get('x-travel-pin') || urlPin || body?.pin || '';
    const current = await loadOrSeedWorkspace(env);

    // Require valid Trip PIN for shared workspace mutations when passcode is set
    if (current.passcode && String(providedPin) !== String(current.passcode)) {
      return jsonResponse({
        ok: false,
        locked: true,
        error: 'Invalid or missing Trip PIN. Unlock bookings/sync with your 4-digit Trip PIN.'
      }, 401);
    }

    let next = structuredClone(current);

    if (body.action === 'verify_pin') {
      return jsonResponse({ ok: true, locked: false, revision: next.revision, workspace: next });
    }

    if (body.action === 'reset_krabi') {
      next.trips['krabi-2026'] = createKrabi2026Trip();
      next.activeTripId = 'krabi-2026';
    } else if (body.action === 'reset_baku') {
      next.trips['baku-2027'] = createBaku2027Trip();
      next.activeTripId = 'baku-2027';
    } else if (body.action === 'reset_antalya') {
      next.trips['antalya-2027'] = createAntalya2027Trip();
      next.activeTripId = 'antalya-2027';
    } else if (body.action === 'update_pin') {
      const newPin = String(body.newPin || '').trim();
      if (newPin.length < 4) {
        return jsonResponse({ ok: false, error: 'PIN must be at least 4 characters.' }, 400);
      }
      next.passcode = newPin;
    } else if (body.action === 'create_trip' && body.trip) {
      const hydrated = body.trip.slotsById ? body.trip : hydrateTripFromCompactSchema(body.trip);
      next.trips[hydrated.id] = hydrated;
      next.activeTripId = hydrated.id;
    } else if (body.action === 'delete_trip' && body.tripId) {
      if (body.tripId === 'krabi-2026') {
        return jsonResponse({ ok: false, error: 'Primary Krabi trip cannot be deleted (use Reset instead).' }, 400);
      }
      delete next.trips[body.tripId];
      if (next.activeTripId === body.tripId) {
        next.activeTripId = Object.keys(next.trips)[0] || 'krabi-2026';
      }
    } else if (body.workspace) {
      next = upgradeWorkspaceSchema(mergeWorkspaceState(next, body.workspace), getSeedTrips());
    } else if (body.trip && body.trip.id) {
      next = upgradeWorkspaceSchema(mergeWorkspaceState(next, {
        activeTripId: body.trip.id,
        trips: { [body.trip.id]: body.trip }
      }), getSeedTrips());
    }

    next.revision = (current.revision || 1) + 1;

    if (env?.TRAVEL_OS_KV) {
      await env.TRAVEL_OS_KV.put(KV_KEY, JSON.stringify(next));
    }

    return jsonResponse({
      ok: true,
      locked: false,
      revision: next.revision,
      workspace: next
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || 'Sync write failed' }, 500);
  }
}
