import { useEffect, useRef } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import type { CoverageRegion } from '../../types';
import { useCoverage } from '../../hooks/useCoverage';
import { readPositionIfAllowed } from '../../utils/geolocation';

const toBounds = (regions: CoverageRegion[]): L.LatLngBounds =>
  L.latLngBounds(regions.flatMap(({ bbox }) => [[bbox[1], bbox[0]], [bbox[3], bbox[2]]] as [number, number][]));

/** First visit with no stops: your area if location is already allowed, else the covered area. */
export const InitialView = ({ skip }: { skip: boolean }) => {
  const map = useMap();
  const { regions } = useCoverage();
  const decided = useRef(skip);

  useEffect(() => {
    if (decided.current) return;
    let active = true;
    readPositionIfAllowed().then((position) => {
      if (!active || decided.current) return;
      if (position) {
        decided.current = true;
        map.setView([position.lat, position.lon], 11);
      } else if (regions.length > 0) {
        decided.current = true;
        map.fitBounds(toBounds(regions), { padding: [24, 24] });
      }
    });
    return () => {
      active = false;
    };
  }, [map, regions]);

  return null;
};

