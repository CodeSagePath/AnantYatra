import { Request, Response } from 'express';
import { searchPlaces, batchGetStates, reverseGeocode } from '../services/search.service.js';
import { GeocoderBusyError } from '../services/geocoder.client.js';
import { MAX_STATE_LOOKUPS } from '../utils/route-input.js';
import { readLanguage, readSearchArea, readZoom } from '../utils/search-input.js';

export const search = async (req: Request, res: Response): Promise<void> => {
  try {
    const { q } = req.query;

    if (!q || typeof q !== 'string') {
      res.status(400).json({ error: 'Query parameter "q" is required and must be a string.' });
      return;
    }

    if (q.trim().length < 2 || q.length > 200) {
      res.status(400).json({ errorCode: 'invalid_query' });
      return;
    }

    const results = await searchPlaces({
      query: q.trim(),
      bias: { area: readSearchArea(req.query.bbox), zoom: readZoom(req.query.zoom) },
      language: readLanguage(req.query.lang ?? req.headers['accept-language']),
    });
    res.json(results);
  } catch (error) {
    if (error instanceof GeocoderBusyError) {
      res.setHeader('Retry-After', '2');
      res.status(503).json({ errorCode: 'search_busy', error: 'Search is busy, please try again in a moment.' });
      return;
    }
    console.error('Search error:', error);
    res.status(500).json({ errorCode: 'search_failed', error: 'Failed to search for places' });
  }
};

export const batchStates = async (req: Request, res: Response): Promise<void> => {
  try {
    const { coordinates } = req.body;
    
    if (!coordinates || !Array.isArray(coordinates)) {
      res.status(400).json({ error: 'Body parameter "coordinates" is required and must be an array.' });
      return;
    }

    if (coordinates.length > MAX_STATE_LOOKUPS) {
      res.status(400).json({ errorCode: 'too_many_coordinates' });
      return;
    }

    const results = await batchGetStates(coordinates);
    res.json(results);
  } catch (error) {
    if (error instanceof GeocoderBusyError) {
      res.setHeader('Retry-After', '2');
      res.status(503).json({ errorCode: 'search_busy', error: 'Search is busy, please try again in a moment.' });
      return;
    }
    console.error('Batch states error:', error);
    res.status(500).json({ errorCode: 'search_failed', error: 'Failed to fetch batch states' });
  }
};

export const reverseGeocodeController = async (req: Request, res: Response): Promise<void> => {
  try {
    const { lat, lon } = req.query;
    
    if (!lat || !lon) {
      res.status(400).json({ error: 'Query parameters "lat" and "lon" are required.' });
      return;
    }

    const result = await reverseGeocode(parseFloat(lat as string), parseFloat(lon as string));
    res.json({ name: result });
  } catch (error) {
    if (error instanceof GeocoderBusyError) {
      res.setHeader('Retry-After', '2');
      res.status(503).json({ errorCode: 'search_busy', error: 'Search is busy, please try again in a moment.' });
      return;
    }
    console.error('Reverse geocode error:', error);
    res.status(500).json({ errorCode: 'search_failed', error: 'Failed to reverse geocode' });
  }
};
