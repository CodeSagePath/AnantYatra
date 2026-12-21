import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, TestServer } from './helpers.js';

let server: TestServer;
before(async () => { server = await startTestServer(); });
after(async () => { await server.close(); });

const HOME = { name: ' Home ', display_name: 'Jayanagar, Bengaluru', lat: '12.925', lon: 77.593 };

test('saved places need login', async () => {
  assert.equal((await server.get('/api/places')).status, 401);
});

test('save, list, delete', async () => {
  const token = await server.signUp();
  const saved = await server.post('/api/places', HOME, token);
  assert.equal(saved.status, 201);
  assert.equal((await server.post('/api/places', HOME, token)).status, 201); // same spot → update, not duplicate
  const list = await server.get('/api/places', token);
  assert.equal(list.status, 200);
  assert.equal((list.body as unknown[]).length, 1);
  const id = (saved.body as { id: string }).id;
  assert.equal((await server.del(`/api/places/${id}`, token)).status, 204);
});

test('bad coordinates are rejected; other users cannot delete', async () => {
  const owner = await server.signUp();
  const other = await server.signUp();
  assert.equal((await server.post('/api/places', { name: 'X', lat: 200, lon: 0 }, owner)).status, 400);
  const saved = await server.post('/api/places', HOME, owner);
  const id = (saved.body as { id: string }).id;
  assert.equal((await server.del(`/api/places/${id}`, other)).status, 404);
});

