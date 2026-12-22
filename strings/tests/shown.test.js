import test from 'node:test';
import assert from 'node:assert/strict';
import { piece } from './piece.js';
import { makeShown } from '../src/shown.js';
import { STEP } from '../src/play.js';

test('on any screen, a steady movement looks steady', () => {
  for (const hz of [60, 75, 120, 144]) {
    const p = piece(), shown = makeShown(p), moves = [];
    let left = 0, last = null, clock = 0;
    shown.take();
    for (let i = 0; i < 2 * hz; i++) {
      left += 1 / hz;
      while (left >= STEP) { left -= STEP; clock += STEP; p.go(STEP, () => ({ x: clock * 0.4 - 0.4 })); shown.take(); }
      const x = shown.at(left / STEP).wrist[0];
      if (i > hz) moves.push(Math.abs(x - last));
      last = x;
    }
    const mean = moves.reduce((a, b) => a + b) / moves.length;
    assert.ok(Math.min(...moves) > 0.4 * mean && Math.max(...moves) < 1.8 * mean, `uneven at ${hz} pictures a second`);
  }
});

test('starting again is a cut, not a slide', () => {
  const p = piece('dark'), shown = makeShown(p);
  for (const b of p.puppet.bodies) b.x = [b.x[0] - 9, b.x[1], b.x[2]];
  shown.take();
  p.go(9, undefined, () => { shown.take(); return p.story.state.runs > 0; });
  assert.ok(shown.at(0).bodies[0].x[0] > -3);
});
