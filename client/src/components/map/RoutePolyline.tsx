import React, { useEffect, useMemo, useRef } from 'react';
import { Polyline, useMap } from 'react-leaflet';

interface RoutePolylineProps {
  encodedPolyline: string;
  leftInsetPx?: number;
}

// Valhalla uses precision 6 (1e6) for encoding
function decodePolyline6(str: string): [number, number][] {
  let index = 0;
  let lat = 0;
  let lng = 0;
  const coordinates: [number, number][] = [];
  const factor = 1e6;

  while (index < str.length) {
    let b;
    let shift = 0;
    let result = 0;
    do {
      b = str.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = (result & 1) !== 0 ? ~(result >> 1) : (result >> 1);
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      b = str.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = (result & 1) !== 0 ? ~(result >> 1) : (result >> 1);
    lng += dlng;

    coordinates.push([lat / factor, lng / factor]);
  }
  return coordinates;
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
