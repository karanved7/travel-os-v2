# CLAUDE.md — Travel OS

## Tech Stack
- **Frontend**: Vanilla ES modules (`public/app.mjs`, `public/lib/engine.mjs`), HTML/CSS (`public/index.html`, `public/styles.css`), offline-first service worker (`public/sw.js`), PWA manifest.
- **Backend**: Cloudflare Pages Functions (`functions/api/sync.js`, `functions/api/events.js`) backed by Workers KV (`TRAVEL_OS_KV`, key `workspace:v4`). No PIN or auth: anyone with the URL can view and edit (owner's explicit choice).
- **Local dev server**: `scripts/dev-server.mjs` runs the same Pages Functions with file-backed KV (`.wrangler/local-kv.json`).
- **Tests**: Node built-in runner (`npm test` runs `tests/*.test.mjs`).

## Data model (schema v4)
- Workspace: `{ schemaVersion: 4, revision, trips, deletedTripIds, corePackingList, deletedCorePackingIds, preferences }`.
- Trip: `stops` map where each stop carries its own place `{ day: n | null (Ideas pool), order }`, plus `days[n].base`, `bookings`, `todos`, `packingExtras`, `expenses` (spend tracker, Kit tab > Spend), `places` (Eat & drink: food/bars), stop/place `score` {must, reviews, touristy, effort, cost} folded by `fitScore`, `tentative` + `draft` for trip ideas, `vegZones`, `chefCards`, `emergency`, `currencyRates`.
- Merge = per-item last-write-wins on `updatedAt` with tombstone lists (`deletedStopIds`, etc.), so two phones never duplicate or lose a stop.
- Seed stop ids must be deterministic (`idFor` in `createTripFromPlan`) and seed timestamps must be in the past, or phone and server seeds diverge.

## Directory Map
- `public/data/krabi-2026.mjs`, `baku-2027.mjs`, `antalya-2027.mjs` — trip seeds, written as plan text and built with the importer.
- `public/data/drafts/` — future trip ideas (`draftTrips`); `public/data/seeds.mjs` turns every idea into a real tentative trip (`getSeedTrips`, used by server and phone). Bump a seed's `seedVersion` to push a changed plan to the live copy once (`upgradeSeedTrips`).
- `public/lib/engine.mjs` — pure engine: plan-text importer (`parsePlanText`, `applyPlanToTrip`, `createTripFromPlan`, `tripToPlanText`), stop moves (`swapStops`, `moveStop`), merge, digest, packing/todos, booking email parser, day brief, Google Maps route.
- `public/app.mjs` — UI: Plan (today first, finished days grey at bottom, drag and drop), Stays, To-do/Packing, Kit, More.
- `public/vendor/leaflet/` — vendored Leaflet 1.9.4 (BSD-2) for the per-day map; cached in the offline shell. OSM tiles and Wikimedia photos are runtime-cached by the service worker.
- `functions/api/` — `sync.js` (GET seeds/returns, POST merges), `events.js` (poll by revision).
- `scripts/deploy-cloudflare.mjs` — KV provisioning + Pages deploy.

## Commands
- Local dev: `npm run dev` (http://localhost:8788; add `?today=2026-12-12` to preview a trip day)
- Test: `npm test`
- Build: none (native ES modules). After editing anything in `public/`, run `npm run stamp` (versions the offline cache; a test fails if you forget).
- Deploy: `npm run deploy` (needs `CLOUDFLARE_API_TOKEN`), or `npx wrangler pages deploy public --project-name travel-os --branch main`
