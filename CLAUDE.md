# CLAUDE.md — Travel OS

## Tech Stack
- **Frontend**: Vanilla ES Modules (`public/app.mjs`, `public/lib/engine.mjs`), HTML5/CSS3 (`public/index.html`, `public/styles.css`), Offline-First Service Worker (`public/sw.js`), PWA Manifest (`public/manifest.webmanifest`).
- **Backend**: Cloudflare Pages Functions (`functions/api/sync.js`, `functions/api/events.js`, `functions/api/connectors.js`) backed by Cloudflare Workers KV (`TRAVEL_OS_KV`).
- **Local Dev Server**: Node.js (`scripts/dev-server.mjs`) running the exact Pages Functions with file-backed KV (`.wrangler/local-kv.json`).
- **Tests**: Node.js built-in test runner (`node --test tests/engine.test.mjs`).

## Directory Map
- `public/` — Static PWA assets, views, styles, service worker, and trip seed modules (`public/data/krabi-2026.mjs`, `baku-2027.mjs`, `antalya-2027.mjs`).
- `public/lib/engine.mjs` — Pure state engine: workspace schema v3, LWW multi-phone sync, PIN masking/redaction, shared core packing, todos, smart AI suggestions, voucher parser, ICS export.
- `functions/api/` — Cloudflare Pages Functions (`sync.js`, `events.js`, `connectors.js`).
- `scripts/dev-server.mjs` — Local dev server on port `8788`.
- `scripts/deploy-cloudflare.mjs` — Automated KV provisioning + Pages deployment script.
- `tests/engine.test.mjs` — Unit & API tests.

## Commands
- **Local Dev**: `npm run dev` (serves `http://localhost:8788`)
- **Test**: `npm test`
- **Build**: No build step required (zero-bundler native ES modules in `public/`).
- **Deploy to Cloudflare Pages**:
  - Automated (creates/binds `TRAVEL_OS_KV` + deploys): `npm run deploy`
  - Direct Wrangler: `npx wrangler pages deploy public --project-name travel-os --branch main`
