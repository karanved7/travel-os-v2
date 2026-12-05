# HANDOFF.md — Travel OS v2

## [x] Completed Modules
- `public/data/krabi-2026.mjs` — Updated with `currencyRates`, Dec 3 MakeMyTrip vouchers (`bk-phiphi-indigo`, `bk-viking-phiphi`), `todos`, and `packingExtras`.
- `public/data/baku-2027.mjs` — Seeded 5-day Baku & Gobustan (Mar 10–14, 2027) trip with IHG confirmations, duplicate alerts, `todos`, `packingExtras`, `vegZones`, and `chefCards`.
- `public/data/antalya-2027.mjs` — Seeded 4-day Antalya (May 15–18, 2027) trip with Crowne Plaza & Holiday Inn Lara confirmations, `todos`, `packingExtras`, `vegZones`, and `chefCards`.
- `public/lib/engine.mjs` — Schema v3 (`upgradeWorkspaceSchema`), 28-item shared `DEFAULT_CORE_PACKING`, `connectorPermissions`, `connectedAppsFeed`, LWW merge/tombstone logic, expanded PIN redaction, `todos`, `updateSlotInline`, `getSmartSuggestionsForSlot`, `applySmartSuggestion`, `parseBookingConfirmationText`, and `exportTripToIcs`.
- `functions/api/sync.js`, `functions/api/events.js`, `functions/api/connectors.js`, `scripts/dev-server.mjs` — Multi-trip seeding/auto-upgrade and permission-gated `/api/connectors` endpoint.
- `public/index.html`, `public/styles.css`, `public/sw.js` — 6-tab navigation (`Board`, `Days`, `Pack`, `Stays`, `Kit`, `AI & Apps`), `#quick-trip-strip`, `#view-pack`, and `travel-os-shell-v4` SW cache.

## [x] Previously Partial Files (completed 2026-12-05)
- `public/app.mjs`:
  - **Done**: Added `ensureWorkspaceUpgraded`, `getTripRateConfig`, `commitWorkspaceV2`, `renderQuickTripStrip`, `renderPackView`, `openSmartSuggestModal`, `toggleConnectorPermission`, `syncLiveConnectorsNow`, `handleParseVoucherSubmit`, `bindV2Events`, dynamic `updateCurrencyInputs`, and upgraded `renderOsView` + `renderActiveTab` + `renderAll`.
  - **Completed 2026-12-05**:
    1. Update top imports (`1–25`) to import `createBaku2027Trip`, `createAntalya2027Trip`, and v2 `engine.mjs` helpers, plus `loadWorkspace` / `DEFAULT_PREFS`.
    2. Update `renderTopBar` (`nav-pk-badge`/`bt-pk-badge`), Pool cards, `renderMatrixDayRow`, and `renderDayCard` to include `✨` quick AI-replace/edit buttons.
    3. Update `renderBookingsView` (`.ics` export shortcut) and `renderVegAndKitView` (dynamic `getTripRateConfig(trip)` FX converter).

## [ ] Ordered Backlog Before & Including Live Cloudflare Deployment
1. [x] Finish the 3 remaining edits in `public/app.mjs` and run `node --check` on all `.js`/`.mjs` files. Also fixed `updateCurrencyFrom` → `updateCurrencyInputs` and normalized seeded `packingExtras` (`packed` + `done`).
2. [x] Update `tests/engine.test.mjs` (Krabi booking count `11` -> `13` + v2 unit/API tests) and run `npm test` (16/16 pass).
3. [x] Restart `npm run dev` and verify mobile UI (`390x844`) across all 6 tabs (no console errors; ✨ buttons, Pack/Stays badges, .ics button, AZN converter, extras strike-through and AI modal all checked).
4. [ ] Set `CLOUDFLARE_API_TOKEN` (and optional `CLOUDFLARE_ACCOUNT_ID`) and run `npm run deploy` (or `npx wrangler pages deploy public --project-name travel-os --branch main`).
