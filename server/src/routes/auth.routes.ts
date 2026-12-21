import { Router } from 'express';
import { register, login } from '../controllers/auth.controller.js';
import { rateLimit } from '../middleware/rate-limit.middleware.js';

const router = Router();
router.post('/register', rateLimit('register', { windowMs: 60 * 60_000, max: 5 }), register);
router.post('/login', rateLimit('login', { windowMs: 15 * 60_000, max: 10 }), login);

export default router;
