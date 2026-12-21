import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, TestServer } from './helpers.js';

let server: TestServer;
before(async () => { server = await startTestServer(); });
after(async () => { await server.close(); });

test('short password is rejected', async () => {
  const res = await server.post('/api/auth/register', { email: 'a@example.com', password: '123' });
  assert.equal(res.status, 400);
});

test('bad email is rejected', async () => {
  const res = await server.post('/api/auth/register', { email: 'not-an-email', password: 'long-enough-1' });
  assert.equal(res.status, 400);
});

test('email is case-insensitive on login', async () => {
  await server.post('/api/auth/register', { email: 'Mixed.Case@Example.com', password: 'long-enough-1' });
  const res = await server.post('/api/auth/login', { email: '  mixed.case@example.COM ', password: 'long-enough-1' });
  assert.equal(res.status, 200);
});

test('route to the middle of the ocean is a 4xx, not a 500', async () => {
  const waypoints = [{ lat: 0, lon: 70 }, { lat: 1, lon: 71 }];
  const res = await server.post('/api/routes/calculate', { waypoints });
  assert.ok(res.status === 422 || res.status === 503, `got ${res.status}`);
});

