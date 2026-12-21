import { BoundingBox, CoverageRegion } from '../config/coverage.js';

interface Point {
  lat: number;
  lon: number;
}

const isInsideBox = (point: Point, [west, south, east, north]: BoundingBox): boolean =>
  point.lat >= south && point.lat <= north && point.lon >= west && point.lon <= east;

export const isCovered = (point: Point, regions: readonly CoverageRegion[]): boolean =>
  regions.some((region) => isInsideBox(point, region.bbox));

export const findUncoveredStops = (points: readonly Point[], regions: readonly CoverageRegion[]): number[] =>
  points.flatMap((point, index) => (isCovered(point, regions) ? [] : [index]));

