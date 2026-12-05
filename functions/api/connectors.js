import {
  maskWorkspaceForPin,
  parseBookingConfirmationText,
  createDefaultConnectorPermissions,
  createDefaultConnectedFeed
} from '../../public/lib/engine.mjs';
import { loadOrSeedWorkspace } from './sync.js';

const KV_KEY = 'workspace:v1';

const CONNECTOR_CATALOG = [
  {
    id: 'gmail',
    name: 'Gmail',
    icon: '✉️',
    scope: 'readonly',
    description: 'Scan MakeMyTrip, IHG, Wizz Air, Turkish Airlines, Flydubai & Airbnb confirmations (strictly read-only).'
  },
  {
    id: 'gcalendar',
    name: 'Google Calendar',
    icon: '📅',
    scope: 'readonly',
    description: 'Check trip date ranges for schedule clashes, flights & visa milestones.'
  },
  {
    id: 'gdrive',
    name: 'Google Drive & Sheets',
    icon: '📄',
    scope: 'readonly',
    description: 'Locate budget sheets & offline trip docs without overwriting your originals.'
  },
  {
    id: 'notion',
    name: 'Notion',
    icon: '🗂️',
    scope: 'readonly',
    description: 'Discover shared trip notes or packing databases (read-only).'
  }
];

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store'
    }
  });
}

export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const providedPin = request.headers.get('x-travel-pin') || url.searchParams.get('pin') || '';
    const rawWs = await loadOrSeedWorkspace(env);
    const { locked, workspace } = maskWorkspaceForPin(rawWs, providedPin);
    const perms = workspace.connectorPermissions || createDefaultConnectorPermissions(0);

    return jsonResponse({
      ok: true,
      locked,
      revision: rawWs.revision || 1,
      connectors: CONNECTOR_CATALOG.map((c) => ({
        ...c,
        enabled: Boolean(perms[c.id]?.enabled),
        updatedAt: perms[c.id]?.updatedAt || 0
      })),
      permissions: perms,
      feed: workspace.connectedAppsFeed || createDefaultConnectedFeed()
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || 'Failed to read connectors' }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const url = new URL(request.url);
    const providedPin = request.headers.get('x-travel-pin') || url.searchParams.get('pin') || body?.pin || '';
    const current = await loadOrSeedWorkspace(env);

    if (current.passcode && String(providedPin) !== String(current.passcode)) {
      return jsonResponse({
        ok: false,
        locked: true,
        error: 'Invalid or missing Trip PIN. Unlock with your 4-digit Trip PIN to modify connectors.'
      }, 401);
    }

    const now = Date.now();
    const next = structuredClone(current);
    next.connectorPermissions = next.connectorPermissions || createDefaultConnectorPermissions(0);
    next.connectedAppsFeed = next.connectedAppsFeed || createDefaultConnectedFeed();

    if (body.action === 'set_permissions') {
      const updates = body.permissions || {};
      for (const key of ['gmail', 'gcalendar', 'gdrive', 'notion']) {
        if (updates[key] !== undefined) {
          const val = typeof updates[key] === 'boolean' ? updates[key] : Boolean(updates[key]?.enabled);
          next.connectorPermissions[key] = {
            ...(next.connectorPermissions[key] || { scope: 'readonly' }),
            enabled: val,
            updatedAt: now
          };
        }
      }
      if (updates.autoSyncOnOpen !== undefined) {
        next.connectorPermissions.autoSyncOnOpen = Boolean(updates.autoSyncOnOpen);
      }
      next.connectorPermissions.updatedAt = now;
      next.revision = (current.revision || 1) + 1;
      if (env?.TRAVEL_OS_KV) await env.TRAVEL_OS_KV.put(KV_KEY, JSON.stringify(next));
      return jsonResponse({
        ok: true,
        revision: next.revision,
        permissions: next.connectorPermissions,
        workspace: next
      });
    }

    if (body.action === 'parse_voucher') {
      const parsed = parseBookingConfirmationText(body.text || '');
      if (!parsed) {
        return jsonResponse({ ok: false, error: 'Paste confirmation or voucher text to extract.' }, 400);
      }
      const targetTripId = body.targetTripId || parsed.tripIdGuess || next.activeTripId || 'krabi-2026';
      let added = false;
      if (body.addToBookings !== false && next.trips?.[targetTripId]) {
        const trip = next.trips[targetTripId];
        trip.bookings = Array.isArray(trip.bookings) ? trip.bookings : [];
        const dup = trip.bookings.find((b) => b.code === parsed.booking.code && b.title === parsed.booking.title);
        if (!dup) {
          trip.bookings.unshift(parsed.booking);
          trip.activityFeed = [
            {
              id: `ev-mail-${now}`,
              user: body.user || 'karan',
              ts: now,
              summary: `Imported voucher: ${parsed.title}`
            },
            ...(trip.activityFeed || [])
          ].slice(0, 40);
          added = true;
        }
      }
      if (added) {
        next.connectedAppsFeed.items = [
          {
            id: `feed-imp-${now}`,
            source: 'gmail',
            tripId: targetTripId,
            title: `${parsed.provider}: ${parsed.title}`,
            detail: `${parsed.code} · ${parsed.dates}${parsed.amount ? ` · ${parsed.amount}` : ''}`,
            date: new Date(now).toISOString().slice(0, 10),
            kind: parsed.type.toLowerCase(),
            updatedAt: now
          },
          ...(next.connectedAppsFeed.items || []).slice(0, 29)
        ];
        next.connectedAppsFeed.updatedAt = now;
        next.revision = (current.revision || 1) + 1;
        if (env?.TRAVEL_OS_KV) await env.TRAVEL_OS_KV.put(KV_KEY, JSON.stringify(next));
      }
      return jsonResponse({
        ok: true,
        parsed,
        targetTripId,
        bookingAdded: added,
        revision: next.revision,
        workspace: next
      });
    }

    if (body.action === 'ingest_feed' || body.action === 'sync_live') {
      const enabledSources = ['gmail', 'gcalendar', 'gdrive', 'notion'].filter(
        (k) => next.connectorPermissions?.[k]?.enabled
      );
      if (enabledSources.length === 0) {
        return jsonResponse({
          ok: false,
          error: 'No connected apps permitted yet. Grant Gmail or Google Calendar permission first.'
        }, 403);
      }

      const incomingItems = Array.isArray(body.items) ? body.items : [];
      const incomingConflicts = Array.isArray(body.conflicts) ? body.conflicts : [];

      const byItem = new Map((next.connectedAppsFeed.items || []).map((x) => [x.id, x]));
      for (const it of incomingItems) {
        if (it?.id) byItem.set(it.id, { ...it, updatedAt: it.updatedAt || now });
      }
      const byCf = new Map((next.connectedAppsFeed.conflicts || []).map((x) => [x.id, x]));
      for (const cf of incomingConflicts) {
        if (cf?.id) byCf.set(cf.id, { ...cf, updatedAt: cf.updatedAt || now });
      }

      next.connectedAppsFeed = {
        lastSyncAt: new Date(now).toISOString(),
        sourcesScanned: Array.isArray(body.sourcesScanned) && body.sourcesScanned.length ? body.sourcesScanned : enabledSources,
        conflicts: Array.from(byCf.values()),
        items: Array.from(byItem.values()).slice(0, 30),
        updatedAt: now
      };
      next.revision = (current.revision || 1) + 1;
      if (env?.TRAVEL_OS_KV) await env.TRAVEL_OS_KV.put(KV_KEY, JSON.stringify(next));

      return jsonResponse({
        ok: true,
        sourcesScanned: next.connectedAppsFeed.sourcesScanned,
        liveCliSummary: body.liveCliSummary || null,
        revision: next.revision,
        feed: next.connectedAppsFeed,
        workspace: next
      });
    }

    return jsonResponse({ ok: false, error: 'Unsupported connector action.' }, 400);
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || 'Connector action failed' }, 500);
  }
}
