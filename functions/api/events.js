import { workspaceDigest } from '../../public/lib/engine.mjs';
import { loadOrSeedWorkspace, json } from './sync.js';

// Cheap poll. The phone sends the digest of what it holds; the full workspace comes back only
// when the stored copy differs. This also heals a write lost to two saves racing on KV:
// the phone that lost sees a difference, merges, and pushes its edit again.
export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const digest = url.searchParams.get('digest') || '';
    const sinceRev = Number(url.searchParams.get('sinceRev') || 0);
    const ws = await loadOrSeedWorkspace(env);
    const rev = ws.revision || 1;
    const same = digest ? workspaceDigest(ws) === digest : sinceRev && rev === sinceRev;
    if (same) return json({ ok: true, changed: false, revision: rev });
    return json({ ok: true, changed: true, revision: rev, workspace: ws });
  } catch (err) {
    return json({ ok: false, error: err?.message || 'Events poll error' }, 500);
  }
}
