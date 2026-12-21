export type DistanceUnit = 'km' | 'mi';

const KM_PER_MILE = 1.609344;

export const normaliseUnit = (value: unknown): DistanceUnit => {
  const cleaned = String(value ?? '').trim().toLowerCase();
  return ['mi', 'mile', 'miles'].includes(cleaned) ? 'mi' : 'km';
};

const convert = (km: number, unit: DistanceUnit): number => {
  const safeKm = Number.isFinite(km) ? km : 0;
  return unit === 'mi' ? safeKm / KM_PER_MILE : safeKm;
};

/** "8.4 km", "123 mi". Whole numbers from 10 up, as the app does today. */
export const formatDistance = (km: number, unit: DistanceUnit): string => {
  const value = convert(km, unit);
  return `${value >= 10 ? Math.round(value) : value.toFixed(1)} ${unit}`;
};

/** Always one decimal, for route totals ("123.4 km"). */
export const formatDistanceExact = (km: number, unit: DistanceUnit): string =>
  `${convert(km, unit).toFixed(1)} ${unit}`;

