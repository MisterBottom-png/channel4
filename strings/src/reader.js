// 21 points on a hand -> how far each finger is bent, how high it is held at its
// knuckle, and which way the hand points and faces, from the front as well as from the side.
//
// Three very small trained nets that judge together. The points alone are hard to judge by rules: from
// the side fingers hide each other, and a finger that points at the camera looks
// short like a bent one. It learned from many thousand pictures of our own 3D
// hand, where the right answers are known (see tools/reader/).
import { DATA } from './reader-data.js';

const length = (x, y, z = 0) => Math.hypot(x, y, z), PALM = [5, 9, 13, 17];
const unit = (v) => { const l = length(...v) || 1; return v.map((c) => c / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// What the net looks at: the same points in four ways. Must stay the same as
// `features` in tools/reader/fit.py.
export function features(p, w) {
  const scale = PALM.reduce((s, k) => s + length(...w[k]), 0) / 4 || 1;
  w = w.map((v) => v.map((c) => c / scale));
  const size = Math.max(...PALM.map((k) => length(p[k][0], p[k][1])), 1.3 * length(p[5][0] - p[17][0], p[5][1] - p[17][1])) || 1;
  // Turned upright in the picture, by `angle`.
  const m = [0, 1, 2].map((c) => PALM.reduce((s, k) => s + w[k][c], 0) / 4), angle = length(m[0], m[1]) > 0.15 ? Math.atan2(m[0], -m[1]) : 0;
  const cos = Math.cos(angle), sin = Math.sin(angle), upright = ([x, y, z]) => [x * cos + y * sin, y * cos - x * sin, z];
  const wu = w.map(upright), pu = p.map((v) => upright(v).map((c) => c / size));
  // As seen from the palm itself.
  const y = unit(m), side = w[5].map((c, i) => c - w[17][i]), off = dot(side, y), x = unit(side.map((c, i) => c - off * y[i]));
  const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  const out = [];
  for (let k = 1; k < 21; k++) out.push(...wu[k]);
  for (let k = 1; k < 21; k++) out.push(...pu[k]);
  for (let k = 1; k < 21; k++) out.push(dot(w[k], x), dot(w[k], y), dot(w[k], z));
  for (let f = 0; f < 5; f++) {
    const ids = [0, 1, 2, 3, 4].map((i) => (i ? 4 * f + i : 0));
    for (const q of [w, pu]) {
      const parts = [0, 1, 2, 3].map((i) => unit(q[ids[i + 1]].map((c, j) => c - q[ids[i]][j])));
      for (let i = 0; i < 3; i++) out.push(dot(parts[i], parts[i + 1]));
    }
  }
  return { list: out, angle };
}

function open(text) {
  const bytes = atob(text), out = new Float32Array(bytes.length / 2);
  for (let i = 0; i < out.length; i++) { const v = bytes.charCodeAt(2 * i) | bytes.charCodeAt(2 * i + 1) << 8; out[i] = (v > 32767 ? v - 65536 : v) / 32767; }
  return out;
}
let nets = null;
const load = () => (nets ??= DATA.nets.map((layers) => layers.map((l) => ({ from: l.from, to: l.to, w: open(l.w).map((v) => v * l.scale), b: l.b }))));

function run(list) {
  const start = list.map((v, i) => Math.max(-6, Math.min(6, (v - DATA.mean[i]) / DATA.spread[i]))), sum = Array(16).fill(0), all = load();
  for (const layers of all) {
    let x = start;
    layers.forEach(({ from, to, w, b }, n) => {
      const y = [...b];
      for (let i = 0; i < from; i++) { const v = x[i]; for (let j = 0, k = i * to; j < to; j++, k++) y[j] += v * w[k]; }
      x = n < layers.length - 1 ? y.map((v) => (v > 0 ? v : 0.05 * v)) : y;
    });
    x.forEach((v, i) => { sum[i] += v / all.length; });
  }
  return sum;
}

// How high the fingers are. The trained nets see a thumb go up, but for the other
// fingers the picture says more: the angle between a finger and the palm, and
// how far its tip has moved to where the back of the hand looks.
function heights(points, width, height, back, knuckles) {
  const p = points.map((q) => [q.x * width, q.y * height, q.z * width]), from = (a, b) => p[b].map((c, i) => c - p[a][i]);
  const a = from(0, 5), b = from(0, 17), out = [back[0], back[1], -back[2]];
  let flat = unit([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]);
  if (dot(flat, out) < 0) flat = flat.map((c) => -c);
  const size = Math.max(...PALM.map((k) => length(...from(0, k).slice(0, 2))), 1.3 * length(...from(5, 17).slice(0, 2))) || 1, deg = 180 / Math.PI;
  return knuckles.map((k, f) => {
    const m = 1 + 4 * f, tip = from(m, m + 3), moved = deg * (tip[0] * out[0] + tip[1] * out[1]) / size;
    const over = (j) => deg * Math.asin(Math.max(-1, Math.min(1, dot(unit(from(m, m + j)), flat))));
    return f ? 0.7 * over(1) + 0.3 * over(3) + 0.3 * moved - 0.2 * k : 0.6 * moved - 1.3 * k;
  });
}

// `hand`: points (shares of the picture), world (the tracker's 3D guess), width
// and height. Gives bends (0 straight, 1 closed), heights (how far each finger is
// up at its knuckle, toward the back of the hand, in degrees that only count
// against each other: a held hand has its own zero), and two directions in the picture: `up`, along the hand, and `back`, out of the back of the hand
// (x to the right, y down, z toward the viewer).
export function readHand({ points, world, width, height }) {
  const sum = Array(16).fill(0);
  // Read together with its mirror image, so left and right hands are the same.
  for (const side of [1, -1]) {
    const p = points.map((q) => [(q.x - points[0].x) * width * side, (q.y - points[0].y) * height, (q.z - points[0].z) * width]);
    const w = world.map((q) => [(q.x - world[0].x) * side, q.y - world[0].y, q.z - world[0].z]);
    const { list, angle } = features(p, w), out = run(list), cos = Math.cos(angle), sin = Math.sin(angle);
    for (let i = 0; i < 5; i++) { sum[i] += out[i] / 2; sum[11 + i] += out[11 + i] / 2; }
    for (const at of [5, 8]) {
      sum[at] += (out[at] * cos - out[at + 1] * sin) * side;
      sum[at + 1] += out[at] * sin + out[at + 1] * cos;
      sum[at + 2] += out[at + 2];
    }
  }
  const bends = sum.slice(0, 5), up = unit(sum.slice(5, 8)), back = unit(sum.slice(8, 11));
  return { bends, heights: heights(points, width, height, back, sum.slice(11).map((v) => v * 90)), up, back };
}
