import { cached } from '../lib/cache.js';
import { getJson } from '../lib/http.js';
import type { QuakeCollection } from '../../shared/types.js';

export const USGS_FEEDS = {
  hour: 'all_hour',
  day: 'all_day',
  week: 'all_week',
  m25_day: '2.5_day',
  m45_week: '4.5_week',
  significant_week: 'significant_week',
} as const;
export type FeedKey = keyof typeof USGS_FEEDS;

export const toFeedKey = (v: unknown): FeedKey => (typeof v === 'string' && v in USGS_FEEDS ? (v as FeedKey) : 'day');

export const getEarthquakes = (feed: FeedKey) =>
  cached(`eq:${feed}`, 60_000, () =>
    getJson<QuakeCollection>(`https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/${USGS_FEEDS[feed]}.geojson`),
  );
