import test from 'node:test';
import assert from 'node:assert/strict';
import { piece, force } from './piece.js';
import { STORY } from '../src/settings.js';

test('force ends in broken: every string is gone and it lies on the floor', () => {
  const p = piece('pulling').go(60, force, (p) => p.story.state.stage === 'broken');
  assert.equal(p.story.state.stage, 'broken');
  p.go(STORY.fall - 0.2);
  assert.ok(p.puppet.lines.every((l) => l.cut));
  assert.ok(p.puppet.bodies.every((b) => b.x[1] < 1.3));
  p.go(STORY.dark + 1);
  assert.deepEqual(p.stages, ['pulling', 'broken', 'dark', 'hanging']);
  assert.equal(p.puppet.resets, 0);
});

test('turning gentle after some strings are gone still sets it down', () => {
  const p = piece('pulling').go(60, force, (p) => p.story.state.snapped >= 10);
  assert.equal(p.story.state.snapped, 10);
  p.go(12, () => ({}), (p) => p.story.state.stage === 'setdown');
  assert.equal(p.story.state.stage, 'setdown');
});

test('being dragged by the figure does not count as moving the hand', () => {
  const p = piece('pulling');
  let far = 0;
  const y = p.hand.pos[1][1];
  p.go(6, () => ({}), (p) => { far = Math.max(far, y - p.hand.pos[1][1]); return false; });
  assert.ok(far > 0.2, `dragged only ${far}`);
  assert.ok(p.story.state.calm > 5.5);
});
