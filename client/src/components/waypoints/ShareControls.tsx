import React, { useState } from 'react';
import { routeApi, type ShareSettings, type ShareSettingsInput } from '../../api/endpoints';
import type { Route } from '../../types';

interface ShareControlsProps {
  route: Route;
  onChange: (routeId: string, settings: ShareSettings) => void;
}

const EXPIRY_OPTIONS: Array<[label: string, value: number | 'never']> = [
  ['Never expires', 'never'],
  ['1 day', 1],
  ['7 days', 7],
  ['30 days', 30],
];

const formatExpiry = (iso?: string | null): string =>
  iso ? `until ${new Date(iso).toLocaleDateString()}` : 'no expiry';

export const ShareControls: React.FC<ShareControlsProps> = ({ route, onChange }) => {
  const [busy, setBusy] = useState(false);
  const isPublic = route.shareEnabled !== false;

  const run = async (call: () => Promise<{ data: ShareSettings }>) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await call();
      onChange(route.id, res.data);
    } finally {
      setBusy(false);
    }
  };
  const save = (input: ShareSettingsInput) => run(() => routeApi.updateShareSettings(route.id, input));

  return (
    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
      <label className="flex items-center gap-1 cursor-pointer">
        <input type="checkbox" checked={isPublic} disabled={busy} onChange={(e) => save({ enabled: e.target.checked })} />
        {isPublic ? `Link on (${formatExpiry(route.shareExpiresAt)})` : 'Private'}
      </label>
      <select
        disabled={busy || !isPublic}
        defaultValue=""
        onChange={(e) =>
          e.target.value && save({ expiresInDays: e.target.value === 'never' ? 'never' : Number(e.target.value) })
        }
        className="h-6 rounded border border-slate-200 dark:border-slate-700 bg-transparent px-1"
      >
        <option value="" disabled>
          Expiry…
        </option>
        {EXPIRY_OPTIONS.map(([label, value]) => (
          <option key={label} value={value}>
            {label}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          window.confirm('Create a new link? The old link will stop working.') &&
          run(() => routeApi.regenerateShareLink(route.id))
        }
        className="underline hover:text-evergreen dark:hover:text-grapefruit"
      >
        New link
      </button>
    </div>
  );
};

