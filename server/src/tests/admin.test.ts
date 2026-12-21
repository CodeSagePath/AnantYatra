import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, TestServer } from './helpers.js';

let server: TestServer;
before(async () => { server = await startTestServer(); });
after(async () => { await server.close(); });

test('signing up with an ADMIN_EMAILS address does not grant admin', async () => {
  process.env.ADMIN_EMAILS = 'boss@example.com';
  const token = await server.signUp('boss@example.com');
  const res = await server.get('/api/checkins/admin', token);
  assert.equal(res.status, 403);
});

test('admin list needs login', async () => {
  const res = await server.get('/api/checkins/admin');
  assert.equal(res.status, 401);
});

