// Joins hand, figure, strings and story into one step of the piece. No drawing,
// so the whole story can be played in a test.
import { PUPPET, STORY } from './settings.js';
import { makeHand, restPose } from './handmath.js';
import { makePuppet } from './puppet.js';
import { tieStrings, START } from './strings.js';
import { makeRopes } from './ropes.js';
import { makeStory } from './story.js';
import { makeActor, waking, pulling } from './moves.js';
import { clamp } from './math.js';

export const STEP = 1 / PUPPET.rate;

export function makePlay(rig) {
  const hand = makeHand(rig.hand), strings = tieStrings(rig, hand);
  hand.setTies(strings.map((s) => s.hand));
  const puppet = makePuppet(rig.figure, strings, START), ropes = makeRopes(strings.length);
  const story = makeStory(), actor = makeActor(puppet), s = story.state;
  let state = hand.update(restPose(), STEP), clock = 0, held = 1, acting = false, runs = 0;

  for (let i = 0; i < 240; i++) puppet.step(state.anchors, state.pulls, hand.post);      // settle, unseen
  puppet.tighten(state.anchors);
  const fresh = puppet.save();

  function cut(k, share, snap) {
    ropes.cut(k, state.anchors[k], puppet.tie(k), share, snap);
    puppet.cut(k);
  }
  // While it is set down the hand moves by itself.
  function guided(pose) {
    held = s.stage === 'setdown' || s.stage === 'dark' ? Math.max(0, held - STEP / 0.8) : Math.min(1, held + STEP / 0.8);
    if (held === 1) return pose;
    const low = s.stage === 'setdown' && s.time < STORY.lower, goal = { x: 0, y: low ? -0.72 : 0.45, tilt: 0, turn: 0 };
    const to = (k) => goal[k] + (clamp(pose[k] || 0, -1, 1) - goal[k]) * held;
    return { ...pose, x: to('x'), y: to('y'), tilt: to('tilt'), turn: to('turn'), curls: pose.curls.map((c) => c * held) };
  }

  function advance(pose) {
    clock += STEP;
    let drag = [0, 0], muscles = { strength: 0, pose: {} };
    if (s.stage === 'waking') muscles = waking(clock, s.wake);
    if (s.stage === 'pulling') {
      const m = muscles = pulling(s.time, s.strain), hold = 1 - s.snapped / STORY.lastSnap;
      drag = [m.side * STORY.heaveDrag[0] * m.pull * hold, -STORY.heaveDrag[1] * m.pull * hold];
    }
    puppet.setMuscles(muscles.strength, muscles.pose);
    puppet.setWeight(1 + (muscles.pull ?? 0) * STORY.heaveWeight);
    state = hand.update(guided(pose), STEP, drag);
    ropes.step(state.anchors, STEP);

    const t = s.time - STORY.lower, up = STORY.stand, looked = up + STORY.look;
    if (s.stage === 'setdown' && t >= 0) {
      if (!acting) { actor.begin(); acting = true; }
      const look = clamp((t - up + 0.3) / 0.8, 0, 1) * clamp((looked - t) / 0.7, 0, 1);
      if (t < looked) actor.stand(clamp(t / up, 0, 1), look, STEP); else actor.walk(t - looked, 0, STEP);
      // One by one, quickly, the strings let go of it.
      puppet.lines.forEach((l, k) => { if (!l.cut && t > up + 0.5 + ((k * 17) % 40) * 0.03) cut(k, 1, 0.05); });
    } else if (!acting) puppet.step(state.anchors, state.pulls, hand.post);

    const snaps = story.update({ speed: state.speed, curls: hand.now.curls, feetDown: !acting && puppet.feetDown,
      tension: puppet.lines.map((l) => l.tension), cut: puppet.lines.map((l) => l.cut) }, STEP);
    for (const k of snaps) cut(k, 0.35 + ((k * 13) % 10) * 0.035, 1.2);
    if (s.runs !== runs) {                       // dark is over: begin again
      runs = s.runs;
      acting = false; clock = 0; held = 1;
      hand.reset();
      ropes.clear();
      puppet.restore(fresh);
      state = hand.update(restPose(), STEP);
    }
    return { snaps };
  }
  return { hand, puppet, strings, ropes, story, advance, get state() { return state; }, get acting() { return acting; } };
}
