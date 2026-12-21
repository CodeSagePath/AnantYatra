import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, TestServer } from './helpers.js';

let server: TestServer;
before(async () => { server = await startTestServer(); });
after(async () => { await server.close(); });

test('check-in rejects impossible coordinates', async () => {
  const token = await server.signUp();
  const res = await server.post('/api/checkins', { latitude: 999, longitude: 77 }, token);
  assert.equal(res.status, 400);
});

test('check-in needs login', async () => {
  const res = await server.post('/api/checkins', { latitude: 12.9, longitude: 77.5 });
  assert.equal(res.status, 401);
});

