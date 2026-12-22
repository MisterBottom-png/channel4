import test from 'node:test';
import assert from 'node:assert/strict';
import { rig, world, STEP } from './setup.js';
import { piece } from './piece.js';
import { makeActor, makeWill } from '../src/moves.js';
import { WILL } from '../src/settings.js';

const gentle = (t) => ({ x: 0.25 * Math.sin(t * 0.7) });

test('it takes hold of a string, and that brings the big hand down', () => {
  const p = piece('pulling'), rest = p.hand.pos[1][1];
  let gripped = 0, free = 0, near = 0;
  p.go(8, gentle, () => {
    const drop = rest - p.hand.pos[1][1];
    if (p.grips.length) { gripped = Math.max(gripped, drop); near = Math.max(near, p.grips[0].t); } else free = Math.max(free, drop);
    return false;
  });
  assert.ok(near > 0, 'it never took hold of a string');
  assert.ok(gripped > 0.4, `the hand came down only ${gripped}`);
});

test('it does different things in turn', () => {
  const w = world().settle(), will = makeWill(w.puppet), seen = [];
  for (let i = 0; i < 48 / STEP; i++) {
    const { act } = will.step(STEP, { curls: [0, 0, 0, 0, 0], strain: 0, anchors: w.state.anchors });
    if (act !== seen.at(-1)) seen.push(act);
  }
  assert.deepEqual(seen.slice(1, 6), WILL.order);
});

test('the limb you pull is the one that fights next', () => {
  for (const [f, act] of [[0, 'armL'], [1, 'legL'], [2, 'legL'], [3, 'legR'], [4, 'legR'], [-1, 'both']]) {
    const w = world().settle(), will = makeWill(w.puppet), curls = [0, 1, 2, 3, 4].map((k) => (f < 0 || k === f ? 1 : 0));
    let now;
    for (let i = 0; i < 1.5 / STEP; i++) now = will.step(STEP, { curls, strain: 0, anchors: w.state.anchors });
    assert.equal(now.act, act);
  }
});

test('walking: the foot on the floor does not slide, the body glides, and it moves at a human pace', () => {
  const w = world().settle(), actor = makeActor(w.puppet);
  actor.begin();
  for (let i = 0; i <= 200; i++) actor.stand(i / 200, 0, STEP);
  const hips = () => w.puppet.jointAt(0), feet = ['L', 'R'].map((x) => w.puppet.parts.findIndex((p) => p.name === `foot.${x}`));
  let last = null, slip = 0, low = Infinity, high = -Infinity, slowest = Infinity, fastest = 0, x2 = 0, miss = 0, before = hips()[0];
  for (let i = 0; i < 6 / STEP; i++) {
    const now = actor.walk(i * STEP, STEP), x = hips()[0];
    now.soles.forEach((s, k) => {
      if (s.down && last?.[k].down) slip = Math.max(slip, Math.abs(s.flat - last[k].flat));
      const at = w.puppet.jointAt(feet[k]);                    // where the leg really put the foot
      miss = Math.max(miss, Math.hypot(-at[0] - s.ankle[0], at[1] - s.ankle[1]));
    });
    if (i === Math.round(2 / STEP)) x2 = x;
    if (i > 2 / STEP) {
      low = Math.min(low, hips()[1]); high = Math.max(high, hips()[1]);
      slowest = Math.min(slowest, (before - x) / STEP); fastest = Math.max(fastest, (before - x) / STEP);
    }
    last = now.soles; before = x;
  }
  const metre = 5.3 / 1.78, pace = (x2 - hips()[0]) / 4 / metre;
  assert.ok(slip < 0.005, `slid ${slip} in one step`);
  assert.ok(miss < 0.12, `a foot is ${miss} away from where it should be`);
  assert.ok(slowest > 0.8 * fastest, `the body speeds up and slows down: ${slowest} to ${fastest}`);
  assert.ok(high - low < 0.08 * metre, `bobs by ${((high - low) / metre * 100).toFixed(1)} cm`);
  assert.ok(pace > 0.8 && pace < 1.6, `walks at ${pace.toFixed(2)} metres a second`);
});

// How far a part strays from its own smoothed path: a twitch is a big number.
function shake(track) {
  let sum = 0;
  for (let i = 6; i < track.length - 6; i++) {
    const m = [0, 1, 2].map((j) => track.slice(i - 6, i + 7).reduce((s, p) => s + p[j], 0) / 13);
    sum += Math.hypot(...m.map((v, j) => track[i][j] - v));
  }
  return sum / (track.length - 12);
}
test('it moves calmly: no part twitches while it wakes or pulls back', () => {
  for (const stage of ['waking', 'pulling']) {
    const p = piece(stage), tracks = p.puppet.parts.map(() => []);
    if (stage === 'waking') p.story.state.wake = 0.6;
    p.go(14, stage === 'pulling' ? gentle : undefined, () => { p.puppet.bodies.forEach((b, k) => tracks[k].push(b.x)); return false; });
    tracks.forEach((t, k) => assert.ok(shake(t) < 0.016, `${stage}: ${p.puppet.parts[k].name} twitches, ${shake(t).toFixed(3)}`));
  }
});
