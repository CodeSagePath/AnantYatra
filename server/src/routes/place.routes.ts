import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware.js';
import { rateLimit } from '../middleware/rate-limit.middleware.js';
import { deletePlace, listPlaces, savePlace } from '../controllers/place.controller.js';

const router = Router();
router.use(authMiddleware, rateLimit('places', { windowMs: 60_000, max: 60 }));
router.get('/', listPlaces);
router.post('/', savePlace);
router.delete('/:id', deletePlace);

export default router;

