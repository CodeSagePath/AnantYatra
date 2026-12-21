const IST_OFFSET_MINUTES = 330;

export interface HourWindow {
  start: number;
  end: number;
}

/** "Me@Example.com, friend@x.in ; " → {"me@example.com","friend@x.in"}. "*" means any signed-in user. */
export const parseAllowedUsers = (raw: string | undefined): Set<string> =>
  new Set((raw ?? '').split(/[,;\s]+/).map((entry) => entry.trim().toLowerCase()).filter(Boolean));

/** "23-6" or " 0 – 6 " → {start, end}. Blank or invalid → undefined (no time limit). */
export const parseHourWindow = (raw: string | undefined): HourWindow | undefined => {
  const match = (raw ?? '').match(/^\s*(\d{1,2})\s*[-–to]+\s*(\d{1,2})\s*$/i);
  if (!match) return undefined;
  const [start, end] = [Number(match[1]), Number(match[2])];
  return start <= 23 && end <= 24 && start !== end ? { start, end: end % 24 } : undefined;
};

export const istHour = (now: Date): number =>
  new Date(now.getTime() + IST_OFFSET_MINUTES * 60_000).getUTCHours();

/** Works for windows that cross midnight (23-6). */
export const isHourInWindow = (hour: number, window: HourWindow): boolean =>
  window.start < window.end ? hour >= window.start && hour < window.end : hour >= window.start || hour < window.end;

export const isAllowedUser = (email: string | undefined, allowed: Set<string>): boolean =>
  allowed.has('*') || allowed.has((email ?? '').trim().toLowerCase());

