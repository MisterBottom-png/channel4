// Joins hand, figure, strings and story into one step of the piece. No drawing,
// so the whole story can be played in a test.
import { PUPPET, STORY, SOUND, BOND, DANCE, PLUCK, HANGING, WOODEN, FRONT } from './settings.js';
import { makeHand, restPose } from './handmath.js';
import { makePuppet } from './puppet.js';
import { tieStrings, START } from './strings.js';
import { makeRopes } from './ropes.js';
import { makeStory } from './story.js';
import { makeActor, makeWill, waking, smooth, follow } from './moves.js';
import { makeMind } from './mind.js';
import { makeBond } from './bond.js';
import { makeDancer } from './dance.js';
import { tieFront, standing } from './front.js';
import { makeDuet } from './duet.js';
import { clamp, add, sub, scale, length } from './math.js';

export const STEP = 1 / PUPPET.rate;

export function makePlay(rig, bond = makeBond()) {
  const hand = makeHand(rig.hand), forty = tieStrings(rig, hand);
  let strings = forty, front = false;
  hand.setTies(strings.map((s) => s.hand));
  const puppet = makePuppet(rig.figure, strings, START), ropes = makeRopes(strings.length);
  const story = makeStory(), actor = makeActor(puppet), will = makeWill(puppet), mind = makeMind(puppet), s = story.state;
  const dancer = makeDancer(puppet), duet = makeDuet();
  let state = hand.update(restPose(), STEP), clock = 0, held = 1, acting = false, runs = 0, grips = [];
  // What there is to hear: how things are now, and what happened since last asked.
  const heard = { stage: s.stage, wake: 0, strain: 0, warm: 0, light: 1, x: 0, breath: 0, air: 0, tight: [0, 0, 0, 0, 0] };
  let events = [], sinking = 0, fallen = false, height = null, down = [true, true];
  const holding = () => [0, 1, 2, 3, 4].map((f) => strings.flatMap((t, k) => (t.hand.finger === f ? [k] : [])));
  let holders = holding();
  const happen = (kind, x, more) => { if (events.length < 200) events.push({ kind, x, ...more }); };
  // Which fingers are pulled, how brightly their strings shine, and how far
  // each string hung loose when the big hand came down again.
  const pulled = [false, false, false, false, false], lit = [0, 0, 0, 0, 0];
  const bent = lit.map(() => ({ x: 0, v: 0 }));
  let curled = [0, 0, 0, 0, 0], stirred = 9, dancing = false, loose = null, lift = 0;
  // A finger that closes plays a note: the quicker, the louder.
  function pluck(f, strength) {
    lit[f] = 1; stirred = Math.min(stirred, 0);
    happen('note', hand.tips()[f][0], { finger: f, strength });
  }
  function notes() {
    const out = [];
    hand.now.curls.forEach((curl, f) => {
      const c = Math.max(curl, hand.now.lifts[f] * 0.8);      // a finger that goes up pulls too
      const speed = (c - curled[f]) / STEP;
      if (!pulled[f] && c > PLUCK.on && speed > 0) { pulled[f] = true; out.push(f); if (s.stage !== 'setdown' && s.stage !== 'dark' && s.stage !== 'broken') pluck(f, clamp((speed - PLUCK.soft) / (PLUCK.hard - PLUCK.soft), 0, 1)); }
      if (c < PLUCK.off) pulled[f] = false;
      lit[f] *= Math.exp(-STEP / 0.7);
    });
    curled = hand.now.curls.map((c, f) => Math.max(c, hand.now.lifts[f] * 0.8));
    return out;
  }
  function listen(muscles) {
    heard.stage = s.stage; heard.wake = s.wake; heard.strain = s.stage === 'pulling' ? s.strain : 0;
    heard.light = story.light(); heard.x = puppet.bodies[0].x[0]; heard.warm = s.warm;
    // On its feet it breathes calmly.
    heard.breath = muscles.breath ?? heard.breath + 1.7 * STEP;
    heard.air += ((muscles.air ?? (s.stage === 'setdown' ? 0.5 : dancing ? 0.7 : 0)) - heard.air) * (1 - Math.exp(-3 * STEP));
    holders.forEach((list, f) => {
      const live = list.filter((k) => !puppet.lines[k].cut);
      const pull = live.reduce((sum, k) => sum + puppet.lines[k].tension, 0) / (live.length || 1) + (dancing && live.length ? Math.max(0, hand.now.curls[f]) * 2 : 0);   // a finger that opens swings a little past straight
      heard.tight[f] += (pull / (pull + SOUND.tight) - heard.tight[f]) * (1 - Math.exp(-14 * STEP));
    });
    // It hits the floor when a fast fall stops, or at the latest when it lies
    // there. Heard once.
    const y = puppet.bodies[0].x[1], v = height === null ? 0 : (y - height) / STEP;
    height = y;
    sinking = Math.min(v, sinking * 0.94);
    if (s.stage !== 'broken') fallen = false;
    else if (!fallen && ((sinking < -2.5 && v > -1.2) || (y < 0.9 && v > -0.5))) { happen('fall', heard.x); fallen = true; }
  }

  for (let i = 0; i < 240; i++) puppet.step(state.anchors, state.pulls, hand.post);      // settle, unseen
  puppet.tighten(state.anchors);
  const whole = puppet.save();
  // `trust` is how things stood when this round began. `you` is where the
  // visitor's eyes are. `met`: seconds since the visitor first moved.
  let trust = 0, torn = [], you = [0, 6.5, 22], met = 0, judged = false, resting = false;
  function begin() {
    trust = bond.trust; met = 0; judged = false;
    puppet.restore(whole);
    ropes.clear(); will.reset(); mind.reset(); duet.reset();
    pulled.fill(false); lit.fill(0); curled = [0, 0, 0, 0, 0]; stirred = 9; dancing = false; loose = null; lift = 0;
    torn = [];
    BOND.torn.slice(0, Math.round(Math.max(0, -trust) * BOND.torn.length)).forEach((name, i) => {
      const k = strings.findIndex((t, n) => rig.figure.parts[t.part].name === name && !torn.includes(n));
      torn.push(k);
      puppet.cut(k);
      ropes.tear(k, state.anchors[k], 0.5 + ((i * 7) % 5) * 0.28);
    });
    if (torn.length) for (let i = 0; i < 100; i++) { puppet.step(state.anchors, state.pulls, hand.post); ropes.step(state.anchors, STEP); }
    story.tune({ wakeTime: STORY.wakeTime * (1 - BOND.wake * trust), calmTime: STORY.calmTime - BOND.sooner * Math.max(0, trust), lastSnap: STORY.lastSnap - torn.length });
  }
  begin();

  // Where it looks. First at the big hand, which is all it can see of the
  // visitor. Then, more and more, at the visitor.
  function attention(muscles) {
    if (s.stage === 'pulling') return muscles.eyes ? { at: you, how: 1 } : { at: muscles.busy ?? grasp(), how: 1, quick: 4 };
    // It is happy with an answer, or waits for one: it looks at the visitor.
    if (s.stage === 'dancing') return { at: duet.state.mode === 'show' || (stirred < 1.2 && duet.state.mode === 'free') ? grasp() : you, how: 1 };
    if (s.stage === 'lifted') return { at: grasp(), how: 1, quick: 5 };
    // The first pulls stir it: its head comes up for a moment.
    if (s.stage === 'hanging' && stirred < 2.2) return { at: grasp(), how: 0.55, quick: 3 };
    if (s.stage === 'hanging') return trust > 0 && met > 0.6 && met < 5.5 ? { at: you, how: 0.5 + 0.5 * trust, quick: 2.5 } : trust < 0 && met > 0.5 ? { at: grasp(), how: 0.5, quick: 3 } : null;
    if (s.stage !== 'waking') return null;
    const w = (s.wake - STORY.wakingAt) / (1 - STORY.wakingAt), how = clamp((w - 0.06) / 0.14, 0, 1);
    // Wary: short looks, then back to the hand. Trusting: long ones.
    const lasts = trust < 0 ? 1.1 : 2.6 + 1.6 * trust, ready = w > 0.34 - 0.24 * trust;
    return { at: ready && clock % 6.5 < lasts ? you : grasp(), how, quick: trust < 0 ? 6 : 3.5 };
  }
  // The finger that pulls the most, or else the middle of the big hand.
  function grasp() {
    const c = hand.now.curls, f = c.indexOf(Math.max(...c)), tips = hand.tips();
    return c[f] > 0.4 ? tips[f] : scale(add(tips[2], hand.pos[1]), 0.5);
  }

  // On its feet. The fingers it pulls itself bend on the big hand too.
  function dance(fresh) {
    if (!dancing) { dancer.begin(); dancing = true; }
    const own = duet.step(STEP, { notes: fresh, moves: dancer.last?.moves, turn: s.runs + bond.times });
    if (own !== null) pluck(own, 0.55);
    mind.startle(STEP, { speed: state.speed * 0.5, low: 0, trust });
    const look = attention({}), made = dancer.step(STEP, { now: hand.now, own: duet.own, joy: duet.state.joy, fear: mind.fear, eyes: mind.toward(look.at) });
    made.sounds.forEach((kind) => happen(kind, puppet.bodies[0].x[0]));
    return made;
  }
  // Puppet mode: wooden feet knock on the floor.
  const feet = [{ up: 0, fall: 0 }, { up: 0, fall: 0 }];
  function knocks() {
    puppet.soles.forEach(({ low, fall }, k) => {
      const f = feet[k], [soft, hard] = FRONT.knock;
      if (low < 0.03 && f.up > 0.06) {
        if (f.fall > soft) happen('step', puppet.bodies[0].x[0], { strength: clamp((f.fall - soft) / (hard - soft), 0, 1) });
        f.up = 0;
      }
      if (low > 0.03) f.up = Math.max(f.up, low);
      f.fall = Math.max(fall, f.fall * 0.8);
    });
  }
  // The strings take it up again: they were long enough to stand, and shorten.
  function hoist() {
    if (!loose) loose = puppet.lines.map((l, k) => Math.max(0, length(sub(state.anchors[k], puppet.tie(k))) - l.length + (state.pulls[k] ?? 0)));
    const left = 1 - smooth(s.time / STORY.lifted);
    return state.pulls.map((p, k) => p - loose[k] * left);
  }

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
    return { ...pose, x: to('x'), y: to('y'), tilt: to('tilt'), turn: to('turn'), curls: pose.curls.map((c) => c * held), lifts: pose.lifts?.map((l) => l * held) };
  }

  function again() {
    runs = s.runs;
    acting = false; clock = 0; held = 1;
    hand.reset();
    height = null; down = [true, true];
    state = hand.update(restPose(), STEP);
    begin();
  }

  // Puppet mode on or off. It starts over either way. The parts of the strings
  // are changed in place, so everything that draws them keeps working.
  const usual = puppet.lines.map(({ part, at, length: long }) => ({ part, at, length: long }));
  let few = null;
  function puppetMode(on) {
    front = false; dancing = false;
    puppet.build(on ? WOODEN : undefined);
    hand.float(false);
    strings = forty; holders = holding();
    puppet.lines.forEach((l, k) => Object.assign(l, usual[k]));
    hand.setTies(forty.map((t) => t.hand));
    story.restart(); again();
    if (!on) return;
    front = true;
    hand.float(true);
    few ??= tieFront(rig, hand);
    strings = few; holders = holding();
    hand.setTies(few.map((t) => t.hand));
    ropes.clear(); torn = [];
    puppet.lines.forEach((l, k) => { const t = few[k]; if (t) Object.assign(l, { part: t.part, at: sub(t.at, rig.figure.parts[t.part].centre), length: t.length, cut: false }); else l.cut = true; });
    state = hand.update(restPose(), STEP);
    story.jump('puppet');
    puppet.place(standing(rig), STEP); puppet.still();
    for (let i = 0; i < 90; i++) puppet.step(state.anchors, state.pulls);      // settle, unseen
  }

  function advance(pose) {
    clock += STEP;
    let muscles = { strength: 0, pose: {}, drag: [0, 0], fingers: [0, 0, 0, 0, 0], grips: [] };
    if (resting) met = 0; else if (met || state.speed > STORY.stillSpeed) met += STEP;
    if (s.stage === 'waking' || s.stage === 'hanging') Object.assign(muscles, waking(clock, s.wake, trust));
    if (s.stage === 'pulling') {
      muscles = will.step(STEP, { curls: hand.now.curls, strain: s.strain, anchors: state.anchors, calm: s.calm, snapped: s.snapped });
    }
    if (['hanging', 'waking', 'pulling'].includes(s.stage)) {
      mind.startle(STEP, { speed: state.speed * (s.stage === 'pulling' ? 0.6 : 1), low: -hand.now.y, trust });
      muscles = mind.express(muscles, attention(muscles), STEP);
    }
    stirred += STEP;
    if (s.stage === 'lifted') {
      muscles = { ...muscles, strength: 0.4, pose: HANGING, breath: clock * 3.1, air: 0.9 };
      muscles = mind.express(muscles, attention(muscles), STEP);
    }
    if (s.stage !== 'dancing') dancing = false;
    const fresh = notes(), made = s.stage === 'dancing' ? dance(fresh) : null;
    if (made) { muscles.breath = made.breath; muscles.fingers = duet.own.map((c, f) => follow(bent[f], c * 0.6, 9, STEP)); }
    lift = s.stage === 'dancing' ? DANCE.hand * smooth(s.time / DANCE.rise) : s.stage === 'lifted' ? DANCE.hand * (1 - smooth(s.time / STORY.lifted)) : 0;
    puppet.setMuscles(muscles.strength, muscles.pose);
    grips = muscles.grips;
    state = hand.update(guided(pose), STEP, muscles.drag, muscles.fingers, lift);
    ropes.step(state.anchors, STEP);

    const t = s.time - STORY.lower, up = STORY.stand, looked = up + STORY.look;
    if (s.stage === 'setdown' && t >= 0) {
      if (!acting) { actor.begin(); acting = true; }
      const look = clamp((t - up + 0.3) / 0.8, 0, 1) * clamp((looked - t) / 0.7, 0, 1);
      // It looks at you before it goes, and once more over its shoulder.
      const back = t - looked, glance = 0.85 * clamp((back - 0.4) / 0.5, 0, 1) * clamp((2.2 - back) / 0.7, 0, 1), eyes = mind.toward(you);
      if (t < looked) actor.stand(clamp(t / up, 0, 1), look, STEP, eyes);
      else actor.walk(back, STEP, smooth(glance), eyes).soles.forEach((f, k) => {
        if (f.down && !down[k]) happen('step', -f.ankle[0]);
        down[k] = f.down;
      });
      // One by one, quickly, the strings let go of it.
      puppet.lines.forEach((l, k) => { if (!l.cut && t > up + 0.5 + ((k * 17) % 40) * 0.03) { cut(k, 1, 0.05); happen('let', state.anchors[k][0]); } });
    } else if (!acting && !dancing) puppet.step(state.anchors, s.stage === 'lifted' ? hoist() : state.pulls, front ? null : hand.post);

    const snaps = story.update({ speed: resting ? 0 : trust < 0 && s.stage !== 'pulling' ? state.speed * (1 - mind.fear) : state.speed,   // it does not wake while it is afraid
      curls: hand.now.curls, feetDown: !acting && puppet.feetDown,
      tension: puppet.lines.map((l) => l.tension), cut: puppet.lines.map((l) => l.cut), warm: duet.warm, danced: duet.state.mode === 'over' }, STEP);
    for (const k of snaps) { cut(k, 0.35 + ((k * 13) % 10) * 0.035, 1.2); happen('snap', state.anchors[k][0]); }
    if (front) knocks();
    listen(muscles);
    if (!judged && (s.stage === 'broken' || s.stage === 'setdown')) { judged = true; bond.after(s.stage); }
    if (s.runs !== runs) again();                // dark is over
    return { snaps };
  }
  return { hand, puppet, get strings() { return strings; }, puppetMode, get front() { return front; }, mind, duet, dancer, lit, get dancing() { return dancing; }, get bond() { return bond; }, begin,
    // Start over now, and from here on remember in `other`, if given.
    restart(other = bond) { bond = other; story.restart(); again(); },
    // Nobody is there: it hangs and never wakes, however the hand drifts.
    rest(on) { resting = on; },
    get trust() { return trust; }, get torn() { return torn; }, setYou(p) { you = p; }, ropes, story, advance, get state() { return state; }, get acting() { return acting; },
    // Strings it is holding: { k, point, t, hold }, bent through its palm.
    get grips() { return grips; },
    heard,
    takeEvents() { const e = events; events = []; return e; } };
}
