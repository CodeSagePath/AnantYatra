import React, { useState } from 'react';
import { Timer } from 'lucide-react';
import { routeApi } from '../../api/endpoints';
import { readApiError } from '../../api/errors';

export const TripFeedbackButton: React.FC<{ routeId: string; onDone: (message: string) => void }> = ({
  routeId,
  onDone,
}) => {
  const [sending, setSending] = useState(false);

  const ask = async () => {
    const actual = window.prompt('How long did the drive actually take? (e.g. 3h 20m, without long stops)');
    if (!actual?.trim()) return;
    setSending(true);
    try {
      await routeApi.sendTripFeedback(routeId, actual);
      onDone('Thanks! This makes future estimates better.');
    } catch (error) {
      onDone(readApiError(error, 'Could not save that time.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <button
      type="button"
      onClick={ask}
      disabled={sending}
      title="How long did it actually take?"
      aria-label="Report actual trip duration"
      className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-evergreen dark:hover:text-grapefruit hover:bg-slate-200/60 dark:hover:bg-slate-700/60 rounded-xl transition-colors"
    >
      <Timer className="w-3.5 h-3.5" />
    </button>
  );
};

