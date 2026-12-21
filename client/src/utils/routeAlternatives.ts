import type { AvoidOptions, Route, RouteAlternative } from '../types';

export const NO_AVOIDS: AvoidOptions = { avoidTolls: false, avoidHighways: false, avoidFerries: false };
const AVOID_STORAGE_KEY = 'anantyatra_route_avoid';

export const readStoredAvoids = (): AvoidOptions => {
  try {
    const saved = JSON.parse(localStorage.getItem(AVOID_STORAGE_KEY) ?? '{}');
    return {
      avoidTolls: saved.avoidTolls === true,
      avoidHighways: saved.avoidHighways === true,
      avoidFerries: saved.avoidFerries === true,
    };
  } catch {
    return NO_AVOIDS;
  }
};

export const storeAvoids = (avoids: AvoidOptions): void => {
  try {
    localStorage.setItem(AVOID_STORAGE_KEY, JSON.stringify(avoids));
  } catch {
    // Ignore storage quota / restricted context errors.
  }
};

const asAlternative = (route: Route): RouteAlternative => ({
  polyline: route.polyline,
  distance: route.distance,
  duration: route.duration,
  legDistances: route.legDistances ?? [],
  legDurations: route.legDurations ?? [],
  eta: route.eta,
  choice: route.options?.chosenAlternative ?? 0,
});

/** Swaps the main route with alternative `choice`, instantly, with no new request. */
export const switchToAlternative = (route: Route, choice: number): Route => {
  const target = route.alternatives?.find((alternative) => alternative.choice === choice);
  if (!target || !route.options) return route;
  const others = [...(route.alternatives ?? []).filter((a) => a.choice !== choice), asAlternative(route)];
  const { polyline, distance, duration, legDistances, legDurations } = target;
  return {
    ...route,
    polyline,
    distance,
    duration,
    legDistances,
    legDurations,
    alternatives: others.sort((a, b) => a.choice - b.choice),
    options: { ...route.options, chosenAlternative: choice },
  };
};

