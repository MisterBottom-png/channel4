import test from 'node:test';
import assert from 'node:assert/strict';
import { rig } from './setup.js';
import { makeBond, storedBond } from '../src/bond.js';
import { makePlay, STEP } from '../src/play.js';
import { restPose } from '../src/handmath.js';
import { sub, unit, dot } from '../src/math.js';
import { piece, sway, force } from './piece.js';

const YOU = [0, 6, 22];
const known = (trust) => makeBond({ trust, times: 1 });
function run(p, seconds, poseAt = () => ({}), each = () => {}) {
  for (let i = 0; i < seconds / STEP; i++) { p.advance({ ...restPose(), ...poseAt(i * STEP) }); if (each(i * STEP) === true) return i * STEP; }
  return seconds;
}
const offYou = (p) => Math.acos(dot(p.mind.face(), unit(sub(YOU, p.puppet.jointAt(4))))) * 180 / Math.PI;
const start = (trust, stage) => { const p = makePlay(rig, known(trust)); p.setYou(YOU); if (stage) p.story.jump(stage); return p; };

test('breaking it hurts at once, letting it go heals more slowly, within limits', () => {
  const b = makeBond();
  b.after('broken');
  assert.equal(b.trust, -0.5);
  b.after('broken'); b.after('broken');
  assert.equal(b.trust, -1);
  b.after('setdown');
  assert.ok(b.trust < 0);
  for (let i = 0; i < 4; i++) b.after('setdown');
  assert.equal(b.trust, 1);
  b.after('broken');
  assert.equal(b.trust, -0.5);
  assert.equal(b.times, 9);
});

test('it is remembered in the browser, survives bad data and a browser that refuses, and can be forgotten', () => {
  const data = new Map(), store = () => ({ getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) });
  storedBond(store).after('broken');
  assert.equal(storedBond(store).trust, -0.5);
  const b = storedBond(store);
  b.forget();
  assert.equal(data.size, 0);
  assert.equal(storedBond(store).trust, 0);
  for (const bad of ['{', 'null', '{"trust":"x"}', '{"trust":99,"times":-3}']) {
    data.set('strings-bond', bad);
    const t = storedBond(store);
    assert.ok(Math.abs(t.trust) <= 1 && t.times >= 0);
  }
  const none = storedBond(() => { throw new Error('refused'); });
  none.after('setdown');
  assert.ok(none.trust > 0);
});

test('after breaking it, strings are still torn next time, and gentle endings mend them', () => {
  assert.equal(start(0).torn.length, 0);
  const a = start(-0.5), b = start(-1), c = start(-0.4);
  assert.equal(a.torn.length, 6);
  assert.equal(b.torn.length, 12);
  assert.ok(c.torn.length < a.torn.length);
  assert.equal(new Set(b.torn).size, 12);
  assert.ok(b.torn.every((k) => k >= 0 && b.puppet.lines[k].cut));
  // It still hangs, off the floor and at rest.
  run(b, 3);
  assert.ok(b.puppet.jointAt(0)[1] > 2 && b.puppet.energy() < 1, `${b.puppet.jointAt(0)[1]} ${b.puppet.energy()}`);
  assert.equal(b.puppet.resets, 0);
});

test('it wakes later when it was hurt and sooner when it trusts', () => {
  const [hurt, new1, known1] = [-1, 0, 1].map((t) => { const p = start(t); return run(p, 90, sway, () => p.story.state.stage === 'pulling'); });
  assert.ok(known1 < new1 - 8 && hurt > new1 + 8, `${known1} ${new1} ${hurt}`);
  assert.ok(hurt < 80);
});

test('the ending is judged once, and the next round starts from it', () => {
  const p = makePlay(rig, makeBond());
  p.story.jump('broken');
  run(p, 4 + 3 + 0.5);
  assert.equal(p.bond.times, 1);
  assert.equal(p.story.state.stage, 'hanging');
  assert.equal(p.torn.length, 6);
  p.story.jump('setdown');
  run(p, 30, () => ({}), () => p.story.state.runs === 2);
  assert.equal(p.bond.times, 2);
  assert.equal(p.torn.length, 0);
});

test('awake, it follows the big hand with its head, and looks at you', () => {
  const p = start(0, 'waking');
  p.story.state.wake = 0.7;
  let nearest = 180, away = 0;
  run(p, 10, sway, () => { nearest = Math.min(nearest, offYou(p)); away = Math.max(away, offYou(p)); });
  assert.ok(nearest < 12, `nearest ${nearest}`);
  assert.ok(away > 60, `it never looked back at the hand: ${away}`);
});

test('while it pulls, holding still makes it stop, let go of its strings and look at you', () => {
  const p = start(0, 'pulling');
  run(p, 4, (t) => ({ x: 0.3 * Math.sin(t) }));
  run(p, 5);
  assert.equal(p.grips.length, 0);
  assert.ok(offYou(p) < 12, `${offYou(p)}`);
  assert.equal(p.story.state.stage, 'pulling');
});

test('half way to breaking, it begs: it looks straight at you', () => {
  const p = start(0, 'pulling');
  p.story.state.snapped = 8;
  let nearest = 180;
  run(p, 2.6, (t) => ({ x: 0.4 * Math.sin(t * 2) }), () => { nearest = Math.min(nearest, offYou(p)); });
  assert.ok(nearest < 15, `nearest ${nearest}`);
});

test('fast movement frightens it: a little at first, a lot once it was hurt, and it calms down again', () => {
  const [hurt, first, loved] = [-0.5, 0, 1].map((t) => {
    const p = start(t, 'waking');
    let most = 0;
    run(p, 1.5, (t) => ({ x: Math.sin(t * 9) }), () => { most = Math.max(most, p.mind.fear); });
    run(p, 6);
    assert.ok(p.mind.fear < 0.05);
    assert.equal(p.puppet.resets, 0);
    return most;
  });
  assert.ok(hurt > 0.6 && first > 0.1 && first < 0.4 && loved < 0.02, `${hurt} ${first} ${loved}`);
});

test('gentle movement does not frighten even a hurt one', () => {
  const p = start(-1, 'waking');
  let most = 0;
  run(p, 10, (t) => ({ x: 0.5 * Math.sin(t) }), () => { most = Math.max(most, p.mind.fear); });
  assert.ok(most < 0.05, `${most}`);
});

test('it looks at you before it walks off, and once over its shoulder', () => {
  const p = start(0, 'setdown'), at = [];
  run(p, 11.5, () => ({}), (t) => { at.push([t, offYou(p)]); });
  const least = (a, b) => Math.min(...at.filter(([t]) => t > a && t < b).map((x) => x[1]));
  assert.ok(least(6.5, 8.5) < 20, `standing ${least(6.5, 8.5)}`);
  assert.ok(least(9.2, 11) < 30, `leaving ${least(9.2, 11)}`);
});

test('both endings can still be reached after it was hurt', () => {
  const a = start(-1, 'pulling'), b = start(-1, 'pulling');
  run(a, 14, () => ({}), () => a.story.state.stage === 'setdown');
  assert.equal(a.story.state.stage, 'setdown');
  const hurt = run(b, 60, force, () => b.story.state.stage === 'broken'), c = start(0, 'pulling'), first = run(c, 60, force, () => c.story.state.stage === 'broken');
  assert.ok(hurt < first * 1.4, `${hurt} ${first}`);
  assert.equal(b.story.state.stage, 'broken');
});

test('the fall is heard exactly once, however it was broken', () => {
  for (const [trust, pose] of [[0, force], [-1, force], [1, (t) => ({ x: Math.sin(t * 6), y: 0.5 * Math.sin(t * 4) })]]) {
    const p = start(trust, 'pulling');
    let falls = 0;
    run(p, 60, pose, () => { falls += p.takeEvents().filter((e) => e.kind === 'fall').length; return p.story.state.stage === 'dark'; });
    assert.equal(p.story.state.stage, 'dark');
    assert.equal(falls, 1);
  }
});
