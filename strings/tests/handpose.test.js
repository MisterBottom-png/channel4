import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeFingers, stance, makeHandReader, makeLeader } from '../src/handpose.js';
import { restPose } from '../src/handmath.js';
import { piece } from './piece.js';
import { STEP } from '../src/play.js';

const hands = JSON.parse(readFileSync(new URL('./hands.json', import.meta.url)));
const filmed = JSON.parse(readFileSync(new URL('./filmed.json', import.meta.url)));
for (const h of Object.values(hands)) Object.assign(h, { width: 640, height: h === hands.left_hands || h === hands.right_hands ? 340 : 660 });
const open = hands.left_hands, up = (c) => c > 0.7, flat = (c) => c < 0.15;
// Show an open hand first, then this one.
function curlsOf(first, hand) {
  const read = makeFingers();
  for (let i = 0; i < 20 && first; i++) read(first, 1 / 30);
  return read(hand, 1 / 30);
}
const points = (list) => ({ points: list.map(([x, y, z = 0]) => ({ x, y, z })), width: 640, height: 480 });
const lean = (hand, degrees) => {                    // clockwise in the picture
  const a = degrees * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), { width: w, height: h } = hand, o = hand.points[0];
  return { ...hand, points: hand.points.map((p) => { const x = (p.x - o.x) * w, y = (p.y - o.y) * h; return { x: o.x + (x * c - y * s) / w, y: o.y + (x * s + y * c) / h, z: p.z }; }) };
};
// Move a hand so its palm is at (x, y) of the picture.
const palmAt = (hand, x, y) => {
  const k = [0, 5, 9, 13, 17], mean = (axis) => k.reduce((s, i) => s + hand.points[i][axis], 0) / 5;
  return moved(hand, x - mean('x'), y - mean('y'));
};
const moved = (hand, dx, dy) => ({ ...hand, points: hand.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })) });
let seed = 5;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 + ((seed = (seed * 16807) % 2147483647) / 2147483647) - 1; };
const shaky = (hand) => ({ ...hand, points: hand.points.map((p) => ({ x: p.x + rnd() * 0.004, y: p.y + rnd() * 0.004, z: p.z + rnd() * 0.006 })) });
function watch(reader, hand, seconds, from = 0) {
  for (let i = 1; i <= seconds * 30; i++) reader.see(typeof hand === 'function' ? hand(i / 30) : hand, from + i / 30);
  return reader.pose;
}

test('fingers read right on real sample hands: thumb, index, middle, ring, little', () => {
  const want = { fist: [1, 1, 1, 1, 1], left_hands: [0, 0, 0, 0, 0], right_hands: [0, 0, 0, 0, 0],
    victory: [1, 0, 0, 1, 1], pointing_up: [1, 0, 1, 1, 1], thumb_up: [0, 1, 1, 1, 1] };
  for (const [name, fingers] of Object.entries(want)) {
    const got = curlsOf(null, hands[name]);
    fingers.forEach((f, k) => assert.ok(f ? up(got[k]) : flat(got[k]), `${name}: ${got.map((c) => c.toFixed(2))}`));
  }
});

test('one curled finger pulls that finger only, from the front, the back, and tipped', () => {
  for (const [view, poses] of Object.entries(filmed)) {
    if (view === 'about' || view === 'turned') continue;
    for (let f = 0; f < 5; f++) {
      const got = curlsOf(points(poses.open), points(poses[`f${f}`])), text = `${view} finger ${f}: ${got.map((c) => c.toFixed(2))}`;
      if (view === 'palm60') {                       // tipped a lot: weaker, but still the right one
        assert.ok(got[f] > 0.15 && got.every((c, k) => k === f || c < got[f] * 0.7), text);
        continue;
      }
      assert.ok(up(got[f]), text);
      if (view !== 'palm0' || f !== 2) got.forEach((c, k) => assert.ok(k === f || c < 0.35, text));  // there the ring finger really is hidden
    }
    assert.ok(curlsOf(points(poses.open), points(poses.fist)).every((c) => c > 0.6), `${view} fist`);
  }
});

test('a hand reads the same as its mirror image, so left and right both work', () => {
  for (const h of [hands.victory, hands.fist, open]) {
    const other = curlsOf(null, { ...h, points: h.points.map((p) => ({ ...p, x: 1 - p.x })) });
    curlsOf(null, h).forEach((c, k) => assert.ok(Math.abs(c - other[k]) < 1e-9));
  }
});

test('a held pull stays, and a hand that opens lets go', () => {
  const r = makeHandReader(), point = { ...hands.pointing_up };
  watch(r, { ...point, points: open.points, width: open.width, height: open.height }, 1);
  assert.ok(watch(r, hands.fist, 4, 1).curls.slice(1).every(up));
  assert.ok(watch(r, open, 1, 5).curls.every(flat), `${r.pose.curls}`);
});

test('the big hand keeps up with a real hand', () => {
  const r = makeHandReader(), p = piece('waking');
  watch(r, palmAt(open, 0.5, 0.54), 1);
  let k = 0, there = null;
  p.go(1, (t) => {
    if (Math.floor(t * 30) > k) { k++; r.see(palmAt(open, 0.36, 0.54), 1 + t); }
    if (there === null && p.hand.now.x > 0.45) there = t;
    return { ...r.pose, curls: [...r.pose.curls] };
  });
  assert.ok(there !== null && there < 0.25, `took ${there}`);
});

test('moving right moves right, up moves up, as in a mirror, and it answers at once on the way back', () => {
  const r = makeHandReader(), at = (x, y, from) => { const p = watch(r, palmAt(open, x, y), 1, from); return [p.x, p.y]; };
  const [x0, y0] = at(0.5, 0.54, 0), [x1, y1] = at(0.35, 0.4, 1);
  assert.ok(Math.abs(x0) < 0.03 && Math.abs(y0) < 0.03);
  assert.ok(x1 > 0.5 && y1 > 0.5, `${x1} ${y1}`);
  const [far] = at(0.2, 0.4, 2), [back] = at(0.28, 0.4, 3);          // past the full way, and a little back
  assert.ok(far > 0.95 && back < 0.8, `${far} ${back}`);
});

test('leaning the hand leans it the same way in the mirror, and nothing else', () => {
  for (const hand of [open, hands.right_hands, lean(open, 80)]) {
    const r = makeHandReader();
    watch(r, hand, 1);
    const left = { ...watch(r, lean(hand, 25), 1.5, 1) }, right = { ...watch(r, lean(hand, -25), 1.5, 3) };
    assert.ok(left.tilt < -0.5 && right.tilt > 0.5, `${left.tilt} ${right.tilt}`);
    assert.ok(Math.abs(left.turn) < 0.12 && Math.abs(right.turn) < 0.12);
  }
});

test('turning the hand turns it the same way in the mirror, from the front and the back', () => {
  for (const [name, views] of Object.entries(filmed.turned)) {
    const side = name.startsWith('palm') ? 1 : -1;        // filmed from the other side, the camera went round the other way
    for (const by of [-45, -30, 30, 45]) {
      const r = makeHandReader();
      watch(r, points(views[0]), 1);
      const got = watch(r, points(views[by]), 1.5, 1), want = side * by / 40;
      assert.ok(got.turn * Math.sign(want) > (Math.abs(by) < 45 ? 0.2 : 0.5), `${name} ${by}: ${got.turn}`);
      assert.ok(Math.abs(got.tilt) < 0.25, `${name} ${by} tilt ${got.tilt}`);
      const curls = name.endsWith('f1') ? [0, 2, 3, 4] : [0, 1, 2, 3, 4];
      if (Math.abs(by) < 45) assert.ok(curls.every((f) => got.curls[f] < 0.4), `${name} ${by} curls ${got.curls}`);
    }
  }
});

test('curling a finger does not turn, lean or move the hand', () => {
  for (const view of ['palm0', 'palm30', 'back0', 'back30']) {
    for (let f = 0; f < 5; f++) {
      const r = makeHandReader();
      watch(r, points(filmed[view].open), 1);
      const { x, y } = r.pose, got = watch(r, points(filmed[view][`f${f}`]), 1.5, 1);
      assert.ok(Math.abs(got.x - x) < 0.12 && Math.abs(got.y - y) < 0.12 && Math.abs(got.tilt) < 0.2, `${view} ${f}: ${JSON.stringify(got)}`);
    }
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

test('missed pictures on a slow device, or a short time away, do not move the middle', () => {
  const r = makeHandReader(), middle = palmAt(open, 0.5, 0.5), side = palmAt(open, 0.34, 0.5);
  for (let i = 0; i < 14; i++) r.see(middle, i * 0.7);        // more than half a second for each picture
  r.see(null, 9.8);
  assert.ok(r.pose.present);
  for (let i = 0; i < 6; i++) r.see(side, 10.5 + i * 0.7);
  assert.ok(r.pose.x > 0.6, `moved only ${r.pose.x}`);
  for (let i = 0; i < 5; i++) r.see(null, 14.7 + i * 0.7);    // really gone
  assert.ok(!r.pose.present);
  r.see(palmAt(open, 0.42, 0.5), 19);
  assert.ok(Math.abs(r.pose.x) < 0.05, `the middle was not learned anew: ${r.pose.x}`);
});
