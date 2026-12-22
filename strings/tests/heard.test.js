import test from 'node:test';
import assert from 'node:assert/strict';
import { piece, sway, force } from './piece.js';

test('there is something to hear in every stage, and no bad numbers', () => {
  for (const [stage, pose] of [['hanging', sway], ['waking', sway], ['pulling', force], ['setdown', undefined]]) {
    const p = piece(stage);
    p.go(4, pose, () => {
      const h = p.heard;
      assert.ok([h.wake, h.strain, h.light, h.air, ...h.tight].every((v) => v >= 0 && v <= 1) && Number.isFinite(h.breath + h.x), JSON.stringify(h));
      return false;
    });
    assert.ok(stage !== 'hanging' || p.heard.air === 0, 'it breathes before it wakes');
    assert.ok(stage !== 'pulling' || p.heard.air > 0.9);
  }
});

test('events can be taken once', () => {
  const p = piece('pulling');
  p.go(8, force);
  assert.ok(p.takeEvents().some((e) => e.kind === 'snap'));
  assert.equal(p.takeEvents().length, 0);
});
