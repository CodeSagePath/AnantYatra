/** Decodes a Valhalla/Google encoded polyline into [lat, lon] pairs. Valhalla uses precision 6. */
export function decodePolyline(str: string, precision: number = 6): [number, number][] {
  let index = 0;
  let lat = 0;
  let lng = 0;
  const coordinates: [number, number][] = [];
  const factor = Math.pow(10, precision);

  while (index < str.length) {
    let b;
    let shift = 0;
    let result = 0;
    do {
      b = str.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lat += (result & 1) !== 0 ? ~(result >> 1) : (result >> 1);

    shift = 0;
    result = 0;
    do {
      b = str.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lng += (result & 1) !== 0 ? ~(result >> 1) : (result >> 1);

    coordinates.push([lat / factor, lng / factor]);
  }
  return coordinates;
}

/** Convenience wrapper for Valhalla precision-6 polylines. */
export const decodePolyline6 = (str: string): [number, number][] => decodePolyline(str, 6);
