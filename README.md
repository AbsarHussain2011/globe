# GlobeOver — Live Global Intelligence

Node + TypeScript backend, Vite + TypeScript + Tailwind frontend, open-source MapLibre globe, NASA Image of the Day, and **Jenus**, an AI agent that fetches live data before it answers.

## What's inside
- **Globe**: MapLibre GL (open source) in globe projection, slow continuous rotation (pauses on touch/popup/country focus).
- **Country search**: type any country in the top search box → globe flies there, border highlighted, country card (facts, live weather, quakes), Jenus prompts adapt.
- **Jenus**: Gemini function-calling. On every question it calls live tools (USGS quakes, NASA EONET, NASA NeoWs, NASA APOD, Open-Meteo weather, REST Countries) and answers only from that data.
- **Image of the Day**: NASA APOD panel with full-size lightbox.
- Quake monitor, NEO list, Earth Observation (GIBS), CSV/PDF export, source-health indicators.

## Run locally (Node 20+)
    cp .env.example .env      # add GEMINI_API_KEY (aistudio.google.com) and optionally NASA_API_KEY
    npm install
    npm run dev               # UI: http://localhost:5173  (API proxied to :3000)

Production-style:

    npm run build && npm start   # http://localhost:3000

`npm run typecheck` checks both server and client.

## Deploy on Railway
1. Push this folder to GitHub (commit `package-lock.json` after your first `npm install`).
2. Railway → New Project → Deploy from GitHub repo. `railway.json` already sets start command + healthcheck (`/api/health`).
3. Variables tab: `GEMINI_API_KEY` (required for Jenus), `NASA_API_KEY` (recommended), `CONTACT_EMAIL` (optional, for Nominatim's User-Agent policy).
4. Settings → Networking → Generate Domain. Done. Railway injects `PORT`; the server binds `0.0.0.0`.

Without keys the app still runs: map, quakes, NASA (DEMO_KEY), country search work; only Jenus needs `GEMINI_API_KEY`.

## Structure
    server/            Node + TS API (no framework): routes, providers, Jenus agent + tools, static server
    server/jenus/      persona.ts (edit prompt), tools.ts (live-data tools), agent.ts (Gemini loop)
    client/            Vite app: index.html, src/ (globe.ts, ui/*, config/branding.ts, styles.css)
    shared/types.ts    API types used by both sides
    railway.json       Railway deploy config
    HACKATHON.md       what is intentionally left for you to customize
