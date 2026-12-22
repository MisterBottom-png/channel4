import test from 'node:test';
import assert from 'node:assert/strict';
import { makePointer } from '../src/pointer.js';

function setup(finger = -1) {
  const on = {}, target = { clientWidth: 1000, clientHeight: 800, style: {}, addEventListener: (n, f) => { on[n] = f; } };
  const p = makePointer(target, () => finger);
  const send = (name, id, x, y, more = {}) => on[name]({ pointerId: id, clientX: x, clientY: y, button: 0, pointerType: 'touch', preventDefault() {}, ...more });
  return { p, send };
}

test('dragging the palm moves the hand and it stays there', () => {
  const { p, send } = setup();
  send('pointerdown', 1, 500, 400);
  assert.equal(p.pose.present, true);
  send('pointermove', 1, 600, 300);
  assert.ok(p.pose.x > 0.2 && p.pose.y > 0.2);
  const x = p.pose.x;
  send('pointerup', 1, 600, 300);
  assert.equal(p.pose.present, false);
  assert.equal(p.pose.x, x);
});

test('dragging a finger down curls only that finger, and it straightens on release', () => {
  const { p, send } = setup(2);
  send('pointerdown', 1, 500, 400);
  send('pointermove', 1, 500, 465);
  assert.deepEqual(p.pose.curls, [0, 0, 0.5, 0, 0]);
  assert.equal(p.pose.x, 0);
  send('pointermove', 1, 500, 900);
  assert.equal(p.pose.curls[2], 1);
  send('pointercancel', 1, 500, 900);
  assert.deepEqual(p.pose.curls, [0, 0, 0, 0, 0]);
});

test('twisting two fingers tilts, both ways, and across the wrap point', () => {
  const { p, send } = setup();
  send('pointerdown', 1, 600, 400);
  send('pointerdown', 2, 400, 400);       // angle starts at 180 degrees
  send('pointermove', 1, 600, 420);
  send('pointermove', 1, 600, 380);
  assert.ok(Math.abs(p.pose.tilt) < 0.4);
  const before = p.pose.tilt;
  send('pointermove', 1, 600, 480);
  assert.ok(p.pose.tilt > before + 0.2);
});

test('the scroll wheel tilts and stays in range', () => {
  const { p, send } = setup();
  for (let i = 0; i < 50; i++) send('wheel', 1, 0, 0, { deltaY: 100 });
  assert.equal(p.pose.tilt, 1);
});

test('the right mouse button does nothing', () => {
  const { p, send } = setup();
  send('pointerdown', 1, 500, 400, { button: 2 });
  assert.equal(p.pose.present, false);
});
