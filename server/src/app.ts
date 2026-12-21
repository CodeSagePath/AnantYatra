import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.routes.js';
import routeRoutes from './routes/route.routes.js';
import searchRoutes from './routes/search.routes.js';
import checkinRoutes from './routes/checkin.routes.js';
import dataRoutes from './routes/data.routes.js';
import coverageRoutes from './routes/coverage.routes.js';
import sharePreviewRoutes from './routes/share-preview.routes.js';
import placeRoutes from './routes/place.routes.js';
import { loggerMiddleware } from './middleware/logger.middleware.js';
import { prisma } from './prisma.js';

/** Comma-separated list, e.g. "http://localhost:5173". Empty in production: same-origin needs no CORS. */
const readAllowedOrigins = (): string[] =>
  (process.env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

/** Builds the Express app without listening, so tests can run it on a random port. */
export const createApp = () => {
  const app = express();
  app.set('trust proxy', 'loopback'); // nginx on the same machine sets X-Forwarded-For
  app.disable('x-powered-by');

  app.use(cors({ origin: readAllowedOrigins(), credentials: false }));
  app.use(express.json({ limit: '1mb' }));
  app.use(loggerMiddleware);

  app.use('/api/auth', authRoutes);
  app.use('/api/search', searchRoutes);
  app.use('/api/data', dataRoutes);
  app.use('/api/coverage', coverageRoutes);
  app.use('/api/routes', routeRoutes);
  app.use('/api/checkins', checkinRoutes);
  app.use('/api/share-preview', sharePreviewRoutes);
  app.use('/api/places', placeRoutes);

  app.get('/api/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: 'OK', message: 'MVC Route Planner Backend Running' });
    } catch {
      res.status(503).json({ status: 'DEGRADED', errorCode: 'database_unavailable' });
    }
  });

  return app;
};

