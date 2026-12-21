import { Router } from 'express';
import { getSharePreview } from '../controllers/share-preview.controller.js';
import { rateLimit } from '../middleware/rate-limit.middleware.js';

const router = Router();
router.get('/:kind/:token', rateLimit('share-preview', { windowMs: 60_000, max: 60 }), getSharePreview);
export default router;

