import React from 'react';
import { useUnitsStore } from '../../store/unitsStore';
import { formatDistanceExact } from '../../utils/units';
import type { AvoidOptions, Route } from '../../types';

const AVOID_LABELS: Array<[keyof AvoidOptions, string]> = [
  ['avoidTolls', 'Tolls'],
  ['avoidHighways', 'Highways'],
  ['avoidFerries', 'Ferries'],
];

const formatMinutes = (minutes: number): string =>
  minutes >= 60 ? `${Math.floor(minutes / 60)} h ${Math.round(minutes % 60)} m` : `${Math.round(minutes)} min`;

interface RouteChoicesProps {
  route: Route | null;
  avoids: AvoidOptions;
  onAvoidsChange: (next: AvoidOptions) => void;
  onSelectAlternative: (choice: number) => void;
}

export const RouteChoices: React.FC<RouteChoicesProps> = ({ route, avoids, onAvoidsChange, onSelectAlternative }) => {
  const unit = useUnitsStore((state) => state.unit);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]" role="group" aria-label="Avoid">
        <span className="font-bold text-slate-400 uppercase tracking-wider">Avoid</span>
        {AVOID_LABELS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={avoids[key]}
            onClick={() => onAvoidsChange({ ...avoids, [key]: !avoids[key] })}
            className={`px-2.5 py-1 rounded-full border font-semibold ${
              avoids[key]
                ? 'bg-evergreen text-white border-evergreen dark:bg-grapefruit dark:border-grapefruit'
                : 'border-slate-200 dark:border-slate-700 text-slate-500'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {route?.alternatives?.map((alternative) => (
        <button
          key={alternative.choice}
          type="button"
          onClick={() => onSelectAlternative(alternative.choice)}
          className="w-full flex justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-[12px] hover:border-evergreen dark:hover:border-grapefruit"
        >
          <span>Other route · {formatDistanceExact(alternative.distance, unit)}</span>
          <span className="font-semibold">
            {formatMinutes(alternative.duration)} ({alternative.duration >= route.duration ? '+' : '−'}
            {formatMinutes(Math.abs(alternative.duration - route.duration))})
          </span>
        </button>
      ))}
    </div>
  );
};

