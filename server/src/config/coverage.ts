export type BoundingBox = readonly [west: number, south: number, east: number, north: number];

export interface CoverageRegion {
  code: string;
  name: string;
  bbox: BoundingBox;
}

const DEFAULT_CODE = 'in';

/** Coarse boxes: a cheap pre-check before Valhalla. Valhalla's "no road here" (422) stays the final word. */
const REGION_CATALOGUE: readonly CoverageRegion[] = [
  { code: 'in', name: 'India', bbox: [68.0, 6.4, 97.5, 37.1] },
  { code: 'in-ka', name: 'Karnataka', bbox: [74.0, 11.5, 78.6, 18.5] },
  { code: 'np', name: 'Nepal', bbox: [80.0, 26.3, 88.3, 30.5] },
  { code: 'bt', name: 'Bhutan', bbox: [88.7, 26.7, 92.2, 28.4] },
  { code: 'lk', name: 'Sri Lanka', bbox: [79.5, 5.8, 82.0, 9.9] },
  { code: 'bd', name: 'Bangladesh', bbox: [88.0, 20.5, 92.7, 26.7] },
  { code: 'gcc', name: 'Gulf states', bbox: [34.5, 16.3, 60.0, 32.2] },
  { code: 'th', name: 'Thailand', bbox: [97.3, 5.6, 105.7, 20.5] },
  { code: 'my-sg-bn', name: 'Malaysia, Singapore, Brunei', bbox: [99.6, 0.8, 119.3, 7.4] },
];

const SYNONYMS: Record<string, string> = {
  india: 'in',
  karnataka: 'in-ka',
  nepal: 'np',
  bhutan: 'bt',
  'sri lanka': 'lk',
  srilanka: 'lk',
  bangladesh: 'bd',
  gulf: 'gcc',
  uae: 'gcc',
  ae: 'gcc',
  thailand: 'th',
  malaysia: 'my-sg-bn',
  singapore: 'my-sg-bn',
  my: 'my-sg-bn',
  sg: 'my-sg-bn',
};

const normaliseCode = (raw: string): string => {
  const cleaned = raw.trim().toLowerCase().replace(/[_\s]+/g, ' ');
  return SYNONYMS[cleaned] ?? cleaned.replace(/ /g, '-');
};

/** "IN, Nepal ; sri_lanka" → ['in', 'np', 'lk']. Empty input → ['in']. */
export const parseCoverageCodes = (value: string | undefined): string[] => {
  const codes = (value ?? '').split(/[,;]/).map(normaliseCode).filter(Boolean);
  return codes.length > 0 ? [...new Set(codes)] : [DEFAULT_CODE];
};

const findRegions = (codes: string[]): CoverageRegion[] =>
  REGION_CATALOGUE.filter((region) => codes.includes(region.code));

export const readCoveredRegions = (): CoverageRegion[] => {
  const regions = findRegions(parseCoverageCodes(process.env.ROUTING_COVERAGE));
  return regions.length > 0 ? regions : findRegions([DEFAULT_CODE]);
};

