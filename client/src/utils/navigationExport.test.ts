import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGoogleMapsUrls, buildGpx, buildKml, fileSlug, thinTrack } from './navigationExport.ts';

const stops = Array.from({ length: 12 }, (_, i) => ({ lat: 12 + i * 0.1, lon: 77 + i * 0.1, name: `Town ${i}, Karnataka` }));

test('Google Maps links respect the waypoint cap and chain parts', () => {
  const urls = buildGoogleMapsUrls(stops, 'motorcycle', 3);
  assert.equal(urls.length, 3);
  urls.forEach((url) => assert.ok((url.match(/%7C/g) ?? []).length <= 2));
  assert.ok(urls[0].includes('travelmode=two-wheeler'));
  urls.forEach((url) => assert.ok(url.length <= 2048));
});

test('messy input does not crash', () => {
  const messy = [{ lat: NaN, lon: 1 }, { lat: 12, lon: 77 }, undefined as never, { lat: 13, lon: 78, name: '' }];
  assert.equal(buildGoogleMapsUrls(messy, '  AUTO ').length, 1);
  assert.equal(buildGoogleMapsUrls([], 'auto').length, 0);
  assert.ok(buildGpx({ name: '', waypoints: messy, polyline: '%%%not-a-polyline' }).includes('<name>Stop 2</name>'));
  assert.equal(fileSlug('  !!! '), 'anantyatra-trip');
});

test('names are XML-escaped', () => {
  const gpx = buildGpx({ name: 'Goa <&> "trip"', waypoints: stops.slice(0, 2) });
  assert.ok(!gpx.includes('<&>'));
  assert.ok(buildKml({ name: 'A & B', waypoints: stops.slice(0, 2) }).includes('A &amp; B'));
});

test('long tracks are thinned but keep the last point', () => {
  const points = Array.from({ length: 12_001 }, (_, i) => [i, i] as [number, number]);
  const thinned = thinTrack(points, 5000);
  assert.ok(thinned.length <= 5001);
  assert.deepEqual(thinned[thinned.length - 1], [12_000, 12_000]);
});

