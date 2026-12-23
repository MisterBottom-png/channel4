// What is shown on screen. The piece moves in fixed steps, but screens refresh
// at their own pace. Showing whole steps only would make everything stutter, so
// each picture is a blend of the last two steps.
import { SOUND } from './settings.js';
import { add, sub, turn, qunit, length } from './math.js';

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const mixTurn = (a, b, t) => {
  const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
  return qunit(a.map((v, i) => v + (b[i] * s - v) * t));
};
const JUMP = 1.2;       // moved further than this in one step: a new start, do not blend

export function makeShown(play) {
  const { hand, puppet, ropes } = play;
  let before = null, now = null;
  const look = () => ({
    wrist: [...hand.pos[0]], local: hand.local.map((q) => [...q]), post: { ...hand.post },
    bodies: puppet.bodies.map((b) => ({ x: [...b.x], q: [...b.q] })),
    anchors: play.state.anchors.map((a) => [...a]), pulls: [...play.state.pulls], shine: play.puppet.lines.map((l, k) => Math.max(l.tension / (l.tension + SOUND.tight * 3), 1.5 * (play.lit[play.strings[k]?.hand.finger] ?? 0), play.front ? 0.35 : 0)),
    straight: play.dancing ? 0.15 : 1,
    grips: new Map(play.grips.map((g) => [g.k, { point: [...g.point], hold: g.hold }])),
    ropes: ropes.list().map((r) => ({ ...r, points: r.points.map((p) => [...p]) })),
  });
  return {
    // Call after every step.
    take() {
      before = now;
      now = look();
      if (!before || length(sub(now.bodies[0].x, before.bodies[0].x)) > JUMP) before = now;
    },
    // `t` from 0 (the step before) to 1 (the latest step).
    at(t) {
      const a = before, b = now;
      const bodies = b.bodies.map((q, k) => ({ x: mix(a.bodies[k].x, q.x, t), q: mixTurn(a.bodies[k].q, q.q, t) }));
      const post = {};
      for (const k in b.post) post[k] = a.post[k] + (b.post[k] - a.post[k]) * t;
      const old = new Map(a.ropes.map((r) => [r.slot, r]));
      const lines = puppet.lines.flatMap((l, k) => {
        if (l.cut) return [];
        const from = mix(a.anchors[k], b.anchors[k], t), body = bodies[l.part], to = add(body.x, turn(body.q, l.at));
        const g = b.grips.get(k), h = a.grips.get(k) ?? g;
        return [{ slot: k, from, to, shine: a.shine[k] + (b.shine[k] - a.shine[k]) * t, slack: b.straight * (l.length - (a.pulls[k] + (b.pulls[k] - a.pulls[k]) * t) - length(sub(from, to))),
          ...(g && { through: mix(h.point, g.point, t), hold: h.hold + (g.hold - h.hold) * t }) }];
      });
      return { bodies, post, wrist: mix(a.wrist, b.wrist, t), local: b.local.map((q, k) => mixTurn(a.local[k], q, t)),
        lines: lines.concat(b.ropes.map((r) => ({ ...r, points: old.has(r.slot) ? r.points.map((p, i) => mix(old.get(r.slot).points[i], p, t)) : r.points }))) };
    },
  };
}
