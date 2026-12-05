import { createWorkspace, ensureWorkspace, mergeWorkspace, upgradeSeedTrips, workspaceDigest } from '../../public/lib/engine.mjs';
import { getSeedTrips as allSeedTrips, retiredSeedIds } from '../../public/data/seeds.mjs';

// The shared workspace is open to anyone with the app link (no PIN), by request.
export const KV_KEY = 'workspace:v4';

export function getSeedTrips() {
  return allSeedTrips();
}

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

export async function loadOrSeedWorkspace(env) {
  const stored = env?.TRAVEL_OS_KV ? await env.TRAVEL_OS_KV.get(KV_KEY, 'json') : null;
  if (stored && stored.trips) {
    const seeds = getSeedTrips();
    const ws = ensureWorkspace(stored, seeds);
    // A newer seed plan in the code (seedVersion) is applied once and saved, so every phone gets it.
    const up = upgradeSeedTrips(ws, seeds, Date.now(), retiredSeedIds);
    if (!up.changed) return ws;
    up.ws.revision = Math.max((ws.revision || 1) + 1, Date.now());
    if (env?.TRAVEL_OS_KV) await env.TRAVEL_OS_KV.put(KV_KEY, JSON.stringify(up.ws));
    return up.ws;
  }
  const fresh = createWorkspace(getSeedTrips());
  if (env?.TRAVEL_OS_KV) await env.TRAVEL_OS_KV.put(KV_KEY, JSON.stringify(fresh));
  return fresh;
}

export async function onRequestGet({ env }) {
  try {
    const ws = await loadOrSeedWorkspace(env);
    return json({ ok: true, revision: ws.revision || 1, workspace: ws });
  } catch (err) {
    return json({ ok: false, error: err?.message || 'Failed to load workspace' }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    if (!body?.workspace?.trips) return json({ ok: false, error: 'Send { workspace }.' }, 400);
    const current = await loadOrSeedWorkspace(env);
    const next = mergeWorkspace(current, ensureWorkspace(body.workspace, []));
    // Nothing new (a retry, or a phone that only caught up): skip the KV write, which is the scarce resource.
    if (workspaceDigest(next) === workspaceDigest(current)) return json({ ok: true, revision: current.revision, workspace: current });
    // Time-based so two saves racing on KV never hand out the same number.
    next.revision = Math.max((current.revision || 1) + 1, Date.now());
    if (env?.TRAVEL_OS_KV) await env.TRAVEL_OS_KV.put(KV_KEY, JSON.stringify(next));
    return json({ ok: true, revision: next.revision, workspace: next });
  } catch (err) {
    return json({ ok: false, error: err?.message || 'Sync write failed' }, 500);
  }
}
