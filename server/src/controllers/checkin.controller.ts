import { Request, Response } from 'express';
import { prisma } from '../prisma.js';
import { AuthRequest } from '../middleware/auth.middleware.js';
import { reverseGeocode } from '../services/search.service.js';
import { locationLogger } from '../utils/logger.js';
import { isValidCoordinate } from '../utils/route-input.js';
import { displayNameFromEmail, isPlausibleShareToken, newShareToken } from '../utils/share.js';
import { isShareActive } from '../utils/share-settings.js';
import { sendError } from '../utils/api-error.js';

export const createCheckin = async (req: AuthRequest, res: Response) => {
  try {
    const { latitude, longitude, address } = req.body;
    const userId = req.user!.id;

    if (latitude === undefined || longitude === undefined) {
      return res.status(400).json({ error: 'Latitude and longitude are required' });
    }

    const latNum = Number(latitude);
    const lngNum = Number(longitude);
    if (!isValidCoordinate(latNum, lngNum)) {
      return sendError(res, 400, 'invalid_coordinates');
    }
    const resolvedAddress = address || (await reverseGeocode(latNum, lngNum));

    const checkin = await prisma.checkin.create({
      data: {
        userId,
        latitude: latNum,
        longitude: lngNum,
        address: resolvedAddress || null,
        shareToken: newShareToken(),
      },
      include: {
        user: {
          select: {
            email: true,
            role: true,
          },
        },
      },
    });

    // Log only non-PII check-in event metadata to location logs
    locationLogger.info({ userId, checkinId: checkin.id });

    res.status(201).json(checkin);
  } catch (error: unknown) {
    console.error('checkin failed', error);
    return sendError(res, 500, 'internal_error');
  }
};

export const getAdminCheckins = async (req: AuthRequest, res: Response) => {
  try {
    const checkins = await prisma.checkin.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
          },
        },
      },
    });

    res.json(checkins);
  } catch (error: unknown) {
    res.status(500).json({ error: 'Failed to fetch check-ins for admin' });
  }
};

export const getSharedCheckin = async (req: Request, res: Response) => {
  try {
    const shareToken = req.params.shareToken;
    if (!isPlausibleShareToken(shareToken)) {
      return sendError(res, 404, 'share_link_not_found');
    }

    const checkin = await prisma.checkin.findUnique({
      where: { shareToken },
      include: { user: { select: { email: true } } },
    });

    if (!checkin || !isShareActive(checkin, new Date())) {
      return sendError(res, 404, 'share_link_not_found');
    }

    return res.json({
      id: checkin.id,
      latitude: checkin.latitude,
      longitude: checkin.longitude,
      address: checkin.address,
      shareToken: checkin.shareToken,
      createdAt: checkin.createdAt,
      user: { name: displayNameFromEmail(checkin.user?.email) },
    });
  } catch (error: unknown) {
    console.error('shared checkin failed', error);
    return sendError(res, 500, 'internal_error');
  }
};

export const getMyCheckins = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: Authentication required' });
    }

    const checkins = await prisma.checkin.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
          },
        },
      },
    });

    res.json(checkins);
  } catch (error: unknown) {
    res.status(500).json({ error: 'Failed to fetch user check-ins' });
  }
};
