// Strings after they are cut: the upper piece swings from the hand, the lower
// piece drops to the floor and thins out.
const BITS = 10, GRAVITY = 13, FADE = [1.6, 1.4];

export function makeRopes(count) {
  let pieces = [];
  const line = (a, b) => Array.from({ length: BITS + 1 }, (_, i) => a.map((v, j) => v + (b[j] - v) * i / BITS));
  const piece = (k, slot, points, kick, held) => ({ k, slot, held, age: 0, size: Math.max(0.02,
    Math.hypot(...points[0].map((v, j) => points[1][j] - v))), points, before: points.map((p, i) => p.map((v, j) => v - kick[j] * (i / BITS) / 60)) });
  return {
    count,
    // Cut string `k`, running from hand to figure, at `share` of the way down.
    cut(k, from, to, share, snap) {
      const at = from.map((v, j) => v + (to[j] - v) * share);
      const kick = (n) => [Math.sin(k * 7.3 + n) * snap, snap * (n ? -0.4 : 1.6), Math.cos(k * 4.1 + n) * snap];
      if (share > 0.05) pieces.push(piece(k, k, line(from, at), kick(0), true));
      if (share < 0.95) pieces.push(piece(k, k + count, line(at, to), kick(1), false));
    },
    // One that was torn long ago: a short end hanging from the hand.
    tear(k, from, share) { pieces.push(piece(k, k, line(from, [from[0], from[1] - share, from[2]]), [0, 0, 0], true)); },
    step(anchors, dt) {
      for (const p of pieces) {
        p.age += dt;
        p.points.forEach((x, i) => {
          const v = x.map((c, j) => (c - p.before[i][j]) * 0.985);
          p.before[i] = [...x];
          x[0] += v[0]; x[1] += v[1] - GRAVITY * dt * dt; x[2] += v[2];
        });
        for (let n = 0; n < 8; n++) {
          if (p.held) p.points[0] = [...anchors[p.k]];
          for (let i = 0; i < BITS; i++) {
            const a = p.points[i], b = p.points[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1e-9;
            const s = (d - p.size) / d / 2;
            for (let j = 0; j < 3; j++) { const m = (b[j] - a[j]) * s; a[j] += m; b[j] -= m; }
          }
          for (const x of p.points) if (x[1] < 0.02) x[1] = 0.02;
        }
        if (p.held) p.points[0] = [...anchors[p.k]];
      }
      pieces = pieces.filter((p) => p.held || p.age < FADE[0] + FADE[1]);
    },
    // Everything to draw: { slot, points, thin }.
    list: () => pieces.map((p) => ({ slot: p.slot, points: p.points, thin: p.held ? 1 : Math.min(1, Math.max(0, 1 - (p.age - FADE[0]) / FADE[1])) })),
    clear() { pieces = []; },
  };
}
