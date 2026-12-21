import { Router } from 'express';
import { search, batchStates, reverseGeocodeController } from '../controllers/search.controller.js';
import { rateLimit } from '../middleware/rate-limit.middleware.js';

const router = Router();

// GET /api/search?q=query
router.get('/', rateLimit('search', { windowMs: 60_000, max: 30 }), search);

// POST /api/search/states
router.post('/states', rateLimit('states', { windowMs: 60_000, max: 5 }), batchStates);

// GET /api/search/reverse?lat=X&lon=Y
router.get('/reverse', rateLimit('reverse', { windowMs: 60_000, max: 30 }), reverseGeocodeController);

export default router;
