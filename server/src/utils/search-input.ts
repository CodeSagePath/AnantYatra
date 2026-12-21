export interface SearchArea {
  minLon: number;
  minLat: number;
  maxLon: number;
  maxLat: number;
}

export interface SearchBias {
  area?: SearchArea;
  zoom?: number;
}

/** India, used when the browser sends no map view — keeps "India first" for everyone. */
export const INDIA_AREA: SearchArea = { minLon: 68.1, minLat: 6.5, maxLon: 97.4, maxLat: 35.7 };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const hasText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';

/** "77.1,12.8,77.9,13.2" (minLon,minLat,maxLon,maxLat). Tolerates spaces, ';', swapped corners. */
export const readSearchArea = (value: unknown): SearchArea | undefined => {
  if (!hasText(value)) return undefined;
  const numbers = value.split(/[,;\s]+/).filter(Boolean).map(Number);
  if (numbers.length !== 4 || !numbers.every(Number.isFinite)) return undefined;
  const [lonA, latA, lonB, latB] = numbers;
  const area = {
    minLon: clamp(Math.min(lonA, lonB), -180, 180),
    maxLon: clamp(Math.max(lonA, lonB), -180, 180),
    minLat: clamp(Math.min(latA, latB), -90, 90),
    maxLat: clamp(Math.max(latA, latB), -90, 90),
  };
  return area.minLon < area.maxLon && area.minLat < area.maxLat ? area : undefined;
};

export const readZoom = (value: unknown): number | undefined => {
  if (!hasText(value) && typeof value !== 'number') return undefined;
  const zoom = Number(value);
  return Number.isFinite(zoom) ? clamp(Math.round(zoom), 1, 18) : undefined;
};

/** "hi-IN,hi;q=0.9,en;q=0.8" → "hi". Falls back to "en". */
export const readLanguage = (value: unknown): string => {
  const first = hasText(value) ? value.split(',')[0] : '';
  const code = first.split(';')[0].trim().toLowerCase().slice(0, 2);
  return /^[a-z]{2}$/.test(code) ? code : 'en';
};

/** "IN, np ,xx1" → ['in','np']. Empty string → [] which means "whole world". */
export const readCountryCodes = (value: string): string[] =>
  value.split(',').map((code) => code.trim().toLowerCase()).filter((code) => /^[a-z]{2}$/.test(code));

export const centreOf = (area: SearchArea) => ({
  lat: (area.minLat + area.maxLat) / 2,
  lon: (area.minLon + area.maxLon) / 2,
});

export const toViewboxParam = (area: SearchArea): string =>
  [area.minLon, area.minLat, area.maxLon, area.maxLat].map((n) => n.toFixed(4)).join(',');

