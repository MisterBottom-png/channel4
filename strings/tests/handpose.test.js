import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { curlsOf, facing, turned, makeHandReader, makeLeader } from '../src/handpose.js';
import { restPose } from '../src/handmath.js';
import { piece } from './piece.js';
import { STEP } from '../src/play.js';

const hands = JSON.parse(readFileSync(new URL('./hands.json', import.meta.url)));
const open = hands.left_hands, up = (c) => c > 0.7, flat = (c) => c < 0.15;
const map = (hand, f) => ({ points: hand.points.map((p) => ({ ...p })), world: hand.world.map(f) });
const rotate = (axis, degrees) => (p) => {
  const a = degrees * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return axis === 'y' ? { x: p.x * c + p.z * s, y: p.y, z: -p.x * s + p.z * c } : { x: p.x * c - p.y * s, y: p.x * s + p.y * c, z: p.z };
};
// Move a hand so its palm is at (x, y) of the picture.
const palmAt = (hand, x, y) => {
  const k = [0, 5, 9, 13, 17], mean = (axis) => k.reduce((s, i) => s + hand.points[i][axis], 0) / 5;
  return moved(hand, x - mean('x'), y - mean('y'));
};
const moved = (hand, dx, dy) => ({ world: hand.world, points: hand.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })) });
let seed = 5;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 + ((seed = (seed * 16807) % 2147483647) / 2147483647) - 1; };
const shaky = (hand) => ({ points: hand.points.map((p) => ({ x: p.x + rnd() * 0.004, y: p.y + rnd() * 0.004, z: p.z })),
  world: hand.world.map((p) => ({ x: p.x + rnd() * 0.0025, y: p.y + rnd() * 0.0025, z: p.z + rnd() * 0.004 })) });
function watch(reader, hand, seconds, from = 0) {
  for (let i = 1; i <= seconds * 30; i++) reader.see(typeof hand === 'function' ? hand(i / 30) : hand, from + i / 30);
  return reader.pose;
}

test('fingers read right on real sample hands: thumb, index, middle, ring, little', () => {
  const want = { fist: [1, 1, 1, 1, 1], left_hands: [0, 0, 0, 0, 0], right_hands: [0, 0, 0, 0, 0],
    victory: [1, 0, 0, 1, 1], pointing_up: [1, 0, 1, 1, 1], thumb_up: [0, 1, 1, 1, 1] };
  for (const [name, fingers] of Object.entries(want)) {
    const got = curlsOf(hands[name].world);
    fingers.forEach((f, k) => assert.ok(f ? up(got[k]) : flat(got[k]), `${name}: ${got.map((c) => c.toFixed(2))}`));
  }
});

test('a hand reads the same as its mirror image, so left and right both work', () => {
  for (const h of [hands.victory, hands.fist, open]) {
    const other = curlsOf(h.world.map((p) => ({ ...p, x: -p.x })));
    curlsOf(h.world).forEach((c, k) => assert.ok(Math.abs(c - other[k]) < 1e-9));
  }
});

test('moving right moves right, up moves up, as in a mirror', () => {
  const at = (x, y) => { const p = watch(makeHandReader(), palmAt(open, x, y), 2); return [p.x, p.y]; };
  const [x0, y0] = at(0.5, 0.54), [x1, y1] = at(0.35, 0.4);
  assert.ok(Math.abs(x0) < 0.03 && Math.abs(y0) < 0.03);
  assert.ok(x1 > x0 + 0.3, `${x0} to ${x1}`);
  assert.ok(y1 > y0 + 0.3, `${y0} to ${y1}`);
});

test('turning and tilting the hand turns and tilts, from however it was held at first', () => {
  for (const hand of [open, hands.right_hands, map(open, rotate('z', 80))]) {
    for (const [axis, key, other] of [['y', 'turn', 'tilt'], ['z', 'tilt', 'turn']]) {
      const r = makeHandReader();
      watch(r, hand, 1);
      assert.ok(Math.abs(r.pose.turn) < 0.05 && Math.abs(r.pose.tilt) < 0.05);
      const one = watch(r, map(hand, rotate(axis, 30)), 1.5, 1)[key], cross = r.pose[other];
      const two = watch(r, map(hand, rotate(axis, -30)), 1.5, 3)[key];
      assert.ok(Math.abs(one) > 0.4 && Math.abs(one + two) < 0.15, `${key}: ${one} and ${two}`);
      assert.ok(Math.abs(cross) < 0.12, `${other} moved too: ${cross}`);
    }
  }
});

test('the turn of a rotation is right even past a half turn of the numbers', () => {
  for (const d of [5, 60, 150, 175]) {
    const r = turned(facing(open.world), facing(open.world.map(rotate('y', d))));
    assert.ok(Math.abs(Math.hypot(...r) * 180 / Math.PI - d) < 0.01, `${d}`);
  }
});

test('a lost hand is held for half a second, then let go', () => {
  const r = makeHandReader();
  watch(r, open, 1);
  r.see(null, 1.3);
  assert.equal(r.pose.present, true);
  r.see(null, 1.7);
  assert.equal(r.pose.present, false);
});

test('a hand held still in front of a shaky camera counts as calm, and is set free', () => {
  const r = makeHandReader(), p = piece('pulling');
  let k = 0;
  p.go(16, (t) => { if (Math.floor(t * 30) > k) { k++; r.see(shaky(open), t); } return { ...r.pose, curls: [...r.pose.curls] }; }, () => p.story.state.stage === 'setdown');
  assert.equal(p.story.state.stage, 'setdown', `calm ${p.story.state.calm}`);
});

test('a hand that waves wakes the figure', () => {
  const r = makeHandReader(), p = piece();
  let k = 0;
  p.go(20, (t) => { if (Math.floor(t * 30) > k) { k++; r.see(shaky(palmAt(open, 0.5 + 0.18 * Math.sin(t * 1.4), 0.54)), t); } return { ...r.pose, curls: [...r.pose.curls] }; });
  assert.ok(p.story.state.wake > 0.25, `wake ${p.story.state.wake}`);
});

test('a touch leads for two seconds, then the camera again, with no jump on touching', () => {
  const pointer = { pose: { ...restPose() } }, rest = restPose(), lead = makeLeader(pointer, rest);
  const camera = { ...restPose(), x: 0.6, present: true };
  assert.equal(lead(null, STEP), pointer.pose);
  assert.equal(lead(camera, STEP), camera);
  assert.equal(pointer.pose.x, 0.6);
  pointer.pose.present = true;
  assert.equal(lead(camera, STEP), pointer.pose);
  pointer.pose.present = false;
  for (let i = 0; i < 1.9 / STEP; i++) assert.equal(lead(camera, STEP), pointer.pose);
  for (let i = 0; i < 0.2 / STEP; i++) lead(camera, STEP);
  assert.equal(lead(camera, STEP), camera);
  camera.present = false;
  assert.equal(lead(camera, STEP), rest);
});
