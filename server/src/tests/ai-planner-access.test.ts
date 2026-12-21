import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, TestServer } from './helpers.js';
import { isHourInWindow, istHour, parseHourWindow } from '../utils/ai-planner-access.js';

let server: TestServer;
let prevEnabled: string | undefined;

before(async () => {
  prevEnabled = process.env.AI_PLANNER_ENABLED;
  process.env.AI_PLANNER_ENABLED = 'true';
  server = await startTestServer();
});

after(async () => {
  if (prevEnabled === undefined) {
    delete process.env.AI_PLANNER_ENABLED;
  } else {
    process.env.AI_PLANNER_ENABLED = prevEnabled;
  }
  delete process.env.AI_PLANNER_USERS;
  delete process.env.AI_PLANNER_HOURS;
  await server.close();
});

test('signed-in user not on the allowlist gets 404', async () => {
  process.env.AI_PLANNER_USERS = 'owner@example.com';
  const token = await server.signUp('someone@example.com');
  assert.equal((await server.post('/api/routes/ai-plan', {}, token)).status, 404);
});

test('allowlisted user (any case, extra spaces) reaches input validation', async () => {
  process.env.AI_PLANNER_USERS = ' Owner2@Example.com , ';
  delete process.env.AI_PLANNER_HOURS;
  const token = await server.signUp('owner2@example.com');
  assert.equal((await server.post('/api/routes/ai-plan', {}, token)).status, 400);
});

test('outside the night window gets 503', async () => {
  const hour = istHour(new Date());
  process.env.AI_PLANNER_USERS = '*';
  process.env.AI_PLANNER_HOURS = `${(hour + 1) % 24}-${(hour + 2) % 24}`;
  const token = await server.signUp();
  assert.equal((await server.post('/api/routes/ai-plan', {}, token)).status, 503);
});

test('window parsing tolerates messy input and midnight', () => {
  const night = parseHourWindow(' 23 – 6 ');
  assert.ok(night);
  assert.equal(isHourInWindow(2, night), true);
  assert.equal(isHourInWindow(12, night), false);
  assert.equal(parseHourWindow('banana'), undefined);
});

