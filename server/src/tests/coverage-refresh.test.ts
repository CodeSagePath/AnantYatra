import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, TestServer } from './helpers.js';

let server: TestServer;
let previousSnapshotId: string | undefined;

before(async () => {
  previousSnapshotId = process.env.ROUTING_SNAPSHOT_ID;
  server = await startTestServer();
});

after(async () => {
  if (previousSnapshotId === undefined) {
    delete process.env.ROUTING_SNAPSHOT_ID;
  } else {
    process.env.ROUTING_SNAPSHOT_ID = previousSnapshotId;
  }
  await server.close();
});

test('coverage reports the configured snapshot', async () => {
  process.env.ROUTING_SNAPSHOT_ID = 'geofabrik-in-20270117';
  const res = await server.get('/api/coverage');
  assert.equal(res.status, 200);
  assert.equal((res.body as { snapshotId: string }).snapshotId, 'geofabrik-in-20270117');
});

