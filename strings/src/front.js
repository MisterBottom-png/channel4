// Puppet mode: the figure faces the viewer and hangs from few strings, each
// finger over the limb it moves. No story and no ending.
import { FRONT, DANCE } from './settings.js';
import { add, sub, length, turn } from './math.js';
import { jointFrames, layOut } from './puppet.js';
import { UPRIGHT } from './moves.js';

const near = (list, at, to) => list.reduce((a, b) => (length(sub(at(b), to)) < length(sub(at(a), to)) ? b : a));

// How he stands at rest: straight, soft in the knees, his arms down.
const STANDING = { upperarm: [-4, 0, 0], 'upperarm.L': [-4, 0, 30], 'upperarm.R': [-4, 0, -30], forearm: [-24, 0, 0], thigh: [6, 0, 0], shin: [-10, 0, 0], foot: [4, 0, 0] };
export function standing(rig) {
  const parts = rig.figure.parts, foot = parts.find((p) => p.name === 'foot.L');
  return { pose: STANDING, at: [DANCE.spot[0], parts[0].joint[1] - (foot.centre[1] - foot.size[1] / 2) + FRONT.off, DANCE.spot[1]], facing: UPRIGHT };
}

// Same shape as `tieStrings` answers. What hangs from where is in FRONT.ties.
export function tieFront(rig, hand) {
  const { parts } = rig.figure, tips = hand.tips(), used = new Set(), start = standing(rig);
  const { rot, joint } = layOut(parts, jointFrames(parts), start.pose, start.at, start.facing);
  const hooks = rig.hand.ties.map((t) => ({ ...t, ...hand.fingerOf(t), p: hand.skin(t) }));
  return FRONT.ties.map(({ finger, part: name, at, loose, takes, raises, palm }) => {
    const part = parts.findIndex((p) => p.name === name);
    const goal = palm ? [start.at[0] - palm[0], tips[2][1] + 1, start.at[2] + palm[1]] : add(tips[finger], [0.12, -0.1, 0]);
    const top = near(hooks.filter((h) => !used.has(h) && (palm ? h.finger < 0 || h.reach < 0.9 : h.finger === finger)), (h) => h.p, goal);
    used.add(top);
    const low = add(joint[part], turn(rot[part], sub(at, parts[part].joint)));
    return { part, at, length: length(sub(top.p, low)) + loose, hand: { at: top.at, joints: top.joints, weights: top.weights, finger, reach: top.reach, takes, raises } };
  });
}

// Which hand is up. The picture is flipped so that the big hand's thumb is on
// the same side as the visitor's, as in a mirror. A change happens in the dark.
export function makeSide() {
  const s = { flip: true, dim: 1, other: 0, seen: false };
  return {
    state: s,
    get sign() { return s.flip ? -1 : 1; },
    step(dt, points) {
      let want = null;
      if (points) {
        const wide = points[5].x - points[17].x, long = Math.hypot(points[9].x - points[0].x, points[9].y - points[0].y);
        if (Math.abs(wide) > long * 0.4) want = wide > 0;         // from the side it cannot be told
      }
      if (want !== null) s.other = want === s.flip ? 0 : s.other + dt;
      const change = s.other > (s.seen ? FRONT.sure[1] : FRONT.sure[0]);
      if (want === s.flip) s.seen = true;
      s.dim = Math.max(0, Math.min(1, s.dim + (change ? -dt : dt) / 0.35));
      if (change && s.dim === 0) { s.flip = !s.flip; s.other = 0; s.seen = true; return true; }
      return false;
    },
  };
}
