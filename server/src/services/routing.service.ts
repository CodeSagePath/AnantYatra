import { randomUUID } from 'node:crypto';
import polyline from '@mapbox/polyline';

export class RoutingError extends Error {
  constructor(readonly code: string, readonly status: number, detail: string) {
    super(detail);
    this.name = 'RoutingError';
  }
}

// Valhalla error_code → our code. Full list: https://valhalla.github.io/valhalla/api/turn-by-turn/api-reference/#http-status-codes-and-conversion-errors
const VALHALLA_ERRORS: Record<number, { code: string; status: number }> = {
  150: { code: 'invalid_route_input', status: 400 }, // too many locations
  154: { code: 'route_too_long', status: 422 },
  171: { code: 'point_not_on_road', status: 422 },
  442: { code: 'no_route', status: 422 },
};

const toRoutingError = (valhallaCode: unknown, detail: string): RoutingError => {
  const known = typeof valhallaCode === 'number' ? VALHALLA_ERRORS[valhallaCode] : undefined;
  return known ? new RoutingError(known.code, known.status, detail) : new RoutingError('no_route', 422, detail);
};

export interface Waypoint {
  lat: number;
  lon: number;
  name: string;
}

export interface PlannerRouteAlternative {
  schemaVersion: '1.0';
  routeId: string;
  mode: 'car' | 'motorcycle' | 'bicycle';
  engine: { name: string; version: string };
  snapshotId: string;
  distanceMeters: number;
  durationSeconds: number;
  geometry: string;
  legs: Array<{
    from: string;
    to: string;
    distanceMeters: number;
    durationSeconds: number;
  }>;
  createdAt: string;
  extensions: { attributionText: string; sourceUri: string };
}

export interface RouteResult {
  polyline: string; // polyline6 encoded string
  distance: number; // in km
  duration: number; // in minutes
  legDistances: number[]; // in km per leg
  legDurations: number[]; // in minutes per leg
  mode?: 'car' | 'motorcycle' | 'bicycle';
  engine: { name: string; version: string };
  snapshotId: string;
  attribution: { text: string; url: string };
  plannerRoute?: PlannerRouteAlternative;
  provider?: 'local' | 'openrouteservice';
}

const plannerModes: Record<string, 'car' | 'motorcycle' | 'bicycle'> = {
  auto: 'car',
  motorcycle: 'motorcycle',
  bicycle: 'bicycle',
};

export const toPlannerMode = (costing: string): 'car' | 'motorcycle' | 'bicycle' | undefined =>
  plannerModes[costing];

export const toValhallaCosting = (mode: string): string | undefined => {
  const costings: Record<string, string> = {
    car: 'auto',
    motorcycle: 'motorcycle',
    bicycle: 'bicycle',
  };
  return costings[mode];
};

export const createPlannerRoute = (
  waypoints: Waypoint[],
  route: Omit<RouteResult, 'plannerRoute'>,
): PlannerRouteAlternative | undefined => {
  if (!route.mode || route.legDistances.length !== waypoints.length - 1) {
    return undefined;
  }

  return {
    schemaVersion: '1.0',
    routeId: randomUUID(),
    mode: route.mode,
    engine: route.engine,
    snapshotId: route.snapshotId,
    distanceMeters: route.distance * 1000,
    durationSeconds: route.duration * 60,
    geometry: route.polyline,
    legs: route.legDistances.map((distance, index) => ({
      from: waypoints[index].name || `waypoint-${index + 1}`,
      to: waypoints[index + 1].name || `waypoint-${index + 2}`,
      distanceMeters: distance * 1000,
      durationSeconds: route.legDurations[index] * 60,
    })),
    createdAt: new Date().toISOString(),
    extensions: {
      attributionText: route.attribution.text,
      sourceUri: route.attribution.url,
    },
  };
};

export const fetchValhallaRoute = async (waypoints: Waypoint[], costing: string = 'auto'): Promise<RouteResult> => {
  if (waypoints.length < 2) {
    throw new Error('At least 2 waypoints are required for a route');
  }

  // Valhalla expects format: [{lat, lon}, ...]
  const locations = waypoints.map((wp) => ({ lat: wp.lat, lon: wp.lon }));
  
  let response: Response;
  try {
    response = await fetch(`${process.env.ROUTING_HOST}/route`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(45000), // 45s timeout for Valhalla backend (complex walk/cycle queries)
      body: JSON.stringify({
        locations: locations,
        costing: costing || 'auto',
        directions_options: { units: 'kilometers' }
      }),
    });
  } catch (err: unknown) {
    const name = (err as { name?: string })?.name;
    if (name === 'TimeoutError' || name === 'AbortError') {
      throw new RoutingError('routing_timeout', 504, 'Valhalla timed out');
    }
    throw new RoutingError('routing_unavailable', 503, 'Valhalla unreachable');
  }

  if (!response.ok) {
    const errData = (await response.json().catch(() => ({}))) as { error_code?: number; error?: string };
    if (response.status >= 500) throw new RoutingError('routing_unavailable', 503, errData.error ?? 'Valhalla 5xx');
    throw toRoutingError(errData.error_code, errData.error ?? 'Valhalla 4xx');
  }

  const data = await response.json();
  
  if (!data.trip || !data.trip.legs || data.trip.legs.length === 0) {
    throw new RoutingError('no_route', 422, 'Empty trip');
  }

  // Valhalla returns a shape per leg. Decode (precision 6) and combine them.
  let decodedPolyline: [number, number][] = [];
  const legDistances: number[] = [];
  const legDurations: number[] = [];

  for (const leg of data.trip.legs) {
    const legPoints = polyline.decode(leg.shape, 6) as [number, number][];
    decodedPolyline = decodedPolyline.concat(legPoints);
    legDistances.push(leg.summary?.length ?? 0);
    legDurations.push((leg.summary?.time ?? 0) / 60);
  }

  // Re-encode into a single continuous polyline6 string for the frontend
  const combinedEncoded = polyline.encode(decodedPolyline, 6);

  const route: Omit<RouteResult, 'plannerRoute'> = {
    polyline: combinedEncoded,
    distance: data.trip.summary.length, // Already in kilometers
    duration: data.trip.summary.time / 60, // Convert seconds to minutes
    legDistances,
    legDurations,
    ...(toPlannerMode(costing) ? { mode: toPlannerMode(costing) } : {}),
    engine: {
      name: 'Valhalla',
      version: process.env.ROUTING_ENGINE_VERSION || 'unreported',
    },
    snapshotId: process.env.ROUTING_SNAPSHOT_ID || 'unconfigured',
    attribution: {
      text: '© OpenStreetMap contributors. Data available under the Open Database License (ODbL) 1.0.',
      url: 'https://www.openstreetmap.org/copyright',
    },
  };
  return { ...route, plannerRoute: createPlannerRoute(waypoints, route) };
};
