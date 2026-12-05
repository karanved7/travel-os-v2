import { loadOrSeedWorkspace, json } from './sync.js';

// Cheap poll: returns the workspace only when the stored revision differs from the phone's.
// "Differs" (not "greater") so a stale edge read still resyncs instead of hiding a change.
export async function onRequestGet({ request, env }) {
  try {
    const sinceRev = Number(new URL(request.url).searchParams.get('sinceRev') || 0);
    const ws = await loadOrSeedWorkspace(env);
    const rev = ws.revision || 1;
    if (sinceRev && rev === sinceRev) return json({ ok: true, changed: false, revision: rev });
    return json({ ok: true, changed: true, revision: rev, workspace: ws });
  } catch (err) {
    return json({ ok: false, error: err?.message || 'Events poll error' }, 500);
  }
}
