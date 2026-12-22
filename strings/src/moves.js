// What the figure does by itself. Poses are [bend, twist, sideways] in degrees.
import { HANGING, STORY, WILL } from './settings.js';
import { clamp, rad, add, sub, scale, dot, length, turn, qmul, qunit, spin, toVector } from './math.js';
import { jointFrames, layOut } from './puppet.js';

const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;
const kind = (name) => name.split('.')[0];
const both = (pose, name) => pose[name] ?? pose[kind(name)] ?? [0, 0, 0];
export const UPRIGHT = spin([0, 1, 0], -Math.PI / 2);        // standing, facing left

// One short push: rises quickly, eases off, then rests until the next.
export function pulse(t, every, lasts) {
  const u = (t % every) / lasts;
  return u >= 1 ? 0 : Math.sin(Math.PI * Math.min(1, u ** 0.7)) ** 2;
}

// Waking: breath first, then a twitching hand, then the head comes round.
export function waking(time, wake) {
  const w = clamp((wake - STORY.wakingAt) / (1 - STORY.wakingAt), 0, 1);
  const breath = Math.sin(time * mix(1.5, 2.6, w)), look = smooth((w - 0.35) / 0.4);
  const left = pulse(time, mix(4.5, 2.1, w), 0.55) * smooth(w / 0.15), right = pulse(time + 1.7, mix(6.5, 2.7, w), 0.6) * smooth((w - 0.25) / 0.2);
  const pose = {
    chest: [HANGING.chest[0] + 9 * breath * smooth(w / 0.1), 0, 0],
    abdomen: [HANGING.abdomen[0] - 5 * breath * smooth(w / 0.1), 0, 0],
    'hand.L': [HANGING.hand[0] + 50 * left, 0, 14 * left], 'forearm.L': [HANGING.forearm[0] + 46 * left, 0, 0],
    'hand.R': [HANGING.hand[0] + 50 * right, 0, 0], 'forearm.R': [HANGING.forearm[0] + 46 * right, 0, 0],
  };
  if (look > 0) {
    pose.neck = [mix(HANGING.neck[0], -4, look), 32 * look, 0];
    pose.head = [mix(HANGING.head[0], -2, look), 46 * look, 0];
  }
  return { strength: 0.25 + 0.75 * w, pose };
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
  const partOf = (name) => puppet.parts.findIndex((p) => p.name === name);
  const palm = { L: partOf('hand.L'), R: partOf('hand.R') }, trunk = ['chest', 'abdomen', 'head', 'neck'].map(partOf);
  let act = 'rest', row = [['rest', 0.8]], at = 0, time = 0, next = 0, clock = 0, down = 0;
  let grips = [], shown = {};

  const palmAt = (side) => {
    const b = puppet.bodies[palm[side]];
    return add(b.x, turn(b.q, scale(add(b.joint, b.end), 0.5)));
  };
  function choose(curls) {
    const pulled = [0, 1, 2, 3, 4].filter((f) => curls[f] > 0.5);
    act = pulled.length > 2 ? 'both' : pulled.length ? ['armL', 'legL', 'legL', 'legR', 'legR'][pulled[0]] : WILL.order[next++ % WILL.order.length];
    row = act === 'both' ? WILL.both : WILL[act.slice(0, 3)];
    at = time = 0;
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

  function step(dt, { curls, strain, anchors }) {
    const pace = 1 - WILL.hurry * strain;
    clock += dt;
    time += dt;
    while (time >= row[at][1] * pace) {
      time -= row[at][1] * pace;
      if (++at >= row.length) choose(curls);
      if (row[at][0] === 'grip') sidesOf().forEach((side) => grip(side, anchors));
    }
    const [moment, lasts] = row[at], u = smooth(time / (lasts * pace)), side = act.slice(3);
    if (moment === 'open' || moment === 'rest') grips.forEach((g) => { g.hold -= dt / 0.18; }); else grips.forEach((g) => { g.hold = Math.min(1, g.hold + dt / 0.18); });
    grips = grips.filter((g) => g.hold > 0 && !puppet.lines[g.k].cut);

    // The shape for this moment. `eyes` is 1 when it looks at the viewer.
    const breath = Math.sin(clock * mix(2.4, 4.4, strain)) * 5;
    const want = { abdomen: [-9 - breath * 0.4, 0, 0], chest: [-8 + breath, 0, 0], 'upperarm.L': HANG, 'upperarm.R': HANG,
      'forearm.L': [-14, 0, 0], 'forearm.R': [-14, 0, 0], 'hand.L': [0, 0, 0], 'hand.R': [0, 0, 0],
      'thigh.L': [-6, 0, 0], 'thigh.R': [-6, 0, 0], 'shin.L': [-46, 0, 0], 'shin.R': [-46, 0, 0] };
    let eyes = moment === 'rest' ? 1 : 0, power = 1, bend = 0;
    const tense = moment === 'hold' ? Math.sin(clock * 52) * 1.3 : 0;
    for (const s of sidesOf()) {
      if (['reach', 'grip'].includes(moment)) { want[`upperarm.${s}`] = REACH[s]; want[`forearm.${s}`] = [-34, 0, 0]; power = 1.6; }
      if (['pull', 'hold'].includes(moment)) { want[`upperarm.${s}`] = add(HAUL[s], [tense, 0, 0]); want[`forearm.${s}`] = [92, 0, 0]; want[`hand.${s}`] = [30, 0, 0]; power = 3; }
      if (moment !== 'rest' && moment !== 'open' && moment !== 'aim') want.chest = [4 + breath * 0.3, s === 'L' ? -9 : 9, 0];
    }
    if (act === 'both' && ['pull', 'hold'].includes(moment)) {         // it hauls itself up to sit
      want.abdomen = [30, 0, 0]; want.chest = [26 + tense, 0, 0];
      want['thigh.L'] = want['thigh.R'] = [24, 0, 0];
    }
    if (act.startsWith('leg')) {
      if (moment === 'draw') { want[`thigh.${side}`] = [74, 0, 0]; want[`shin.${side}`] = [-104, 0, 0]; power = 1.6; }
      if (moment === 'push' || moment === 'hold') {
        want[`thigh.${side}`] = [-14 + tense, 0, 0]; want[`shin.${side}`] = [-6, 0, 0]; power = 1.5; bend = 1;
      }
    }
    // It looks at what it is about to do, then at the viewer.
    const legAct = act.startsWith('leg');
    want.neck = eyes ? [-4, 30, 0] : legAct ? [22, 0, 0] : [6, side === 'R' ? -14 : 8, 0];
    want.head = eyes ? [-2, 44, 0] : legAct ? [18, 0, 0] : [4, side === 'R' ? -16 : 10, 0];

    // Ease from shape to shape. Slow to reach and rest, quick to pull.
    const quick = { pull: 7, push: 11, grip: 8 }[moment] ?? 3.6, share = 1 - Math.exp(-quick * dt);
    for (const name in want) shown[name] = want[name].map((v, i) => mix(shown[name]?.[i] ?? v, v, share));

    // A gripped string runs through the palm. When that way is longer than the
    // string, the big hand has to come down.
    let short = 0, sway = 0;
    for (const g of grips) {
      const p = palmAt(g.side), a = anchors[g.k], b = puppet.tie(g.k);
      const free = add(a, scale(sub(b, a), g.t));
      g.point = free.map((v, i) => mix(v, p[i], smooth(g.hold)));
      const need = length(sub(a, g.point)) + length(sub(g.point, b)) - puppet.lines[g.k].length;
      if (need > short) short = need;
      sway += clamp(p[0] - a[0], -1, 1) * 0.08 * g.hold;
    }
    const haul = grips.length && ['pull', 'hold'].includes(moment) ? (act === 'both' ? 0.62 : 0.4) * (moment === 'pull' ? u : 1) : 0;
    const goal = Math.min(WILL.most, Math.max(short * WILL.give, haul));
    down += (goal - down) * (1 - Math.exp(-(goal > down ? 9 : 3) * dt));
    shown.bend = mix(shown.bend ?? 0, bend * WILL.finger, 1 - Math.exp(-(bend ? 10 : 3) * dt));
    const fingers = [0, 0, 0, 0, 0];
    if (legAct) for (const f of side === 'L' ? [1, 2] : [3, 4]) fingers[f] = shown.bend;
    const { bend: _, ...pose } = shown;
    return { act, moment, strength: power, pose, drag: [sway, -down - shown.bend * 0.25], fingers,
      grips: grips.map(({ k, point, t }) => ({ k, point, t })) };
  }
  return { step, reset() { act = 'rest'; row = [['rest', 0.8]]; at = time = next = clock = down = 0; grips = []; shown = {}; } };
}

// One full step cycle of an ordinary human walk, from heel strike to the next
// heel strike of the same foot, in twentieths. Degrees, rounded from the usual
// textbook curves for level walking.
const GAIT = {
  period: 1.22, start: 0.72,
  hip: [30, 28, 25, 21, 16, 11, 6, 1, -4, -8, -11, -10, -4, 5, 14, 22, 28, 31, 32, 31],
  knee: [5, 11, 16, 17, 15, 12, 9, 6, 5, 6, 10, 20, 37, 53, 61, 59, 48, 30, 13, 4],
  ankle: [0, -5, -5, 0, 4, 6, 8, 9, 10, 9, 5, -5, -15, -17, -9, -2, 1, 2, 2, 1],
};
const CLOSE = [-5, -4];      // how far thigh and shin come in, to walk on a narrow line
function curve(list, phase) {                 // smooth and endless
  const n = list.length, x = (phase - Math.floor(phase)) * n, i = Math.floor(x), t = x - i;
  const [a, b, c, d] = [-1, 0, 1, 2].map((k) => list[(i + k + n) % n]);
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}
const legAt = (phase) => ({ hip: curve(GAIT.hip, phase), knee: curve(GAIT.knee, phase), ankle: curve(GAIT.ankle, phase) });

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
function armPoses(parts) {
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
  // Points under each foot: heel, ball and toe, measured from the ankle.
  const soles = feet.flatMap((k) => {
    const { joint, centre, size } = parts[k], back = centre[2] - size[2] / 2, floor = centre[1] - size[1] / 2;
    return [0.06, 0.72, 0.95].map((share) => ({ part: k, at: sub([centre[0], floor, back + size[2] * share], joint) }));
  });
  const arm = armPoses(parts);
  STAND['upperarm.L'] = arm('L', -3); STAND['upperarm.R'] = arm('R', -3);
  let from = null, foot0 = null, phase = 0, hips = null, before = null, side = 0;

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
    return { low, feet: feet.map((k) => ({ at: joint[k], low: Math.min(joint[k][1], end(k)[1]) - puppet.bodies[k].radius })) };
  }
  const middle = (m) => [0, 1, 2].map((i) => (m.feet[0].at[i] + m.feet[1].at[i]) / 2);

  return {
    begin() {
      from = puppet.shape();
      foot0 = add(from.at, middle(measure(from.pose, from.facing)));
      phase = GAIT.start; hips = before = null;
    },
    // u goes from 0, however it was hanging, to 1, standing.
    stand(u, look, dt) {
      const down = smooth(u / 0.5), up = smooth((u - 0.42) / 0.58);
      const pose = blend(blend(from.pose, CROUCH, down), STAND, up);
      pose.neck = add(pose.neck, [-4 * look, 30 * look, 0]);
      pose.head = add(pose.head, [-3 * look, 42 * look, 0]);
      const facing = turned(from.facing, UPRIGHT, smooth(u / 0.6)), m = measure(pose, facing), mid = middle(m);
      const x = mix(foot0[0], spot[0], down) - mid[0], z = mix(foot0[2], spot[2], down) - mid[2];
      const y = Math.max(-m.low, mix(from.at[1], -m.low, smooth(u / 0.35)));
      hips = [x, y, z];
      puppet.place({ pose, at: hips, facing }, dt);
    },
    // The point of the foot on the floor stays put, and that carries the body.
    // It rolls from heel to toe.
    walk(t, dt) {
      const ease = smooth(t / 0.8);
      phase += dt / GAIT.period * mix(0.45, 1, ease);
      const l = legAt(phase), r = legAt(phase + 0.5), wave = Math.cos(2 * Math.PI * phase), later = Math.cos(2 * Math.PI * (phase - 0.05));
      const pose = { ...STAND,
        // `wave` is 1 when the left heel lands. Shoulders turn against the hips.
        abdomen: [3, 5 * wave, 0], chest: [1, 6 * wave, 0], neck: [0, -3 * wave, 0], head: [-3, -3 * wave, 0],
        'thigh.L': [l.hip, 0, CLOSE[0]], 'thigh.R': [r.hip, 0, -CLOSE[0]],
        'shin.L': [-l.knee, 0, CLOSE[1]], 'shin.R': [-r.knee, 0, -CLOSE[1]], 'foot.L': [l.ankle, 0, 0], 'foot.R': [r.ankle, 0, 0],
        'upperarm.L': arm('L', -3 - 17 * later), 'upperarm.R': arm('R', -3 + 17 * later),
        'forearm.L': [-20 - 9 * later, 0, 0], 'forearm.R': [-20 + 9 * later, 0, 0] };
      const shape = blend(STAND, pose, ease);
      const list = 2.5 * Math.sin(2 * Math.PI * (phase - 0.03)) * ease, yaw = -4 * wave * ease;
      const facing = qmul(UPRIGHT, qmul(spin([0, 1, 0], rad(yaw)), spin([0, 0, 1], rad(list))));
      const { rot, joint } = layOut(parts, frames, shape, [0, 0, 0], facing);
      const now = soles.map((s) => add(joint[s.part], turn(rot[s.part], s.at)));
      const low = now.reduce((a, p, k) => (p[1] < now[a][1] ? k : a), 0);
      if (before) hips[0] -= now[low][0] - before[low][0];
      else side = hips[2];
      // A soft landing: height follows with a very short delay.
      hips[1] = before ? hips[1] + (-now[low][1] - hips[1]) * (1 - Math.exp(-26 * dt)) : hips[1];
      hips[2] = side + 0.09 * Math.sin(2 * Math.PI * phase) * ease;          // weight over the standing foot
      before = now;
      puppet.place({ pose: shape, at: [...hips], facing }, dt);
      return { low, soles: now.map((p) => add(p, hips)) };
    },
  };
}
