export interface MapViewState {
  lat: number;
  lon: number;
  zoom: number;
}

const STORAGE_KEY = 'anantyatra_map_view';
export const INDIA_VIEW: MapViewState = { lat: 20.5937, lon: 78.9629, zoom: 5 };

const isValidView = (value: Partial<MapViewState> | null): value is MapViewState =>
  !!value &&
  Number.isFinite(value.lat) &&
  Number.isFinite(value.lon) &&
  Number.isFinite(value.zoom) &&
  Math.abs(value.lat as number) <= 85 &&
  Math.abs(value.lon as number) <= 180 &&
  (value.zoom as number) >= 3 &&
  (value.zoom as number) <= 19;

export const parseSavedView = (raw: string | null): MapViewState | undefined => {
  try {
    const parsed = JSON.parse(raw ?? 'null') as Partial<MapViewState> | null;
    return isValidView(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
};

export const readSavedView = (): MapViewState | undefined => {
  try {
    return parseSavedView(localStorage.getItem(STORAGE_KEY));
  } catch {
    return undefined;
  }
};

export const saveView = (view: MapViewState): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(view));
  } catch {
    // Ignore storage quota / restricted context errors.
  }
};

