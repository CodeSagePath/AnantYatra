import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, TestServer } from './helpers.js';

let server: TestServer;
before(async () => { server = await startTestServer(); });
after(async () => { await server.close(); });

test('health answers 200', async () => {
  const res = await server.get('/api/health');
  assert.equal(res.status, 200);
});

test('sign-up then fetching my routes works', async () => {
  const token = await server.signUp();
  const res = await server.get('/api/routes', token);
  assert.equal(res.status, 200);
});

test('my routes need a token', async () => {
  const res = await server.get('/api/routes');
  assert.equal(res.status, 401);
});

test('route calculation without Valhalla is not a crash', async () => {
  const res = await server.post('/api/routes/calculate', {
    waypoints: [{ lat: 12.97, lon: 77.59, name: 'A' }, { lat: 12.3, lon: 76.65, name: 'B' }],
  });
  assert.ok(res.status >= 400, `got ${res.status}`);
});

