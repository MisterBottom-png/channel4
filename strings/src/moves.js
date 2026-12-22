// What the figure does by itself. Poses are [bend, twist, sideways] in degrees.
import { HANGING, STORY, WILL } from './settings.js';
import { clamp, rad, add, sub, scale, dot, length, turn, qmul, qunit, spin, toVector } from './math.js';
import { jointFrames, layOut, poseRotation } from './puppet.js';

export const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;
const kind = (name) => name.split('.')[0];
const both = (pose, name) => pose[name] ?? pose[kind(name)] ?? [0, 0, 0];
export const UPRIGHT = spin([0, 1, 0], -Math.PI / 2);        // standing, facing left

// One slow swell: rises, eases off, then rests until the next.
export function pulse(t, every, lasts) {
  const u = (t % every) / lasts;
  return u >= 1 ? 0 : Math.sin(Math.PI * u) ** 2;
}

// Follows a wanted value like a hand would: it starts slowly, moves, and
// settles, with no jump in speed and no overshoot.
export function follow(state, goal, quick, dt) {
  const off = state.x - goal, t = (state.v + quick * off) * dt, e = Math.exp(-quick * dt);
  state.x = goal + (off + t) * e;
  state.v = (state.v - quick * t) * e;
  return state.x;
}

// Waking: breath first, then a hand that slowly closes. Where it looks is in
// mind.js. Someone it knows finds it breathing already.
export function waking(time, wake, trust = 0) {
  const w = clamp((wake - STORY.wakingAt) / (1 - STORY.wakingAt), 0, 1);
  const known = Math.min(1, Math.abs(trust) * 2), pace = trust < 0 ? 1.9 + 1.1 * known : 1.9;
  const breath = Math.sin(time * pace), alive = Math.max(smooth(w / 0.1), 0.45 * known);
  const left = pulse(time, 4.7, 2.2) * smooth(w / 0.15), right = pulse(time + 1.7, 6.1, 2.4) * smooth((w - 0.25) / 0.2);
  const pose = {
    chest: [HANGING.chest[0] + 9 * breath * alive, 0, 0],
    abdomen: [HANGING.abdomen[0] - 5 * breath * alive, 0, 0],
    'hand.L': [HANGING.hand[0] + 50 * left, 0, 14 * left], 'forearm.L': [HANGING.forearm[0] + 46 * left, 0, 0],
    'hand.R': [HANGING.hand[0] + 50 * right, 0, 0], 'forearm.R': [HANGING.forearm[0] + 46 * right, 0, 0],
  };
  const asleep = wake < STORY.wakingAt;
  return { strength: asleep ? 0.22 * known : 0.25 + 0.75 * w, pose, breath: time * pace, air: asleep ? 0.45 * known : alive };
}

// Pulling back. It does one thing at a time, and each has a purpose: look at a
// string, reach for it, grip it, pull the big hand down, hold on, let go, and
// look at the viewer. If a finger is pulling one of its limbs, that limb is the
// one that fights next.
const HANG = [-34, 0, 0];

export function makeWill(puppet) {
  const arm = armPoses(puppet.parts);
  // Straight up to the strings above its chest, then down to the chest.
  const REACH = { L: arm('L', 74, 44), R: arm('R', 74, 44) }, HAUL = { L: arm('L', 20, 36), R: arm('R', 20, 36) };
  const OFFER = arm('L', -5, -16), BEG = { L: arm('L', 62, 4), R: arm('R', 74, 40) };
  const partOf = (name) => puppet.parts.findIndex((p) => p.name === name);
  const palm = { L: partOf('hand.L'), R: partOf('hand.R') }, trunk = ['chest', 'abdomen', 'head', 'neck'].map(partOf);
  const still = () => ({ x: 0, v: 0 });
  let act = 'rest', row = [['rest', 0.8]], at = 0, time = 0, next = 0, breath = 0, begged = 0;
  let grips = [], shown = {}, down = still(), bent = still(), sway = still(), force = { x: 0.8, v: 0 };

  const palmAt = (side) => {
    const b = puppet.bodies[palm[side]];
    return add(b.x, turn(b.q, scale(add(b.joint, b.end), 0.5)));
  };
  // Two things come before any fight. When the visitor holds still, it stops
  // too, and holds out a hand. When many strings are gone, it begs.
  function choose(curls, calm, snapped) {
    at = time = 0;
    if (calm > WILL.yieldAt) { act = 'yield'; row = WILL.yield; return; }
    if (snapped >= WILL.begAt[begged]) { begged++; act = 'beg'; row = WILL.beg; return; }
    const pulled = [0, 1, 2, 3, 4].filter((f) => curls[f] > 0.5);
    act = pulled.length > 2 ? 'both' : pulled.length ? ['armL', 'legL', 'legL', 'legR', 'legR'][pulled[0]] : WILL.order[next++ % WILL.order.length];
    row = act === 'both' ? WILL.both : WILL[act.slice(0, 3)];
  }
  // Take hold of the trunk string that passes closest to the palm.
  function grip(side, anchors) {
    const p = palmAt(side);
    let best = null;
    puppet.lines.forEach((l, k) => {
      if (l.cut || !trunk.includes(l.part) || grips.some((g) => g.k === k)) return;
      const a = anchors[k], b = puppet.tie(k), d = sub(b, a), t = clamp(dot(sub(p, a), d) / dot(d, d), 0.1, 0.9);
      const off = length(sub(add(a, scale(d, t)), p));
      if (!best || off < best.off) best = { k, side, t, off };
    });
    if (best) grips.push({ ...best, hold: 0 });
  }
  const sidesOf = () => (act === 'both' ? ['L', 'R'] : act.startsWith('arm') ? [act.slice(3)] : []);

  function step(dt, { curls, strain, anchors, calm = 0, snapped = 0 }) {
    const pace = 1 - WILL.hurry * strain;
    breath += dt * mix(2.2, 3.6, strain);
    time += dt;
    // These two do not wait for their turn.
    if ((calm > WILL.yieldAt && act !== 'yield') || (act === 'yield' && calm < 0.2)
      || (snapped >= WILL.begAt[begged] && act !== 'beg')) choose(curls, calm, snapped);
    while (time >= row[at][1] * pace) {
      time -= row[at][1] * pace;
      if (++at >= row.length) choose(curls, calm, snapped);
      if (row[at][0] === 'grip') sidesOf().forEach((side) => grip(side, anchors));
    }
    const [moment, lasts] = row[at], u = smooth(time / (lasts * pace)), side = act.slice(3);
    if (['open', 'rest', 'offer', 'beg'].includes(moment)) grips.forEach((g) => { g.hold -= dt / 0.4; }); else grips.forEach((g) => { g.hold = Math.min(1, g.hold + dt / 0.4); });
    grips = grips.filter((g) => g.hold > 0 && !puppet.lines[g.k].cut);

    // The shape for this moment. `eyes` is true when it looks at the viewer.
    const air = Math.sin(breath) * 4;
    const want = { abdomen: [-9 - air * 0.4, 0, 0], chest: [-8 + air, 0, 0], 'upperarm.L': HANG, 'upperarm.R': HANG,
      'forearm.L': [-14, 0, 0], 'forearm.R': [-14, 0, 0], 'hand.L': [0, 0, 0], 'hand.R': [0, 0, 0],
      'thigh.L': [-6, 0, 0], 'thigh.R': [-6, 0, 0], 'shin.L': [-46, 0, 0], 'shin.R': [-46, 0, 0] };
    const eyes = ['rest', 'offer', 'beg'].includes(moment);
    let power = 1, bend = 0;
    for (const s of sidesOf()) {
      if (['reach', 'grip'].includes(moment)) { want[`upperarm.${s}`] = REACH[s]; want[`forearm.${s}`] = [-34, 0, 0]; power = 1.6; }
      if (['pull', 'hold'].includes(moment)) { want[`upperarm.${s}`] = HAUL[s]; want[`forearm.${s}`] = [92, 0, 0]; want[`hand.${s}`] = [30, 0, 0]; power = 3; }
      if (moment !== 'rest' && moment !== 'open' && moment !== 'aim') want.chest = [4 + air * 0.3, s === 'L' ? -9 : 9, 0];
    }
    if (act === 'both' && ['pull', 'hold'].includes(moment)) {         // it hauls itself up to sit
      want.abdomen = [30, 0, 0]; want.chest = [26, 0, 0];
      want['thigh.L'] = want['thigh.R'] = [24, 0, 0];
    }
    if (moment === 'offer') {                                          // the near hand, open, toward you
      want['upperarm.L'] = OFFER; want['forearm.L'] = [4, 0, 0]; want['hand.L'] = [-22, 0, 0]; power = 1.3;
    }
    if (moment === 'beg') {
      want['upperarm.L'] = BEG.L; want['upperarm.R'] = BEG.R; want['forearm.L'] = want['forearm.R'] = [38, 0, 0]; want['hand.L'] = want['hand.R'] = [-30, 0, 0];
      want.chest = [10 + air, 14, 0]; want['thigh.L'] = want['thigh.R'] = [26, 0, 0]; want['shin.L'] = want['shin.R'] = [-70, 0, 0]; power = 1.6;
    }
    if (act.startsWith('leg')) {
      if (moment === 'draw') { want[`thigh.${side}`] = [74, 0, 0]; want[`shin.${side}`] = [-104, 0, 0]; power = 1.6; }
      if (moment === 'push' || moment === 'hold') {
        want[`thigh.${side}`] = [-14, 0, 0]; want[`shin.${side}`] = [-6, 0, 0]; power = 1.5; bend = 1;
      }
    }
    const legAct = act.startsWith('leg');

    // From shape to shape without a jerk. The head and trunk are slower.
    const quick = { pull: 5, push: 5, grip: 5 }[moment] ?? 4, pose = {};
    for (const name in want) {
      const slow = /chest|abdomen/.test(name) ? 0.75 : 1;
      shown[name] ??= want[name].map((x) => ({ x, v: 0 }));
      pose[name] = want[name].map((x, i) => follow(shown[name][i], x, quick * slow, dt));
    }
    // A gripped string runs through the palm. When that way is longer than the
    // string, the big hand has to come down.
    let short = 0, lean = 0;
    for (const g of grips) {
      const p = palmAt(g.side), a = anchors[g.k], b = puppet.tie(g.k);
      const free = add(a, scale(sub(b, a), g.t));
      g.point = free.map((v, i) => mix(v, p[i], smooth(g.hold)));
      const need = length(sub(a, g.point)) + length(sub(g.point, b)) - puppet.lines[g.k].length;
      if (need > short) short = need;
      lean += clamp(p[0] - a[0], -1, 1) * 0.08 * g.hold;
    }
    const haul = grips.length && ['pull', 'hold'].includes(moment) ? (act === 'both' ? 0.62 : 0.4) * (moment === 'pull' ? u : 1) : 0;
    const goal = grips.length ? Math.min(WILL.most, Math.max(short * WILL.give, haul)) : 0;
    const drop = follow(down, goal, 5, dt), bow = follow(bent, bend * WILL.finger, 5, dt);
    const fingers = [0, 0, 0, 0, 0];
    if (legAct) for (const f of side === 'L' ? [1, 2] : [3, 4]) fingers[f] = Math.max(0, bow);
    return { act, moment, breath, air: 1, strength: follow(force, power, 5, dt), pose, drag: [follow(sway, lean, 5, dt), -drop - bow * 0.25], fingers,
      // It looks at what it is about to do, then at the viewer.
      eyes, busy: legAct ? puppet.jointAt(partOf(`foot.${side}`)) : grips[0]?.point ?? null,
      grips: grips.map(({ k, point, t, hold }) => ({ k, point, t, hold: smooth(hold) })) };
  }
  return { step, reset() { act = 'rest'; row = [['rest', 0.8]]; at = time = next = breath = begged = 0; grips = []; shown = {};
    down = still(); bent = still(); sway = still(); force = { x: 0.8, v: 0 }; } };
}

// An ordinary human walk. Lengths are scene units: 3 is about a metre.
const GAIT = {
  period: 1.18, speed: 3.6,   // one full cycle (two steps), and how fast it goes
  lift: 0.62,                 // the share of the cycle a foot is on the floor
  land: 0.95,                 // how far ahead of the hips the heel lands
  sink: 0.17, bob: 0.055,     // the hips are lower than when standing, and rise and fall
  // Tilt of the foot through one cycle, in twentieths: heel first, flat, up on
  // the toes, swing. Degrees, toes up is positive.
  tilt: [19, 4, 0, 0, 0, 0, 0, 0, -1, -6, -16, -31, -49, -55, -46, -28, -8, 8, 17, 21],
};
const CLOSE = [-5, -4];      // how far thigh and shin come in, to walk on a narrow line
function curve(list, phase) {                 // smooth and endless
  const n = list.length, x = (phase - Math.floor(phase)) * n, i = Math.floor(x), t = x - i;
  const [a, b, c, d] = [-1, 0, 1, 2].map((k) => list[(i + k + n) % n]);
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

const STAND = {
  abdomen: [0, 0, 0], chest: [0, 0, 0], neck: [2, 0, 0], head: [2, 0, 0],
  'upperarm.L': [-6, 0, -30], 'upperarm.R': [-6, 0, 30], forearm: [-26, 0, 0], hand: [0, 0, 0],
  'thigh.L': [2, 0, -4], 'thigh.R': [2, 0, 4], shin: [-4, 0, 0], foot: [0, 0, 0],
};
const CROUCH = {
  abdomen: [26, 0, 0], chest: [22, 0, 0], neck: [6, 0, 0], head: [4, 0, 0],
  'upperarm.L': [28, 0, -20], 'upperarm.R': [28, 0, 20], forearm: [-8, 0, 0], hand: [0, 0, 0],
  'thigh.L': [98, 0, -4], 'thigh.R': [98, 0, 4], shin: [-116, 0, 0], foot: [12, 0, 0],
};

// An upper arm pose: first lowered to the side by `lower` degrees, then swung
// forward by `swing` degrees.
export function armPoses(parts) {
  const frames = jointFrames(parts);
  return (side, swing, lower = 33) => {
    const k = parts.findIndex((p) => p.name === `upperarm.${side}`), s = side === 'L' ? 1 : -1;
    const v = toVector(qmul(spin([-1, 0, 0], rad(swing)), spin([0, 0, 1], rad(-lower * s))));
    return frames[k].map((f) => dot(v, f) * 180 / Math.PI);
  };
}

// Standing up and walking away. These are placed by hand, not by physics, with
// the feet kept where they are on the floor.
export function makeActor(puppet, spot = [-1.7, 0, -0.1]) {
  const parts = puppet.parts, frames = jointFrames(parts);
  const feet = parts.flatMap((p, k) => (kind(p.name) === 'foot' ? [k] : []));
  // Heel and toe under each foot, measured from the ankle: [forward, up].
  const legs = ['L', 'R'].map((side) => {
    const [thigh, shin, foot] = ['thigh', 'shin', 'foot'].map((n) => parts.findIndex((p) => p.name === `${n}.${side}`));
    const { joint, centre, size } = parts[foot], floor = centre[1] - size[1] / 2 - joint[1], back = centre[2] - size[2] / 2 - joint[2];
    return { side, thigh, shin, foot, sign: side === 'L' ? 1 : -1, heel: [back + size[2] * 0.06, floor], toe: [back + size[2] * 0.86, floor] };
  });
  const arm = armPoses(parts);
  STAND['upperarm.L'] = arm('L', -3); STAND['upperarm.R'] = arm('R', -3);
  let from = null, foot0 = null, hips = null, gait = null;

  const blend = (a, b, t) => Object.fromEntries(parts.slice(1).map((p) => {
    const x = both(a, p.name), y = both(b, p.name);
    return [p.name, x.map((v, i) => mix(v, y[i], t))];
  }));
  const turned = (a, b, t) => {
    const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
    return qunit(a.map((v, i) => mix(v, b[i] * s, t)));
  };
  // Lay the body out with the hips at zero. Tells where feet and lowest point are.
  function measure(pose, facing) {
    const { rot, joint } = layOut(parts, frames, pose, [0, 0, 0], facing);
    const end = (k) => add(joint[k], turn(rot[k], sub(parts[k].end, parts[k].joint)));
    let low = Infinity;
    parts.forEach((p, k) => { low = Math.min(low, joint[k][1] - puppet.bodies[k].radius, end(k)[1] - puppet.bodies[k].radius); });
    return { low, joint, feet: feet.map((k) => ({ at: joint[k], low: Math.min(joint[k][1], end(k)[1]) - puppet.bodies[k].radius })) };
  }
  const middle = (m) => [0, 1, 2].map((i) => (m.feet[0].at[i] + m.feet[1].at[i]) / 2);

  return {
    begin() {
      from = puppet.shape();
      foot0 = add(from.at, middle(measure(from.pose, from.facing)));
      hips = gait = null;
    },
    // u goes from 0, however it was hanging, to 1, standing. `eyes` is where neck
    // and head go to look at the viewer, `look` how much they do.
    stand(u, look, dt, eyes = STAND) {
      const down = smooth(u / 0.5), up = smooth((u - 0.42) / 0.58);
      const pose = blend(blend(from.pose, CROUCH, down), STAND, up);
      for (const k of ['neck', 'head']) pose[k] = pose[k].map((v, i) => mix(v, eyes[k][i], look));
      const facing = turned(from.facing, UPRIGHT, smooth(u / 0.6)), m = measure(pose, facing), mid = middle(m);
      const x = mix(foot0[0], spot[0], down) - mid[0], z = mix(foot0[2], spot[2], down) - mid[2];
      const y = Math.max(-m.low, mix(from.at[1], -m.low, smooth(u / 0.35)));
      hips = [x, y, z];
      puppet.place({ pose, at: hips, facing }, dt);
    },
    // The hips glide forward. Each foot is planted, rolls from heel to toe,
    // lifts, and swings to its next place. The legs bend to reach their feet.
    walk(t, dt, look = 0, eyes = STAND) {
      const ease = smooth(t / 1.1), v = GAIT.speed * ease;
      if (!gait) {
        // `flat` is where the ankle is when the foot is flat, counted forward.
        const m = measure(STAND, UPRIGHT);
        gait = { phase: GAIT.lift - 0.02, x: -hips[0], z: hips[2], stand: hips[1],
          feet: legs.map((l) => ({ flat: -hips[0] - m.joint[l.foot][0], bend: [STAND['thigh.L'][0], STAND.shin[0]], swing: null, last: null })) };
      }
      gait.phase += dt / GAIT.period * mix(0.7, 1, ease);
      gait.x += v * dt;
      const { phase } = gait, wave = Math.cos(2 * Math.PI * phase), later = Math.cos(2 * Math.PI * (phase - 0.05));
      hips = [-gait.x, gait.stand - ease * (GAIT.sink - GAIT.bob * Math.cos(4 * Math.PI * (phase - 0.31))),
        gait.z + 0.08 * Math.sin(2 * Math.PI * phase) * ease];                   // weight over the standing foot
      const facing = qmul(UPRIGHT, qmul(spin([0, 1, 0], rad(-4 * wave * ease)), spin([0, 0, 1], rad(2 * Math.sin(2 * Math.PI * (phase - 0.03)) * ease))));
      const pose = blend(STAND, { ...STAND,
        // `wave` is 1 when the left heel lands. Shoulders turn against the hips.
        abdomen: [3, 5 * wave, 0], chest: [1, 6 * wave, 0], neck: [0, -3 * wave, 0], head: [-3, -3 * wave, 0],
        'upperarm.L': arm('L', -3 - 17 * later), 'upperarm.R': arm('R', -3 + 17 * later),
        'forearm.L': [-20 - 9 * later, 0, 0], 'forearm.R': [-20 + 9 * later, 0, 0] }, ease);
      for (const k of ['neck', 'head']) pose[k] = pose[k].map((v, i) => mix(v, eyes[k][i], look));
      const soles = legs.map((leg, k) => {
        const foot = gait.feet[k], p = (phase + k * 0.5) % 1, tilt = curve(GAIT.tilt, p) * ease;
        const target = ankle(leg, foot, p, tilt, v, dt);
        reachFoot(leg, foot, pose, facing, target, tilt, ease);
        return { down: p < GAIT.lift, flat: foot.flat, ankle: target };
      });
      puppet.place({ pose, at: [...hips], facing }, dt);
      return { soles, x: gait.x };
    },
  };

  // Where an ankle is when its foot is tilted over a point that stays put.
  function rolled(leg, flat, tilt) {
    const c = Math.cos(rad(tilt)), s = Math.sin(rad(tilt)), [f, u] = tilt >= 0 ? leg.heel : leg.toe;
    return [flat + f - (f * c - u * s), -(f * s + u * c)];
  }
  function ankle(leg, foot, p, tilt, v, dt) {
    let at;
    if (p < GAIT.lift) {
      if (foot.swing) { foot.flat = foot.swing.flat; foot.swing = null; }
      at = rolled(leg, foot.flat, tilt);
    } else {
      const left = (1 - p) * GAIT.period, span = (1 - GAIT.lift) * GAIT.period, u = clamp((p - GAIT.lift) / (1 - GAIT.lift), 0, 1);
      if (!foot.swing) foot.swing = { from: foot.last ?? rolled(leg, foot.flat, tilt), speed: foot.speed ?? [0, 0] };
      const swing = foot.swing;
      swing.flat = gait.x + v * left + GAIT.land * (v / GAIT.speed);             // where it will land
      const to = rolled(leg, swing.flat, curve(GAIT.tilt, 0) * (v / GAIT.speed));
      // It lands already rolling down from the heel, so nothing jolts.
      const next = rolled(leg, swing.flat, curve(GAIT.tilt, 0.01) * (v / GAIT.speed));
      const h = [2 * u ** 3 - 3 * u * u + 1, u ** 3 - 2 * u * u + u, 3 * u * u - 2 * u ** 3, u ** 3 - u * u];
      at = [0, 1].map((i) => h[0] * swing.from[i] + h[1] * swing.speed[i] * span + h[2] * to[i] + h[3] * (next[i] - to[i]) / 0.01 * (1 - GAIT.lift));
      at[1] = Math.max(at[1], -leg.heel[1] * 0.9) + 0.1 * Math.sin(Math.PI * u) ** 2 * (v / GAIT.speed);
    }
    if (foot.last) foot.speed = at.map((x, i) => (x - foot.last[i]) / dt);
    foot.last = at;
    return at;
  }
  // Bend hip and knee until the ankle is at `target`, then set the foot's tilt.
  function reachFoot(leg, foot, pose, facing, target, tilt, ease) {
    const close = CLOSE.map((c, i) => mix(both(STAND, i ? 'shin' : `thigh.${leg.side}`)[2] * leg.sign, c, ease) * leg.sign);
    const root = add(hips, turn(facing, sub(parts[leg.thigh].joint, parts[0].joint)));
    const span = (a, b) => sub(parts[b].joint, parts[a].joint);
    const place = ([hip, knee]) => {
      const q1 = qmul(facing, poseRotation(frames[leg.thigh], [hip, 0, close[0]])), q2 = qmul(q1, poseRotation(frames[leg.shin], [knee, 0, close[1]]));
      const at = add(add(root, turn(q1, span(leg.thigh, leg.shin))), turn(q2, span(leg.shin, leg.foot)));
      return { q: q2, at: [-at[0], at[1]] };
    };
    // Never ask for more than an almost straight leg.
    const most = 0.996 * (length(span(leg.thigh, leg.shin)) + length(span(leg.shin, leg.foot)));
    let want = target, d = [target[0] + root[0], target[1] - root[1]];
    const far = Math.hypot(...d);
    if (far > most) want = [-root[0] + d[0] * most / far, root[1] + d[1] * most / far];
    let bend = [...foot.bend];
    for (let n = 0; n < 6; n++) {
      const a = place(bend).at, h = place([bend[0] + 0.5, bend[1]]).at, k = place([bend[0], bend[1] - 0.5]).at;
      const e = [want[0] - a[0], want[1] - a[1]], A = [h[0] - a[0], k[0] - a[0], h[1] - a[1], k[1] - a[1]], det = A[0] * A[3] - A[1] * A[2];
      if (Math.abs(det) < 1e-7) break;
      const s = [(e[0] * A[3] - A[1] * e[1]) / det, (A[0] * e[1] - A[2] * e[0]) / det];
      bend = [bend[0] + clamp(s[0], -12, 12) * 0.5, clamp(bend[1] - clamp(s[1], -12, 12) * 0.5, -120, -1.5)];
    }
    foot.bend = bend;
    pose[`thigh.${leg.side}`] = [bend[0], 0, close[0]];
    pose[`shin.${leg.side}`] = [bend[1], 0, close[1]];
    // How far the foot is tilted already by the leg above it.
    const toe = turn(place(bend).q, [0, 0, 1]), now = Math.atan2(toe[1], -toe[0]) * 180 / Math.PI;
    pose[`foot.${leg.side}`] = [tilt - now, 0, 0];
  }
}
