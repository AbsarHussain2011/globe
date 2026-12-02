import type { IncomingMessage, ServerResponse } from 'node:http';
import { config } from './config.js';
import { HttpError, clientIp, readJson, send } from './lib/respond.js';
import { limited } from './lib/ratelimit.js';
import { getEarthquakes, toFeedKey } from './providers/usgs.js';
import { getApod, getEonet, getNeo } from './providers/nasa.js';
import { getWeather, getWeatherForPlace } from './providers/weather.js';
import { getCountry, suggestCountries } from './providers/countries.js';
import { askJenus } from './jenus/agent.js';
import type { JenusRequest, StatusResponse } from '../shared/types.js';

type Handler = (url: URL) => Promise<unknown>;

const GET: Record<string, Handler> = {
  '/api/health': async () => ({ ok: true }), // Railway healthcheck: no upstream calls
  '/api/status': async (): Promise<StatusResponse> => ({
    ok: true,
    time: new Date().toISOString(),
    providers: { usgs: true, nasa: config.nasaKey !== 'DEMO_KEY' ? 'key' : 'demo-key', jenus: !!config.geminiKey },
  }),
  '/api/earthquakes': async (u) => getEarthquakes(toFeedKey(u.searchParams.get('feed'))),
  '/api/apod': async () => getApod(),
  '/api/eonet': async () => getEonet(),
  '/api/neo': async () => getNeo(),
  '/api/countries/suggest': async (u) => {
    const q = (u.searchParams.get('q') ?? '').trim().slice(0, 60);
    return q.length < 2 ? { data: [], fetchedAt: new Date().toISOString(), stale: false } : suggestCountries(q);
  },
  '/api/country': async (u) => {
    const q = (u.searchParams.get('q') ?? '').trim().slice(0, 80);
    const code = (u.searchParams.get('code') ?? '').trim().slice(0, 3);
    if (!q && !code) throw new HttpError(400, 'q or code required');
    return getCountry(code ? { code } : { q });
  },
  '/api/weather': async (u) => {
    const place = u.searchParams.get('place')?.trim().slice(0, 80);
    const lat = Number(u.searchParams.get('lat')), lon = Number(u.searchParams.get('lon'));
    if (place) return getWeatherForPlace(place, u.searchParams.get('cc')?.trim().slice(0, 2) || undefined);
    if (Number.isFinite(lat) && Number.isFinite(lon) && u.searchParams.has('lat')) return getWeather(lat, lon, `${lat.toFixed(2)}, ${lon.toFixed(2)}`);
    throw new HttpError(400, 'place or lat/lon required');
  },
};

export async function handleApi(req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
  if (req.method === 'POST' && url.pathname === '/api/jenus') {
    if (limited(clientIp(req))) throw new HttpError(429, 'Too many requests, slow down.');
    const body = await readJson<Partial<JenusRequest>>(req);
    if (!body.question || typeof body.question !== 'string') throw new HttpError(400, 'question required');
    send(res, 200, await askJenus({ ...body, question: body.question.slice(0, 1000) } as JenusRequest));
    return;
  }
  const handler = req.method === 'GET' ? GET[url.pathname] : undefined;
  if (!handler) throw new HttpError(req.method === 'GET' ? 404 : 405, 'Not found');
  send(res, 200, await handler(url));
}
