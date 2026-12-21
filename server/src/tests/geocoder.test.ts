import { test } from 'node:test';
import assert from 'node:assert/strict';

test('two uncached lookups are at least 1 s apart', async () => {
  const calls: number[] = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    calls.push(Date.now());
    return new Response('[]', { status: 200 });
  }) as typeof fetch;
  try {
    const { nominatimGet } = await import('../services/geocoder.client.js');
    await Promise.all([
      nominatimGet('/search', { q: 'a-unique-1' }),
      nominatimGet('/search', { q: 'a-unique-2' }),
    ]);
    assert.equal(calls.length, 2);
    assert.ok(calls[1] - calls[0] >= 1_000);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('repeated lookup is served from cache', async () => {
  let count = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => { count += 1; return new Response('[]', { status: 200 }); }) as typeof fetch;
  try {
    const { nominatimGet } = await import('../services/geocoder.client.js');
    await nominatimGet('/search', { q: 'cache-me' });
    await nominatimGet('/search', { q: 'cache-me' });
    assert.equal(count, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

