import test from 'node:test';
import assert from 'node:assert/strict';
import { rig } from './setup.js';
import { sway } from './piece.js';
import { makeGallery } from '../src/gallery.js';
import { makeGuide } from '../src/guide.js';
import { makePlay, STEP } from '../src/play.js';
import { makeBond } from '../src/bond.js';
import { restPose } from '../src/handmath.js';
import { GUIDE, GALLERY } from '../src/settings.js';

// The gallery and the piece together, as main.js joins them.
function room() {
  const p = makePlay(rig, makeBond()), g = makeGallery(), events = [];
  p.rest(true);
  const go = (seconds, poseAt, until = () => false) => {
    for (let i = 0; i < seconds / STEP; i++) {
      const present = !!poseAt, e = g.step(STEP, { present, stage: p.story.state.stage });
      if (e) events.push(e);
      if (e === 'begin') p.rest(false);
      if (e === 'forget' || e === 'restart') { p.bond.forget(); p.rest(true); if (e === 'restart') p.restart(); }
      p.advance(g.state.stage === 'waiting' && !present ? g.drift() : { ...restPose(), ...poseAt?.(i * STEP), present });
      if (until()) return i * STEP;
    }
    return seconds;
  };
  return { p, g, events, go, stage: () => p.story.state.stage };
}

test('nobody there: it waits in low light and never wakes', () => {
  const r = room();
  r.go(120);
  assert.equal(r.p.story.state.wake, 0);
  assert.equal(r.g.state.visitors, 0);
  assert.ok(Math.abs(r.g.state.room - GALLERY.low) < 0.01);
});

test('a hand seen for a blink does not begin it, a raised one does', () => {
  const r = room();
  r.go(5); r.go(0.3, sway); r.go(2);
  assert.deepEqual(r.events, []);
  r.go(5, sway);
  assert.deepEqual(r.events, ['begin']);
  assert.ok(r.g.state.room === 1 && r.p.story.state.wake > 0);
});

test('left half way: it fades out, starts over and waits', () => {
  const r = room();
  r.go(20, sway);
  assert.equal(r.stage(), 'waking');
  r.go(GALLERY.leaves - 1);
  assert.equal(r.g.state.stage, 'visit');             // a short break is fine
  r.go(4);
  assert.deepEqual(r.events, ['begin', 'restart']);
  assert.ok(r.stage() === 'hanging' && r.p.story.state.wake === 0);
  r.go(3, sway);
  assert.equal(r.g.state.visitors, 2);
});

test('someone back in time goes on where they were', () => {
  const r = room();
  r.go(20, sway);
  const wake = r.p.story.state.wake;
  r.go(GALLERY.leaves + 0.5);
  assert.equal(r.g.state.stage, 'leaving');
  r.go(2, sway);
  assert.ok(r.g.state.stage === 'visit' && r.p.story.state.wake > wake);
});

test('lowering the hand while it fights is letting go: the ending plays, then it waits', () => {
  const r = room();
  r.go(1, sway); r.p.story.jump('pulling');
  r.go(3, sway);
  r.go(12, null, () => r.stage() === 'setdown');
  assert.equal(r.stage(), 'setdown');
  r.go(25, null, () => r.g.state.stage === 'waiting');
  r.go(4);
  assert.deepEqual(r.events, ['begin', 'forget']);
  assert.ok(r.stage() === 'hanging' && r.p.trust === 0);
});

test('it remembers a visitor who stays, and not the one before', () => {
  const r = room();
  r.go(1, sway); r.p.story.jump('broken');
  r.go(8, sway);
  assert.ok(r.stage() === 'hanging' && r.p.torn.length === 6);
  r.go(GALLERY.leaves + 3);
  assert.equal(r.events.at(-1), 'restart');
  assert.equal(r.p.torn.length, 0);
});

const hand = (more = {}) => ({ ...restPose(), present: true, ...more });
const show = (g, seconds, input) => { for (let i = 0; i < seconds * 30; i++) g.step(1 / 30, { on: true, camera: true, seen: false, busy: false, pose: hand({ present: false }), ...input }); return g.now.what; };

test('camera: it asks for a hand, then shows a finger, and goes once a finger was curled', () => {
  const g = makeGuide();
  assert.equal(show(g, 1), null);
  assert.equal(show(g, 60), 'raise');
  assert.equal(show(g, 2, { seen: true, pose: hand() }), 'curl');
  assert.equal(show(g, 1, { seen: true, pose: hand({ curls: [0, 1, 0, 0, 0] }) }), null);
  assert.equal(show(g, 5, { rest: true }), null);          // while it fights, letting go is fine
});

test('touch: move, pull, turn, each until it was done or shown often enough', () => {
  const g = makeGuide(), touch = { camera: false };
  assert.equal(show(g, 2, touch), 'move');
  assert.equal(show(g, 1, { ...touch, busy: true, pose: hand({ x: 0.4 }) }), null);
  assert.equal(show(g, 2.5, touch), 'pull');
  assert.equal(show(g, GUIDE.lasts * GUIDE.rounds + 1, touch), 'turn');
  assert.equal(show(g, GUIDE.lasts * GUIDE.rounds + 1, touch), null);
  assert.equal(show(g, 60, touch), null);
  assert.equal(show(g, 60, { ...touch, invite: true }), 'move');       // in a gallery it always invites
  assert.equal(show(g, 2, { ...touch, on: false }), null);
});
