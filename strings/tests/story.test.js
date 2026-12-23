import test from 'node:test';
import assert from 'node:assert/strict';
import { makeStory } from '../src/story.js';
import { STEP } from '../src/play.js';
import { STORY } from '../src/settings.js';

const quiet = { speed: 0, curls: [0, 0, 0, 0, 0], tension: [1, 3, 2], cut: [false, false, false], feetDown: false };
const steps = (story, seconds, seen, each = () => {}) => {
  const out = [];
  for (let i = 0; i < Math.round(seconds / STEP); i++) { out.push(...story.update({ ...quiet, ...seen }, STEP)); each(story.state); }
  return out;
};

test('wake grows only while the hand moves, and never falls', () => {
  const s = makeStory();
  steps(s, 60, {});
  assert.equal(s.state.wake, 0);
  steps(s, 5, { speed: 0.5 });
  const w = s.state.wake;
  assert.ok(w > 0.08);
  steps(s, 60, {});
  assert.equal(s.state.wake, w);
});

test('it wakes after 20 seconds of play, dances, and is taken up before it fights', () => {
  const s = makeStory();
  steps(s, 5.8, { speed: 0.5 });
  assert.equal(s.state.stage, 'hanging');
  steps(s, 0.4, { speed: 0.5 });
  assert.equal(s.state.stage, 'waking');
  steps(s, 13.4, { speed: 0.5 });
  assert.equal(s.state.stage, 'waking');
  steps(s, 0.6, { speed: 0.5 });
  assert.equal(s.state.stage, 'dancing');
  const glow = s.glow();
  steps(s, 1, { warm: 0.8 });
  assert.ok(s.glow() > glow, 'the glow grows with what they do together');
  steps(s, 0.1, { danced: true });
  assert.equal(s.state.stage, 'lifted');
  steps(s, STORY.lifted, {});
  assert.equal(s.state.stage, 'pulling');
});

test('8 calm seconds set it down, and 7 do not', () => {
  const s = makeStory();
  s.jump('pulling');
  steps(s, 7, {});
  assert.equal(s.state.stage, 'pulling');
  steps(s, 1.1, {});
  assert.equal(s.state.stage, 'setdown');
});

test('a short shake does not wipe out the calm', () => {
  const s = makeStory();
  s.jump('pulling');
  steps(s, 5, {});
  steps(s, 0.1, { speed: 0.3 });
  steps(s, 4, {});
  assert.equal(s.state.stage, 'setdown');
});

test('feet on the floor for 1.5 seconds set it down', () => {
  const s = makeStory();
  s.jump('pulling');
  steps(s, 1.4, { feetDown: true, speed: 0.5 });
  assert.equal(s.state.stage, 'pulling');
  steps(s, 0.2, { feetDown: true, speed: 0.5 });
  assert.equal(s.state.stage, 'setdown');
});

test('force snaps the tightest string first, and calm lets the strain drop', () => {
  const s = makeStory();
  s.jump('pulling');
  assert.deepEqual(steps(s, STORY.strainTime + 0.05, { speed: 3 }), [1]);
  const strain = s.state.strain;
  steps(s, 1, {});
  assert.ok(s.state.strain < strain);
});

test('gentle play alone never snaps a string', () => {
  const s = makeStory();
  s.jump('pulling');
  assert.deepEqual(steps(s, 60, { speed: 0.6 }), []);
});

test('when both endings would come together, being set down wins', () => {
  const s = makeStory();
  s.jump('pulling');
  Object.assign(s.state, { snapped: STORY.lastSnap - 1, strain: 0.999999, feet: STORY.feetTime - STEP / 2 });
  assert.deepEqual(s.update({ ...quiet, speed: 3, feetDown: true }, STEP), []);
  assert.equal(s.state.stage, 'setdown');
});
