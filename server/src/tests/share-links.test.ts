import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, TestServer } from './helpers.js';

let server: TestServer;
before(async () => { server = await startTestServer(); });
after(async () => { await server.close(); });

test('shared check-in hides the owner email', async () => {
  const token = await server.signUp('owner.person@example.com');
  const created = await server.post('/api/checkins', { latitude: 12.97, longitude: 77.59, address: 'Test' }, token);
  assert.equal(created.status, 201);
  const shareToken = (created.body as { shareToken: string }).shareToken;

  const shared = await server.get(`/api/checkins/share/${shareToken}`);
  assert.equal(shared.status, 200);
  assert.equal(JSON.stringify(shared.body).includes('example.com'), false);
});

test('garbage share token is a plain 404', async () => {
  const res = await server.get('/api/routes/share/..%2F..%2Fetc');
  assert.equal(res.status, 404);
});

