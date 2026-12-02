import { cached } from '../lib/cache.js';
import { getJson } from '../lib/http.js';
import { HttpError } from '../lib/respond.js';
import type { CountryInfo, CountrySuggestion } from '../../shared/types.js';

interface RcCountry {
  name: { common: string; official: string };
  cca2: string;
  capital?: string[];
  region?: string;
  population?: number;
  area?: number;
  latlng?: [number, number];
  flags?: { png?: string };
  languages?: Record<string, string>;
  currencies?: Record<string, { name: string; symbol?: string }>;
}

// REST Countries allows max 10 fields per request.
const FIELDS = 'name,cca2,capital,region,population,area,latlng,flags,languages,currencies';
const RC = 'https://restcountries.com/v3.1';

async function rcLookup(q: string): Promise<RcCountry[]> {
  const enc = encodeURIComponent(q);
  try {
    return await getJson<RcCountry[]>(`${RC}/name/${enc}?fullText=true&fields=${FIELDS}`);
  } catch (e) {
    if (!(e instanceof HttpError) || e.status !== 404) throw e;
  }
  return getJson<RcCountry[]>(`${RC}/name/${enc}?fields=${FIELDS}`);
}

export const suggestCountries = (q: string) =>
  cached(`suggest:${q.toLowerCase()}`, 24 * 3600_000, async (): Promise<CountrySuggestion[]> => {
    let list: { name: { common: string }; cca2: string; region?: string }[];
    try {
      list = await getJson(`${RC}/name/${encodeURIComponent(q)}?fields=name,cca2,region`);
    } catch (e) {
      if (e instanceof HttpError && e.status === 404) return [];
      throw e;
    }
    const lq = q.toLowerCase();
    return list
      .map((c) => ({ name: c.name.common, code: c.cca2, region: c.region }))
      .sort((a, b) => Number(b.name.toLowerCase().startsWith(lq)) - Number(a.name.toLowerCase().startsWith(lq)) || a.name.localeCompare(b.name))
      .slice(0, 6);
  });

function pickBest(list: RcCountry[], q: string): RcCountry {
  const lq = q.toLowerCase();
  return (
    list.find((c) => c.name.common.toLowerCase() === lq || c.cca2.toLowerCase() === lq) ??
    list.find((c) => c.name.official.toLowerCase() === lq) ??
    [...list].sort((a, b) => (b.population ?? 0) - (a.population ?? 0))[0]
  );
}

interface NominatimHit {
  lat: string; lon: string;
  boundingbox: [string, string, string, string]; // south, north, west, east
  geojson?: { type: string; coordinates: unknown };
}

async function border(name: string, code?: string): Promise<{ bbox: CountryInfo['bbox']; geometry?: CountryInfo['geometry'] } | null> {
  try {
    const cc = code ? `&countrycodes=${code.toLowerCase()}` : '';
    const hits = await getJson<NominatimHit[]>(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&featuretype=country&accept-language=en&polygon_geojson=1&polygon_threshold=0.1${cc}&q=${encodeURIComponent(name)}`,
      {}, 10_000,
    );
    const h = hits[0];
    if (!h) return null;
    const [s, n, w, e] = h.boundingbox.map(Number);
    const geometry = h.geojson && JSON.stringify(h.geojson).length < 600_000 ? h.geojson : undefined;
    return { bbox: [w, s, e, n], geometry };
  } catch {
    return null; // border is a nice-to-have; fall back to centre + estimated bbox
  }
}

/** Resolve a country by name or ISO code: facts (REST Countries) + border polygon (Nominatim). Cached 24h. */
export const getCountry = (ref: { q?: string; code?: string }) => {
  const key = (ref.code ?? ref.q ?? '').trim();
  if (!key) throw new HttpError(400, 'q or code required');
  return cached(`country:${key.toLowerCase()}`, 24 * 3600_000, async (): Promise<CountryInfo> => {
    let rc: RcCountry | undefined;
    try {
      if (ref.code) {
        const r = await getJson<RcCountry | RcCountry[]>(`${RC}/alpha/${encodeURIComponent(ref.code)}?fields=${FIELDS}`);
        rc = Array.isArray(r) ? r[0] : r;
      } else {
        rc = pickBest(await rcLookup(key), key);
      }
    } catch (e) {
      if (!(e instanceof HttpError) || e.status !== 404) {
        // REST Countries down: still try the border lookup alone below
        rc = undefined;
      } else {
        throw new HttpError(404, `Country not found: ${key}`);
      }
    }

    const name = rc?.name.common ?? key;
    const b = await border(name, rc?.cca2);
    if (!rc && !b) throw new HttpError(502, 'Country lookup services unavailable');

    const [lat, lon] = rc?.latlng ?? [0, 0];
    const half = Math.min(40, Math.max(1.5, Math.sqrt(rc?.area ?? 40_000) / 111 / 2));
    const bbox: CountryInfo['bbox'] = b?.bbox ?? [lon - half, lat - half, lon + half, lat + half];
    return {
      name,
      officialName: rc?.name.official,
      code: rc?.cca2 ?? '',
      capital: rc?.capital?.[0],
      region: rc?.region,
      population: rc?.population,
      area: rc?.area,
      languages: Object.values(rc?.languages ?? {}),
      currencies: Object.values(rc?.currencies ?? {}).map((c) => `${c.name}${c.symbol ? ' (' + c.symbol + ')' : ''}`),
      flagPng: rc?.flags?.png,
      lat: rc?.latlng ? lat : (bbox[1] + bbox[3]) / 2,
      lon: rc?.latlng ? lon : (bbox[0] + bbox[2]) / 2,
      bbox,
      geometry: b?.geometry,
    };
  });
};
