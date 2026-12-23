import test from 'node:test';
import assert from 'node:assert/strict';
import { piece } from './piece.js';
import { makeSide } from '../src/front.js';
import { add, sub, scale, length, turn, qmul, qinv } from '../src/math.js';
import { STEP } from '../src/play.js';

const part = (p, name) => p.puppet.parts.findIndex((q) => q.name === name);
function puppet() {
  const p = piece();
  p.puppetMode(true);
  p.go(1);
  p.at = (name) => p.puppet.bodies[part(p, name)].x;
  p.foot = (side) => p.puppet.soles[side === 'L' ? 0 : 1].low;
  p.faces = () => { const [x, , z] = turn(p.puppet.bodies[part(p, 'chest')].q, [0, 0, 1]); return Math.atan2(z, -x) * 180 / Math.PI; };       // 0: to the viewer
  return p;
}
const curl = (f, by = 1) => ({ curls: [0, 1, 2, 3, 4].map((k) => (k === f ? by : 0)) });

test('he stands facing the viewer, under the hand, on nine strings', () => {
  const p = puppet();
  assert.ok(p.at('head')[1] > 4.6 && p.foot('L') < 0.05 && p.foot('R') < 0.05 && Math.abs(p.faces()) < 15);
  assert.ok(p.at('hand.L')[2] > p.at('hand.R')[2] + 1, 'his arms are to both sides of the view');
  assert.ok(p.hand.tips().every((t) => t[1] > p.at('head')[1] + 0.3), 'the hand is above him');
  assert.equal(p.puppet.lines.filter((l) => !l.cut).length, 9);
  // Every finger is over the side it moves.
  const tips = p.hand.tips();
  assert.ok(tips[0][2] > 0 && tips[1][2] > tips[3][2] && tips[4][2] < 0);
});

test('nothing but the strings holds him up', () => {
  const p = puppet();
  p.puppet.lines.forEach((l) => { l.cut = true; });
  p.go(2);
  assert.ok(p.at('head')[1] < 1.6 && p.at('pelvis')[1] < 1, `head ${p.at('head')[1]}`);
  assert.ok(p.puppet.bodies.every((b) => b.x[1] > 0), 'he lies on the floor, not in it');
});

test('every finger moves one part of him', () => {
  const p = puppet(), look = () => ({ armL: p.at('hand.L')[1], legL: p.foot('L'), head: -p.at('head')[1], legR: p.foot('R'), armR: p.at('hand.R')[1] });
  p.go(2);
  const rest = look(), names = ['armL', 'legL', 'head', 'legR', 'armR'];
  names.forEach((name, f) => {
    p.go(1.5, () => curl(f));
    const now = look();
    assert.ok(now[name] - rest[name] > 1, `${name}: ${now[name] - rest[name]}`);
    // The others may hang along a little, as on any real one.
    for (const other of names) if (other !== name && !(name === 'head' && other.startsWith('arm'))) assert.ok(now[other] - rest[other] < 0.45, `${name} moved ${other} ${now[other] - rest[other]}`);
    p.go(2);
  });
  p.go(2, () => curl(0, 0.5));
  const half = p.at('hand.L')[1] - rest.armL;
  p.go(2, () => curl(0));
  assert.ok(half > 0.3 && half < (p.at('hand.L')[1] - rest.armL) * 0.8);
});

test('a straight finger that goes up pulls its part up, half way too, and coming down it lets go', () => {
  const p = puppet(), look = () => [p.at('hand.L')[1], p.foot('L'), p.at('head')[1], p.foot('R'), p.at('hand.R')[1]], lift = (f, by) => () => ({ quick: true, lifts: [0, 1, 2, 3, 4].map((k) => (k === f ? by : 0)) });
  p.go(3);
  const rest = look(), least = [1, 1, 0.2, 1, 1];
  for (let f = 0; f < 5; f++) {
    p.go(2, lift(f, 0.5));
    const half = look();
    p.go(2, lift(f, 1));
    const now = look();
    assert.ok(now[f] - rest[f] > least[f] && half[f] - rest[f] > 0.1 && half[f] < now[f], `${f}: ${half[f] - rest[f]} ${now[f] - rest[f]}`);
    for (const k of [0, 1, 3, 4]) if (k !== f) assert.ok(now[k] - rest[k] < 0.35, `${f} moved ${k}`);
    p.go(3);
    assert.ok(Math.abs(look()[f] - rest[f]) < 0.15, `${f} back: ${look()[f] - rest[f]}`);
  }
});

test('he goes along to both sides, up, down, round, and leans', () => {
  const p = puppet(), y = p.at('pelvis')[1];
  p.go(2, () => ({ x: 1 })); assert.ok(p.at('pelvis')[2] > 1.3);
  p.go(2, () => ({ x: -1 })); assert.ok(p.at('pelvis')[2] < -1.3);
  p.go(2, () => ({ y: 1 })); assert.ok(p.foot('L') > 0.9 && p.foot('R') > 0.9);
  // Let down, his knees give way and the strings of his legs hang loose.
  p.go(2, () => ({ y: -1 }));
  assert.ok(p.at('pelvis')[1] < y - 1);
  assert.ok(p.puppet.lines.some((l, k) => !l.cut && l.length - length(sub(p.state.anchors[k], p.puppet.tie(k))) > 0.3), 'some string is loose');
  p.go(3, () => ({ turn: 1 })); assert.ok(p.faces() > 60, `${p.faces()}`);
  p.go(3, () => ({ turn: -1 })); assert.ok(p.faces() < -60, `${p.faces()}`);
  p.go(3, () => ({ tilt: 1 })); assert.ok(p.at('head')[2] > p.at('pelvis')[2] + 0.4);
});

test('he hangs like a weight: he trails behind the hand, swings past it and comes to rest', () => {
  const p = puppet(), feet = [], ends = [];
  p.go(3, () => ({ y: 1 }));
  p.go(0.3, () => ({ y: 1, x: 0.6, quick: true }));
  assert.ok(p.hand.now.x > 0.55 && p.at('foot.L')[2] - p.at('hand.L')[2] < p.at('pelvis')[2], 'the hand is there first');
  p.go(3, () => ({ y: 1, x: 0.6, quick: true }), () => { feet.push(p.at('foot.L')[2]); return false; });
  p.go(6, () => ({ y: 1, x: 0.6, quick: true }), () => { ends.push(p.at('foot.L')[2]); return false; });
  assert.ok(Math.max(...feet) - ends.at(-1) > 0.4, `${Math.max(...feet) - ends.at(-1)}`);
  const last = ends.slice(-120);
  assert.ok(Math.max(...last) - Math.min(...last) < 0.35, `${Math.max(...last) - Math.min(...last)}`);
});

test('fingers in turn make him walk, and his feet are heard', () => {
  const p = puppet(), lifted = [0, 0];
  p.go(1.5, () => ({ x: -1 }));
  p.takeEvents();
  p.go(5, (t) => ({ quick: true, x: -1 + t * 0.4, curls: [0, Math.max(0, Math.sin(t * 5)) * 0.6, 0, Math.max(0, -Math.sin(t * 5)) * 0.6, 0] }), () => { ['L', 'R'].forEach((s, k) => { lifted[k] = Math.max(lifted[k], p.foot(s)); }); return false; });
  assert.ok(lifted.every((h) => h > 0.2), `${lifted}`);
  const steps = p.takeEvents().filter((e) => e.kind === 'step');
  assert.ok(steps.length >= 5 && steps.every((e) => e.strength >= 0 && e.strength <= 1), `${steps.length}`);
  p.go(4);
  p.takeEvents();
  p.go(5);
  assert.deepEqual(p.takeEvents(), [], 'he stands, and it is quiet');
});

test('his body and his head are blocks of wood, and elbows and knees bend one way', () => {
  const p = puppet(), most = { body: 0, block: 0, head: 0, side: 0, back: 0, knee: 0 }, deg = 180 / Math.PI;
  const bent = (a, b) => 2 * deg * Math.acos(Math.min(1, Math.abs(qmul(qinv(p.puppet.bodies[part(p, a)].q), p.puppet.bodies[part(p, b)].q)[3])));
  const at = (name) => p.puppet.angles(p.puppet.joints.find((j) => j.name === name)).map((a) => a * deg);
  const more = (key, ...v) => { most[key] = Math.max(most[key], ...v); };
  p.go(18, (t) => ({ quick: true, x: Math.sin(t * 3) * 0.8, y: Math.sin(t * 2.5) * 0.8, turn: Math.sin(t * 2) * 0.8, curls: [0, 0, Math.max(0, Math.sin(t * 2)), 0, 0] }), () => {
    more('body', bent('pelvis', 'chest')); more('block', bent('abdomen', 'chest'), bent('neck', 'head')); more('head', bent('chest', 'head'));
    for (const s of ['L', 'R']) {
      const [bend, twist, side] = at(`forearm.${s}`);
      more('side', Math.abs(twist), Math.abs(side)); more('back', -30 - bend); more('knee', at(`shin.${s}`)[0]);
    }
    return false;
  });
  assert.ok(most.block < 2 && most.body < 35 && most.head < 55 && most.side < 15 && most.back < 6 && most.knee < 12, JSON.stringify(most));
});

test('his arms and legs stay out of his body and of each other', () => {
  const p = puppet(), mid = (name) => { const k = part(p, name), b = p.puppet.bodies[k]; return add(b.x, turn(b.q, scale(add(b.joint, b.end), 0.5))); };
  let near = 9;
  p.go(20, (t) => ({ turn: Math.sin(t * 2.1), tilt: Math.sin(t * 1.4), curls: [0, 1, 2, 3, 4].map((f) => (Math.sin(t * 2 + f * 2) > 0 ? 1 : 0)) }), () => {
    for (const s of ['L', 'R']) near = Math.min(near, length(sub(mid(`forearm.${s}`), mid('abdomen'))));
    near = Math.min(near, length(sub(mid('shin.L'), mid('shin.R'))));
    return false;
  });
  assert.ok(near > 0.27, `${near}`);
});

test('nothing jolts, a pulled arm hangs still, and it never ends', () => {
  const p = puppet();
  let was = null, worst = 0;
  p.go(30, (t) => ({ x: Math.sin(t * 2.4), y: Math.sin(t * 1.7), turn: Math.sin(t * 1.3), tilt: Math.sin(t * 0.9), curls: [0, 1, 2, 3, 4].map((f) => (Math.sin(t * 2.6 + f * 2) > 0 ? 1 : 0)) }), () => {
    const now = p.puppet.bodies.map((b) => [...b.v]);
    if (was) worst = Math.max(worst, ...now.map((v, k) => length(sub(v, was[k]))));
    was = now;
    assert.ok(p.puppet.bodies.every((b) => b.x[1] > 0));
    return false;
  });
  assert.ok(worst < 18 && p.puppet.resets === 0, `${worst}`);      // a string that goes tight stops a falling arm at once
  for (const curls of [[1, 0, 0, 0, 0], [0, 0, 0, 0, 1], [1, 1, 1, 1, 1], [0, 0, 0, 0, 0]]) {
    let fast = 0;
    p.go(5, () => ({ curls }));
    p.go(2, () => ({ curls }), () => { fast = Math.max(fast, ...p.puppet.bodies.map((b) => length(b.v))); return false; });
    assert.ok(fast < 1.6, `${curls}: ${fast}`);
  }
  p.go(60);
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
