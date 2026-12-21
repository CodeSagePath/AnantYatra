import { randomBytes } from 'node:crypto';

/** 128 random bits, URL-safe. Old cuid links stay valid; only new links use this. */
export const newShareToken = (): string => randomBytes(16).toString('base64url');

/** "asha.k@example.com" → "asha.k". Never returns the domain. */
export const displayNameFromEmail = (email: string | null | undefined): string => {
  const localPart = (email ?? '').split('@')[0]?.trim();
  return localPart ? localPart.slice(0, 40) : 'AnantYatra Traveler';
};

/** Share tokens are 16–40 URL-safe characters. Reject anything else before touching the DB. */
export const isPlausibleShareToken = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{16,40}$/.test(value);

