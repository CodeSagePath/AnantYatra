import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanceMeters, findManeuverToAnnounce, isOffRoute } from './guidance.ts';

const points: Array<[number, number]> = [[12.9716, 77.5946], [12.9726, 77.5946], [12.9736, 77.5946]];
const maneuvers = [0, 2].map((beginShapeIndex) => ({
  instruction: '',
  verbalInstruction: 'x',
  distanceKm: 0,
  timeSeconds: 0,
  type: 10,
  beginShapeIndex,
}));

test('distance is about 111 m per 0.001° of latitude', () => {
  assert.ok(Math.abs(distanceMeters({ lat: 12.9716, lon: 77.5946 }, { lat: 12.9726, lon: 77.5946 }) - 111) < 2);
});

test('announces the nearby unspoken maneuver once', () => {
  const near = { lat: 12.9735, lon: 77.5946 };
  assert.equal(findManeuverToAnnounce(maneuvers, points, near, new Set([0]), 50), 1);
  assert.equal(findManeuverToAnnounce(maneuvers, points, near, new Set([0, 1]), 50), -1);
});

test('off-route detection', () => {
  assert.equal(isOffRoute(points, { lat: 12.9716, lon: 77.5946 }), false);
  assert.equal(isOffRoute(points, { lat: 13.1, lon: 77.7 }), true);
});

