const NOMINATIM_URL = (process.env.NOMINATIM_URL ?? 'https://nominatim.openstreetmap.org').replace(/\/+$/, '');
const USER_AGENT = process.env.GEOCODER_USER_AGENT ?? 'AnantYatra/1.0 (+https://anantyatra.codesagepath.dev)';
const MIN_INTERVAL_MS = 1_100;
const MAX_WAITING = 10;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX_ENTRIES = 2_000;

export class GeocoderBusyError extends Error {
  constructor() {
    super('geocoder_busy');
    this.name = 'GeocoderBusyError';
  }
}

const cache = new Map<string, { value: unknown; expiresAt: number }>();
let queueTail: Promise<void> = Promise.resolve();
let lastRequestAt = 0;
let waiting = 0;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const readCache = (key: string): unknown => {
  const hit = cache.get(key);
  if (!hit) return undefined;
  if (hit.expiresAt > Date.now()) return hit.value;
  cache.delete(key);
  return undefined;
};

const writeCache = (key: string, value: unknown): void => {
  if (cache.size >= CACHE_MAX_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
};

/** Runs tasks one at a time, at least MIN_INTERVAL_MS apart, across the whole server. */
const inQueue = <T>(task: () => Promise<T>): Promise<T> => {
  if (waiting >= MAX_WAITING) return Promise.reject(new GeocoderBusyError());
  waiting += 1;
  const run = queueTail.then(async () => {
    const delay = lastRequestAt + MIN_INTERVAL_MS - Date.now();
    if (delay > 0) await sleep(delay);
    lastRequestAt = Date.now();
    return task();
  });
  queueTail = run.then(() => undefined, () => undefined);
  return run.finally(() => { waiting -= 1; });
};

const fetchJson = async <T>(url: URL): Promise<T> => {
  const response = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'en' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`geocoder_http_${response.status}`);
  return (await response.json()) as T;
};

/** GET {NOMINATIM_URL}{path}?params — cached for 24 h, rate limited, shared by every user. */
export const nominatimGet = async <T>(path: '/search' | '/reverse', params: Record<string, string>): Promise<T> => {
  const url = new URL(`${NOMINATIM_URL}${path}`);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  const key = url.toString();

  const cached = readCache(key);
  if (cached !== undefined) return cached as T;

  const value = await inQueue(() => fetchJson<T>(url));
  writeCache(key, value);
  return value;
};

/** ~100 m precision: nearby reverse lookups share one cache entry. */
export const roundCoordinate = (value: number): string => value.toFixed(3);

