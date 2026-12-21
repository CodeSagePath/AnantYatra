import type { CoverageRegion } from '../types';

export const isInsideRegion = (point: { lat: number; lon: number }, region: CoverageRegion): boolean => {
  const [west, south, east, north] = region.bbox;
  return point.lat >= south && point.lat <= north && point.lon >= west && point.lon <= east;
};

export const isCovered = (point: { lat: number; lon: number }, regions: CoverageRegion[]): boolean =>
  regions.length === 0 || regions.some((region) => isInsideRegion(point, region));

