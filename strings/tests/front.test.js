import test from 'node:test';
import assert from 'node:assert/strict';
import { piece } from './piece.js';
import { makeSide } from '../src/front.js';
import { FRONT } from '../src/settings.js';
import { STEP } from '../src/play.js';

function puppet() {
  const p = piece();
  p.puppetMode(true);
  p.go(1);
  p.at = (name) => p.puppet.bodies[p.puppet.parts.findIndex((q) => q.name === name)].x;
  p.foot = (side) => p.puppet.jointAt(p.puppet.parts.findIndex((q) => q.name === `foot.${side}`))[1];
  return p;
}
const curl = (f) => ({ curls: [0, 1, 2, 3, 4].map((k) => (k === f ? 1 : 0)) });

test('he stands facing the viewer, under the hand, on few strings', () => {
  const p = puppet();
  assert.ok(p.at('head')[1] > 4.6 && p.foot('L') < 0.4);
  assert.ok(p.at('hand.L')[2] > p.at('hand.R')[2] + 1, 'his arms are to both sides of the view');
  assert.ok(p.hand.tips().every((t) => t[1] > p.at('head')[1] + 0.3), 'the hand is above him');
  assert.equal(p.puppet.lines.filter((l) => !l.cut).length, FRONT.ties.length);
  // Every finger is over the side it moves.
  const tips = p.hand.tips();
  assert.ok(tips[0][2] > 0 && tips[1][2] > tips[3][2] && tips[4][2] < 0);
});

test('every finger moves one part of him, and no other', () => {
  const p = puppet(), look = () => ({ armL: p.at('hand.L')[1], legL: p.foot('L'), head: -p.at('head')[1], legR: p.foot('R'), armR: p.at('hand.R')[1] });
  const rest = look(), names = ['armL', 'legL', 'head', 'legR', 'armR'];
  names.forEach((name, f) => {
    p.go(1.5, () => curl(f));
    const now = look();
    assert.ok(now[name] - rest[name] > 0.55, `${name}: ${now[name] - rest[name]}`);
    for (const legs of ['legL', 'legR']) if (legs !== name) assert.ok(Math.abs(now[legs] - rest[legs]) < 0.1, `${name} moved ${legs}`);
    p.go(1.5);
  });
  // Half a curl lifts half way.
  p.go(1.5, () => ({ curls: [0.5, 0, 0, 0, 0] }));
  const half = p.at('hand.L')[1] - rest.armL;
  p.go(1.5, () => curl(0));
  assert.ok(half > 0.3 && half < (p.at('hand.L')[1] - rest.armL) * 0.8);
});

test('he goes along to both sides, up, down, round, and leans', () => {
  const p = puppet(), y = p.at('pelvis')[1];
  // A foot on the floor does not slide. When rushed he may hop.
  let last = null, slid = 0;
  p.go(1.5, () => ({ x: 1 }), () => {
    const feet = p.dancer.last.feet;
    if (last) feet.forEach((f, k) => { slid = Math.max(slid, f.down && f.p[1] < 0.24 && last[k].down ? Math.abs(f.p[2] - last[k].p[2]) : 0); });
    last = feet;
    return false;
  });
  assert.ok(p.at('pelvis')[2] > 1.4 && slid < 0.05, `slid ${slid}`);
  assert.ok(p.takeEvents().filter((e) => e.kind === 'step').length >= 2, 'he steps');
  p.go(2, () => ({ x: -1 })); assert.ok(p.at('pelvis')[2] < -1.4);
  p.go(2, () => ({ y: 1 })); assert.ok(p.foot('L') > 0.9 && p.foot('R') > 0.9);
  p.go(2, () => ({ y: -1 })); assert.ok(p.at('pelvis')[1] < y - 1);
  p.go(2, () => ({ turn: 1 })); assert.ok(p.dancer.last.yaw > 90);
  p.go(2, () => ({ tilt: 1 })); assert.ok(p.at('head')[2] > 0.5);
});

test('nothing jolts, and it never ends', () => {
  const p = puppet();
  let was = null, before = null, worst = 0;
  p.go(30, (t) => ({ x: Math.sin(t * 2.4), y: Math.sin(t * 1.7), turn: Math.sin(t * 1.3), tilt: Math.sin(t * 0.9), curls: [0, 1, 2, 3, 4].map((f) => (Math.sin(t * 2.6 + f * 2) > 0 ? 1 : 0)) }), () => {
    const now = p.puppet.bodies.map((b) => [...b.x]), speed = was && now.map((x, k) => x.map((v, i) => (v - was[k][i]) / STEP));
    if (before) worst = Math.max(worst, ...speed.map((v, k) => Math.hypot(...v.map((x, i) => x - before[k][i]))));
    was = now; before = speed;
    assert.ok(now.every((x) => Number.isFinite(x[0] + x[1] + x[2]) && x[1] > 0));
    return false;
  });
  assert.ok(worst < 6, `${worst}`);
  p.go(100);
  assert.equal(p.story.state.stage, 'puppet');
  assert.ok(p.story.state.warm < 0.05);
});

test('leaving it brings back the forty strings and the story, and trust is not touched', () => {
  const p = puppet(), lengths = piece().puppet.lines.map((l) => [l.part, l.length]);
  p.puppetMode(false);
  assert.deepEqual(p.puppet.lines.map((l) => [l.part, l.length]), lengths);
  assert.ok(p.puppet.lines.every((l) => !l.cut));
  assert.deepEqual([p.story.state.stage, p.bond.trust, p.front], ['hanging', 0, false]);
  const y = p.puppet.jointAt(0)[1];
  p.go(3);
  assert.ok(Math.abs(p.puppet.jointAt(0)[1] - y) < 0.1, 'it hangs as it did');
});

test('the picture is flipped for a right hand, not for a left one, and only when it is sure', () => {
  const hand = (thumbLeft) => { const p = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 })); p[0] = { x: 0.5, y: 0.8 }; p[5].x = thumbLeft ? 0.6 : 0.4; p[17].x = thumbLeft ? 0.4 : 0.6; return p; };
  const s = makeSide(), run = (seconds, points) => { let n = 0; for (let t = 0; t < seconds; t += STEP) n += s.step(STEP, points) ? 1 : 0; return n; };
  assert.equal(run(2, hand(true)), 0);
  assert.equal(s.sign, -1);
  assert.equal(run(1, hand(false)), 0);                 // a moment is not enough
  run(1, hand(true));
  assert.equal(run(4, hand(false)), 1);
  assert.deepEqual([s.sign, s.state.dim], [1, 1]);
  assert.equal(run(4, null), 0);
});

test('what is heard never goes below nothing when the camera loses the hand', () => {
  // The big hand then follows more calmly from one moment to the next, and a
  // finger on its way up can go a hair past straight.
  for (const front of [true, false]) {
    const p = front ? puppet() : piece('dancing');
    let low = 0, past = 0;
    p.go(12, (t) => ({ quick: t % 3 < 1.2, curls: Array(5).fill(t % 3 < 1 ? 1 : 0) }), () => {
      past = Math.min(past, ...p.hand.now.curls);
      low = Math.min(low, ...p.heard.tight);
      return false;
    });
    assert.ok(past < 0, 'the test moves the fingers so that it matters');
    assert.ok(low >= 0, `${low}`);
  }
});
