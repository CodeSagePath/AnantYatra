import { useEffect, useState } from 'react';
import { routeApi } from '../api/endpoints';
import { readApiError } from '../api/errors';
import type { Route, RouteManeuver, Waypoint } from '../types';

interface DirectionsState {
  legManeuvers: RouteManeuver[][];
  polyline: string;
  loading: boolean;
  error: string | null;
}

const EMPTY: DirectionsState = { legManeuvers: [], polyline: '', loading: false, error: null };

/** Fetches maneuvers for the route on screen, only while `open` is true. Re-fetches when the route changes. */
export const useDirections = (route: Route | null, waypoints: Waypoint[], costing: string, open: boolean): DirectionsState => {
  const [state, setState] = useState<DirectionsState>(EMPTY);
  const routeKey = route?.polyline ?? '';

  useEffect(() => {
    if (!open || !route || waypoints.length < 2) return;
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- show "Loading…" while the request runs
    setState((previous) => ({ ...previous, loading: true, error: null }));
    routeApi
      .calculateRoute(
        { waypoints, costing, options: route.options, include: ['maneuvers'], language: navigator.language },
        controller.signal,
      )
      .then((response) =>
        setState({
          legManeuvers: response.data.legManeuvers ?? [],
          polyline: response.data.polyline,
          loading: false,
          error: null,
        }),
      )
      .catch((error) => {
        if (!controller.signal.aborted) setState({ ...EMPTY, error: readApiError(error, 'Could not load directions.') });
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, routeKey, costing]);

  return state;
};

