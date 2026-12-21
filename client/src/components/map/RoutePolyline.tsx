import React, { useEffect, useMemo, useRef } from 'react';
import { Polyline, useMap } from 'react-leaflet';
import { decodePolyline6 } from '../../utils/polyline';

interface RoutePolylineProps {
  encodedPolyline: string;
  leftInsetPx?: number;
}

export const RoutePolyline: React.FC<RoutePolylineProps> = ({ encodedPolyline, leftInsetPx = 0 }) => {
  const map = useMap();
  const leftInsetRef = useRef(leftInsetPx);
  useEffect(() => {
    leftInsetRef.current = leftInsetPx;
  }, [leftInsetPx]);

  const decodedPositions = useMemo(
    () => encodedPolyline ? decodePolyline6(encodedPolyline) : [],
    [encodedPolyline],
  );

  useEffect(() => {
    if (decodedPositions.length > 0) {
      map.fitBounds(decodedPositions, {
        paddingTopLeft: [leftInsetRef.current + 48, 50],
        paddingBottomRight: [50, 50],
      });
    }
  }, [decodedPositions, map]);

  if (decodedPositions.length === 0) return null;

  return (
    <>
      {/* Outer casing stroke using brand Evergreen (#042A2B) to separate from map roads */}
      <Polyline 
        positions={decodedPositions} 
        pathOptions={{ color: '#042A2B', weight: 9, opacity: 0.75, lineCap: 'round', lineJoin: 'round' }} 
      />
      {/* Brand Grapefruit Pink (#FF6B6B) main route line */}
      <Polyline 
        positions={decodedPositions} 
        pathOptions={{ color: '#FF6B6B', weight: 6, opacity: 1, lineCap: 'round', lineJoin: 'round' }} 
      />
    </>
  );
};
