import { createPoliteClient, GEOCODER_USER_AGENT } from '../utils/polite-client.js';

export { GeocoderBusyError } from '../utils/polite-client.js';

const NOMINATIM_URL = (process.env.NOMINATIM_URL ?? 'https://nominatim.openstreetmap.org').replace(/\/+$/, '');

const nominatim = createPoliteClient({
  minIntervalMs: 1_100,
  maxWaiting: 10,
  ttlMs: 24 * 60 * 60 * 1000,
  maxEntries: 2_000,
  timeoutMs: 10_000,
});

/** GET {NOMINATIM_URL}{path}?params — cached 24 h, max 1 req/s. Pass `accept-language` as a param (it's part of the cache key). */
export const nominatimGet = <T>(path: '/search' | '/reverse', params: Record<string, string>): Promise<T> => {
  const url = new URL(`${NOMINATIM_URL}${path}`);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  return nominatim.getJson<T>(url, { 'User-Agent': GEOCODER_USER_AGENT, 'Accept-Language': 'en' });
};

/** ~100 m precision: nearby reverse lookups share one cache entry. */
export const roundCoordinate = (value: number): string => value.toFixed(3);
