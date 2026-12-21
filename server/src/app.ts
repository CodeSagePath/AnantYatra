import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.routes.js';
import routeRoutes from './routes/route.routes.js';
import searchRoutes from './routes/search.routes.js';
import checkinRoutes from './routes/checkin.routes.js';
import dataRoutes from './routes/data.routes.js';
import { loggerMiddleware } from './middleware/logger.middleware.js';

/** Builds the Express app without listening, so tests can run it on a random port. */
export const createApp = () => {
  const app = express();
  app.set('trust proxy', 'loopback'); // nginx on the same machine sets X-Forwarded-For

  app.use(cors());
  app.use(express.json({ limit: '50mb' }));
  app.use(loggerMiddleware);

  app.use('/api/auth', authRoutes);
  app.use('/api/search', searchRoutes);
  app.use('/api/data', dataRoutes);
  app.use('/api/routes', routeRoutes);
  app.use('/api/checkins', checkinRoutes);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'OK', message: 'MVC Route Planner Backend Running' });
  });

  return app;
};

