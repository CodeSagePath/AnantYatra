import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware.js';
import { prisma } from '../prisma.js';
import { sendError } from '../utils/api-error.js';
import { isValidCoordinate } from '../utils/route-input.js';

const MAX_PLACES_PER_USER = 100;

const readText = (value: unknown, maxLength: number): string =>
  typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, maxLength) : '';

/** Accepts {name, display_name|displayName, lat, lon}; lat/lon may arrive as strings. Rounded to ~1 m. */
const readPlaceInput = (body: unknown) => {
  const input = (body ?? {}) as Record<string, unknown>;
  const lat = Number(input.lat);
  const lon = Number(input.lon ?? input.lng);
  const displayName = readText(input.displayName ?? input.display_name, 300);
  const name = readText(input.name, 80) || displayName.split(',')[0];
  if (!name || !isValidCoordinate(lat, lon)) return undefined;
  return { name, displayName: displayName || name, lat: Number(lat.toFixed(5)), lon: Number(lon.toFixed(5)) };
};

const toPlaceResponse = (place: { id: string; name: string; displayName: string; lat: number; lon: number }) => ({
  id: place.id,
  name: place.name,
  display_name: place.displayName,
  lat: place.lat,
  lon: place.lon,
});

export const listPlaces = async (req: AuthRequest, res: Response) => {
  const places = await prisma.savedPlace.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: 'desc' } });
  return res.json(places.map(toPlaceResponse));
};

export const savePlace = async (req: AuthRequest, res: Response) => {
  const input = readPlaceInput(req.body);
  if (!input) return sendError(res, 400, 'invalid_place');
  const userId = req.user!.id;
  if ((await prisma.savedPlace.count({ where: { userId } })) >= MAX_PLACES_PER_USER) {
    return sendError(res, 409, 'too_many_places');
  }
  const place = await prisma.savedPlace.upsert({
    where: { userId_lat_lon: { userId, lat: input.lat, lon: input.lon } },
    update: { name: input.name, displayName: input.displayName },
    create: { ...input, userId },
  });
  return res.status(201).json(toPlaceResponse(place));
};

export const deletePlace = async (req: AuthRequest, res: Response) => {
  const { count } = await prisma.savedPlace.deleteMany({ where: { id: String(req.params.id), userId: req.user!.id } });
  return count === 0 ? sendError(res, 404, 'place_not_found') : res.status(204).end();
};

