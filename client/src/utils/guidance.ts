import type { RouteManeuver } from '../types';

export interface Position {
  lat: number;
  lon: number;
}

const EARTH_RADIUS_M = 6_371_000;
const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

export const distanceMeters = (a: Position, b: Position): number => {
  const dLat = toRadians(b.lat - a.lat);
  const dLon = toRadians(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
};

/** How early to speak, by mode. Estimates: ~10 s ahead at typical speeds. */
export const announceDistanceMeters = (costing: string): number =>
  ({ pedestrian: 30, bicycle: 60, motor_scooter: 150, motorcycle: 250 } as Record<string, number>)[costing] ?? 300;

/** First not-yet-spoken maneuver whose start point is within `thresholdM`. Returns its index, or -1. */
export const findManeuverToAnnounce = (
  maneuvers: RouteManeuver[],
  points: Array<[number, number]>,
  position: Position,
  spoken: ReadonlySet<number>,
  thresholdM: number,
): number =>
  maneuvers.findIndex((maneuver, index) => {
    const point = points[maneuver.beginShapeIndex];
    return !spoken.has(index) && point !== undefined && distanceMeters(position, { lat: point[0], lon: point[1] }) <= thresholdM;
  });

/** True when the closest route point is further than `toleranceM`. Checks every 5th point to stay fast. */
export const isOffRoute = (points: Array<[number, number]>, position: Position, toleranceM = 120): boolean =>
  points.length > 0 &&
  points.filter((_, index) => index % 5 === 0).every(([lat, lon]) => distanceMeters(position, { lat, lon }) > toleranceM);

