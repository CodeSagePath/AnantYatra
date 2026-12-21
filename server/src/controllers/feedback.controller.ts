import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware.js';
import { prisma } from '../prisma.js';
import { sendError } from '../utils/api-error.js';

const MAX_MINUTES = 14 * 24 * 60;

const toWholeMinutes = (minutes: number): number | undefined =>
  Number.isFinite(minutes) && minutes >= 1 && minutes <= MAX_MINUTES ? Math.round(minutes) : undefined;

/** 200 | "200" | "3:20" | "3h 20m" | "3 hrs 20 mins" | "2.5 hours" → minutes. */
export const parseDurationMinutes = (value: unknown): number | undefined => {
  if (typeof value === 'number') return toWholeMinutes(value);
  if (typeof value !== 'string') return undefined;
  const text = value.trim().toLowerCase();
  const clock = text.match(/^(\d{1,3}):(\d{1,2})$/);
  if (clock) return toWholeMinutes(Number(clock[1]) * 60 + Number(clock[2]));
  const hours = text.match(/(\d+(?:\.\d+)?)\s*(?:hours|hour|hrs|hr|h)(?![a-z])/);
  const minutes = text.match(/(\d+)\s*(?:minutes|minute|mins|min|m)(?![a-z])/);
  if (hours || minutes) return toWholeMinutes(Number(hours?.[1] ?? 0) * 60 + Number(minutes?.[1] ?? 0));
  return /^\d+(\.\d+)?$/.test(text) ? toWholeMinutes(Number(text)) : undefined;
};

const readStoredRoute = (routeData: string): { duration: number; distance: number } => {
  try {
    const parsed = JSON.parse(routeData);
    return { duration: Number(parsed?.duration) || 0, distance: Number(parsed?.distance) || 0 };
  } catch {
    return { duration: 0, distance: 0 };
  }
};

export const submitTripFeedback = async (req: AuthRequest, res: Response) => {
  const actualMinutes = parseDurationMinutes(req.body?.actualMinutes ?? req.body?.actual);
  if (actualMinutes === undefined) return sendError(res, 400, 'invalid_duration');

  const userId = req.user!.id;
  const route = await prisma.route.findFirst({ where: { id: String(req.params.id), userId } });
  if (!route) return sendError(res, 404, 'route_not_found');

  const stored = readStoredRoute(route.routeData);
  const start = JSON.parse(route.waypoints || '[]')[0] ?? {};
  if (stored.duration <= 0) return sendError(res, 422, 'route_has_no_duration');

  await prisma.tripFeedback.create({
    data: {
      userId,
      routeId: route.id,
      costing: route.costing,
      distanceKm: stored.distance,
      predictedMinutes: stored.duration,
      actualMinutes,
      startLat: Number(start.lat) || 0,
      startLon: Number(start.lon ?? start.lng) || 0,
    },
  });
  return res.status(201).json({ actualMinutes, predictedMinutes: Math.round(stored.duration) });
};

