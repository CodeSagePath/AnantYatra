import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import polyline from '@mapbox/polyline';
import { startTestServer, TestServer } from './helpers.js';
import { readLegManeuvers } from '../services/routing.service.js';
import { toValhallaLanguage } from '../utils/directions-input.js';

const leg = (points: Array<[number, number]>) => ({
  shape: polyline.encode(points, 6),
  summary: { length: 5, time: 300 },
  maneuvers: [
    { instruction: 'Drive north.', type: 1, begin_shape_index: 0, length: 5, time: 300 },
    { instruction: 'You have arrived.', type: 4, begin_shape_index: points.length - 1 },
  ],
});
const TRIP = {
  summary: { length: 10, time: 600 },
  legs: [leg([[12.9, 77.5], [12.95, 77.55]]), leg([[12.95, 77.55], [13, 77.6], [13.05, 77.65]])],
};
const STOPS = [{ lat: 12.9, lon: 77.5 }, { lat: 12.95, lon: 77.55 }, { lat: 13.05, lon: 77.65 }];

let server: TestServer;
let lastValhallaBody: Record<string, unknown> = {};
const realFetch = globalThis.fetch;

before(async () => {
  process.env.ROUTING_HOST = 'http://valhalla.test';
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!url.startsWith('http://valhalla.test')) return realFetch(input, init);
    lastValhallaBody = JSON.parse(String(init?.body));
    return new Response(JSON.stringify({ trip: TRIP }), { status: 200 });
  }) as typeof fetch;
  server = await startTestServer();
});

after(async () => {
  globalThis.fetch = realFetch;
  await server.close();
});

test('maneuvers only when asked', async () => {
  const plain = await server.post('/api/routes/calculate', { waypoints: STOPS });
  assert.equal(plain.status, 200);
  assert.equal((plain.body as { legManeuvers?: unknown }).legManeuvers, undefined);

  const withDirections = await server.post('/api/routes/calculate?include=maneuvers', { waypoints: STOPS, language: 'hi' });
  assert.equal(withDirections.status, 200);
  assert.equal((withDirections.body as { legManeuvers: unknown[] }).legManeuvers.length, 2);
  assert.equal((lastValhallaBody.directions_options as { language?: string }).language, 'hi-IN');
});

test('junk language still returns a route', async () => {
  const res = await server.post('/api/routes/calculate', { waypoints: STOPS, include: 'Maneuvers', language: 42 });
  assert.equal(res.status, 200);
});

test('shape indexes point into the joined polyline', () => {
  const legs = readLegManeuvers(TRIP);
  assert.equal(legs[1][0].beginShapeIndex, 2);
  assert.equal(legs[1][1].beginShapeIndex, 4);
});

test('language tags are normalised', () => {
  assert.equal(toValhallaLanguage('hi-IN,hi;q=0.9'), 'hi-IN');
  assert.equal(toValhallaLanguage('en_IN'), 'en-US');
  assert.equal(toValhallaLanguage('de'), 'de-DE');
  assert.equal(toValhallaLanguage('xx'), 'en-US');
});

