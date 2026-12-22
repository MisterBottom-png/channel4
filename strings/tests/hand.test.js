import test from 'node:test';
import assert from 'node:assert/strict';
import { world, rig, wild, STEP } from './setup.js';
import { makeHand, restPose } from '../src/handmath.js';
import { HAND } from '../src/settings.js';

const after = (pose, seconds = 3) => {
  const h = makeHand(rig.hand);
  for (let i = 0; i < seconds / STEP; i++) h.update({ ...restPose(), ...pose }, STEP);
  return h;
};
const palm = (h) => h.pos[1];

test('right, left, up and down move the hand that way', () => {
  const rest = palm(after({}));
  assert.ok(palm(after({ x: 1 }))[0] > rest[0] + 0.5);
  assert.ok(palm(after({ x: -1 }))[0] < rest[0] - 0.5);
  assert.ok(palm(after({ y: 1 }))[1] > rest[1] + 0.5);
  assert.ok(palm(after({ y: -1 }))[1] < rest[1] - 1.5);
});

test('tilt rolls the hand: thumb side up or down', () => {
  const z = (h) => h.tips()[1][1] - h.tips()[4][1];
  assert.ok(Math.abs(z(after({ tilt: 1 })) - z(after({ tilt: -1 }))) > 0.8);
});

test('the wrist stays on the post', () => {
  for (const pose of [{}, { x: 1, y: -1 }, { x: -1, y: 1, tilt: 1 }]) {
    const h = after(pose), top = [HAND.postX - Math.sin(h.post.lean) * h.post.height, Math.cos(h.post.lean) * h.post.height];
    const d = Math.hypot(h.pos[1][0] - top[0], h.pos[1][1] - top[1], h.pos[1][2]);
    assert.ok(d < 2, `wrist is ${d} from the post`);
  }
});

test('each curl moves only its own fingertip, downward or inward', () => {
  const rest = after({}).tips();
  for (let f = 0; f < 5; f++) {
    const curls = [0, 0, 0, 0, 0];
    curls[f] = 1;
    after({ curls }).tips().forEach((p, k) => {
      const d = Math.hypot(p[0] - rest[k][0], p[1] - rest[k][1], p[2] - rest[k][2]);
      assert.ok(k === f ? d > 0.5 : d < 1e-6, `finger ${f}, tip ${k} moved ${d}`);
      // Fingers close down and in. The thumb closes across the palm.
      if (k === f && f === 0) assert.ok(p[2] < rest[k][2] - 0.3, `thumb moved ${p[2] - rest[k][2]}`);
      else if (k === f) assert.ok(p[1] < rest[k][1] - 0.2 || p[0] > rest[k][0] + 0.5, `finger ${f} went the wrong way`);
    });
  }
});

test('curling a finger lifts what hangs from it', () => {
  for (let f = 0; f < 5; f++) {
    const w = world().settle(), own = w.strings.flatMap((s, k) => (s.hand.finger === f ? [k] : []));
    if (!own.length) assert.fail(`finger ${f} has no strings`);
    const mean = () => own.reduce((s, k) => s + w.puppet.tie(k)[1], 0) / own.length;
    const low = mean(), curls = [0, 0, 0, 0, 0];
    curls[f] = 1;
    w.run(3, () => ({ curls }));
    assert.ok(mean() > low + 0.25, `finger ${f}: ${low.toFixed(2)} -> ${mean().toFixed(2)} (${own.length} strings)`);
  }
});

test('wild or broken input stays under the speed cap', () => {
  const h = makeHand(rig.hand);
  let last = h.now.x;
  for (let i = 0; i < 300; i++) {
    const pose = i % 50 === 7 ? { x: NaN, y: Infinity, tilt: undefined, curls: [NaN, 5, -3, 0, 0] } : wild(i * STEP * 5);
    h.update({ ...restPose(), ...pose }, STEP);
    assert.ok(Math.abs(h.now.x - last) <= HAND.maxSpeed * STEP + 1e-9);
    assert.ok(h.pos.flat().every(Number.isFinite));
    last = h.now.x;
  }
});
