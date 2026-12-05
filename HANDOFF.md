# HANDOFF.md — Travel OS

## Done (v4 rebuild, Dec 2026)
- New engine (schema v4): flexible stops per day, per-stop LWW merge, plan-text importer in Radhika's format, deterministic seeds.
- Krabi re-planned (Tiger Cave out, Dragon Crest Sat 12 / scuba Sun 13, 12:00 speedboat on Fri 18, bookings and to-dos updated).
- New UI: Plan view with today first, finished days collapsed grey at the bottom, drag and drop (drop on a stop = swap, on a day = add, on Ideas = set aside), midday heat-break divider, evening "Tomorrow" brief, Route-this-day in Google Maps.
- Removed: PIN lock and masking, .ics export, reviews/feedback, must-hit rate, countdown banner, expand/collapse buttons, fake connectors/Gmail sync.
- Sync: 2 s polling, offline edits persisted with a dirty counter, self-healing re-push when the server copy lacks local edits. Service worker serves cache after 2.5 s on weak signal.
- Kit: chef card, synced FX rates, emergency numbers, driver address cards, veg zones. More: trips, trip ideas (drafts), update-from-text, AI planning prompt from saved preferences, backup.

## Next
1. Deploy: `git pull && npm install && npm run deploy` with `CLOUDFLARE_API_TOKEN` set.
2. After Krabi: spend tracker (THB/AZN/TRY to AED/INR), weather-aware swaps (Open-Meteo).
