import React, { useMemo } from 'react';
import { Polyline } from 'react-leaflet';
import { decodePolyline6 } from '../../utils/polyline';
import type { RouteAlternative } from '../../types';

interface AlternativeRoutesProps {
  alternatives: RouteAlternative[];
  onSelect: (choice: number) => void;
}

export const AlternativeRoutes: React.FC<AlternativeRoutesProps> = ({ alternatives, onSelect }) => {
  const lines = useMemo(
    () => alternatives.map((a) => ({ choice: a.choice, points: decodePolyline6(a.polyline) })),
    [alternatives],
  );
  return (
    <>
      {lines.map(({ choice, points }) => (
        <Polyline
          key={choice}
          positions={points}
          eventHandlers={{ click: () => onSelect(choice) }}
          pathOptions={{ color: '#64748b', weight: 6, opacity: 0.55, lineCap: 'round', lineJoin: 'round' }}
        />
      ))}
    </>
  );
};

