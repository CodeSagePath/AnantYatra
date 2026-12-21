import { Request } from 'express';

// Valhalla's narrative languages.
const VALHALLA_LANGUAGES = [
  'bg-BG', 'ca-ES', 'cs-CZ', 'da-DK', 'de-DE', 'el-GR', 'en-GB', 'en-US', 'es-ES', 'et-EE', 'fi-FI', 'fr-FR',
  'hi-IN', 'hu-HU', 'it-IT', 'ja-JP', 'nb-NO', 'nl-NL', 'pl-PL', 'pt-BR', 'pt-PT', 'ro-RO', 'ru-RU', 'sk-SK',
  'sl-SI', 'sv-SE', 'tr-TR', 'uk-UA',
];
const PREFERRED_BY_PREFIX: Record<string, string> = { en: 'en-US', hi: 'hi-IN', pt: 'pt-PT' };
const FALLBACK_LANGUAGE = 'en-US';

export interface DirectionsRequest {
  language: string;
}

/** "hi", "HI-in", "hi-IN,hi;q=0.9", "en_IN" → a tag Valhalla knows. Unknown → en-US. */
export const toValhallaLanguage = (value: unknown): string => {
  const first = typeof value === 'string' ? value.split(',')[0].split(';')[0].trim().replace('_', '-') : '';
  const exact = VALHALLA_LANGUAGES.find((tag) => tag.toLowerCase() === first.toLowerCase());
  if (exact) return exact;
  const prefix = first.slice(0, 2).toLowerCase();
  return PREFERRED_BY_PREFIX[prefix] ?? VALHALLA_LANGUAGES.find((tag) => tag.startsWith(`${prefix}-`)) ?? FALLBACK_LANGUAGE;
};

const listOf = (value: unknown): string[] =>
  (Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [])
    .map((item) => String(item).trim().toLowerCase());

const wantsManeuvers = (req: Request): boolean =>
  [...listOf(req.query.include), ...listOf(req.body?.include)].some((item) => item.startsWith('maneuver') || item === 'directions') ||
  req.body?.includeManeuvers === true;

/** Directions are opt-in: `?include=maneuvers` or body `include: ["maneuvers"]`. Returns undefined when not asked. */
export const readDirectionsRequest = (req: Request): DirectionsRequest | undefined =>
  wantsManeuvers(req)
    ? { language: toValhallaLanguage(req.body?.language ?? req.query.lang ?? req.headers['accept-language']) }
    : undefined;

