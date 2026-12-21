import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, TestServer } from './helpers.js';

let server: TestServer;
before(async () => { server = await startTestServer(); });
after(async () => { await server.close(); });

test('calculate rejects too many waypoints', async () => {
  const waypoints = Array.from({ length: 30 }, (_, i) => ({ lat: 12 + i / 100, lon: 77, name: `p${i}` }));
  const res = await server.post('/api/routes/calculate', { waypoints });
  assert.equal(res.status, 400);
});

test('calculate rejects unknown costing', async () => {
  const waypoints = [{ lat: 12.9, lon: 77.5 }, { lat: 13, lon: 77.6 }];
  const res = await server.post('/api/routes/calculate', { waypoints, costing: 'rocket' });
  assert.equal(res.status, 400);
});

test('state lookup rejects big batches', async () => {
  const coordinates = Array.from({ length: 26 }, () => ({ lat: 12.9, lon: 77.5 }));
  const res = await server.post('/api/search/states', { coordinates });
  assert.equal(res.status, 400);
});

test('ai planner is off unless enabled', async () => {
  process.env.AI_PLANNER_ENABLED = 'false';
  const res = await server.post('/api/routes/ai-plan', {});
  assert.equal(res.status, 404);
});

test('login is rate limited after 10 tries', async () => {
  const statuses: number[] = [];
  for (let i = 0; i < 11; i += 1) {
    const res = await server.post('/api/auth/login', { email: 'nobody@example.com', password: 'wrong-password' });
    statuses.push(res.status);
  }
  assert.equal(statuses[statuses.length - 1], 429);
});

