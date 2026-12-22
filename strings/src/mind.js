// What the figure notices and how it takes it: where it looks, and fear.
import { HANGING, MIND } from './settings.js';
import { clamp, add, sub, scale, cross, dot, length, unit, turn, qinv } from './math.js';
import { jointFrames } from './puppet.js';
import { armPoses, follow, smooth } from './moves.js';

const mix = (a, b, t) => a + (b - a) * t, DEG = 180 / Math.PI;

export function makeMind(puppet) {
  const partOf = (name) => puppet.parts.findIndex((p) => p.name === name), frames = jointFrames(puppet.parts), arm = armPoses(puppet.parts);
  const chest = partOf('chest'), neck = partOf('neck'), head = partOf('head');
  // Curled up small, arms over its face.
  const CURL = { abdomen: [26, 0, 0], chest: [22, 0, 0], neck: [22, 0, 0], head: [20, 0, 0],
    'upperarm.L': arm('L', 88, 52), 'upperarm.R': arm('R', 88, 52), 'forearm.L': [92, 0, 0], 'forearm.R': [92, 0, 0], 'hand.L': [26, 0, 0], 'hand.R': [26, 0, 0],
    'thigh.L': [84, 0, 0], 'thigh.R': [84, 0, 0], 'shin.L': [-112, 0, 0], 'shin.R': [-112, 0, 0] };
  const rested = () => ({ neck: [0, 0, 0].map(() => ({ x: 0, v: 0 })), head: [0, 0, 0].map(() => ({ x: 0, v: 0 })) });
  let shown = rested(), turnedTo = 0, fear = 0, rush = 0, held = 0;

  // The neck and head angles that point its face at a place, as far as they go.
  function toward(point) {
    const d = unit(turn(qinv(puppet.bodies[chest].q), sub(point, puppet.jointAt(head)))), axis = cross([0, 0, 1], d), size = length(axis);
    const angle = Math.atan2(size, d[2]) * DEG, v = size > 1e-6 ? scale(axis, angle / size) : [0, 0, 0];
    const most = Math.max(Math.abs(v[1]) / 80, v[0] < 0 ? -v[0] / 64 : v[0] / 42, 1), to = [v[0] / most, v[1] / most, 0];
    return { neck: frames[neck].map((f) => dot(f, to) * 0.42), head: frames[head].map((f) => dot(f, to) * 0.58) };
  }

  return {
    toward,
    get fear() { return fear; },
    // Which way its face points now.
    face: () => turn(puppet.bodies[head].q, [0, 0, 1]),
    reset() { shown = rested(); turnedTo = fear = rush = held = 0; },
    // Fast movement, or the big hand coming down on it, frightens it: a little
    // at first, a lot when it has been hurt before.
    startle(dt, { speed, low, trust }) {
      const nerve = trust < 0 ? mix(MIND.nerve, 1, Math.min(1, -trust * 1.6)) : MIND.nerve * (1 - trust);
      const fast = clamp((speed - MIND.fast[0]) / (MIND.fast[1] - MIND.fast[0]), 0, 1), close = trust < 0 ? clamp((low - 0.35) / 0.35, 0, 1) * 0.7 : 0;
      const goal = nerve * Math.max(fast, close);
      if (goal > held) held = goal; else held = Math.max(goal, held - dt / MIND.calmsIn);
      // Eased at both ends: it draws in, it does not jump.
      rush += ((held - fear) * (held > fear ? 5 : 1.6) - rush) * (1 - Math.exp(-9 * dt));
      fear = clamp(fear + rush * dt, 0, 1);
      return fear;
    },
    // Adds head and fear to a pose. `look` is { at, quick, how }: how firmly, 0 to 1.
    express(muscles, look, dt) {
      const pose = { ...muscles.pose };
      turnedTo += ((look?.how ?? 0) - turnedTo) * (1 - Math.exp(-1.8 * dt));
      if (look) {
        const want = toward(look.at);
        for (const part of ['neck', 'head']) want[part].forEach((x, i) => follow(shown[part][i], x, look.quick ?? 3.5, dt));
      }
      if (turnedTo > 0.02) for (const part of ['neck', 'head']) pose[part] = shown[part].map((s, i) => mix(HANGING[part][i], s.x, turnedTo));
      if (fear > 0.02) for (const name in CURL) {
        const now = pose[name] ?? HANGING[name] ?? HANGING[name.split('.')[0]];
        pose[name] = CURL[name].map((x, i) => mix(now[i], x, smooth(fear) * 0.72));
      }
      return { ...muscles, pose, strength: Math.max(muscles.strength, turnedTo * 0.6, fear > 0.02 ? 0.35 + 0.5 * fear : 0) };
    },
  };
}
