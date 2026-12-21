import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSavedView } from './map-view-storage.ts';

test('valid view is read', () => {
  assert.deepEqual(parseSavedView('{"lat":27.7,"lon":85.3,"zoom":11}'), { lat: 27.7, lon: 85.3, zoom: 11 });
});

test('garbage falls back', () => {
  assert.equal(parseSavedView('not json'), undefined);
  assert.equal(parseSavedView('{"lat":999,"lon":0,"zoom":5}'), undefined);
  assert.equal(parseSavedView(null), undefined);
});

