import { useEffect } from 'react';
import { useMapEvents } from 'react-leaflet';
import type { LatLngBounds } from 'leaflet';
import { useMapViewStore } from '../../store/mapViewStore';

const toBboxParam = (bounds: LatLngBounds): string =>
  [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()].map((n) => n.toFixed(3)).join(',');

/** Publishes the visible map area so the search box can prefer nearby places. Renders nothing. */
export const MapViewTracker = () => {
  const setView = useMapViewStore((state) => state.setView);
  const map = useMapEvents({
    moveend: () => setView(toBboxParam(map.getBounds()), map.getZoom()),
  });
  useEffect(() => {
    setView(toBboxParam(map.getBounds()), map.getZoom());
  }, [map, setView]);
  return null;
};

