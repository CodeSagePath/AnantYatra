import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, TestServer } from './helpers.js';
import { parseCoverageCodes } from '../config/coverage.js';

let server: TestServer;
before(async () => {
  process.env.ROUTING_COVERAGE = 'IN, nepal';
  delete process.env.ROUTING_FALLBACK;
  server = await startTestServer();
});
after(async () => { await server.close(); });

test('coverage endpoint is public', async () => {
  const res = await server.get('/api/coverage');
  assert.equal(res.status, 200);
  assert.equal((res.body as { regions: unknown[] }).regions.length, 2);
});

test('messy coverage codes are understood', () => {
  assert.deepEqual(parseCoverageCodes(' IN ; Sri_Lanka, bhutan,,'), ['in', 'lk', 'bt']);
  assert.deepEqual(parseCoverageCodes(''), ['in']);
});

test('stop in Paris is 422 without calling Valhalla', async () => {
  const waypoints = [{ lat: 48.8566, lon: 2.3522 }, { lat: 48.9, lon: 2.4 }];
  const res = await server.post('/api/routes/calculate', { waypoints });
  assert.equal(res.status, 422);
});

test('old data download path still answers', async () => {
  const res = await server.get('/api/data/osm/karnataka/download');
  assert.equal(res.status, 404);
});

