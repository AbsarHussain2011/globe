import type { Apod, CountryInfo, EonetEvent, NeoObject, QuakeFeature } from '../../shared/types';

export const state = {
  quakes: [] as QuakeFeature[],
  neo: [] as NeoObject[],
  apod: null as Apod | null,
  eonet: [] as EonetEvent[],
  feed: 'day',
  minmag: 0,
  q: '',
  refreshMs: 120_000,
  country: null as CountryInfo | null,
};

export const FEED_LABEL: Record<string, string> = {
  day: '24h', hour: '1h', week: '7d', m25_day: 'M2.5+ 24h', m45_week: 'M4.5+ 7d', significant_week: 'Significant 7d',
};

/** Quakes passing the min-magnitude and text filters. */
export function filteredQuakes(): QuakeFeature[] {
  const q = state.q.toLowerCase();
  return state.quakes.filter((f) => (f.properties.mag ?? 0) >= state.minmag && (!q || (f.properties.place ?? '').toLowerCase().includes(q)));
}

/** Quakes that fall inside the selected country (place text match or inside its bbox). */
export function countryQuakes(): QuakeFeature[] {
  const c = state.country;
  if (!c) return [];
  const [w, s, e, n] = c.bbox;
  const bboxOk = e - w < 120; // huge/antimeridian boxes (Russia, USA...) are unreliable: use the name only
  const name = c.name.toLowerCase();
  return state.quakes.filter((f) => {
    const [lon, lat] = f.geometry.coordinates;
    return (f.properties.place ?? '').toLowerCase().includes(name) || (bboxOk && lon >= w && lon <= e && lat >= s && lat <= n);
  });
}
