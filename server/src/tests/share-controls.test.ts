import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, TestServer } from './helpers.js';

let server: TestServer;
before(async () => { server = await startTestServer(); });
after(async () => { await server.close(); });

const createCheckin = async (token: string) => {
  const res = await server.post('/api/checkins', { latitude: 12.97, longitude: 77.59, address: 'Test' }, token);
  assert.equal(res.status, 201);
  return res.body as { id: string; shareToken: string };
};

test('owner can switch a check-in link off and on again', async () => {
  const token = await server.signUp();
  const checkin = await createCheckin(token);
  assert.equal((await server.put(`/api/checkins/${checkin.id}/share`, { enabled: 'off' }, token)).status, 200);
  assert.equal((await server.get(`/api/checkins/share/${checkin.shareToken}`)).status, 404);
  assert.equal((await server.get(`/api/share-preview/checkin/${checkin.shareToken}`)).status, 404);
  assert.equal((await server.put(`/api/checkins/${checkin.id}/share`, { enabled: ' TRUE ' }, token)).status, 200);
  assert.equal((await server.get(`/api/checkins/share/${checkin.shareToken}`)).status, 200);
  assert.equal((await server.get(`/api/share-preview/checkin/${checkin.shareToken}`)).status, 200);
});

test('regenerate kills the old link', async () => {
  const token = await server.signUp();
  const checkin = await createCheckin(token);
  const res = await server.post(`/api/checkins/${checkin.id}/share/regenerate`, {}, token);
  assert.equal(res.status, 200);
  const fresh = (res.body as { shareToken: string }).shareToken;
  assert.equal((await server.get(`/api/checkins/share/${checkin.shareToken}`)).status, 404);
  assert.equal((await server.get(`/api/checkins/share/${fresh}`)).status, 200);
});

test('messy expiry values are accepted, empty body is 400', async () => {
  const token = await server.signUp();
  const checkin = await createCheckin(token);
  assert.equal((await server.put(`/api/checkins/${checkin.id}/share`, { expiresInDays: ' 7 days ' }, token)).status, 200);
  assert.equal((await server.put(`/api/checkins/${checkin.id}/share`, { expiresInDays: 'Never' }, token)).status, 200);
  assert.equal((await server.put(`/api/checkins/${checkin.id}/share`, {}, token)).status, 400);
});

test('other users get 404, anonymous gets 401', async () => {
  const owner = await server.signUp();
  const stranger = await server.signUp();
  const checkin = await createCheckin(owner);
  assert.equal((await server.put(`/api/checkins/${checkin.id}/share`, { enabled: false }, stranger)).status, 404);
  assert.equal((await server.post(`/api/checkins/${checkin.id}/share/regenerate`, {}, stranger)).status, 404);
  assert.equal((await server.put(`/api/checkins/${checkin.id}/share`, { enabled: false })).status, 401);
  assert.equal((await server.put('/api/routes/not-a-real-id/share', { enabled: false }, owner)).status, 404);
  assert.equal((await server.post('/api/routes/not-a-real-id/share/regenerate', {})).status, 401);
});

test('preview rejects unknown kinds and garbage tokens', async () => {
  assert.equal((await server.get('/api/share-preview/banana/abcdefghijklmnopqrstu')).status, 404);
  assert.equal((await server.get('/api/share-preview/trip/..%2Fetc')).status, 404);
});

