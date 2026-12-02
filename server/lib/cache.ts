import type { Cached } from '../../shared/types.js';

interface Entry { at: number; value: Cached<unknown> }
const store = new Map<string, Entry>();
const inflight = new Map<string, Promise<Cached<unknown>>>();
const MAX_ENTRIES = 600;

/** TTL cache with in-flight de-duplication. Serves stale data if the upstream fails. */
export async function cached<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<Cached<T>> {
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return { ...(hit.value as Cached<T>), cached: true };

  const running = inflight.get(key);
  if (running) return running as Promise<Cached<T>>;

  const p = (async (): Promise<Cached<T>> => {
    try {
      const data = await loader();
      const value: Cached<T> = { data, fetchedAt: new Date().toISOString(), stale: false };
      store.set(key, { at: Date.now(), value });
      if (store.size > MAX_ENTRIES) store.delete(store.keys().next().value as string);
      return value;
    } catch (err) {
      if (hit) return { ...(hit.value as Cached<T>), stale: true, error: err instanceof Error ? err.message : String(err) };
      throw err;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, p);
  return p;
}
