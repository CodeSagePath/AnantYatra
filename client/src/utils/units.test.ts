import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatDistance, formatDistanceExact, normaliseUnit } from './units.ts';

test('km stays as today', () => {
  assert.equal(formatDistance(8.44, 'km'), '8.4 km');
  assert.equal(formatDistance(123.4, 'km'), '123 km');
});

test('miles convert', () => {
  assert.equal(formatDistanceExact(16.09344, 'mi'), '10.0 mi');
});

test('messy unit input', () => {
  assert.equal(normaliseUnit(' Miles '), 'mi');
  assert.equal(normaliseUnit(undefined), 'km');
  assert.equal(formatDistance(Number.NaN, 'km'), '0.0 km');
});

