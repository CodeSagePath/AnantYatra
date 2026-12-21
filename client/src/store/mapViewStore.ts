import { create } from 'zustand';

interface MapViewState {
  bbox?: string; // "minLon,minLat,maxLon,maxLat"
  zoom?: number;
  setView: (bbox: string, zoom: number) => void;
}

export const useMapViewStore = create<MapViewState>((set) => ({
  setView: (bbox, zoom) => set({ bbox, zoom }),
}));

