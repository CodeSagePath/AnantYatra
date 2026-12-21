import { Response } from 'express';
import { prisma } from '../prisma.js';
import { AuthRequest } from '../middleware/auth.middleware.js';
import { sendError } from '../utils/api-error.js';
import { newShareToken } from '../utils/share.js';
import { ShareFields, readExpiryChange, readShareEnabled } from '../utils/share-settings.js';

interface ShareStore {
  findOwned: (id: string, userId: string) => Promise<ShareFields | null>;
  update: (id: string, data: Partial<ShareFields>) => Promise<ShareFields>;
}

const SHARE_SELECT = { shareToken: true, shareEnabled: true, shareExpiresAt: true } as const;

export const routeShareStore: ShareStore = {
  findOwned: (id, userId) => prisma.route.findFirst({ where: { id, userId }, select: SHARE_SELECT }),
  update: (id, data) => prisma.route.update({ where: { id }, data, select: SHARE_SELECT }),
};

export const checkinShareStore: ShareStore = {
  findOwned: (id, userId) => prisma.checkin.findFirst({ where: { id, userId }, select: SHARE_SELECT }),
  update: (id, data) => prisma.checkin.update({ where: { id }, data, select: SHARE_SELECT }),
};

const buildShareUpdate = (body: unknown, now: Date): Partial<ShareFields> => {
  const input = (body ?? {}) as Record<string, unknown>;
  const enabled = readShareEnabled(input.enabled);
  const expiry = readExpiryChange(input.expiresInDays, now);
  return {
    ...(enabled === undefined ? {} : { shareEnabled: enabled }),
    ...(expiry.change ? { shareExpiresAt: expiry.expiresAt } : {}),
  };
};

/** PUT /:id/share body { enabled?, expiresInDays? }. Other people's items answer 404, never 403. */
export const updateShareSettings = (store: ShareStore) => async (req: AuthRequest, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return sendError(res, 401, 'auth_required');
  try {
    const id = String(req.params.id ?? '');
    const owned = await store.findOwned(id, userId);
    if (!owned) return sendError(res, 404, 'not_found');
    const update = buildShareUpdate(req.body, new Date());
    if (Object.keys(update).length === 0) return sendError(res, 400, 'nothing_to_update');
    return res.json(await store.update(id, update));
  } catch (error) {
    console.error('share settings update failed', error);
    return sendError(res, 500, 'internal_error');
  }
};

/** POST /:id/share/regenerate. The old link stops working immediately. */
export const regenerateShareToken = (store: ShareStore) => async (req: AuthRequest, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return sendError(res, 401, 'auth_required');
  try {
    const id = String(req.params.id ?? '');
    const owned = await store.findOwned(id, userId);
    if (!owned) return sendError(res, 404, 'not_found');
    return res.json(await store.update(id, { shareToken: newShareToken() }));
  } catch (error) {
    console.error('share token regenerate failed', error);
    return sendError(res, 500, 'internal_error');
  }
};

