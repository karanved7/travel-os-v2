# Travel OS — Self-Evolving Offline-First Mobile Travel OS

An installable, offline-first PWA built for **Karan & Radhika's Krabi & Koh Phi Phi trip (Dec 11–24, 2026)** and scalable across all future trips, backed by **Cloudflare Pages + Pages Functions + Workers KV** for conflict-free multi-phone sync.

## Features

- **Offline-First PWA (`sw.js` + `localStorage` queue):** Instant boot on longtail boats, Railay beaches, or Koh Phi Phi with zero spinners or blocking popups; queued edits automatically flush to Cloudflare Workers KV when connectivity returns.
- **Conflict-Free Two-Phone Sync (`functions/api/sync.js`, `functions/api/events.js`):** Per-slot and per-day-window Last-Write-Wins (LWW) merge (`public/lib/engine.mjs`) preserves concurrent check-offs and activity swaps across Karan's and Radhika's phones (~2s live polling).
- **Phone Master Board & 14-Day Itinerary:**
  - **⚡ 3-Col Phone Matrix** and **📱 Comfort Cards** views covering all 14 days × 3 daily blocks (`☀️ Half 1 AM`, `❄️ Midday AC Heat Break`, `🌅 Half 2 PM`) — 42 slots (`29 1·MUST`, `13 2·HIGH`).
  - **One-Tap Swap Mode (`⇄`):** Swap any scheduled slot with another day or with the **11-item Descending-Priority Swap-In Pool**, moving the location-paired vegetarian restaurant & dishes along by default (toggleable).
  - **Phase & Traveler Filters:** Filter by phase, `Together (D1–8)` vs `Karan Solo (D9–14)`, `Hide Done`, and `Route Loops`.
- **PIN-Protected Bookings & Action Alerts (`✈️ Bookings`):**
  - Default 4-digit Trip PIN (`1224`, configurable) masks PNRs, hostel PINs, and host phone numbers until unlocked once per phone.
  - Seeded with all 11 Gmail-verified records (Flydubai `RYYDIG` / `EK70L0`, Holiday Inn `#28672398` / `#81678293`, Blue Tara `AH77038535822918`, Railay Airbnb `HMRWQ8MQFM`, Nomads `PIN 1247` / `PIN 6002`, Golden Beach cancelled audit, plus the 2 `Action Needed` stays for Dec 21–24 with inline booking logging).
- **On-the-Ground Field Kit (`🥗 Field Kit`):**
  - Fullscreen **Thai "Jay / Strict Vegan"** & **Vegetarian** Show-to-Chef cards.
  - Offline **THB ↔ AED ↔ INR** converter with editable exchange rates and cash/park fee checklist.
  - 4 Krabi vegetarian dining zones + 2-Day Ao Nang PADI 5★ Scuba hub + 1-tap Google Maps links.
- **Native Phone AI Bridge & Self-Evolving Travel DNA (`🧬 Phone AI`):**
  - Zero in-app AI bloat: compiles context-rich smart prompts for your phone's native ChatGPT / Gemini / Claude via `navigator.share` or Clipboard (`Rain/Heat Reshuffle`, `Low-Energy Recovery`, `Nearby Veg Finder`, `Unbooked Stays`, `Build Future Trip from DNA`, `Travel DNA Retro`).
  - **1-Tap Paste-Back Importer:** Parses fenced ```json replies (`travel_os_patch` or `travel_os_trip`) to apply swaps, edits, bookings, or create brand-new multi-day trips.
  - **Multi-Trip Switcher & Backup:** Export Google-Sheets-ready CSV or full workspace JSON anytime.

## Local Development & Verification

```bash
# Run unit, LWW merge, Pages Functions, and HTTP KV sync tests (7 tests)
npm test

# Start local Pages Functions + persistent file-backed KV dev server (http://localhost:8788)
npm run dev

# Or run directly with Cloudflare Wrangler local workerd runtime
npm run dev:wrangler
```

## One-Command Cloudflare Production Deployment

1. Create a Cloudflare API Token (**Account → Workers KV Storage: Edit** + **Account → Cloudflare Pages: Edit**).
2. Export `CLOUDFLARE_API_TOKEN` in your environment.
3. Run:
   ```bash
   npm run deploy
   ```
`scripts/deploy-cloudflare.mjs` automatically creates/finds the `TRAVEL_OS_KV` namespace, provisions the `travel-os` Cloudflare Pages project, binds `TRAVEL_OS_KV`, and deploys `public/` + `functions/`.
