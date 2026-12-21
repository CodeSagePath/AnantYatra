import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, TestServer } from './helpers.js';
import { photonToPlaces } from '../services/search.service.js';
import type { PhotonFeature } from '../services/photon.client.js';
import { readSearchArea, readLanguage, readCountryCodes } from '../utils/search-input.js';

const PHOTON_REPLY: { features: PhotonFeature[] } = {
  features: [
    {
      geometry: { coordinates: [85.324, 27.7172] },
      properties: { name: 'Kathmandu', country: 'Nepal', countrycode: 'NP', osm_value: 'city' },
    },
    {
      geometry: { coordinates: [999, 999] },
      properties: { name: 'Broken' },
    },
  ],
};

let server: TestServer;
const realFetch = globalThis.fetch;
before(async () => {
  process.env.GEOCODER = 'photon';
  process.env.SEARCH_COUNTRY_CODES = '';
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes('photon')) return new Response(JSON.stringify(PHOTON_REPLY), { status: 200 });
    if (url.includes('nominatim')) return new Response('[]', { status: 200 });
    return realFetch(input, init);
  }) as typeof fetch;
  server = await startTestServer();
});
after(async () => {
  globalThis.fetch = realFetch;
  await server.close();
});

test('search abroad works when countries are not restricted', async () => {
  const res = await server.get('/api/search?q=Kathmandu');
  assert.equal(res.status, 200);
  assert.equal((res.body as unknown[]).length, 1);
});

test('garbage bbox and zoom are ignored, not rejected', async () => {
  const res = await server.get('/api/search?q=Kathmandu&bbox=abc&zoom=lots');
  assert.equal(res.status, 200);
});

test('too short query is still rejected', async () => {
  const res = await server.get('/api/search?q=a');
  assert.equal(res.status, 400);
});

test('photon mapping keeps the old shape and drops bad points', () => {
  const places = PHOTON_REPLY.features.flatMap(photonToPlaces);
  assert.equal(places.length, 1);
  assert.deepEqual(Object.keys(places[0]).slice(0, 4), ['name', 'display_name', 'lat', 'lon']);
  assert.equal(places[0].countryCode, 'np');
});

test('input readers tolerate messy values', () => {
  assert.ok(readSearchArea(' 77.9; 13.2 ,77.1 12.8 '));
  assert.equal(readSearchArea('1,2,3'), undefined);
  assert.equal(readLanguage('hi-IN,hi;q=0.9'), 'hi');
  assert.equal(readLanguage(undefined), 'en');
  assert.deepEqual(readCountryCodes(' IN, np ,x1,'), ['in', 'np']);
});

