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
  let fastest = 0;                     // just enough movement that it does not stop fighting
  p.go(8, (t) => ({ x: 0.12 * Math.sin(t) }), (p) => { far = Math.max(far, y - p.hand.pos[1][1]); fastest = Math.max(fastest, p.state.speed); return false; });
  assert.ok(far > 0.2, `dragged only ${far}`);
  assert.ok(fastest < 0.13, `counted ${fastest}`);
});
