import { randomUUID } from 'node:crypto';
import polyline from '@mapbox/polyline';
import { EtaEstimate, etaFor } from './eta.service.js';
import { DirectionsRequest } from '../utils/directions-input.js';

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

export interface RouteManeuver {
  instruction: string;
  verbalInstruction: string;
  distanceKm: number;
  timeSeconds: number;
  type: number;            // Valhalla maneuver type enum
  beginShapeIndex: number; // index into the WHOLE route polyline (legs already joined)
  streetNames?: string[];
}

export interface RouteOptions {
  avoidTolls: boolean;
  avoidHighways: boolean;
  avoidFerries: boolean;
  alternates: number;        // extra routes wanted (0–2); only used with exactly 2 stops
  chosenAlternative: number; // 0 = Valhalla's best route; 1–2 = the alternate the user picked
  directions?: DirectionsRequest;
}

export const DEFAULT_ROUTE_OPTIONS: RouteOptions = {
  avoidTolls: false,
  avoidHighways: false,
  avoidFerries: false,
  alternates: 0,
  chosenAlternative: 0,
};

export interface RouteGeometry {
  polyline: string;
  distance: number;       // km
  duration: number;       // minutes
  legDistances: number[];
  legDurations: number[];
  eta?: EtaEstimate;
  legManeuvers?: RouteManeuver[][];
}

export interface RouteAlternative extends RouteGeometry {
  choice: number; // position in Valhalla's order; send it back as options.chosenAlternative
}

export interface RouteResult {
  polyline: string; // polyline6 encoded string
  distance: number; // in km
  duration: number; // in minutes
  legDistances: number[]; // in km per leg
  legDurations: number[]; // in minutes per leg
  alternatives?: RouteAlternative[];
  options?: RouteOptions;
  eta?: EtaEstimate;
  legManeuvers?: RouteManeuver[][];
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

interface ValhallaManeuver {
  instruction?: string;
  verbal_pre_transition_instruction?: string;
  length?: number;
  time?: number;
  type?: number;
  begin_shape_index?: number;
  street_names?: string[];
}

interface ValhallaLeg {
  shape: string;
  summary?: { length?: number; time?: number };
  maneuvers?: ValhallaManeuver[];
}

interface ValhallaTrip {
  legs?: ValhallaLeg[];
  summary?: { length?: number; time?: number };
}

interface ValhallaRouteResponse {
  trip?: ValhallaTrip;
  alternates?: Array<{ trip?: ValhallaTrip }>;
}

const MOTORISED_COSTINGS = new Set(['auto', 'motorcycle', 'motor_scooter', 'truck']);
const AVOID = 0; // Valhalla scale: 0 avoid, 0.5 neutral (default), 1 prefer

const maxAlternates = (): number => {
  const configured = Number(process.env.ROUTE_MAX_ALTERNATES ?? 2);
  return Number.isInteger(configured) ? Math.min(2, Math.max(0, configured)) : 2;
};

// km/h. India-realistic caps (see feat-006 Why). Override with ROUTE_TOP_SPEEDS='{"auto":110}'.
const DEFAULT_TOP_SPEEDS: Record<string, number> = { auto: 100, truck: 80, motorcycle: 80, motor_scooter: 60 };

const topSpeedFor = (costing: string): Record<string, number> => {
  let overrides: Record<string, unknown> = {};
  try {
    overrides = JSON.parse(process.env.ROUTE_TOP_SPEEDS ?? '{}');
  } catch {
    overrides = {};
  }
  const speed = Number(overrides?.[costing] ?? DEFAULT_TOP_SPEEDS[costing]);
  return Number.isFinite(speed) && speed >= 10 && speed <= 252 ? { top_speed: Math.round(speed) } : {};
};

export const buildCostingOptions = (costing: string, options: RouteOptions): Record<string, Record<string, number>> => {
  const motorised = MOTORISED_COSTINGS.has(costing);
  const preferences = {
    ...topSpeedFor(costing),
    ...(options.avoidFerries ? { use_ferry: AVOID } : {}),
    ...(motorised && options.avoidTolls ? { use_tolls: AVOID } : {}),
    ...(motorised && options.avoidHighways ? { use_highways: AVOID } : {}),
  };
  return Object.keys(preferences).length > 0 ? { [costing]: preferences } : {};
};

export const buildValhallaRequest = (waypoints: Waypoint[], costing: string, options: RouteOptions) => {
  const costingOptions = buildCostingOptions(costing, options);
  const alternates = waypoints.length === 2 ? Math.min(options.alternates, maxAlternates()) : 0;
  return {
    locations: waypoints.map(({ lat, lon }) => ({ lat, lon })),
    costing,
    directions_options: { units: 'kilometers', ...(options.directions ? { language: options.directions.language } : {}) },
    ...(Object.keys(costingOptions).length > 0 ? { costing_options: costingOptions } : {}),
    ...(alternates > 0 ? { alternates } : {}),
  };
};

/** One Valhalla trip → one continuous polyline6 + totals (same maths as before, now reusable). */
export const toRouteGeometry = (trip: ValhallaTrip): RouteGeometry => {
  const legs = trip.legs ?? [];
  const points = legs.flatMap((leg) => polyline.decode(leg.shape, 6) as [number, number][]);
  return {
    polyline: polyline.encode(points, 6),
    distance: trip.summary?.length ?? 0,
    duration: (trip.summary?.time ?? 0) / 60,
    legDistances: legs.map((leg) => leg.summary?.length ?? 0),
    legDurations: legs.map((leg) => (leg.summary?.time ?? 0) / 60),
  };
};

const toManeuver = (maneuver: ValhallaManeuver, shapeOffset: number): RouteManeuver => {
  const instruction = String(maneuver.instruction ?? '').trim();
  return {
    instruction,
    verbalInstruction: String(maneuver.verbal_pre_transition_instruction ?? instruction).trim(),
    distanceKm: Number(maneuver.length) || 0,
    timeSeconds: Number(maneuver.time) || 0,
    type: Number(maneuver.type) || 0,
    beginShapeIndex: shapeOffset + (Number(maneuver.begin_shape_index) || 0),
    ...(maneuver.street_names?.length ? { streetNames: maneuver.street_names } : {}),
  };
};

/** Per-leg maneuvers; shape indexes shifted so they point into the joined polyline from toRouteGeometry. */
export const readLegManeuvers = (trip: ValhallaTrip): RouteManeuver[][] => {
  const legs = trip.legs ?? [];
  const pointCounts = legs.map((leg) => polyline.decode(leg.shape, 6).length);
  const offsets = pointCounts.map((_, index) => pointCounts.slice(0, index).reduce((sum, count) => sum + count, 0));
  return legs.map((leg, index) => (leg.maneuvers ?? []).map((maneuver) => toManeuver(maneuver, offsets[index])));
};

const readAllTrips = (data: ValhallaRouteResponse): ValhallaTrip[] => [
  data.trip ?? {},
  ...(data.alternates ?? []).flatMap((alternate) => (alternate?.trip?.legs?.length ? [alternate.trip] : [])),
];

/** The user's pick becomes the main route; the rest become alternatives, each tagged with its choice number. */
export const pickChosenRoute = (routes: RouteGeometry[], chosen: number) => {
  const index = Number.isInteger(chosen) && chosen > 0 && chosen < routes.length ? chosen : 0;
  return {
    main: routes[index],
    choice: index,
    alternatives: routes.flatMap((route, choice): RouteAlternative[] => (choice === index ? [] : [{ ...route, choice }])),
  };
};

const postToValhalla = async (body: object): Promise<ValhallaRouteResponse> => {
  let response: Response;
  try {
    response = await fetch(`${process.env.ROUTING_HOST}/route`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(45000),
      body: JSON.stringify(body),
    });
  } catch (err: unknown) {
    const name = (err as { name?: string })?.name;
    if (name === 'TimeoutError' || name === 'AbortError') throw new RoutingError('routing_timeout', 504, 'Valhalla timed out');
    throw new RoutingError('routing_unavailable', 503, 'Valhalla unreachable');
  }
  if (!response.ok) {
    const errData = (await response.json().catch(() => ({}))) as { error?: string; error_code?: number };
    if (response.status >= 500) throw new RoutingError('routing_unavailable', 503, errData.error ?? 'Valhalla 5xx');
    throw toRoutingError(errData.error_code, errData.error ?? 'Valhalla 4xx');
  }
  return (await response.json()) as ValhallaRouteResponse;
};

export const fetchValhallaRoute = async (
  waypoints: Waypoint[],
  costing: string = 'auto',
  options: RouteOptions = DEFAULT_ROUTE_OPTIONS,
): Promise<RouteResult> => {
  if (waypoints.length < 2) {
    throw new RoutingError('invalid_route_input', 400, 'At least 2 waypoints are required');
  }
  const data = await postToValhalla(buildValhallaRequest(waypoints, costing, options));
  if (!data.trip?.legs?.length) {
    throw new RoutingError('no_route', 422, 'Empty trip');
  }

  const toGeometry = (trip: ValhallaTrip): RouteGeometry => ({
    ...toRouteGeometry(trip),
    ...(options.directions ? { legManeuvers: readLegManeuvers(trip) } : {}),
  });
  const withEta = (geometry: RouteGeometry): RouteGeometry => ({
    ...geometry,
    eta: etaFor(geometry, costing, waypoints[0]),
  });
  const picked = pickChosenRoute(readAllTrips(data).map(toGeometry).map(withEta), options.chosenAlternative);
  const { directions: _directions, ...plainOptions } = options;
  const route: Omit<RouteResult, 'plannerRoute'> = {
    ...picked.main,
    ...(picked.alternatives.length > 0
      ? { alternatives: picked.alternatives.map(({ legManeuvers: _unused, ...alternative }) => alternative) }
      : {}),
    options: { ...plainOptions, chosenAlternative: picked.choice },
    ...(toPlannerMode(costing) ? { mode: toPlannerMode(costing) } : {}),
    engine: { name: 'Valhalla', version: process.env.ROUTING_ENGINE_VERSION || 'unreported' },
    snapshotId: process.env.ROUTING_SNAPSHOT_ID || 'unconfigured',
    attribution: {
      text: '© OpenStreetMap contributors. Data available under the Open Database License (ODbL) 1.0.',
      url: 'https://www.openstreetmap.org/copyright',
    },
  };
  return { ...route, plannerRoute: createPlannerRoute(waypoints, route) };
};

/** Saved trips don't need the other routes or maneuvers; keeps the DB row small. */
export const toStoredRoute = ({ alternatives: _alternatives, legManeuvers: _legManeuvers, ...route }: RouteResult): RouteResult => route;
