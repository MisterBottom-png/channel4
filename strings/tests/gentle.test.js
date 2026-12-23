import test from 'node:test';
import assert from 'node:assert/strict';
import { piece, sway } from './piece.js';
import { STORY } from '../src/settings.js';

test('played from the start, then left alone: it stands, walks out and it begins again', () => {
  const p = piece().go(90, sway, (p) => p.story.state.stage === 'pulling');
  assert.equal(p.story.state.stage, 'pulling');
  p.go(12, () => ({}), (p) => p.story.state.stage === 'setdown');
  p.go(STORY.lower + STORY.stand);
  const head = () => p.puppet.bodies[4].x, feet = p.puppet.parts.flatMap((x, k) => (x.name.startsWith('foot') ? [k] : []));
  assert.ok(head()[1] > 4.2, `head at ${head()[1]}`);
  assert.ok(head()[1] < Math.min(...p.hand.tips().map((t) => t[1])), 'its head is above the fingertips');
  assert.ok(feet.every((k) => p.puppet.bodies[k].x[1] < 0.6));
  p.go(STORY.look);
  assert.ok(p.puppet.lines.every((l) => l.cut));
  const x = head()[0];
  p.go(STORY.walk - 0.2);
  assert.ok(head()[0] < x - 6, `walked ${x - head()[0]}`);
  p.go(STORY.dark + 1);
  assert.deepEqual(p.stages, ['hanging', 'waking', 'dancing', 'lifted', 'pulling', 'setdown', 'dark', 'hanging']);
  assert.equal(p.puppet.lines.filter((l) => l.cut).length, 0);
  assert.equal(p.story.state.wake, 0);
  assert.equal(p.puppet.resets, 0);
});
