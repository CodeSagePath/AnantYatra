import { Router, Request, Response, NextFunction } from 'express';
import { createAiPlan, createRoute, getAllRoutes, deleteRoute, calculatePublicRoute, updateRoute, getSharedRoute } from '../controllers/route.controller.js';
import { regenerateShareToken, routeShareStore, updateShareSettings } from '../controllers/share-settings.controller.js';
import { authMiddleware } from '../middleware/auth.middleware.js';
import { rateLimit } from '../middleware/rate-limit.middleware.js';

const router = Router();

const requireAiPlannerEnabled = (_req: Request, res: Response, next: NextFunction) => {
  if (process.env.AI_PLANNER_ENABLED !== 'true') {
    return res.status(404).json({ errorCode: 'ai_planner_disabled' });
  }
  return next();
};

// Public routes
router.post('/calculate', rateLimit('calculate', { windowMs: 60_000, max: 20 }), calculatePublicRoute);
router.post(
  '/ai-plan',
  requireAiPlannerEnabled,
  authMiddleware,
  rateLimit('ai-plan', { windowMs: 60 * 60_000, max: 3 }),
  createAiPlan,
);
router.get('/share/:shareToken', getSharedRoute);

// Protected routes
router.post('/', authMiddleware, createRoute);
router.get('/', authMiddleware, getAllRoutes);
router.put('/:id', authMiddleware, updateRoute);
router.delete('/:id', authMiddleware, deleteRoute);
router.put('/:id/share', authMiddleware, updateShareSettings(routeShareStore));
router.post('/:id/share/regenerate', authMiddleware, regenerateShareToken(routeShareStore));

export default router;
