const MAX_EXPIRY_DAYS = 365;
const DAY_MS = 24 * 60 * 60 * 1000;
const TRUE_WORDS = new Set(['true', '1', 'yes', 'on', 'public', 'enabled', 'shared']);
const FALSE_WORDS = new Set(['false', '0', 'no', 'off', 'private', 'disabled', 'hidden']);
const NEVER_WORDS = new Set(['', 'never', 'none', 'no', 'off', '0', 'null', 'forever']);

export interface ShareFields {
  shareToken: string;
  shareEnabled: boolean;
  shareExpiresAt: Date | null;
}

export type ExpiryChange = { change: false } | { change: true; expiresAt: Date | null };

const normalizeWord = (value: unknown): string => String(value ?? '').trim().toLowerCase();

/** Accepts true/false, "on"/"off", "public"/"private", 1/0. Undefined means "not sent, keep as is". */
export const readShareEnabled = (value: unknown): boolean | undefined => {
  if (typeof value === 'boolean') return value;
  const word = normalizeWord(value);
  if (TRUE_WORDS.has(word)) return true;
  if (FALSE_WORDS.has(word)) return false;
  return undefined;
};

/** expiresInDays: 7, "7", " 7 days ", "never", null. Out-of-range numbers are clamped to 1–365. */
export const readExpiryChange = (value: unknown, now: Date): ExpiryChange => {
  if (value === undefined) return { change: false };
  const word = normalizeWord(value);
  if (NEVER_WORDS.has(word)) return { change: true, expiresAt: null };
  const days = Number.parseInt(word, 10);
  if (!Number.isFinite(days)) return { change: false };
  const clampedDays = Math.min(Math.max(days, 1), MAX_EXPIRY_DAYS);
  return { change: true, expiresAt: new Date(now.getTime() + clampedDays * DAY_MS) };
};

export const isShareActive = (item: Pick<ShareFields, 'shareEnabled' | 'shareExpiresAt'>, now: Date): boolean =>
  item.shareEnabled && (!item.shareExpiresAt || item.shareExpiresAt.getTime() > now.getTime());

