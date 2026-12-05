import { maskWorkspaceForPin } from '../../public/lib/engine.mjs';
import { loadOrSeedWorkspace } from './sync.js';

export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const sinceRev = Number(url.searchParams.get('sinceRev') || 0);
    const providedPin = request.headers.get('x-travel-pin') || url.searchParams.get('pin') || '';

    const ws = await loadOrSeedWorkspace(env);

    const rev = ws.revision || 1;
    if (sinceRev && rev <= sinceRev) {
      return new Response(JSON.stringify({ ok: true, changed: false, revision: rev }), {
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
      });
    }

    const { locked, workspace } = maskWorkspaceForPin(ws, providedPin);
    return new Response(
      JSON.stringify({ ok: true, changed: true, locked, revision: rev, workspace }),
      {
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
      }
    );
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: err?.message || 'Events poll error' }), {
      status: 500,
      headers: { 'content-type': 'application/json; charset=utf-8' }
    });
  }
}
