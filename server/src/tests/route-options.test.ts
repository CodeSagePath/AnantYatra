import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import polyline from '@mapbox/polyline';
import { startTestServer, TestServer } from './helpers.js';
import { buildValhallaRequest, DEFAULT_ROUTE_OPTIONS } from '../services/routing.service.js';
import { readRouteOptions } from '../utils/route-options.js';

const trip = (km: number) => ({
  summary: { length: km, time: km * 60 },
  legs: [{ shape: polyline.encode([[12.97, 77.59], [12.3, 76.64]], 6), summary: { length: km, time: km * 60 } }],
});
const TWO_STOPS = [{ lat: 12.97, lon: 77.59, name: 'A' }, { lat: 12.3, lon: 76.64, name: 'B' }];

let server: TestServer;
const realFetch = globalThis.fetch;

before(async () => {
  process.env.ROUTING_HOST = 'http://valhalla.test';
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!url.startsWith('http://valhalla.test')) return realFetch(input, init);
    return new Response(JSON.stringify({ trip: trip(150), alternates: [{ trip: trip(160) }] }), { status: 200 });
  }) as typeof fetch;
  server = await startTestServer();
});

after(async () => {
  globalThis.fetch = realFetch;
  await server.close();
});

test('calculate with messy options still works', async () => {
  const res = await server.post('/api/routes/calculate', {
    waypoints: TWO_STOPS,
    options: { avoid: 'Tolls, ferry', alternates: '9' },
  });
  assert.equal(res.status, 200);
  assert.equal((res.body as { alternatives?: unknown[] }).alternatives?.length, 1);
});

test('scooter and truck are accepted, unknown modes are not', async () => {
  assert.equal((await server.post('/api/routes/calculate', { waypoints: TWO_STOPS, costing: 'Scooter' })).status, 200);
  assert.equal((await server.post('/api/routes/calculate', { waypoints: TWO_STOPS, costing: 'truck' })).status, 200);
  assert.equal((await server.post('/api/routes/calculate', { waypoints: TWO_STOPS, costing: 'jetpack' })).status, 400);
});

test('saved trip keeps the chosen route options', async () => {
  const token = await server.signUp();
  const res = await server.post(
    '/api/routes',
    { name: 'Mysuru', waypoints: TWO_STOPS, options: { avoidTolls: true, alternates: 2, chosenAlternative: 1 } },
    token,
  );
  assert.equal(res.status, 201);
  assert.equal((res.body as { distance: number }).distance, 160);
  assert.equal((await server.get('/api/routes', token)).status, 200);
});

test('request builder: avoids become costing_options, alternates only for 2 stops', () => {
  const options = readRouteOptions({ avoidTolls: 'yes', alternates: 2 });
  const twoStops = buildValhallaRequest(TWO_STOPS, 'auto', options) as Record<string, unknown>;
  assert.deepEqual(twoStops.costing_options, { auto: { top_speed: 100, use_tolls: 0 } });
  assert.equal(twoStops.alternates, 2);
  const threeStops = buildValhallaRequest([...TWO_STOPS, TWO_STOPS[0]], 'bicycle', options) as Record<string, unknown>;
  assert.equal(threeStops.alternates, undefined);
  assert.equal(threeStops.costing_options, undefined);
  assert.deepEqual(readRouteOptions('garbage'), DEFAULT_ROUTE_OPTIONS);
});

