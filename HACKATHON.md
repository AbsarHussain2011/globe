# Left for the hackathon (customization checklist)

The base is deploy-ready. These are intentionally left for you, with the exact file to touch:

1. **Theme / pitch**: `client/src/config/branding.ts` (name, tagline, Jenus greeting + suggested prompts, rotation speed, map style). Page `<title>` and header are driven from it.
2. **Jenus personality / story**: `server/jenus/persona.ts` (disaster response, climate, space safety...).
3. **New live-data tools for Jenus** (biggest "wow" lever): add an entry to `server/jenus/tools.ts` (`declaration` + `run`). Jenus picks it up automatically. Ideas: air quality (Open-Meteo), ISS position, wildfires (NASA FIRMS), news.
4. **KPI cards / labels**: `client/index.html` (`#kpis`) and the render functions in `client/src/ui/*.ts`.
5. **Jenus "Daily Briefing" button**: Reports panel in `client/index.html`; call `askJenus(...)` from `client/src/ui/jenus.ts`.
6. **Globe layers**: `client/src/globe.ts` (heatmap, plate boundaries, alerts).
7. **Colours / fonts**: `tailwind.config.ts` (`theme.extend.colors`) and `client/src/styles.css`.

## Before demo
- `npm install` once and commit `package-lock.json`.
- Set Railway variables (`GEMINI_API_KEY`, `NASA_API_KEY`); never commit `.env`.
- Test: search a country (e.g. Pakistan, Japan), click "Ask Jenus about ...", open Image of the Day.
- Public APIs used without keys: USGS, EONET, Open-Meteo, REST Countries, Nominatim (1 req/s policy, results are cached 24h).
