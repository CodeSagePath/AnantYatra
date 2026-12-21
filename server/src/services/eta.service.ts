export interface EtaEstimate {
  minutes: number;     // best single guess
  minMinutes: number;
  maxMinutes: number;
  factor: number;      // multiplier applied to the engine time
  legMinutes: number[];
}

type Factors = Record<string, number>;
interface EtaRegion {
  name: string;
  bbox: [number, number, number, number];
  factors: Factors;
} // minLon,minLat,maxLon,maxLat
interface EtaConfig {
  defaults: Factors;
  regions: EtaRegion[];
  spread: number;
}
interface Point {
  lat: number;
  lon: number;
}

// STARTING ESTIMATES for Indian roads, not measurements. Part B replaces them with your own numbers.
const BUILT_IN_FACTORS: Factors = {
  auto: 1.25,
  truck: 1.3,
  motorcycle: 1.15,
  motor_scooter: 1.1,
  bicycle: 1.05,
  pedestrian: 1.0,
};
const DEFAULT_SPREAD = 0.1; // ±10 % around the best guess
const FACTOR_LIMITS = { min: 0.8, max: 2.5 };
const MIN_SAMPLES = 5;
const PLAUSIBLE_RATIO = { min: 0.5, max: 3 }; // answers outside this were probably not the same trip

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round1 = (value: number) => Math.round(value * 10) / 10;
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readFactors = (value: unknown): Factors =>
  Object.fromEntries(
    Object.entries(isObject(value) ? value : {})
      .filter(([, factor]) => typeof factor === 'number' && Number.isFinite(factor))
      .map(([mode, factor]) => [mode.trim().toLowerCase(), clamp(factor as number, FACTOR_LIMITS.min, FACTOR_LIMITS.max)]),
  );

const readRegions = (value: unknown): EtaRegion[] =>
  (Array.isArray(value) ? value : []).flatMap((region) => {
    const bbox = isObject(region) && Array.isArray(region.bbox) ? region.bbox.map(Number) : [];
    if (bbox.length !== 4 || !bbox.every(Number.isFinite)) return [];
    return [{ name: String(region.name ?? 'region'), bbox: bbox as EtaRegion['bbox'], factors: readFactors(region.factors) }];
  });

const parseJsonObject = (raw: string | undefined): Record<string, unknown> => {
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return isObject(parsed) ? parsed : {};
  } catch {
    console.warn('ETA_FACTORS is not valid JSON; using built-in factors');
    return {};
  }
};

/** Accepts '{"auto":1.3}' or '{"default":{…},"regions":[{name,bbox,factors}],"spread":0.15}'. Never throws. */
export const readEtaConfig = (raw: string | undefined): EtaConfig => {
  const parsed = parseJsonObject(raw);
  const hasSections = 'default' in parsed || 'regions' in parsed || 'spread' in parsed;
  const spread = Number(parsed.spread);
  return {
    defaults: { ...BUILT_IN_FACTORS, ...readFactors(hasSections ? parsed.default : parsed) },
    regions: readRegions(parsed.regions),
    spread: Number.isFinite(spread) ? clamp(spread, 0, 0.5) : DEFAULT_SPREAD,
  };
};

const isInside = ([minLon, minLat, maxLon, maxLat]: EtaRegion['bbox'], point: Point) =>
  point.lon >= minLon && point.lon <= maxLon && point.lat >= minLat && point.lat <= maxLat;

/** First region (in .env order) that contains the start point and has a factor for this mode wins. */
export const factorFor = (config: EtaConfig, costing: string, start: Point): number => {
  const region = config.regions.find((r) => isInside(r.bbox, start) && r.factors[costing] !== undefined);
  return region?.factors[costing] ?? config.defaults[costing] ?? 1;
};

export const estimateEta = (route: { duration: number; legDurations: number[] }, factor: number, spread: number): EtaEstimate => {
  const minutes = route.duration * factor;
  return {
    minutes: round1(minutes),
    minMinutes: round1(minutes * (1 - spread)),
    maxMinutes: round1(minutes * (1 + spread)),
    factor,
    legMinutes: route.legDurations.map((leg) => round1(leg * factor)),
  };
};

/** Engine route + mode + start point → calibrated estimate, using ETA_FACTORS from .env. */
export const etaFor = (route: { duration: number; legDurations: number[] }, costing: string, start: Point): EtaEstimate => {
  const config = readEtaConfig(process.env.ETA_FACTORS);
  return estimateEta(route, factorFor(config, costing, start), config.spread);
};

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

/** Feedback rows → suggested factor per mode (median actual ÷ engine time), only for modes with enough answers. */
export const suggestFactors = (rows: Array<{ costing: string; predictedMinutes: number; actualMinutes: number }>) => {
  const ratios = new Map<string, number[]>();
  rows
    .filter((row) => row.predictedMinutes > 0)
    .map((row) => ({ costing: row.costing, ratio: row.actualMinutes / row.predictedMinutes }))
    .filter(({ ratio }) => ratio >= PLAUSIBLE_RATIO.min && ratio <= PLAUSIBLE_RATIO.max)
    .forEach(({ costing, ratio }) => ratios.set(costing, [...(ratios.get(costing) ?? []), ratio]));
  return Object.fromEntries(
    [...ratios]
      .filter(([, list]) => list.length >= MIN_SAMPLES)
      .map(([costing, list]) => [costing, { factor: Math.round(median(list) * 100) / 100, samples: list.length }]),
  );
};

