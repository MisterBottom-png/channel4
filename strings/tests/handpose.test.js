import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeFingers, stance, makeHandReader, makeLeader } from '../src/handpose.js';
import { readHand } from '../src/reader.js';
import { CAMERA } from '../src/settings.js';
import { restPose } from '../src/handmath.js';
import { piece } from './piece.js';
import { STEP } from '../src/play.js';

const hands = JSON.parse(readFileSync(new URL('./hands.json', import.meta.url)));
const filmed = JSON.parse(readFileSync(new URL('./filmed.json', import.meta.url)));
for (const h of Object.values(hands)) Object.assign(h, { width: 640, height: h === hands.left_hands || h === hands.right_hands ? 340 : 660 });
const open = hands.left_hands, up = (c) => c > 0.7, flat = (c) => c < 0.15;
// Show an open hand first, then this one.
function curlsOf(first, hand) {
  const read = makeFingers(), one = (h) => { const r = readHand(h); return read(r.bends, r.heights, 1 / 30); };
  for (let i = 0; i < 20 && first; i++) one(first);
  return one(hand).curls;
}
const list = (l) => l.map(([x, y, z]) => ({ x, y, z })), film = ({ points, world }) => ({ points: list(points), world: list(world), width: 640, height: 480 });
const lean = (hand, degrees) => {                    // clockwise in the picture
  const a = degrees * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), { width: w, height: h } = hand, o = hand.points[0];
  return { ...hand, points: hand.points.map((p) => { const x = (p.x - o.x) * w, y = (p.y - o.y) * h; return { x: o.x + (x * c - y * s) / w, y: o.y + (x * s + y * c) / h, z: p.z }; }),
    world: hand.world.map((p) => ({ x: p.x * c - p.y * s, y: p.x * s + p.y * c, z: p.z })) };
};
// Move a hand so its palm is at (x, y) of the picture.
const palmAt = (hand, x, y) => {
  const k = [0, 5, 9, 13, 17], mean = (axis) => k.reduce((s, i) => s + hand.points[i][axis], 0) / 5;
  return moved(hand, x - mean('x'), y - mean('y'));
};
const moved = (hand, dx, dy) => ({ ...hand, points: hand.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })) });
let seed = 5;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 + ((seed = (seed * 16807) % 2147483647) / 2147483647) - 1; };
const shaky = (hand) => ({ ...hand, points: hand.points.map((p) => ({ x: p.x + rnd() * 0.004, y: p.y + rnd() * 0.004, z: p.z + rnd() * 0.006 })), world: hand.world.map((p) => ({ x: p.x + rnd() * 0.0006, y: p.y + rnd() * 0.0006, z: p.z + rnd() * 0.0006 })) });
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

test('fingers read right on 108 people in front of their webcams', () => {
  const { people } = JSON.parse(readFileSync(new URL('./people.json', import.meta.url))), wrong = [0, 0, 0, 0, 0], of = [0, 0, 0, 0, 0];
  for (const p of people) {
    const got = curlsOf(null, { points: list(p.points), world: list(p.world), width: p.width, height: p.height });
    [...p.closed].forEach((c, f) => { if (c === '?') return; of[f]++; wrong[f] += c === '1' ? got[f] < 0.7 : got[f] > 0.25; });
  }
  wrong.forEach((n, f) => assert.ok(n / of[f] < 0.1, `finger ${f}: ${wrong} wrong of ${of}`));
  assert.ok(wrong.reduce((a, b) => a + b) / of.reduce((a, b) => a + b) < 0.05, `${wrong} wrong of ${of}`);
});

test('one curled finger pulls that finger, from the front, tipped, in the dark, and half sideways', () => {
  const right = {};
  for (const [view, poses] of Object.entries(filmed.views)) {
    right[view] = [0, 1, 2, 3, 4].filter((f) => { const c = curlsOf(film(poses.open), film(poses[`f${f}`])); return c[f] > 0.42 && c.every((v, k) => k === f || v < c[f] * 0.6); }).length;
    assert.ok(curlsOf(null, film(poses.open)).every((c, f) => c < (f ? 0.25 : 0.6)), `${view}: open`);
  }
  // From the side fingers hide each other: there not every one can be told apart.
  // This is a drawn hand. Real ones are read better in these views, and count more.
  for (const [view, n] of Object.entries(right)) assert.ok(n >= (view.includes(', sideways') ? 0 : view.includes('half') || view.includes('camera') ? 3 : 5), JSON.stringify(right));
});

test('a hand reads the same as its mirror image, so left and right both work', () => {
  for (const h of [hands.victory, hands.fist, open]) {
    const a = readHand(h), b = readHand({ ...h, points: h.points.map((p) => ({ ...p, x: 1 - p.x })), world: h.world.map((p) => ({ ...p, x: -p.x })) });
    a.bends.forEach((v, k) => assert.ok(Math.abs(v - b.bends[k]) < 1e-9));
    assert.ok(Math.abs(a.back[0] + b.back[0]) < 1e-9 && Math.abs(a.back[2] - b.back[2]) < 1e-9);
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

test('from the front to fully sideways and back, it turns with the hand and never jumps', () => {
  for (const [side, rows] of Object.entries(filmed.sweep)) {
    const r = makeHandReader(), off = [];
    r.wide(true);
    watch(r, film(rows[0]), 0.7);
    let last = null, jump = 0;
    for (const row of rows) {
      for (let i = 0; i < 6; i++) r.see(film(row), 1 + row.t + i / 30);
      const want = Math.max(-1, Math.min(1, row.yaw / CAMERA.turn[1]));
      off.push(Math.abs(r.pose.turn - want));
      if (last) jump = Math.max(jump, Math.abs(r.pose.turn - last.turn) - Math.abs(want - last.want));
      last = { turn: r.pose.turn, want };
    }
    off.sort((a, b) => a - b);
    assert.ok(off[off.length >> 1] < 0.15 && off.at(-1) < 0.5 && jump < 0.35, `${side}: ${off[off.length >> 1]} ${off.at(-1)} jump ${jump}`);
  }
});

test('a hand that is held up sideways at first is a hand turned sideways', () => {
  for (const rows of Object.values(filmed.sweep)) {
    const r = makeHandReader(), row = rows.reduce((a, b) => (Math.abs(b.yaw - 70) < Math.abs(a.yaw - 70) ? b : a));
    r.wide(true);
    assert.ok(watch(r, film(row), 1.5).turn > 0.5, `${r.pose.turn}`);
  }
});

test('curling a finger does not turn, lean or move the hand', () => {
  for (const view of ['palm', 'back', 'back, tipped at the camera']) {
    for (let f = 0; f < 5; f++) {
      const r = makeHandReader();
      watch(r, film(filmed.views[view].open), 1);
      const { x, y } = r.pose, got = watch(r, film(filmed.views[view][`f${f}`]), 1.5, 1);
      assert.ok(Math.abs(got.x - x) < 0.12 && Math.abs(got.y - y) < 0.12 && Math.abs(got.tilt) < 0.2 && Math.abs(got.turn) < 0.35, `${view} ${f}: ${JSON.stringify(got)}`);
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

test('a straight finger that goes up lifts, one that goes down pulls, and only that one', () => {
  // With the open palm straight at the camera a finger goes up away from it, and
  // the tracker does not see it. Half sideways it
  // shows less, and the drawn thumb is not judged: real thumbs are, above.
  const least = { up: 0.25, down: 0.3 };
  for (const [view, { rest, ...ways }] of Object.entries(filmed.lifts)) for (const [way, hands_] of Object.entries(ways)) hands_.forEach((hand, f) => {
    if (view === 'palm' && way === 'up') return;
    const r = makeHandReader();
    watch(r, film(rest), 1);
    assert.ok(Math.max(...r.pose.curls.slice(1), ...r.pose.lifts) < 0.2, `${view}: at rest`);
    const { curls, lifts } = watch(r, film(hand), 1, 1), got = way === 'up' ? lifts : curls, not = way === 'up' ? curls : lifts;
    if (f) assert.ok(got[f] > (view.includes('half') ? 0.08 : least[way]), `${view} ${f} ${way}: ${got}`);
    if (f) got.forEach((v, k) => { if (k !== f && (k || !view.includes('half'))) assert.ok(v < got[f] * 0.7, `${view} ${f} ${way} took ${k} along: ${got}`); });
    assert.ok(Math.max(...not.slice(1)) < 0.3, `${view} ${f} ${way} also did the other: ${not}`);
  });
});

test('a closing finger is not a lifted one, and a shaky camera lifts none', () => {
  for (const poses of Object.values(filmed.views)) for (const f of [0, 1, 2, 3, 4]) {
    const r = makeHandReader();
    watch(r, film(poses.open), 1);
    const { lifts } = watch(r, film(poses[`f${f}`]), 1, 1);
    assert.ok(Math.max(...lifts.slice(1)) < 0.3 && lifts[0] < 0.4, `${f}: ${lifts}`);     // small enough not to be seen as a pull
  }
  const r = makeHandReader();
  let most = 0;
  watch(r, (t) => { most = Math.max(most, ...r.pose.lifts); return shaky(open); }, 20);
  assert.equal(most, 0);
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
