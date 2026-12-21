const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const isUsableTileUrl = (url: string): boolean =>
  url.startsWith('https://') && ['{z}', '{x}', '{y}'].every((part) => url.includes(part));

const readTileUrl = (value: string | undefined): string => {
  const url = (value ?? '').trim();
  return isUsableTileUrl(url) ? url : OSM_TILE_URL;
};

export const TILE_URL = readTileUrl(import.meta.env.VITE_TILE_URL);
export const TILE_ATTRIBUTION = import.meta.env.VITE_TILE_ATTRIBUTION?.trim() || OSM_ATTRIBUTION;

