import { getEarthquakes, toFeedKey } from '../providers/usgs.js';
import { getApod, getEonet, getNeo } from '../providers/nasa.js';
import { getWeather, getWeatherForPlace } from '../providers/weather.js';
import { getCountry } from '../providers/countries.js';
import { haversineKm } from '../lib/geo.js';

type Args = Record<string, unknown>;
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 100) : undefined);

export interface Tool {
  label: string;
  declaration: { name: string; description: string; parameters?: unknown };
  run: (args: Args) => Promise<unknown>;
}

export const TOOLS: Tool[] = [
  {
    label: 'USGS earthquakes',
    declaration: {
      name: 'get_earthquakes',
      description: 'Live USGS earthquake data. Use for any question about earthquakes or seismic activity, globally or in a specific country/region.',
      parameters: {
        type: 'OBJECT',
        properties: {
          feed: { type: 'STRING', description: 'One of: hour, day, week, m25_day (M2.5+ last day), m45_week (M4.5+ last 7 days), significant_week. Default day.' },
          min_magnitude: { type: 'NUMBER', description: 'Only events at or above this magnitude.' },
          place_contains: { type: 'STRING', description: 'Case-insensitive text matched against the USGS place string, e.g. "Japan", "Alaska", "Chile".' },
          near_lat: { type: 'NUMBER', description: 'Latitude to search around (use with near_lon and radius_km).' },
          near_lon: { type: 'NUMBER', description: 'Longitude to search around.' },
          radius_km: { type: 'NUMBER', description: 'Radius in km for near_lat/near_lon (default 500).' },
          limit: { type: 'INTEGER', description: 'Max events to return, default 10, max 25.' },
        },
      },
    },
    run: async (a) => {
      const feed = toFeedKey(a.feed);
      const r = await getEarthquakes(feed);
      const minMag = num(a.min_magnitude) ?? -Infinity;
      const text = str(a.place_contains)?.toLowerCase();
      const lat = num(a.near_lat), lon = num(a.near_lon), radius = Math.min(num(a.radius_km) ?? 500, 5000);
      const limit = Math.min(Math.max(Math.round(num(a.limit) ?? 10), 1), 25);
      const matches = r.data.features.filter((f) => {
        if ((f.properties.mag ?? 0) < minMag) return false;
        if (text && !(f.properties.place ?? '').toLowerCase().includes(text)) return false;
        if (lat !== undefined && lon !== undefined && haversineKm(lat, lon, f.geometry.coordinates[1], f.geometry.coordinates[0]) > radius) return false;
        return true;
      });
      const top = [...matches].sort((x, y) => (y.properties.mag ?? 0) - (x.properties.mag ?? 0)).slice(0, limit);
      return {
        source: 'USGS Earthquake Hazards Program', feed, fetched_at: r.fetchedAt, stale: r.stale,
        total_in_feed: r.data.features.length, total_matching: matches.length,
        events: top.map((f) => ({
          magnitude: f.properties.mag, place: f.properties.place, time_utc: new Date(f.properties.time).toISOString(),
          depth_km: f.geometry.coordinates[2], url: f.properties.url,
        })),
      };
    },
  },
  {
    label: 'NASA EONET',
    declaration: {
      name: 'get_natural_events',
      description: 'Live NASA EONET natural events from the last 24h (wildfires, storms, volcanoes, floods, sea/lake ice...).',
      parameters: { type: 'OBJECT', properties: { category: { type: 'STRING', description: 'Optional category filter, e.g. Wildfires, Volcanoes, Severe Storms.' } } },
    },
    run: async (a) => {
      const r = await getEonet();
      const cat = str(a.category)?.toLowerCase();
      const events = r.data.events.filter((e) => !cat || e.categories.some((c) => c.title.toLowerCase().includes(cat)));
      return {
        source: 'NASA EONET', fetched_at: r.fetchedAt, stale: r.stale, total: events.length,
        events: events.slice(0, 25).map((e) => {
          const g = e.geometry.at(-1);
          return { title: e.title, category: e.categories[0]?.title, last_update_utc: g?.date, coordinates_lon_lat: g?.coordinates, link: e.link };
        }),
      };
    },
  },
  {
    label: 'NASA NeoWs',
    declaration: { name: 'get_near_earth_objects', description: "Today's NASA near-Earth objects (asteroids/comets) with size, speed and miss distance in lunar distances (LD)." },
    run: async () => {
      const r = await getNeo();
      const list = [...r.data].sort((a, b) => a.miss_ld - b.miss_ld);
      return {
        source: 'NASA NeoWs', fetched_at: r.fetchedAt, stale: r.stale, total: list.length,
        potentially_hazardous: list.filter((o) => o.hazardous).length, closest: list.slice(0, 10),
        note: '1 LD = average Earth-Moon distance (~384,400 km).',
      };
    },
  },
  {
    label: 'NASA APOD',
    declaration: { name: 'get_image_of_the_day', description: "NASA Astronomy Picture of the Day (today's image): title, date, explanation." },
    run: async () => {
      const r = await getApod();
      const a = r.data;
      return { source: 'NASA APOD', fetched_at: r.fetchedAt, title: a.title, date: a.date, media_type: a.media_type, explanation: a.explanation, credit: a.copyright, url: a.url };
    },
  },
  {
    label: 'Open-Meteo weather',
    declaration: {
      name: 'get_weather',
      description: 'Live weather + 3-day forecast for a place (city or country capital) or coordinates.',
      parameters: {
        type: 'OBJECT',
        properties: {
          place: { type: 'STRING', description: 'City name, e.g. "Karachi". Use this OR lat/lon.' },
          country_code: { type: 'STRING', description: 'Optional ISO-3166 alpha-2 code to disambiguate the place, e.g. PK.' },
          lat: { type: 'NUMBER' }, lon: { type: 'NUMBER' },
        },
      },
    },
    run: async (a) => {
      const lat = num(a.lat), lon = num(a.lon), place = str(a.place);
      const r = place ? await getWeatherForPlace(place, str(a.country_code)) : lat !== undefined && lon !== undefined ? await getWeather(lat, lon, `${lat.toFixed(2)}, ${lon.toFixed(2)}`) : null;
      if (!r) return { error: 'Provide a place name or lat/lon.' };
      return { source: 'Open-Meteo', fetched_at: r.fetchedAt, ...r.data };
    },
  },
  {
    label: 'REST Countries',
    declaration: {
      name: 'get_country_info',
      description: 'Facts about a country: capital, population, area, languages, currencies, region, coordinates.',
      parameters: { type: 'OBJECT', properties: { country: { type: 'STRING', description: 'Country name or ISO code.' } }, required: ['country'] },
    },
    run: async (a) => {
      const q = str(a.country);
      if (!q) return { error: 'country required' };
      const r = await getCountry(q.length === 2 ? { code: q } : { q });
      const { geometry: _geometry, ...info } = r.data; // never send the big polygon to the model
      return { source: 'REST Countries', ...info };
    },
  },
];

export const TOOL_BY_NAME = new Map(TOOLS.map((t) => [t.declaration.name, t]));
