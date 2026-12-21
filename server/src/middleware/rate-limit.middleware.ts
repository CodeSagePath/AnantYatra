import { Request, Response, NextFunction } from 'express';

interface Bucket {
  count: number;
  resetAt: number;
}

interface LimitOptions {
  windowMs: number;
  max: number;
}

const MAX_TRACKED_KEYS = 10_000;
const buckets = new Map<string, Bucket>();

const removeExpiredBuckets = (now: number): void => {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
};

const nextBucket = (key: string, windowMs: number, now: number): Bucket => {
  const current = buckets.get(key);
  if (current && current.resetAt > now) return { ...current, count: current.count + 1 };
  return { count: 1, resetAt: now + windowMs };
};

// In-memory is enough: the API runs as ONE pm2 process. If you ever run it in cluster mode, move this to Redis.
export const rateLimit = (name: string, { windowMs, max }: LimitOptions) =>
  (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    if (buckets.size > MAX_TRACKED_KEYS) removeExpiredBuckets(now);

    const key = `${name}:${req.ip ?? 'unknown'}`;
    const bucket = nextBucket(key, windowMs, now);
    buckets.set(key, bucket);

    if (bucket.count > max) {
      res.setHeader('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)));
      return res.status(429).json({ errorCode: 'rate_limited' });
    }
    return next();
  };

export const resetRateLimitsForTests = (): void => buckets.clear();

