export class GeocoderBusyError extends Error {
  constructor() {
    super('geocoder_busy');
    this.name = 'GeocoderBusyError';
  }
}

export const GEOCODER_USER_AGENT =
  process.env.GEOCODER_USER_AGENT ?? 'AnantYatra/1.0 (+https://anantyatra.codesagepath.dev)';

interface PoliteClientOptions {
  minIntervalMs: number;
  maxWaiting: number;
  ttlMs: number;
  maxEntries: number;
  timeoutMs: number;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** A cached, one-at-a-time HTTP JSON client. Each instance has its own queue and cache. */
export const createPoliteClient = (options: PoliteClientOptions) => {
  const cache = new Map<string, { value: unknown; expiresAt: number }>();
  let queueTail: Promise<void> = Promise.resolve();
  let lastRequestAt = 0;
  let waiting = 0;

  const readCache = (key: string): unknown => {
    const hit = cache.get(key);
    if (!hit) return undefined;
    if (hit.expiresAt > Date.now()) return hit.value;
    cache.delete(key);
    return undefined;
  };

  const writeCache = (key: string, value: unknown): void => {
    if (cache.size >= options.maxEntries) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey !== undefined) cache.delete(oldestKey);
    }
    cache.set(key, { value, expiresAt: Date.now() + options.ttlMs });
  };

  const inQueue = <T>(task: () => Promise<T>): Promise<T> => {
    if (waiting >= options.maxWaiting) return Promise.reject(new GeocoderBusyError());
    waiting += 1;
    const run = queueTail.then(async () => {
      const delay = lastRequestAt + options.minIntervalMs - Date.now();
      if (delay > 0) await sleep(delay);
      lastRequestAt = Date.now();
      return task();
    });
    queueTail = run.then(() => undefined, () => undefined);
    return run.finally(() => { waiting -= 1; });
  };

  const fetchJson = async <T>(url: URL, headers: Record<string, string>): Promise<T> => {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(options.timeoutMs) });
    if (!response.ok) throw new Error(`geocoder_http_${response.status}`);
    return (await response.json()) as T;
  };

  const getJson = async <T>(url: URL, headers: Record<string, string>): Promise<T> => {
    const key = url.toString();
    const cached = readCache(key);
    if (cached !== undefined) return cached as T;
    const value = await inQueue(() => fetchJson<T>(url, headers));
    writeCache(key, value);
    return value;
  };

  return { getJson };
};

