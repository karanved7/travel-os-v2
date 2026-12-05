# HANDOFF.md — Travel OS

## Done (v4 rebuild, Dec 2026)
- New engine (schema v4): flexible stops per day, per-stop LWW merge, plan-text importer in Radhika's format, deterministic seeds.
- Krabi re-planned (Tiger Cave out, Dragon Crest Sat 12 / scuba Sun 13, 12:00 speedboat on Fri 18, bookings and to-dos updated).
- New UI: Plan view with today first, finished days collapsed grey at the bottom, drag and drop (drop on a stop = swap, on a day = add, on Ideas = set aside), midday heat-break divider, evening "Tomorrow" brief, Route-this-day in Google Maps.
- Removed: PIN lock and masking, .ics export, reviews/feedback, must-hit rate, countdown banner, expand/collapse buttons, fake connectors/Gmail sync.
- Sync: 2 s polling by content digest (`/api/events?digest=`), offline edits persisted with a dirty counter, self-healing re-push. Versioned cache-first service worker (`npm run stamp`), reloads once onto a new release.
- Spend tracker (Kit > Spend): "450 taxi" quick add, AED/INR totals, by type and day, budget.
- Weather (Open-Meteo, per phone, 3 h cache): forecast chip per day, rain/wind swap hints, forecast packing ideas.
- Kit: chef card, synced FX rates, emergency numbers, driver address cards, veg zones. More: trips, trip ideas (drafts), update-from-text, AI planning prompt from saved preferences, backup.

## Live site
- URL: https://travel-os-8b3.pages.dev (Pages project given by Radhika, 5 Dec 2026).
- KV: `TRAVEL_OS_KV` id `7c191df9a252404a856a5bee6d6e6dfb`, bound in `wrangler.toml` (Pages reads bindings only from that file).
- Intended setup: Pages Git integration on `karanved7/travel-os-v2`, branch `main`, build `npm run stamp`, output `public`, so every push to main deploys.
- 5 Dec 13:40 UTC check: the URL still served the old v3 app (PIN lock, `schemaVersion: 3`), not main. The project needs to deploy from this repo's `main`.

## Next
1. Confirm the live URL serves main (title "Travel OS", `/api/sync` returns `schemaVersion: 4`), then test two-phone sync.
