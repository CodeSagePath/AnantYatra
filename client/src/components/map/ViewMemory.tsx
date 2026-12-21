import { useEffect, useRef } from 'react';
import { useMapEvents } from 'react-leaflet';
import { saveView } from '../../utils/map-view-storage';

export const ViewMemory = () => {
  const timer = useRef<number | undefined>(undefined);
  const map = useMapEvents({
    moveend: () => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        const center = map.getCenter();
        saveView({ lat: center.lat, lon: center.lng, zoom: map.getZoom() });
      }, 500);
    },
  });

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return null;
};

