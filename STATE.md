# Travel OS — Project State & Continuation Manifest

Last verified: 2026-12-05 (UTC)

## Architecture Summary
- **Workspace:** `/home/antigravity/travel-os`
- **Frontend PWA (`public/`):**
  - `index.html`, `styles.css`, `app.mjs` — Vanilla HTML/CSS/ESM mobile-first 5-tab app (`Board`, `Days`, `Bookings`, `Field Kit`, `Travel OS / Phone AI`), zero framework dependencies.
  - `sw.js` (`travel-os-shell-v3`) — Network-First static asset caching with instant offline fallback; `/api/*` passes directly to the network stack.
  - `manifest.webmanifest`, `icons/icon-192.svg`, `icons/icon-512.svg`.
- **Isomorphic Core Engine (`public/lib/engine.mjs`):**
  - Conflict-free LWW merge (`mergeTripState`, `mergeWorkspaceState`, `mergeLockedRemoteState`), slot swapping (`swapTripSlots` with `moveVeg` toggle), custom slots (`addCustomSlot`), booking updates (`upsertBooking`), Travel DNA analytics (`computeTravelDna`), Phone AI prompt compiler (`buildPhoneAiPrompt`), paste-back JSON importer (`parseAiImportPayload`, `applyAiPatchToTrip`, `hydrateTripFromCompactSchema`), CSV export (`exportTripToCsv`), and PIN redaction (`maskWorkspaceForPin`).
- **Verified Seed Data (`public/data/krabi-2026.mjs`):**
  - Seeded from Google Sheet `1K0oHFSpIjDZHqhJjFTwUHSK2SbEedTDIMSa6xJEQOO0` and Google Doc `141p9P_rN5-7l0WxWjp71qE2xjRnQofTBGVS2fVXMiRI`.
  - 14 days, 42 scheduled slots (`29 1·MUST`, `13 2·HIGH`), 11 Swap-In Pool items, 11 unique booking records (2 `Action Needed`, 8 `Confirmed`, 1 `Cancelled & Refunded`), 4 Veg Dining Zones, 3 PADI 5★ Scuba Centers, 2 Thai Chef Cards.
- **Cloudflare Pages Functions (`functions/api/`):**
  - `sync.js` — `GET /api/sync` (masks sensitive fields unless `x-travel-pin` or `?pin=` matches `passcode`), `POST /api/sync` (PIN-gated via header, `?pin=`, or `body.pin`; runs `mergeWorkspaceState`, bumps `revision`, persists to `TRAVEL_OS_KV` key `workspace:v1`).
  - `events.js` — `GET /api/events?sinceRev=<n>` (lightweight ~2s revision polling).
- **Local Dev & Production Deploy (`scripts/`):**
  - `scripts/dev-server.mjs` — Dual-stack local HTTP server executing `functions/api/sync.js` and `functions/api/events.js` against `.wrangler/local-kv.json` (used by `npm run dev` on port `8788`).
  - `scripts/deploy-cloudflare.mjs` — Provisions `TRAVEL_OS_KV`, binds to Cloudflare Pages project `travel-os`, and deploys via Wrangler using `CLOUDFLARE_API_TOKEN`.

## Verified Status
- **Automated Tests (`npm test`):** `7/7` passing (`tests/engine.test.mjs`).
- **Live Browser Mobile QA (`http://localhost:8788`, `390x844`):**
  - All 5 tabs verified with zero console errors, zero HTTP 5xx, and zero horizontal overflow.
  - All 11 unique bookings verified (`HMRWQ8MQFM`, `IHG #28672398`, `IHG #81678293`, `RYYDIG`, `EK70L0`, `PIN 1247`, `PIN 6002`).
  - PIN unlock (`1224`), check-off + swap (`Live r2` → `Live r3`), cross-tab KV live sync (`Live r5` within 3s), Field Kit converter & Thai Chef Card fullscreen, Phone AI prompt + JSON trip import (`Kyoto Spring 2027`), and Krabi reset (`Live r6`, `0/42`) all verified live.
- **Deployment:** Cloudflare Pages project `travel-os` (https://travel-os-8b3.pages.dev) is Git-connected to `karanved7/travel-os-v2` (5 Dec 2026): every push to `main` builds and deploys. Build settings: build command `npm run stamp` (or empty), build output directory `public`, root directory empty. KV binding comes from `wrangler.toml`. Check a deploy by comparing live `/sw.js` VERSION with the repo's `public/sw.js`.

## Phase 2 Self-Evolution Roadmap
1. Once `CLOUDFLARE_API_TOKEN` is set, run `npm run deploy` and verify live `https://travel-os-8b3.pages.dev` sync across Karan's and Radhika's phones.
2. When Karan confirms the 2 remaining stays (`bk-phi-phi` Dec 21–22 and `bk-mainland-end` Dec 22–24), inspect Gmail via `gmail` CLI (read-only) or log them directly in the `✈️ Bookings` tab.
3. Expand `computeTravelDna()` post-trip with automated day-load scoring (`fatigueScore` per day from consecutive outdoor high-effort slots) and multi-destination template presets (`Japan`, `Bali`, `Vietnam`).
