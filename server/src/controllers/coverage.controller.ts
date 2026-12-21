import { Request, Response } from 'express';
import { readCoveredRegions } from '../config/coverage.js';
import { isFallbackEnabled } from '../services/openrouteservice.client.js';

export const getCoverage = (_req: Request, res: Response) => {
  res.set('Cache-Control', 'public, max-age=3600');
  return res.json({
    regions: readCoveredRegions(),
    snapshotId: process.env.ROUTING_SNAPSHOT_ID || 'unconfigured',
    fallback: { enabled: isFallbackEnabled() },
  });
};

