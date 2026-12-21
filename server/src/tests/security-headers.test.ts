import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, TestServer } from './helpers.js';

let server: TestServer;
before(async () => { server = await startTestServer(); });
after(async () => { await server.close(); });

test('disables x-powered-by and rejects disallowed CORS origins', async () => {
  const response = await fetch(`${server.baseUrl}/api/health`, {
    headers: { Origin: 'https://evil.example' },
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-powered-by'), null);
  assert.equal(response.headers.get('access-control-allow-origin'), null);
});

test('rejects JSON bodies larger than 1 MB with 413', async () => {
  const oversizedPayload = JSON.stringify({ pad: 'a'.repeat(1_200_000) });
  const response = await fetch(`${server.baseUrl}/api/routes/calculate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: oversizedPayload,
  });
  assert.equal(response.status, 413);
});

