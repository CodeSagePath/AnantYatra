import { Router } from 'express';
import { getCoverage } from '../controllers/coverage.controller.js';

const router = Router();
router.get('/', getCoverage);

export default router;

