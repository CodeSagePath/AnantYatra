import { DEFAULT_ROUTE_OPTIONS, RouteOptions } from '../services/routing.service.js';

const TRUE_WORDS = new Set(['true', 'yes', 'on', '1', 'y']);
const MAX_ALTERNATES = 2;

const readFlag = (value: unknown): boolean =>
  value === true || value === 1 || (typeof value === 'string' && TRUE_WORDS.has(value.trim().toLowerCase()));

const readSmallInt = (value: unknown, max: number): number => {
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? Math.min(max, Math.max(0, number)) : 0;
};

const readAvoidList = (value: unknown): string[] =>
  (Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [])
    .map((item) => String(item).trim().toLowerCase().replace(/s$/, ''));

/** Never fails: anything unreadable becomes the default. Accepts {avoidTolls:"yes"} or {avoid:["tolls","ferry"]}. */
export const readRouteOptions = (value: unknown): RouteOptions => {
  if (!value || typeof value !== 'object') return DEFAULT_ROUTE_OPTIONS;
  const input = value as Record<string, unknown>;
  const avoid = readAvoidList(input.avoid);
  return {
    avoidTolls: readFlag(input.avoidTolls) || avoid.includes('toll'),
    avoidHighways: readFlag(input.avoidHighways) || avoid.includes('highway'),
    avoidFerries: readFlag(input.avoidFerries) || avoid.includes('ferry') || avoid.includes('ferrie'),
    alternates: readSmallInt(input.alternates, MAX_ALTERNATES),
    chosenAlternative: readSmallInt(input.chosenAlternative, MAX_ALTERNATES),
  };
};

