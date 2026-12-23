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

test('turn swings the hand far around the post, both ways', () => {
  const tip = (turn) => after({ turn }).tips()[2][2];
  assert.ok(tip(1) > tip(0) + 3 && tip(-1) < tip(0) - 3, `${tip(-1)} ${tip(0)} ${tip(1)}`);
});

test('the wrist stays on the post', () => {
  for (const pose of [{}, { x: 1, y: -1 }, { x: -1, y: 1, tilt: 1 }, { turn: 1 }]) {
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

test('a lifted finger goes up straight, and only that one', () => {
  const rest = after({}).tips().map((t) => t[1]);
  for (let f = 0; f < 5; f++) {
    const now = after({ lifts: [0, 1, 2, 3, 4].map((k) => (k === f ? 1 : 0)) }).tips().map((t) => t[1]);
    now.forEach((v, k) => assert.ok(k === f ? v > rest[k] + 0.15 : Math.abs(v - rest[k]) < 0.01, `${f} ${k}: ${v - rest[k]}`));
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

test('every finger holds at least 4 strings', () => {
  const w = world(), count = [0, 0, 0, 0, 0];
  for (const s of w.strings) if (s.hand.finger >= 0) count[s.hand.finger]++;
  assert.ok(count.every((n) => n >= 4), `${count}`);
});

test('what a finger lifts does not bounce', () => {
  for (const curls of [[1, 0, 0, 0, 0], [0, 1, 0, 0, 0], [0, 0, 1, 0, 0], [0, 0, 0, 1, 0], [0, 0, 0, 0, 1], [1, 1, 1, 1, 1]]) {
    const w = world().settle(), own = w.strings.flatMap((s, k) => (curls[s.hand.finger] ? [k] : []));
    const mean = () => own.reduce((s, k) => s + w.puppet.tie(k)[1], 0) / own.length;
    let top = -Infinity;
    w.run(4, () => ({ curls }), () => { top = Math.max(top, mean()); });
    assert.ok(top - mean() < 0.15, `${curls}: overshot by ${(top - mean()).toFixed(2)}`);
    let low = Infinity;
    w.run(4, () => ({}), () => { low = Math.min(low, mean()); });
    assert.ok(mean() - low < 0.15, `${curls}: dropped ${(mean() - low).toFixed(2)} too far`);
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
