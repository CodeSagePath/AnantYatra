import type { EtaEstimate } from '../types';

const roundTo5 = (minutes: number) => Math.max(5, Math.round(minutes / 5) * 5);

export const formatMinutes = (minutes: number): string => {
  const rounded = Math.round(minutes);
  return rounded >= 60 ? `${Math.floor(rounded / 60)} h ${rounded % 60} m` : `${rounded} min`;
};

/** "3 h 10 m – 3 h 40 m" when an estimate exists; otherwise the engine time, as before. */
export const formatTripTime = (route: { duration: number; eta?: EtaEstimate }): string => {
  if (!route.eta) return formatMinutes(route.duration);
  const low = roundTo5(route.eta.minMinutes);
  const high = roundTo5(route.eta.maxMinutes);
  return low === high ? formatMinutes(low) : `${formatMinutes(low)} – ${formatMinutes(high)}`;
};

export const ETA_DISCLAIMER = 'Estimate from road data · no live traffic';

