import { Router, Request, Response, NextFunction } from 'express';
import { createAiPlan, createRoute, getAllRoutes, deleteRoute, calculatePublicRoute, updateRoute, getSharedRoute } from '../controllers/route.controller.js';
import { regenerateShareToken, routeShareStore, updateShareSettings } from '../controllers/share-settings.controller.js';
import { submitTripFeedback } from '../controllers/feedback.controller.js';
import { authMiddleware, AuthRequest } from '../middleware/auth.middleware.js';
import { rateLimit } from '../middleware/rate-limit.middleware.js';
import { isAllowedUser, isHourInWindow, istHour, parseAllowedUsers, parseHourWindow } from '../utils/ai-planner-access.js';

const router = Router();

const requireAiPlannerEnabled = (_req: Request, res: Response, next: NextFunction) => {
  if (process.env.AI_PLANNER_ENABLED !== 'true') {
    return res.status(404).json({ errorCode: 'ai_planner_disabled' });
  }
  return next();
};

// Read on every request so changing .env + `pm2 restart` is enough; parsing a short string is free.
const requireAiPlannerAccess = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!isAllowedUser(req.user?.email, parseAllowedUsers(process.env.AI_PLANNER_USERS))) {
    return res.status(404).json({ errorCode: 'ai_planner_disabled' });
  }
  const window = parseHourWindow(process.env.AI_PLANNER_HOURS);
  if (window && !isHourInWindow(istHour(new Date()), window)) {
    res.setHeader('Retry-After', '3600');
    return res.status(503).json({ errorCode: 'ai_planner_off_hours' });
  }
  return next();
};

// Public routes
router.post('/calculate', rateLimit('calculate', { windowMs: 60_000, max: 20 }), calculatePublicRoute);
router.post(
  '/ai-plan',
  requireAiPlannerEnabled,
  authMiddleware,
  requireAiPlannerAccess,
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
router.post('/:id/feedback', authMiddleware, rateLimit('feedback', { windowMs: 60 * 60_000, max: 20 }), submitTripFeedback);

export default router;
