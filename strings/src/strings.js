// Which point of the figure hangs from which point of the hand, and how long
// each string is. Worked out once, from the resting shapes of both.
import { HANGING, HANGING_AT, STRINGS, HOLDERS } from './settings.js';
import { add, sub, turn, length, dot, unit } from './math.js';
import { jointFrames, layOut } from './puppet.js';

export const LYING = [-0.5, -0.5, -0.5, 0.5];      // on its back, head to the right
export const START = { pose: HANGING, at: HANGING_AT, facing: LYING };

export function tieStrings(rig, hand) {
  const parts = rig.figure.parts;
  const { rot, joint } = layOut(parts, jointFrames(parts), HANGING, HANGING_AT, LYING);
  const world = (t) => add(joint[t.part], turn(rot[t.part], sub(t.at, parts[t.part].joint)));
  const above = rig.hand.ties.map((t) => ({ ...t, ...hand.fingerOf(t), p: hand.skin(t), used: false }));
  const out = [];
  parts.forEach((part, k) => {
    const count = STRINGS[part.name.split('.')[0]] ?? 0;
    const own = rig.figure.ties.filter((t) => t.part === k);
    const held = HOLDERS[part.name], hooks = held ? above.filter((a) => held.includes(a.finger)) : above;
    const along = unit(sub(part.end, part.joint)), span = length(sub(part.end, part.joint));
    for (let i = 0; i < count; i++) {
      // Spread along the part and, on wide parts, side to side.
      const share = (i + 0.5) / count, side = count > 2 ? (i % 2 ? 1 : -1) * part.size[0] * 0.2 : 0;
      const want = add(add(part.joint, along.map((x) => x * span * share)), [side, 0, 0]);
      const off = (t) => { const d = sub(t.at, want); return d[0] ** 2 + d[1] ** 2 + (dot(d, d) - d[0] ** 2 - d[1] ** 2) * 0.05; };
      const tie = own.reduce((a, b) => (off(b) < off(a) ? b : a));
      const p = world(tie);
      const far = (a) => (a.used ? 100 : 0) + (a.p[0] - p[0]) ** 2 + (a.p[2] - p[2]) ** 2;
      const top = hooks.reduce((a, b) => (far(b) < far(a) ? b : a));
      for (const a of above) if (length(sub(a.p, top.p)) < 0.11) a.used = true;
      out.push({ part: k, at: tie.at, length: length(sub(top.p, p)),
        hand: { at: top.at, joints: top.joints, weights: top.weights, finger: top.finger, reach: top.reach } });
    }
  });
  return out;
}
