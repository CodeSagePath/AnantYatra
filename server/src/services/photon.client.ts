import { createPoliteClient, GEOCODER_USER_AGENT } from '../utils/polite-client.js';

const PHOTON_URL = (process.env.PHOTON_URL ?? 'https://photon.komoot.io').replace(/\/+$/, '');

// Public instance: "be fair". 4 req/s max from the whole app, 6 h cache.
const photon = createPoliteClient({
  minIntervalMs: 250,
  maxWaiting: 20,
  ttlMs: 6 * 60 * 60 * 1000,
  maxEntries: 2_000,
  timeoutMs: 6_000,
});

export interface PhotonProperties {
  name?: string;
  housenumber?: string;
  street?: string;
  locality?: string;
  district?: string;
  city?: string;
  county?: string;
  state?: string;
  country?: string;
  countrycode?: string;
  osm_key?: string;
  osm_value?: string;
  type?: string;
}

export interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: PhotonProperties;
}

/** GET {PHOTON_URL}/api — always returns an array (empty when the reply has no features). */
export const photonSearch = async (params: Record<string, string>): Promise<PhotonFeature[]> => {
  const url = new URL(`${PHOTON_URL}/api`);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  const body = await photon.getJson<{ features?: PhotonFeature[] }>(url, { 'User-Agent': GEOCODER_USER_AGENT });
  return Array.isArray(body?.features) ? body.features : [];
};

