# Travel OS

An installable, offline-first trip planner for two phones, on Cloudflare Pages + Workers KV.

## What it does
- **Plan:** each day as a short list of stops, today on top, finished days greyed at the bottom. Long-press or grab ⋮⋮ to drag: drop on a stop to swap places, on a day to add it, on Ideas to set it aside. Tap a stop for notes, cash, veg food nearby and a map link; 🧭 routes the whole day in Google Maps.
- **Paste your plan:** "Fri, 11 Dec (Hotel): Stop A (09:00) → Stop B (midday) → Stop C (sunset)" creates a trip or updates one, keeping ticks and notes.
- **Stays:** what still needs sorting (with deadlines), flights, stays, booking codes one tap to copy, paste-a-confirmation-email to add.
- **To-do & Packing:** trip to-dos with due dates; a packing list shared across trips plus trip-specific items.
- **Kit:** show-the-chef veg card, offline currency converter, emergency numbers and driver address cards, veg food by area.
- **More:** switch trips, trip ideas, plan a new trip with AI from your saved preferences, backup.
- **Sync:** changes reach the other phone within ~2 s; edits made offline are kept and sent when signal returns. No PIN: anyone with the link can view and edit.

## Local Development & Verification

```bash
# Run engine, merge, importer and API tests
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
