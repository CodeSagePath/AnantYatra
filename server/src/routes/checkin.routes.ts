import { Router } from 'express';
import { createCheckin, getAdminCheckins, getSharedCheckin, getMyCheckins } from '../controllers/checkin.controller.js';
import { checkinShareStore, regenerateShareToken, updateShareSettings } from '../controllers/share-settings.controller.js';
import { authMiddleware, requireAdmin } from '../middleware/auth.middleware.js';

const router = Router();

// Public route for shareable check-in links
router.get('/share/:shareToken', getSharedCheckin);

// Protected routes
router.post('/', authMiddleware, createCheckin);
router.get('/my', authMiddleware, getMyCheckins);
router.get('/admin', authMiddleware, requireAdmin, getAdminCheckins);
router.put('/:id/share', authMiddleware, updateShareSettings(checkinShareStore));
router.post('/:id/share/regenerate', authMiddleware, regenerateShareToken(checkinShareStore));

export default router;
