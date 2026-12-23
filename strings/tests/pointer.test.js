import test from 'node:test';
import assert from 'node:assert/strict';
import { makePointer } from '../src/pointer.js';

function setup(on_ = 'palm') {
  const on = {}, target = { clientWidth: 1000, clientHeight: 800, style: {}, addEventListener: (n, f) => { on[n] = f; } };
  const p = makePointer(target, () => on_);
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

test('dragging a finger up lifts only that finger, and it comes down on release', () => {
  const { p, send } = setup(1);
  send('pointerdown', 1, 500, 400);
  send('pointermove', 1, 500, 335);
  assert.deepEqual([p.pose.curls, p.pose.lifts], [[0, 0, 0, 0, 0], [0, 0.5, 0, 0, 0]]);
  p.hold('button', [0, 1, 0, 0, 0]);                    // closed wins
  assert.deepEqual([p.pose.curls[1], p.pose.lifts[1]], [1, 0]);
  p.hold('button', null);
  send('pointerup', 1, 500, 335);
  assert.deepEqual(p.pose.lifts, [0, 0, 0, 0, 0]);
});

test('dragging the wrist turns and tilts without moving the hand', () => {
  const { p, send } = setup('wrist');
  send('pointerdown', 1, 500, 400);
  send('pointermove', 1, 600, 350);
  assert.ok(p.pose.turn > 0.3 && p.pose.tilt > 0.1);
  assert.equal(p.pose.x, 0);
});

test('twisting two fingers turns, and does not jump at the wrap point', () => {
  const { p, send } = setup();
  send('pointerdown', 1, 600, 400);
  send('pointerdown', 2, 400, 400);       // angle starts at 180 degrees
  send('pointermove', 1, 600, 420);
  send('pointermove', 1, 600, 380);
  assert.ok(Math.abs(p.pose.turn) < 0.4);
  const before = p.pose.turn;
  send('pointermove', 1, 600, 480);
  assert.ok(p.pose.turn > before + 0.2);
});

test('the scroll wheel turns and stays in range', () => {
  const { p, send } = setup();
  for (let i = 0; i < 50; i++) send('wheel', 1, 0, 0, { deltaX: 0, deltaY: 100 });
  assert.equal(p.pose.turn, 1);
});

test('buttons and drags can hold different fingers together', () => {
  const { p, send } = setup(2);
  p.hold('button', [1, 0, 0, 0, 0]);
  send('pointerdown', 1, 500, 400);
  send('pointermove', 1, 500, 465);
  assert.deepEqual(p.pose.curls, [1, 0, 0.5, 0, 0]);
  p.hold('button', null);
  assert.deepEqual(p.pose.curls, [0, 0, 0.5, 0, 0]);
  assert.equal(p.pose.present, true);
});

test('the right mouse button does nothing', () => {
  const { p, send } = setup();
  send('pointerdown', 1, 500, 400, { button: 2 });
  assert.equal(p.pose.present, false);
});
