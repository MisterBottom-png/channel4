import test from 'node:test';
import assert from 'node:assert/strict';
import { world, wild } from './setup.js';
import { rad, length, sub, add, turn } from '../src/math.js';

test('there are 40 strings, close to upright over the body', () => {
  const w = world();
  assert.equal(w.strings.length, 40);
  assert.ok(w.strings.every((s) => s.length > 1.5));
});

test('a limp figure settles within 5 seconds', () => {
  const w = world().settle().run(1, () => ({ x: 1 })).run(1);
  const moving = w.puppet.energy();
  w.run(4);
  assert.ok(w.puppet.energy() < 0.05, `still moving: ${w.puppet.energy()}`);
  assert.ok(moving > w.puppet.energy() * 3);
});

test('strings stretch less than 2%, even when the hand is wild', () => {
  const w = world().settle();
  let worst = 0;
  w.run(6, wild, () => { worst = Math.max(worst, w.stretch()); });
  assert.ok(worst < 0.02, `stretched ${(worst * 100).toFixed(2)}%`);
  assert.equal(w.puppet.resets, 0);
});

test('joints stay together and near their limits when the hand is wild', () => {
  const w = world().settle();
  let gap = 0, over = 0;
  w.run(6, wild, () => {
    for (const j of w.puppet.joints) {
      const a = w.puppet.bodies[j.a], b = w.puppet.bodies[j.b];
      gap = Math.max(gap, length(sub(add(a.x, turn(a.q, j.at)), add(b.x, turn(b.q, b.joint)))));
      const [x, y, z] = w.puppet.angles(j), [back, fwd, tw, side] = j.limit;
      over = Math.max(over, back - x, x - fwd, Math.abs(y) - tw, Math.abs(z) - side);
    }
  });
  assert.ok(gap < 0.05, `joint gap ${gap}`);
  assert.ok(over < rad(15), `past a limit by ${over * 180 / Math.PI} degrees`);
});

test('a cut string has no pull, and with all cut the figure lies on the floor', () => {
  const w = world().settle();
  w.puppet.cut(0);
  w.run(0.5);
  assert.equal(w.puppet.lines[0].tension, 0);
  for (let k = 0; k < 40; k++) w.puppet.cut(k);
  w.run(4);
  assert.ok(w.puppet.bodies.every((b) => b.x[1] > 0 && b.x[1] < 1.2), JSON.stringify(w.puppet.bodies.map((b) => b.x[1].toFixed(2))));
  assert.ok(w.puppet.energy() < 0.1, `energy ${w.puppet.energy()}`);
});

test('lowering the hand puts the feet on the floor, and raising it lifts them', () => {
  const w = world().settle();
  assert.equal(w.puppet.feetDown, false);
  w.run(3, () => ({ y: -1 }));
  assert.equal(w.puppet.feetDown, true);
  w.run(3, () => ({ y: 0.5 }));
  assert.equal(w.puppet.feetDown, false);
});

test('a bad number resets the figure instead of breaking it', () => {
  const w = world().settle();
  w.puppet.bodies[3].x = [NaN, 0, 0];
  w.run(1);
  assert.equal(w.puppet.resets, 1);
  assert.ok(w.puppet.bodies.every((b) => b.x.every(Number.isFinite)));
});

test('muscles hold a pose that a limp figure cannot', () => {
  const w = world().settle(), j = w.puppet.joints.find((x) => x.name === 'head');
  const limp = w.puppet.angles(j)[0];
  w.puppet.setMuscles(1, { head: [15, 0, 0], neck: [10, 0, 0] });
  w.run(3);
  assert.ok(w.puppet.angles(j)[0] > limp + rad(15), `${limp} -> ${w.puppet.angles(j)[0]}`);
});

test('the same input gives the same result', () => {
  const play = () => JSON.stringify(world().run(2, wild).puppet.bodies.map((b) => [b.x, b.q]));
  assert.equal(play(), play());
});

test('the figure does not pass through the post', () => {
  const w = world().settle();
  let near = Infinity;
  w.run(6, (t) => ({ x: Math.sin(t * 3) > 0 ? 1 : -1, y: Math.sin(t * 2), tilt: Math.sin(t * 5) }), () => {
    for (const b of w.puppet.bodies) for (const p of [b.joint, b.end]) {
      const at = add(b.x, turn(b.q, p));
      if (at[1] < w.hand.post.height) near = Math.min(near, Math.hypot(at[0] - w.hand.post.x + Math.sin(w.hand.post.lean) * at[1], at[2]));
    }
  });
  assert.ok(near > 0.3, `came within ${near}`);
});
