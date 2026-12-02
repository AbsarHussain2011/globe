import { config } from '../config.js';
import { HttpError } from './respond.js';

export async function getJson<T>(url: string, init: RequestInit = {}, timeoutMs = 12_000): Promise<T> {
  const r = await fetch(url, {
    ...init,
    headers: { 'User-Agent': config.userAgent, Accept: 'application/json', ...(init.headers as Record<string, string> | undefined) },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!r.ok) throw new HttpError(r.status === 404 ? 404 : 502, `${new URL(url).host} responded ${r.status}`);
  return (await r.json()) as T;
}
