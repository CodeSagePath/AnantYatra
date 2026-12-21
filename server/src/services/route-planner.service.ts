import {
  createPlannerRoute,
  DEFAULT_ROUTE_OPTIONS,
  fetchValhallaRoute,
  RouteOptions,
  RouteResult,
  RoutingError,
  Waypoint,
} from './routing.service.js';
import { fetchFallbackRoute, isFallbackEnabled } from './openrouteservice.client.js';
import { readCoveredRegions } from '../config/coverage.js';
import { findUncoveredStops } from '../utils/coverage-check.js';

const FALLBACK_TRIGGERS = new Set(['outside_coverage', 'point_not_on_road']);

const routeLocally = async (waypoints: Waypoint[], costing: string, options: RouteOptions): Promise<RouteResult> => {
  if (findUncoveredStops(waypoints, readCoveredRegions()).length > 0) {
    throw new RoutingError('outside_coverage', 422, 'A stop is outside the local tiles');
  }
  return { ...(await fetchValhallaRoute(waypoints, costing, options)), provider: 'local' };
};

const canFallBack = (error: unknown): boolean =>
  isFallbackEnabled() && error instanceof RoutingError && FALLBACK_TRIGGERS.has(error.code);

const routeWithFallback = async (waypoints: Waypoint[], costing: string): Promise<RouteResult> => {
  const route = await fetchFallbackRoute(waypoints, costing);
  return { ...route, plannerRoute: createPlannerRoute(waypoints, route) };
};

/** Local Valhalla first. The external fallback is used only when enabled and the stops are outside local data. */
export const planRoute = async (
  waypoints: Waypoint[],
  costing: string,
  options: RouteOptions = DEFAULT_ROUTE_OPTIONS,
): Promise<RouteResult> => {
  try {
    return await routeLocally(waypoints, costing, options);
  } catch (error: unknown) {
    if (!canFallBack(error)) throw error;
    return routeWithFallback(waypoints, costing);
  }
};

