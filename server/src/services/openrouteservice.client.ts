import polyline from '@mapbox/polyline';
import { RouteResult, RoutingError, toPlannerMode, Waypoint } from './routing.service.js';

type BaseRoute = Omit<RouteResult, 'plannerRoute'>;

interface OrsSegment {
  distance?: number;
  duration?: number;
}

interface OrsFeature {
  geometry: { coordinates: [number, number][] };
  properties: { summary?: { distance?: number; duration?: number }; segments?: OrsSegment[] };
}

const ORS_DIRECTIONS_URL = 'https://api.openrouteservice.org/v2/directions';
const ORS_TIMEOUT_MS = 20_000;
const DEFAULT_DAILY_LIMIT = 300;
const ORS_PROFILES: Record<string, string> = {
  auto: 'driving-car',
  motorcycle: 'driving-car',
  motor_scooter: 'driving-car',
  bicycle: 'cycling-regular',
  pedestrian: 'foot-walking',
};

let usage = { day: '', count: 0 };

const readApiKey = (): string => (process.env.ORS_API_KEY ?? '').trim();

export const isFallbackEnabled = (): boolean =>
  (process.env.ROUTING_FALLBACK ?? '').trim().toLowerCase() === 'openrouteservice' && readApiKey() !== '';

const readDailyLimit = (): number => {
  const configured = Number(process.env.ORS_DAILY_LIMIT);
  return Number.isInteger(configured) && configured > 0 ? configured : DEFAULT_DAILY_LIMIT;
};

const takeDailyQuota = (): boolean => {
  const today = new Date().toISOString().slice(0, 10);
  usage = usage.day === today ? { day: today, count: usage.count + 1 } : { day: today, count: 1 };
  return usage.count <= readDailyLimit();
};

const requestRoute = async (waypoints: Waypoint[], costing: string): Promise<Response> => {
  try {
    return await fetch(`${ORS_DIRECTIONS_URL}/${ORS_PROFILES[costing] ?? ORS_PROFILES.auto}/geojson`, {
      method: 'POST',
      headers: {
        Authorization: readApiKey(),
        'Content-Type': 'application/json',
        Accept: 'application/geo+json',
      },
      signal: AbortSignal.timeout(ORS_TIMEOUT_MS),
      body: JSON.stringify({ coordinates: waypoints.map((wp) => [wp.lon, wp.lat]) }),
    });
  } catch {
    throw new RoutingError('routing_unavailable', 503, 'openrouteservice unreachable');
  }
};

const toRoutingError = (status: number): RoutingError => {
  if (status === 404) return new RoutingError('point_not_on_road', 422, 'ORS: no routable point');
  if (status === 400) return new RoutingError('no_route', 422, 'ORS rejected the route');
  return new RoutingError('routing_unavailable', 503, `ORS status ${status}`);
};

const toRouteResult = (feature: OrsFeature, costing: string): BaseRoute => {
  const points = feature.geometry.coordinates.map(([lon, lat]) => [lat, lon] as [number, number]);
  const segments = feature.properties.segments ?? [];
  const mode = toPlannerMode(costing);
  return {
    polyline: polyline.encode(points, 6),
    distance: (feature.properties.summary?.distance ?? 0) / 1000,
    duration: (feature.properties.summary?.duration ?? 0) / 60,
    legDistances: segments.map((segment) => (segment.distance ?? 0) / 1000),
    legDurations: segments.map((segment) => (segment.duration ?? 0) / 60),
    ...(mode ? { mode } : {}),
    engine: { name: 'openrouteservice', version: 'v2' },
    snapshotId: 'openrouteservice-live',
    attribution: {
      text: '© openrouteservice.org by HeiGIT · Map data © OpenStreetMap contributors, ODbL 1.0.',
      url: 'https://www.openstreetmap.org/copyright',
    },
    provider: 'openrouteservice',
  };
};

export const fetchFallbackRoute = async (waypoints: Waypoint[], costing: string): Promise<BaseRoute> => {
  if (!takeDailyQuota()) throw new RoutingError('routing_unavailable', 503, 'ORS daily budget used');
  const response = await requestRoute(waypoints, costing);
  if (!response.ok) throw toRoutingError(response.status);
  const feature = ((await response.json()) as { features?: OrsFeature[] }).features?.[0];
  if (!feature) throw new RoutingError('no_route', 422, 'ORS returned no route');
  return toRouteResult(feature, costing);
};

