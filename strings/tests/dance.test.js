import test from 'node:test';
import assert from 'node:assert/strict';
import { piece, sway } from './piece.js';
import { makeDuet } from '../src/duet.js';
import { DANCE, DUET } from '../src/settings.js';
import { STEP } from '../src/play.js';

const curl = (...f) => ({ curls: [0, 1, 2, 3, 4].map((k) => (f.includes(k) ? 1 : 0)) });
// On its feet, with nobody asking for tunes yet.
function standing() {
  const p = piece('dancing');
  p.free = (seconds, pose, until) => { p.duet.state.t = 0; return p.go(seconds, () => pose, until); };
  p.free(DANCE.rise + 1, {});
  p.part = (name) => p.puppet.bodies[p.puppet.parts.findIndex((q) => q.name === name)];
  return p;
}
const lowest = (p, side) => { const b = p.puppet.jointAt(p.puppet.parts.findIndex((q) => q.name === `foot.${side}`)); return b[1]; };

test('the big hand puts it on its feet, and it stands on the floor', () => {
  const p = standing(), head = p.part('head').x[1];
  assert.ok(head > 4.6, `head at ${head}`);
  for (const side of ['L', 'R']) assert.ok(Math.abs(lowest(p, side) - 0.25) < 0.12, `${side} ankle at ${lowest(p, side)}`);
  assert.ok(p.hand.tips().every((t) => t[1] > head + 0.5), 'the hand is above its head');
});

test('every move of the big hand does something else', () => {
  const p = standing(), hips = () => p.part('pelvis').x, start = [...hips()], after = (pose) => { p.free(1.2, pose); return p.dancer.last; };
  after({ x: -0.8 }); assert.ok(hips()[0] < start[0] - 0.9); assert.ok(p.dancer.last.feet.every((f) => Math.abs(f.p[0] - hips()[0]) < 0.6), 'its feet came along');
  assert.ok(p.takeEvents().filter((e) => e.kind === 'step').length >= 2);
  after({ y: 1 }); assert.ok(lowest(p, 'L') > 1 && lowest(p, 'R') > 1, 'it is off the floor');
  after({}); assert.ok(p.takeEvents().some((e) => e.kind === 'land'));
  after({ y: -0.9 }); assert.ok(hips()[1] < start[1] - 1 && lowest(p, 'L') < 0.4);
  after({}); const yaw = p.dancer.last.yaw; after({ turn: 0.8 }); assert.ok(p.dancer.last.yaw - yaw > 80);
  after({}); const chest = p.part('head').x[1]; after({ tilt: 1 }); assert.ok(p.part('head').x[1] < chest - 0.6, 'it bows');
  after({}); after(curl(1)); assert.ok(lowest(p, 'L') > 0.8 && lowest(p, 'R') < 0.4, 'left knee');
  after({}); after(curl(4)); assert.ok(lowest(p, 'R') > 0.7 && lowest(p, 'L') < 0.4, 'right foot');
  after({}); const arm = p.part('hand.L').x[1]; after(curl(0)); assert.ok(p.part('hand.L').x[1] > arm + 1.5, 'left arm');
  assert.deepEqual([...p.duet.state.found].sort(), ['arm', 'bow', 'crouch', 'fly', 'left', 'right', 'step', 'turn']);
});

test('nothing jolts, whatever the hand does', () => {
  const p = standing();
  let was = null, before = null, worst = 0;
  p.go(24, (t) => { p.duet.state.t = 0; return { x: Math.sin(t * 2.1), y: Math.sin(t * 1.7), turn: Math.sin(t * 1.3), tilt: Math.sin(t * 0.9), curls: [0, 1, 2, 3, 4].map((f) => (Math.sin(t * 2.4 + f * 2) > 0 ? 1 : 0)) }; }, () => {
    const now = p.puppet.bodies.map((b) => [...b.x]), speed = was && now.map((x, k) => x.map((v, i) => (v - was[k][i]) / STEP));
    if (before) worst = Math.max(worst, ...speed.map((v, k) => Math.hypot(...v.map((x, i) => x - before[k][i]))));
    was = now; before = speed;
    assert.ok(p.puppet.bodies.every((b) => Number.isFinite(b.x[0] + b.q[0]) && b.x[1] > 0));
    return false;
  });
  assert.ok(worst < 8, `a part changed its speed by ${worst} in one step`);
});

test('it plays a tune, waits for it, and is happy about the answer', () => {
  const p = standing();
  p.duet.state.t = DUET.free[1];
  p.go(8, undefined, () => p.duet.ask !== null);
  const row = [...p.duet.state.row], own = p.takeEvents().filter((e) => e.kind === 'note').map((e) => e.finger);
  assert.deepEqual(own.slice(-row.length), row);
  p.go(1, () => curl(...[0, 1, 2, 3, 4].filter((f) => !row.includes(f)).slice(0, 1)));
  assert.equal(p.duet.state.mode, 'answer', 'another finger is no answer');
  p.go(1, () => curl(...row));
  assert.equal(p.duet.state.mode, 'joy');
  let top = 0;
  p.go(DUET.joy, () => ({}), () => { top = Math.max(top, lowest(p, 'L')); return false; });
  assert.ok(top > 0.6, 'it leaps');
  assert.equal(p.duet.state.row.length, 2);
});

test('an answer while its last note still sounds counts, one before the tune is over does not', () => {
  const answers = (early) => {
    const d = makeDuet();
    for (let t = 0; t < DUET.free[1] + 0.1; t += STEP) d.step(STEP, {});
    for (let t = 0; t < 3 && d.state.mode === 'show'; t += STEP) d.step(STEP, { notes: early === (d.state.plucked === 0) ? d.state.row : [] });
    d.step(STEP, {});
    return d.state.answered;
  };
  assert.deepEqual([answers(false), answers(true)], [1, 0]);
});

test('tunes: three answered ones and it is over, and nobody is asked forever', () => {
  const play = (answers) => {
    const d = makeDuet();
    let t = 0;
    for (; t < 200 && d.state.mode !== 'over'; t += STEP) d.step(STEP, { notes: answers && d.ask !== null ? [d.ask] : [], moves: answers ? ['step', 'fly', 'turn', 'arm'] : [] });
    return [t, d.state.answered, d.warm];
  };
  const [long, all, warm] = play(true), [short, none] = play(false);
  assert.ok(all === 3 && warm > 0.95 && long < 32, `${long} s`);
  assert.ok(none === 0 && short < 45, `${short} s`);
});

test('then the strings take it up again, back to where it hung, and it fights', () => {
  const p = standing();
  p.duet.state.mode = 'over';
  p.go(10, undefined, () => p.story.state.stage === 'pulling');
  assert.deepEqual(p.stages, ['dancing', 'lifted', 'pulling']);
  p.go(4);
  const usual = piece('pulling').go(4).puppet.jointAt(0), hips = p.puppet.jointAt(0);
  assert.ok(Math.hypot(...hips.map((v, i) => v - usual[i])) < 0.3, `${hips} instead of ${usual}`);
  assert.equal(p.puppet.resets, 0);
});

test('a pulled finger plays one note, louder when it is quick, and stirs it from the start', () => {
  const one = (pose) => { const p = piece(); p.go(1.2, pose); return p.takeEvents().filter((e) => e.kind === 'note'); };
  const quick = one(() => curl(2)), slow = one((t) => ({ curls: [0, 0, Math.min(1, t), 0, 0] }));
  assert.deepEqual([quick.length, slow.length, quick[0].finger], [1, 1, 2]);
  assert.ok(quick[0].strength > slow[0].strength + 0.1, `${quick[0].strength} ${slow[0].strength}`);
});

test('from the start to the fight takes about a minute, and there is always something new', () => {
  const p = piece().go(120, sway, (q) => q.story.state.stage === 'pulling');
  assert.deepEqual(p.stages, ['hanging', 'waking', 'dancing', 'lifted', 'pulling']);
});
