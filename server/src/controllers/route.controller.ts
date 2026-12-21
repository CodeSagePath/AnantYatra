import { Request, Response } from 'express';
import { PrismaClient, Route } from '@prisma/client';
import { AuthRequest } from '../middleware/auth.middleware.js';
import { fetchValhallaRoute, PlannerRouteAlternative } from '../services/routing.service.js';
import { createAiTripPlan } from '../services/ai-planning.service.js';
import { readCosting, readWaypoints } from '../utils/route-input.js';
import { displayNameFromEmail, isPlausibleShareToken, newShareToken } from '../utils/share.js';

const prisma = new PrismaClient();

const parseJsonSafely = <T>(jsonString: string, fallback: T): T => {
  try {
    return JSON.parse(jsonString);
  } catch {
    return fallback;
  }
};

interface ParsedRouteData {
  polyline: string;
  distance: number;
  duration: number;
  legDistances: number[];
  legDurations: number[];
  mode?: 'car' | 'motorcycle' | 'bicycle';
  engine?: { name: string; version: string };
  snapshotId?: string;
  attribution?: { text: string; url: string };
  plannerRoute?: PlannerRouteAlternative;
}

const routeProvenance = (routeData: ParsedRouteData) => ({
  ...(routeData.mode ? { mode: routeData.mode } : {}),
  ...(routeData.engine ? { engine: routeData.engine } : {}),
  ...(routeData.snapshotId ? { snapshotId: routeData.snapshotId } : {}),
  ...(routeData.attribution ? { attribution: routeData.attribution } : {}),
  ...(routeData.plannerRoute ? { plannerRoute: routeData.plannerRoute } : {}),
});

const readPlannerErrorCode = (error: unknown): string => {
  if (error instanceof Error && error.message === 'unsupported_trip_mode') {
    return error.message;
  }
  const stderr = (error as { stderr?: string } | null)?.stderr;
  if (typeof stderr === 'string') {
    const lines = stderr.trim().split('\n');
    try {
      const parsed = JSON.parse(lines[lines.length - 1]);
      if (typeof parsed.errorCode === 'string') return parsed.errorCode;
    } catch {
      return 'ai_plan_failed';
    }
  }
  return 'ai_plan_failed';
};

let aiPlanRunning = false;

export const createAiPlan = async (req: Request, res: Response) => {
  const payload = req.body as {
    request?: Record<string, unknown>;
    waypoints?: unknown;
  };
  const waypoints = readWaypoints(payload?.waypoints);
  if (!payload?.request || !waypoints) {
    return res.status(400).json({ errorCode: 'invalid_ai_plan_input' });
  }

  if (aiPlanRunning) {
    return res.status(429).json({ errorCode: 'ai_planner_busy' });
  }
  aiPlanRunning = true;
  try {
    const result = await createAiTripPlan(payload.request, waypoints);
    return res.json(result);
  } catch (error: unknown) {
    const errorCode = readPlannerErrorCode(error);
    const status = errorCode === 'unsupported_trip_mode' ? 400 : 422;
    return res.status(status).json({ errorCode });
  } finally {
    aiPlanRunning = false;
  }
};

export const calculatePublicRoute = async (req: Request, res: Response) => {
  try {
    const waypoints = readWaypoints(req.body?.waypoints);
    const costing = readCosting(req.body?.costing);
    if (!waypoints || !costing) {
      return res.status(400).json({ errorCode: 'invalid_route_input' });
    }

    const routingStartedAt = performance.now();
    const routeData = await fetchValhallaRoute(waypoints, costing);
    if (process.env.NODE_ENV !== 'production' || process.env.PERFORMANCE_LOGS === 'true') {
      console.info(`[performance] route engine and response preparation: ${(performance.now() - routingStartedAt).toFixed(0)} ms`);
    }
    
    // Return the calculated data without saving to DB
    return res.json(routeData);
  } catch (error: unknown) {
    const errMessage = (error as Error).message || 'Failed to calculate route';
    return res.status(500).json({ error: errMessage });
  }
};

export const createRoute = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: Authentication required' });
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
    const waypoints = readWaypoints(req.body?.waypoints);
    const costing = readCosting(req.body?.costing);
    if (!name || !waypoints || !costing) {
      return res.status(400).json({ errorCode: 'invalid_route_input' });
    }

    // Calculate the route using Valhalla
    const routeData = await fetchValhallaRoute(waypoints, costing);

    // Save to database
    const newRoute = await prisma.route.create({
      data: {
        name,
        userId,
        costing,
        shareToken: newShareToken(),
        waypoints: JSON.stringify(waypoints), // Store original waypoints
        routeData: JSON.stringify(routeData), // Store calculated polyline, distance, duration, legDistances
      },
    });

    const parsedRouteData = parseJsonSafely<ParsedRouteData>(newRoute.routeData, {
      polyline: '',
      distance: 0,
      duration: 0,
      legDistances: [],
      legDurations: [],
    });

    return res.status(201).json({
      id: newRoute.id,
      name: newRoute.name,
      waypoints: parseJsonSafely<any[]>(newRoute.waypoints, []),
      polyline: parsedRouteData.polyline,
      distance: parsedRouteData.distance,
      duration: parsedRouteData.duration,
      legDistances: parsedRouteData.legDistances,
      legDurations: parsedRouteData.legDurations,
      ...routeProvenance(parsedRouteData),
      costing: newRoute.costing,
      shareToken: newRoute.shareToken,
      userId: newRoute.userId,
      createdAt: newRoute.createdAt,
    });
  } catch (error: unknown) {
    const errMessage = (error as Error).message || 'Failed to create route';
    return res.status(500).json({ error: errMessage });
  }
};

export const updateRoute = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: Authentication required' });
    }

    const id = req.params.id as string;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
    const waypoints = readWaypoints(req.body?.waypoints);
    const costingInput = req.body?.costing;
    const costing = costingInput === undefined ? undefined : readCosting(costingInput);
    if (!waypoints || (costingInput !== undefined && !costing)) {
      return res.status(400).json({ errorCode: 'invalid_route_input' });
    }

    const existing = await prisma.route.findFirst({ where: { id, userId } });
    if (!existing) {
      return res.status(404).json({ error: 'Route not found or unauthorized' });
    }

    // Calculate updated route using Valhalla
    const routeData = await fetchValhallaRoute(waypoints, costing || existing.costing || 'auto');

    const updated = await prisma.route.update({
      where: { id },
      data: {
        ...(name ? { name } : {}),
        costing: costing || existing.costing || 'auto',
        waypoints: JSON.stringify(waypoints),
        routeData: JSON.stringify(routeData),
      },
    });

    const parsedRouteData = parseJsonSafely<ParsedRouteData>(updated.routeData, {
      polyline: '',
      distance: 0,
      duration: 0,
      legDistances: [],
      legDurations: [],
    });

    return res.json({
      id: updated.id,
      name: updated.name,
      waypoints: parseJsonSafely<any[]>(updated.waypoints, []),
      polyline: parsedRouteData.polyline,
      distance: parsedRouteData.distance,
      duration: parsedRouteData.duration,
      legDistances: parsedRouteData.legDistances,
      legDurations: parsedRouteData.legDurations,
      ...routeProvenance(parsedRouteData),
      costing: updated.costing,
      shareToken: updated.shareToken,
      userId: updated.userId,
      createdAt: updated.createdAt,
    });
  } catch (error: unknown) {
    const errMessage = (error as Error).message || 'Failed to update route';
    return res.status(500).json({ error: errMessage });
  }
};

export const getAllRoutes = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: Authentication required' });
    }

    const routes = await prisma.route.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    
    const parsedRoutes = routes.map((route: Route) => {
      const parsedRouteData = parseJsonSafely<ParsedRouteData>(route.routeData, {
        polyline: '',
        distance: 0,
        duration: 0,
        legDistances: [],
        legDurations: [],
      });

      return {
        id: route.id,
        name: route.name,
        waypoints: parseJsonSafely<any[]>(route.waypoints, []),
        polyline: parsedRouteData.polyline,
        distance: parsedRouteData.distance,
        duration: parsedRouteData.duration,
        legDistances: parsedRouteData.legDistances,
        legDurations: parsedRouteData.legDurations,
        ...routeProvenance(parsedRouteData),
        costing: route.costing,
        shareToken: route.shareToken,
        userId: route.userId,
        createdAt: route.createdAt,
      };
    });
    
    return res.json(parsedRoutes);
  } catch (error: unknown) {
    const errMessage = (error as Error).message || 'Failed to fetch routes';
    return res.status(500).json({ error: errMessage });
  }
};

export const getSharedRoute = async (req: Request, res: Response) => {
  try {
    const shareToken = req.params.shareToken;
    if (!isPlausibleShareToken(shareToken)) {
      return res.status(404).json({ errorCode: 'share_link_not_found' });
    }

    const route = await prisma.route.findUnique({
      where: { shareToken },
      include: { user: { select: { email: true } } },
    });

    if (!route) {
      return res.status(404).json({ error: 'Shared trip link is invalid or has been removed.' });
    }

    const parsedRouteData = parseJsonSafely<ParsedRouteData>(route.routeData, {
      polyline: '',
      distance: 0,
      duration: 0,
      legDistances: [],
      legDurations: [],
    });

    return res.json({
      id: route.id,
      name: route.name,
      waypoints: parseJsonSafely<any[]>(route.waypoints, []),
      polyline: parsedRouteData.polyline,
      distance: parsedRouteData.distance,
      duration: parsedRouteData.duration,
      legDistances: parsedRouteData.legDistances,
      legDurations: parsedRouteData.legDurations,
      ...routeProvenance(parsedRouteData),
      costing: route.costing,
      shareToken: route.shareToken,
      user: { name: displayNameFromEmail(route.user?.email) },
      createdAt: route.createdAt,
    });
  } catch (error: unknown) {
    const errMessage = (error as Error).message || 'Failed to fetch shared route';
    return res.status(500).json({ error: errMessage });
  }
};

export const deleteRoute = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: Authentication required' });
    }

    const id = req.params.id as string;

    const route = await prisma.route.findFirst({ where: { id, userId } });
    if (!route) {
      return res.status(404).json({ error: 'Route not found' });
    }

    await prisma.route.delete({ where: { id } });
    return res.json({ message: 'Route deleted successfully' });
  } catch (error: unknown) {
    const errMessage = (error as Error).message || 'Failed to delete route';
    return res.status(500).json({ error: errMessage });
  }
};
