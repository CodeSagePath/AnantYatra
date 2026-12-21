import React from 'react';
import { ArrowLeft, ArrowRight, ArrowUp, Flag, MapPin, RefreshCw, RotateCcw, Ship } from 'lucide-react';
import type { RouteManeuver, Waypoint } from '../../types';
import { isSpeechSupported, useSpokenGuidance } from '../../hooks/useSpokenGuidance';
import { useUnitsStore } from '../../store/unitsStore';
import { formatDistance, type DistanceUnit } from '../../utils/units';

// Valhalla maneuver types
const LEFT = new Set([3, 6, 14, 15, 16, 19, 21, 24]);
const RIGHT = new Set([2, 5, 9, 10, 11, 18, 20, 23]);
const ICON_BY_TYPE: Record<number, React.ElementType> = {
  1: MapPin,
  4: Flag,
  12: RotateCcw,
  13: RotateCcw,
  26: RefreshCw,
  27: RefreshCw,
  28: Ship,
  29: Ship,
};

const iconFor = (type: number): React.ElementType =>
  ICON_BY_TYPE[type] ?? (LEFT.has(type) ? ArrowLeft : RIGHT.has(type) ? ArrowRight : ArrowUp);

const formatStepDistance = (km: number, unit: DistanceUnit): string => {
  if (unit === 'km' && km < 1) return `${Math.round((km * 1000) / 10) * 10} m`;
  return formatDistance(km, unit);
};

interface DirectionsPanelProps {
  legManeuvers: RouteManeuver[][];
  waypoints: Waypoint[];
  loading: boolean;
  error: string | null;
  children?: React.ReactNode;
}

export const DirectionsPanel: React.FC<DirectionsPanelProps> = ({ legManeuvers, waypoints, loading, error, children }) => {
  const unit = useUnitsStore((state) => state.unit);

  return (
    <div className="space-y-3 text-[13px]">
      <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 rounded-lg p-2">
        Directions from OpenStreetMap, without live traffic or closures. Always follow road signs.
      </p>
      {children}
      {loading && <p className="text-slate-400">Loading directions…</p>}
      {error && <p role="alert" className="text-red-500">{error}</p>}
      {legManeuvers.map((maneuvers, legIndex) => (
        <section key={legIndex}>
          <h4 className="font-bold text-[12px] text-slate-500 mb-1">
            {(waypoints[legIndex]?.name ?? `Stop ${legIndex + 1}`).split(',')[0]} → {(waypoints[legIndex + 1]?.name ?? `Stop ${legIndex + 2}`).split(',')[0]}
          </h4>
          <ol className="divide-y divide-slate-100 dark:divide-slate-800">
            {maneuvers.map((maneuver, index) => {
              const Icon = iconFor(maneuver.type);
              return (
                <li key={index} className="flex gap-2.5 py-2">
                  <Icon className="w-4 h-4 mt-0.5 shrink-0 text-evergreen dark:text-grapefruit" aria-hidden />
                  <span className="flex-1">{maneuver.instruction}</span>
                  {maneuver.distanceKm > 0 && (
                    <span className="text-slate-400 text-[11px] shrink-0">{formatStepDistance(maneuver.distanceKm, unit)}</span>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
};

export const VoiceGuidanceToggle: React.FC<{ legManeuvers: RouteManeuver[][]; polyline: string; costing: string }> = ({
  legManeuvers,
  polyline,
  costing,
}) => {
  const { active, start, stop } = useSpokenGuidance(legManeuvers, polyline, costing);
  if (!isSpeechSupported() || legManeuvers.length === 0) return null;
  const confirmAndStart = () => {
    const ok = window.confirm(
      'Voice guidance uses your location only on this device, only while it is on; nothing is sent to our server.\n\n' +
        'This is NOT a certified navigation app: no live traffic, no closures, no rerouting. Follow road signs. ' +
        'Do not handle the phone while driving. Keep the screen on.\n\nStart?',
    );
    if (ok) start();
  };
  return (
    <button
      type="button"
      onClick={active ? stop : confirmAndStart}
      aria-pressed={active}
      className="w-full h-10 rounded-xl bg-evergreen dark:bg-grapefruit text-white text-[12px] font-semibold"
    >
      {active ? 'Stop voice guidance' : 'Start voice guidance (beta)'}
    </button>
  );
};

