import { Rectangle, Tooltip } from 'react-leaflet';
import type { Waypoint } from '../../types';
import { useCoverage } from '../../hooks/useCoverage';
import { isCovered } from '../../utils/coverage';

export const CoverageOverlay = ({ waypoints }: { waypoints: Waypoint[] }) => {
  const { regions, fallback } = useCoverage();
  const hasUncoveredStop = waypoints.some((point) => !isCovered(point, regions));
  if (!hasUncoveredStop || fallback.enabled) return null;

  return (
    <>
      {regions.map((region) => (
        <Rectangle
          key={region.code}
          bounds={[[region.bbox[1], region.bbox[0]], [region.bbox[3], region.bbox[2]]]}
          pathOptions={{ color: '#042A2B', weight: 1, dashArray: '6 6', fillOpacity: 0.04 }}
        >
          <Tooltip sticky>Road maps available: {region.name}</Tooltip>
        </Rectangle>
      ))}
    </>
  );
};

