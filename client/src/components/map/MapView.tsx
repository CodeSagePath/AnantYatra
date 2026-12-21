import { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, TileLayer, useMap, Marker, Popup, Tooltip, ZoomControl } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import type { Waypoint, Checkin } from '../../types';
import { CheckinTrail } from './CheckinTrail';
import { CoverageOverlay } from './CoverageOverlay';
import { MapViewTracker } from './MapViewTracker';
import { InitialView } from './InitialView';
import { ViewMemory } from './ViewMemory';
import { LocateButton } from './LocateButton';
import { TILE_ATTRIBUTION, TILE_URL } from '../../config/map-tiles';
import { INDIA_VIEW, readSavedView } from '../../utils/map-view-storage';
import { isPerformanceProfilingEnabled } from '../../utils/performance';

const apiBaseUrl = (
  import.meta.env.VITE_API_URL || 'https://anantyatra.codesagepath.dev/api'
).replace(/\/+$/, '');
const osmDataOfferUrl = `${apiBaseUrl}/data/osm`;

const markerIcons = new Map<string, L.DivIcon>();

const createCustomIcon = (index: number, total: number) => {
  const key = `${index}:${total}`;
  const cachedIcon = markerIcons.get(key);
  if (cachedIcon) return cachedIcon;
  const isLast = index === total - 1 && total > 1;
  const color = isLast ? '#FF6B6B' : '#042A2B'; 

  const svgHtml = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${color}" width="36" height="36" style="filter: drop-shadow(0px 2px 4px rgba(0,0,0,0.3))">
      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
    </svg>
  `;

  const icon = L.divIcon({
    html: svgHtml,
    className: 'custom-leaflet-marker bg-transparent border-none',
    iconSize: [36, 36],
    iconAnchor: [18, 36],
    popupAnchor: [0, -36],
  });
  markerIcons.set(key, icon);
  return icon;
};

const getNightsFromStayDuration = (dur?: string): number => {
  if (!dur) return 0;
  if (dur === '1 Night') return 1;
  if (dur === '2 Nights') return 2;
  if (dur === '3 Nights') return 3;
  if (dur === '4+ Nights') return 4;
  return 0;
};

const getAccumulatedNightsByWaypoint = (waypoints: Waypoint[]): number[] => {
  let accumulatedNights = 0;
  const nightsByWaypoint: number[] = [];

  for (const waypoint of waypoints) {
    nightsByWaypoint.push(accumulatedNights);
    accumulatedNights += getNightsFromStayDuration(waypoint.stayDuration);
  }

  return nightsByWaypoint;
};

interface MapViewProps {
  waypoints: Waypoint[];
  checkins?: Checkin[];
  centerLocation?: [number, number] | null;
  startDate?: string | null;
  isCollapsed?: boolean;
  leftInsetPx?: number;
  children?: React.ReactNode;
}

const MapUpdater = ({ waypoints, centerLocation, isCollapsed, leftInsetPx = 0 }: { waypoints: Waypoint[]; centerLocation?: [number, number] | null; isCollapsed?: boolean; leftInsetPx?: number }) => {
  const map = useMap();
  const leftInsetRef = useRef(leftInsetPx);
  useEffect(() => {
    leftInsetRef.current = leftInsetPx;
  }, [leftInsetPx]);
  const waypointCoordinates = waypoints.map((waypoint) => `${waypoint.lat},${waypoint.lon}`).join(';');
  const centerLat = centerLocation?.[0];
  const centerLon = centerLocation?.[1];
  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 300);

    if (centerLat !== undefined && centerLon !== undefined) {
      map.setView([centerLat, centerLon], 15, { animate: true });
    } else if (waypointCoordinates) {
      const points = waypointCoordinates.split(';').map((coordinate) => coordinate.split(',').map(Number) as [number, number]);
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds, {
        paddingTopLeft: [leftInsetRef.current + 48, 50],
        paddingBottomRight: [50, 50],
        maxZoom: 14,
      });
    }

    return () => clearTimeout(timer);
  }, [waypointCoordinates, centerLat, centerLon, isCollapsed, map]);
  return null;
};

const MapInteractionMonitor = () => {
  const map = useMap();

  useEffect(() => {
    if (!isPerformanceProfilingEnabled()) return;
    const container = map.getContainer();
    const measureFrameResponse = () => {
      const startedAt = performance.now();
      requestAnimationFrame(() => {
        console.info(`[performance] map input to next frame: ${(performance.now() - startedAt).toFixed(1)} ms`);
      });
    };

    container.addEventListener('pointerdown', measureFrameResponse, { passive: true });
    return () => container.removeEventListener('pointerdown', measureFrameResponse);
  }, [map]);

  return null;
};

export const MapView = ({ waypoints, checkins, centerLocation, startDate, isCollapsed, leftInsetPx = 0, children }: MapViewProps) => {
  const [savedView] = useState(readSavedView);
  const startView = savedView ?? INDIA_VIEW;
  const [skipInitialView] = useState(() => Boolean(savedView || centerLocation || waypoints.length > 0));
  const accumulatedNightsByWaypoint = useMemo(
    () => getAccumulatedNightsByWaypoint(waypoints),
    [waypoints],
  );

  return (
    <div className="w-full h-full">
      <MapContainer
        center={centerLocation || [startView.lat, startView.lon]}
        zoom={centerLocation ? 15 : startView.zoom}
        style={{ height: '100%', width: '100%' }}
        zoomControl={false}
        minZoom={3}
        preferCanvas
      >
        <ZoomControl position="topright" />
        <TileLayer
          attribution={`${TILE_ATTRIBUTION} · <a href="${osmDataOfferUrl}" target="_blank" rel="noreferrer">data licence</a>`}
          url={TILE_URL}
        />
        {waypoints.map((wp, i) => {
          const accumulatedNights = accumulatedNightsByWaypoint[i];
          
          const dayNumber = Math.floor(accumulatedNights) + 1;

          let formattedDate: string | null = null;
          if (startDate) {
            const d = new Date(startDate);
            d.setDate(d.getDate() + Math.floor(accumulatedNights));
            if (!isNaN(d.getTime())) {
              formattedDate = d.toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              });
            }
          } else if (wp.date) {
            formattedDate = wp.date;
          }

          const parts = (wp.name || `Stop ${i + 1}`).split(',');
          const mainTitle = parts[0].trim();
          const fullAddress = parts.slice(1).join(',').trim();

          const isFirst = i === 0;
          const isLast = i === waypoints.length - 1 && waypoints.length > 1;
          const roleLabel = isFirst ? 'Origin' : isLast ? 'Destination' : `Stop ${i + 1}`;

          return (
            <Marker key={i} position={[wp.lat, wp.lon]} icon={createCustomIcon(i, waypoints.length)}>
              {/* Hover Tooltip Preview */}
              <Tooltip direction="top" offset={[0, -32]} opacity={0.95}>
                <div className="font-sans text-[12px] font-semibold text-slate-800 px-1">
                  <span className="font-bold text-[#042A2B]">Stop {i + 1}:</span> {mainTitle} {formattedDate ? `· ${formattedDate}` : `(Day ${dayNumber})`}
                </div>
              </Tooltip>

              {/* Click Rich Popup Card */}
              <Popup className="rich-map-popup font-sans">
                <div className="p-1 min-w-[210px] max-w-[260px] space-y-2 text-slate-800 dark:text-slate-100">
                  {/* Header Badge */}
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-1.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#042A2B] bg-emerald-50 dark:bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-200/50">
                      Stop {i + 1} · {roleLabel}
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">
                      Day {dayNumber}
                    </span>
                  </div>

                  {/* Title & Address */}
                  <div>
                    <h4 className="font-extrabold text-[14px] text-slate-900 dark:text-white leading-tight">
                      {mainTitle}
                    </h4>
                    {fullAddress && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5 line-clamp-2">
                        {fullAddress}
                      </p>
                    )}
                  </div>

                  {/* Information Badges */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {formattedDate && (
                      <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-lg flex items-center gap-1 border border-slate-200/60 dark:border-slate-700/60">
                        📅 {formattedDate}
                      </span>
                    )}

                    {wp.stayDuration && (
                      <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-lg flex items-center gap-1 border border-slate-200/60 dark:border-slate-700/60">
                        🌙 {wp.stayDuration}
                      </span>
                    )}

                    {wp.isRestDay && (
                      <span className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-400 bg-emerald-100/80 dark:bg-emerald-500/20 px-2 py-1 rounded-lg flex items-center gap-1 border border-emerald-300/60 dark:border-emerald-500/30">
                        🌴 Rest Day
                      </span>
                    )}
                  </div>

                  {/* Custom Notes */}
                  {wp.notes && (
                    <div className="mt-2 p-2 bg-amber-50 dark:bg-amber-500/10 border border-amber-200/60 dark:border-amber-500/20 rounded-lg text-[11px] text-amber-900 dark:text-amber-200 italic leading-snug">
                      "{wp.notes}"
                    </div>
                  )}
                </div>
              </Popup>
            </Marker>
          );
        })}
        {checkins && checkins.length > 0 && <CheckinTrail checkins={checkins} />}
        <CoverageOverlay waypoints={waypoints} />
        {children}
        <MapInteractionMonitor />
        <InitialView skip={skipInitialView} />
        <ViewMemory />
        <LocateButton />
        <MapUpdater waypoints={waypoints} centerLocation={centerLocation} isCollapsed={isCollapsed} leftInsetPx={leftInsetPx} />
        <MapViewTracker />
      </MapContainer>
    </div>
  );
};

