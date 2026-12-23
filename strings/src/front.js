// Puppet mode: the figure faces the viewer and hangs from few strings, each
// finger over the limb it moves. No story and no ending.
import { FRONT } from './settings.js';
import { sub, length } from './math.js';

const near = (list, at, to) => list.reduce((a, b) => (length(sub(at(b), to)) < length(sub(at(a), to)) ? b : a));

// Same shape as `tieStrings` answers. Which finger holds what is in FRONT.ties.
export function tieFront(rig, hand) {
  const { parts, ties } = rig.figure, tips = hand.tips(), used = new Set();
  const hooks = rig.hand.ties.map((t) => ({ ...t, ...hand.fingerOf(t), p: hand.skin(t) }));
  return FRONT.ties.map(([finger, name, at, back = 0]) => {
    const part = parts.findIndex((p) => p.name === name), tie = near(ties.filter((t) => t.part === part), (t) => t.at, at);
    // From the fingertip, or for a finger's second and third string a bit further back.
    const free = hooks.filter((h) => h.finger === finger && !used.has(h));
    const goal = finger < 0 ? [tips[2][0] + 1.6, tips[2][1], at[0] * 1.2] : [tips[finger][0] + 0.12 + back, tips[finger][1] - 0.1, tips[finger][2]];
    const top = near(free, (h) => h.p, goal);
    used.add(top);
    return { part, at: tie.at, length: 1, hand: { at: top.at, joints: top.joints, weights: top.weights, finger, reach: top.reach } };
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
