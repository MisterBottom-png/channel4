// Joins hand, figure, strings and story into one step of the piece. No drawing,
// so the whole story can be played in a test.
import { PUPPET, STORY, SOUND } from './settings.js';
import { makeHand, restPose } from './handmath.js';
import { makePuppet } from './puppet.js';
import { tieStrings, START } from './strings.js';
import { makeRopes } from './ropes.js';
import { makeStory } from './story.js';
import { makeActor, makeWill, waking } from './moves.js';
import { clamp } from './math.js';

export const STEP = 1 / PUPPET.rate;

export function makePlay(rig) {
  const hand = makeHand(rig.hand), strings = tieStrings(rig, hand);
  hand.setTies(strings.map((s) => s.hand));
  const puppet = makePuppet(rig.figure, strings, START), ropes = makeRopes(strings.length);
  const story = makeStory(), actor = makeActor(puppet), will = makeWill(puppet), s = story.state;
  let state = hand.update(restPose(), STEP), clock = 0, held = 1, acting = false, runs = 0, grips = [];
  // What there is to hear: how things are now, and what happened since last asked.
  const heard = { stage: s.stage, wake: 0, strain: 0, light: 1, x: 0, breath: 0, air: 0, tight: [0, 0, 0, 0, 0] };
  let events = [], sinking = 0, height = null, down = [true, true];
  const holders = [0, 1, 2, 3, 4].map((f) => strings.flatMap((t, k) => (t.hand.finger === f ? [k] : [])));
  const happen = (kind, x) => { if (events.length < 200) events.push({ kind, x }); };
  function listen(muscles) {
    heard.stage = s.stage; heard.wake = s.wake; heard.strain = s.stage === 'pulling' ? s.strain : 0;
    heard.light = story.light(); heard.x = puppet.bodies[0].x[0];
    // On its feet it breathes calmly.
    heard.breath = muscles.breath ?? heard.breath + 1.7 * STEP;
    heard.air += ((muscles.air ?? (s.stage === 'setdown' ? 0.5 : 0)) - heard.air) * (1 - Math.exp(-3 * STEP));
    holders.forEach((list, f) => {
      const live = list.filter((k) => !puppet.lines[k].cut);
      const pull = live.reduce((sum, k) => sum + puppet.lines[k].tension, 0) / (live.length || 1);
      heard.tight[f] += (pull / (pull + SOUND.tight) - heard.tight[f]) * (1 - Math.exp(-14 * STEP));
    });
    // It hits the floor when a fast fall stops.
    const y = puppet.bodies[0].x[1], v = height === null ? 0 : (y - height) / STEP;
    height = y;
    if (s.stage === 'broken' && sinking < -2.5 && v > -1.2) { happen('fall', heard.x); sinking = 0; } else sinking = Math.min(v, sinking * 0.94);
  }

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
    let muscles = { strength: 0, pose: {}, drag: [0, 0], fingers: [0, 0, 0, 0, 0], grips: [] };
    if (s.stage === 'waking') Object.assign(muscles, waking(clock, s.wake));
    if (s.stage === 'pulling') {
      muscles = will.step(STEP, { curls: hand.now.curls, strain: s.strain, anchors: state.anchors });
    }
    puppet.setMuscles(muscles.strength, muscles.pose);
    grips = muscles.grips;
    state = hand.update(guided(pose), STEP, muscles.drag, muscles.fingers);
    ropes.step(state.anchors, STEP);

    const t = s.time - STORY.lower, up = STORY.stand, looked = up + STORY.look;
    if (s.stage === 'setdown' && t >= 0) {
      if (!acting) { actor.begin(); acting = true; }
      const look = clamp((t - up + 0.3) / 0.8, 0, 1) * clamp((looked - t) / 0.7, 0, 1);
      if (t < looked) actor.stand(clamp(t / up, 0, 1), look, STEP);
      else actor.walk(t - looked, STEP).soles.forEach((f, k) => {
        if (f.down && !down[k]) happen('step', -f.ankle[0]);
        down[k] = f.down;
      });
      // One by one, quickly, the strings let go of it.
      puppet.lines.forEach((l, k) => { if (!l.cut && t > up + 0.5 + ((k * 17) % 40) * 0.03) { cut(k, 1, 0.05); happen('let', state.anchors[k][0]); } });
    } else if (!acting) puppet.step(state.anchors, state.pulls, hand.post);

    const snaps = story.update({ speed: state.speed, curls: hand.now.curls, feetDown: !acting && puppet.feetDown,
      tension: puppet.lines.map((l) => l.tension), cut: puppet.lines.map((l) => l.cut) }, STEP);
    for (const k of snaps) { cut(k, 0.35 + ((k * 13) % 10) * 0.035, 1.2); happen('snap', state.anchors[k][0]); }
    listen(muscles);
    if (s.runs !== runs) {                       // dark is over: begin again
      runs = s.runs;
      acting = false; clock = 0; held = 1;
      hand.reset();
      ropes.clear();
      will.reset();
      height = null; down = [true, true];
      puppet.restore(fresh);
      state = hand.update(restPose(), STEP);
    }
    return { snaps };
  }
  return { hand, puppet, strings, ropes, story, advance, get state() { return state; }, get acting() { return acting; },
    // Strings it is holding: { k, point, t, hold }, bent through its palm.
    get grips() { return grips; },
    heard,
    takeEvents() { const e = events; events = []; return e; } };
}
