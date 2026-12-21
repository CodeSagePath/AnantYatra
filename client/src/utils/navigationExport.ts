import type { Waypoint } from '../types';
import { decodePolyline } from './polyline.ts';

export interface NavigationTrip {
  name: string;
  waypoints: Waypoint[];
  polyline?: string;
}

const MAX_TRACK_POINTS = 5000;
const GOOGLE_MAPS_DIR = 'https://www.google.com/maps/dir/?api=1';

// Google Maps URLs API travelmode values. Truck has no equivalent, so it falls back to driving.
const GOOGLE_TRAVEL_MODES: Record<string, string> = {
  auto: 'driving',
  truck: 'driving',
  motorcycle: 'two-wheeler',
  motor_scooter: 'two-wheeler',
  bicycle: 'bicycling',
  pedestrian: 'walking',
};

const escapeXml = (text: string): string =>
  text.replace(/[<>&"']/g, (ch) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[ch] ?? ch);

const isUsableStop = (wp: Waypoint | undefined): wp is Waypoint =>
  !!wp && Number.isFinite(wp.lat) && Number.isFinite(wp.lon) && Math.abs(wp.lat) <= 90 && Math.abs(wp.lon) <= 180;

const cleanStops = (waypoints: Waypoint[]): Waypoint[] => (waypoints ?? []).filter(isUsableStop);

const stopName = (wp: Waypoint, index: number): string =>
  (wp.name ?? '').split(',')[0].trim() || `Stop ${index + 1}`;

const coord = (value: number): string => value.toFixed(6);

/** Keeps every n-th point (always the last one) so long trips stay small enough for phone apps. */
export const thinTrack = (points: [number, number][], maxPoints: number = MAX_TRACK_POINTS): [number, number][] => {
  if (points.length <= maxPoints) return points;
  const step = Math.ceil(points.length / maxPoints);
  const kept = points.filter((_, i) => i % step === 0);
  const last = points[points.length - 1];
  return kept[kept.length - 1] === last ? kept : [...kept, last];
};

const trackPoints = (polyline?: string): [number, number][] => {
  if (!polyline || typeof polyline !== 'string') return [];
  try {
    return thinTrack(decodePolyline(polyline));
  } catch {
    return [];
  }
};

export const buildGpx = ({ name, waypoints, polyline }: NavigationTrip): string => {
  const stops = cleanStops(waypoints);
  const title = escapeXml(name?.trim() || 'AnantYatra trip');
  const wpts = stops.map(
    (wp, i) =>
      `  <wpt lat="${coord(wp.lat)}" lon="${coord(wp.lon)}"><name>${escapeXml(stopName(wp, i))}</name>` +
      `${wp.notes ? `<desc>${escapeXml(wp.notes)}</desc>` : ''}</wpt>`,
  );
  const rtepts = stops.map(
    (wp, i) => `    <rtept lat="${coord(wp.lat)}" lon="${coord(wp.lon)}"><name>${escapeXml(stopName(wp, i))}</name></rtept>`,
  );
  const trkpts = trackPoints(polyline).map(([lat, lon]) => `      <trkpt lat="${coord(lat)}" lon="${coord(lon)}"/>`);
  const track = trkpts.length ? [`  <trk><name>${title}</name><trkseg>`, ...trkpts, '  </trkseg></trk>'] : [];
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="AnantYatra" xmlns="http://www.topografix.com/GPX/1/1">',
    `  <metadata><name>${title}</name><copyright author="OpenStreetMap contributors"><license>https://opendatacommons.org/licenses/odbl/</license></copyright></metadata>`,
    ...wpts,
    `  <rte><name>${title}</name>`,
    ...rtepts,
    '  </rte>',
    ...track,
    '</gpx>',
  ].join('\n');
};

export const buildKml = ({ name, waypoints, polyline }: NavigationTrip): string => {
  const stops = cleanStops(waypoints);
  const title = escapeXml(name?.trim() || 'AnantYatra trip');
  const placemarks = stops.map(
    (wp, i) =>
      `    <Placemark><name>${escapeXml(stopName(wp, i))}</name>${wp.notes ? `<description>${escapeXml(wp.notes)}</description>` : ''}` +
      `<Point><coordinates>${coord(wp.lon)},${coord(wp.lat)}</coordinates></Point></Placemark>`,
  );
  const linePoints = trackPoints(polyline);
  const linePlacemark = linePoints.length
    ? [
        `    <Placemark><name>${title} (route)</name><LineString><tessellate>1</tessellate><coordinates>`,
        linePoints.map(([lat, lon]) => `${coord(lon)},${coord(lat)}`).join(' '),
        '</coordinates></LineString></Placemark>',
      ]
    : [];
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<kml xmlns="http://www.opengis.net/kml/2.2"><Document>',
    `    <name>${title}</name><description>Route data © OpenStreetMap contributors (ODbL)</description>`,
    ...placemarks,
    ...linePlacemark,
    '</Document></kml>',
  ].join('\n');
};

/**
 * Google Maps allows 9 waypoints between origin and destination (3 on mobile browsers) and 2,048 URL characters.
 * Long trips are split into consecutive parts; each part starts where the previous one ended.
 */
export const buildGoogleMapsUrls = (waypoints: Waypoint[], costing: string = 'auto', maxWaypoints: number = 3): string[] => {
  const stops = cleanStops(waypoints);
  if (stops.length < 2) return [];
  const perLink = Math.min(Math.max(Math.trunc(maxWaypoints) || 3, 0), 9) + 2;
  const mode = GOOGLE_TRAVEL_MODES[(costing ?? '').trim().toLowerCase()] ?? 'driving';
  const toParam = (wp: Waypoint) => `${coord(wp.lat)},${coord(wp.lon)}`;

  const urls: string[] = [];
  for (let start = 0; start < stops.length - 1; start += perLink - 1) {
    const part = stops.slice(start, start + perLink);
    const middle = part.slice(1, -1).map(toParam).join('%7C');
    urls.push(
      `${GOOGLE_MAPS_DIR}&origin=${toParam(part[0])}&destination=${toParam(part[part.length - 1])}` +
        `${middle ? `&waypoints=${middle}` : ''}&travelmode=${mode}`,
    );
  }
  return urls;
};

export const fileSlug = (name: string): string =>
  (name ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'anantyatra-trip';

/** The only browser side effect in this file: hands a text file to the browser's download. */
export const downloadTextFile = (filename: string, content: string, mimeType: string): void => {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

