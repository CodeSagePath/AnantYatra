import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { planRoute } from './route-planner.service.js';
import { RoutingError } from './routing.service.js';

const paris = [{ lat: 48.85, lon: 2.35, name: 'A' }, { lat: 48.9, lon: 2.4, name: 'B' }];
const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
  delete process.env.ROUTING_FALLBACK;
});

test('outside coverage without fallback is a 422', async () => {
  process.env.ROUTING_COVERAGE = 'in';
  await assert.rejects(planRoute(paris, 'auto'), (err: unknown) => err instanceof RoutingError && err.status === 422);
});

test('outside coverage with fallback uses openrouteservice', async () => {
  Object.assign(process.env, { ROUTING_COVERAGE: 'in', ROUTING_FALLBACK: ' OpenRouteService ', ORS_API_KEY: 'test' });
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        features: [
          {
            geometry: { coordinates: [[2.35, 48.85], [2.4, 48.9]] },
            properties: {
              summary: { distance: 8000, duration: 900 },
              segments: [{ distance: 8000, duration: 900 }],
            },
          },
        ],
      }),
      { status: 200 },
    );
  const route = await planRoute(paris, 'auto');
  assert.equal(route.provider, 'openrouteservice');
  assert.equal(route.distance, 8);
  assert.equal(route.legDistances.length, 1);
});

test('fallback quota errors become 503', async () => {
  Object.assign(process.env, { ROUTING_COVERAGE: 'in', ROUTING_FALLBACK: 'openrouteservice', ORS_API_KEY: 'test' });
  globalThis.fetch = async () => new Response('{}', { status: 403 });
  await assert.rejects(planRoute(paris, 'auto'), (err: unknown) => err instanceof RoutingError && err.status === 503);
});

