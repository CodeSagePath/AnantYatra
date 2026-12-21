import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import polyline from '@mapbox/polyline';
import { startTestServer, TestServer } from './helpers.js';
import { estimateEta, factorFor, readEtaConfig, suggestFactors } from '../services/eta.service.js';
import { parseDurationMinutes } from '../controllers/feedback.controller.js';

test('config tolerates junk and keeps built-ins', () => {
  assert.equal(factorFor(readEtaConfig('not json'), 'auto', { lat: 12.9, lon: 77.6 }), 1.25);
  assert.equal(factorFor(readEtaConfig('{"auto":9}'), 'auto', { lat: 12.9, lon: 77.6 }), 2.5);
  assert.equal(factorFor(readEtaConfig('{"auto":1.4}'), 'rocket', { lat: 0, lon: 0 }), 1);
  const regional = readEtaConfig('{"default":{"auto":1.2},"regions":[{"name":"LK","bbox":[79.5,5.8,82,9.9],"factors":{"auto":1.5}}]}');
  assert.equal(factorFor(regional, 'auto', { lat: 6.9, lon: 79.9 }), 1.5);
  assert.equal(factorFor(regional, 'auto', { lat: 12.9, lon: 77.6 }), 1.2);
});

test('range is around the calibrated time', () => {
  const eta = estimateEta({ duration: 100, legDurations: [40, 60] }, 1.25, 0.1);
  assert.deepEqual([eta.minMinutes, eta.minutes, eta.maxMinutes], [112.5, 125, 137.5]);
  assert.deepEqual(eta.legMinutes, [50, 75]);
});

test('messy durations are understood', () => {
  for (const [input, expected] of [
    ['3h 20m', 200],
    ['3:20', 200],
    ['200', 200],
    ['2.5 hours', 150],
    [' 3 hrs 20 mins ', 200],
    ['3h20m', 200],
  ] as const) {
    assert.equal(parseDurationMinutes(input), expected);
  }
  assert.equal(parseDurationMinutes('soon'), undefined);
});

test('suggested factor is the median of plausible answers', () => {
  const rows = [1.2, 1.3, 1.3, 1.4, 1.5, 9].map((ratio) => ({
    costing: 'auto',
    predictedMinutes: 100,
    actualMinutes: 100 * ratio,
  }));
  assert.deepEqual(suggestFactors(rows), { auto: { factor: 1.3, samples: 5 } });
});

let server: TestServer;
const realFetch = globalThis.fetch;

before(async () => {
  process.env.ROUTING_HOST = 'http://valhalla.test';
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!url.startsWith('http://valhalla.test')) return realFetch(input, init);
    return new Response(
      JSON.stringify({
        trip: {
          summary: { length: 100, time: 6000 },
          legs: [{ shape: polyline.encode([[12.97, 77.59], [12.3, 76.64]], 6), summary: { length: 100, time: 6000 } }],
        },
      }),
      { status: 200 },
    );
  }) as typeof fetch;
  server = await startTestServer();
});

after(async () => {
  globalThis.fetch = realFetch;
  await server.close();
});

test('calculate returns calibrated eta alongside engine duration', async () => {
  const res = await server.post('/api/routes/calculate', {
    waypoints: [{ lat: 12.97, lon: 77.59, name: 'A' }, { lat: 12.3, lon: 76.64, name: 'B' }],
  });
  assert.equal(res.status, 200);
  const body = res.body as { duration: number; eta?: { minutes: number; minMinutes: number; maxMinutes: number; factor: number } };
  assert.equal(body.duration, 100);
  assert.equal(body.eta?.factor, 1.25);
  assert.equal(body.eta?.minutes, 125);
  assert.deepEqual([body.eta?.minMinutes, body.eta?.maxMinutes], [112.5, 137.5]);
});

test('feedback endpoint: login, bad input, unknown trip, and saving real duration', async () => {
  assert.equal((await server.post('/api/routes/abc/feedback', { actual: '3h' })).status, 401);
  const token = await server.signUp();
  assert.equal((await server.post('/api/routes/abc/feedback', { actual: 'soon' }, token)).status, 400);
  assert.equal((await server.post('/api/routes/abc/feedback', { actual: '3h' }, token)).status, 404);

  const saved = await server.post(
    '/api/routes',
    {
      name: 'Mysuru',
      waypoints: [{ lat: 12.97, lon: 77.59, name: 'A' }, { lat: 12.3, lon: 76.64, name: 'B' }],
    },
    token,
  );
  assert.equal(saved.status, 201);
  const id = (saved.body as { id: string }).id;
  const feedback = await server.post(`/api/routes/${id}/feedback`, { actual: '2:45' }, token);
  assert.equal(feedback.status, 201);
  assert.deepEqual(feedback.body, { actualMinutes: 165, predictedMinutes: 100 });
});
