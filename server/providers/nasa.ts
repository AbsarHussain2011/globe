import { config } from '../config.js';
import { cached } from '../lib/cache.js';
import { getJson } from '../lib/http.js';
import type { Apod, EonetResponse, NeoObject } from '../../shared/types.js';

/** NASA's APOD endpoint is flaky (intermittent 500s), so try a few variants before giving up. */
export const getApod = () =>
  cached('apod', 6 * 3600_000, async () => {
    const base = `https://api.nasa.gov/planetary/apod?api_key=${config.nasaKey}`;
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    let lastErr: unknown;
    for (const url of [`${base}&thumbs=true`, base, `${base}&date=${yesterday}`]) {
      try {
        return await getJson<Apod>(url, {}, 15_000);
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr;
  });

export const getEonet = () =>
  cached('eonet', 10 * 60_000, () => getJson<EonetResponse>('https://eonet.gsfc.nasa.gov/api/v3/events?days=1&status=all'));

interface RawNeo {
  name: string;
  is_potentially_hazardous_asteroid: boolean;
  nasa_jpl_url?: string;
  estimated_diameter: { meters: { estimated_diameter_max: number } };
  close_approach_data: { close_approach_date: string; miss_distance: { lunar: string }; relative_velocity: { kilometers_per_second: string } }[];
}

export const getNeo = () => {
  const d = new Date().toISOString().slice(0, 10);
  return cached(`neo:${d}`, 30 * 60_000, async (): Promise<NeoObject[]> => {
    const raw = await getJson<{ near_earth_objects: Record<string, RawNeo[]> }>(
      `https://api.nasa.gov/neo/rest/v1/feed?start_date=${d}&end_date=${d}&api_key=${config.nasaKey}`,
    );
    return Object.values(raw.near_earth_objects)
      .flat()
      .flatMap((o) => {
        const c = o.close_approach_data[0];
        if (!c) return [];
        return [{
          name: o.name.replace(/[()]/g, '').trim(),
          hazardous: o.is_potentially_hazardous_asteroid,
          diameter_m: Math.round(o.estimated_diameter.meters.estimated_diameter_max),
          miss_ld: Number(c.miss_distance.lunar),
          speed_kms: Number(Number(c.relative_velocity.kilometers_per_second).toFixed(1)),
          date: c.close_approach_date,
          url: o.nasa_jpl_url,
        }];
      });
  });
};
