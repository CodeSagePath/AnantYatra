import { Waypoint } from '../services/routing.service.js';

export interface SavedWaypoint extends Waypoint {
  date?: string;
  stayDuration?: string;
  isRestDay?: boolean;
  notes?: string;
}

const DEFAULT_MAX_WAYPOINTS = 25;
const ALLOWED_COSTINGS = new Set(['auto', 'truck', 'motorcycle', 'bicycle', 'pedestrian', 'motor_scooter']);

const maxWaypoints = (): number => {
  const configured = Number(process.env.MAX_WAYPOINTS);
  return Number.isInteger(configured) && configured >= 2 ? configured : DEFAULT_MAX_WAYPOINTS;
};

export const isValidCoordinate = (lat: unknown, lon: unknown): boolean =>
  typeof lat === 'number' && typeof lon === 'number' &&
  Number.isFinite(lat) && Number.isFinite(lon) &&
  lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;

const toWaypoint = (value: unknown, index: number): SavedWaypoint | undefined => {
  const point = value as {
    lat?: unknown;
    lon?: unknown;
    name?: unknown;
    date?: unknown;
    stayDuration?: unknown;
    isRestDay?: unknown;
    notes?: unknown;
  } | null;
  if (!point || !isValidCoordinate(point.lat, point.lon)) return undefined;
  const name = typeof point.name === 'string' && point.name.trim() ? point.name.trim().slice(0, 200) : `Waypoint ${index + 1}`;
  const date = typeof point.date === 'string' && point.date.trim() ? point.date.trim().slice(0, 32) : undefined;
  const stayDuration = typeof point.stayDuration === 'string' && point.stayDuration.trim() ? point.stayDuration.trim().slice(0, 32) : undefined;
  const isRestDay = typeof point.isRestDay === 'boolean' ? point.isRestDay : undefined;
  const notes = typeof point.notes === 'string' && point.notes.trim() ? point.notes.trim().slice(0, 500) : undefined;

  return {
    lat: point.lat as number,
    lon: point.lon as number,
    name,
    ...(date !== undefined ? { date } : {}),
    ...(stayDuration !== undefined ? { stayDuration } : {}),
    ...(isRestDay !== undefined ? { isRestDay } : {}),
    ...(notes !== undefined ? { notes } : {}),
  };
};

/** Returns clean waypoints, or undefined when the list is missing, too short, too long or has a bad point. */
export const readWaypoints = (value: unknown): SavedWaypoint[] | undefined => {
  if (!Array.isArray(value) || value.length < 2 || value.length > maxWaypoints()) return undefined;
  const waypoints = value.map(toWaypoint);
  return waypoints.every(Boolean) ? (waypoints as SavedWaypoint[]) : undefined;
};

/** Accepts messy input ("Auto ", "CAR") and falls back to 'auto'. Unknown modes return undefined. */
export const readCosting = (value: unknown): string | undefined => {
  if (value === undefined || value === null || value === '') return 'auto';
  if (typeof value !== 'string') return undefined;
  const cleaned = value.trim().toLowerCase();
  const synonyms: Record<string, string> = {
    car: 'auto',
    drive: 'auto',
    walk: 'pedestrian',
    scooter: 'motor_scooter',
    bike: 'motorcycle',
    'two-wheeler': 'motorcycle',
    '2-wheeler': 'motorcycle',
    cycle: 'bicycle',
  };
  const normalised = synonyms[cleaned] ?? cleaned;
  return ALLOWED_COSTINGS.has(normalised) ? normalised : undefined;
};

export const MAX_STATE_LOOKUPS = 25;

