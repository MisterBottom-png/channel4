// What lives in the rounds after the first one. Each world has things by day (in the canyon) and by night (behind the ring).
//   1 frozen: icicles, snowy firs, ice spires, crystal flowers, snowflakes
//   2 under the sea: kelp, coral, shoals of fish, reefs, anemones
//   3 fire: lava fountains, basalt columns, flames, lanterns, and a dragon
//   4 light: rings that ring when you fly through them, and cubes of light
import * as THREE from 'three';
import { TONE } from './looks.js';

const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

/* ---------- shapes ---------- */
class Shape {                                            // collects triangles; k: up to four spare numbers for each corner
  constructor() { this.p = []; this.k = []; this.i = []; }
  get n() { return this.p.length / 3; }
  v(x, y, z, a = 0, b = 0, c = 0, d = 0) { this.p.push(x, y, z); this.k.push(a, b, c, d); return this.n - 1; }
  grid(nu, nv, f, flip) { const o = this.n; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) this.v(...f(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; flip ? this.i.push(a, c, b, b, c, d) : this.i.push(a, b, c, b, d, c); } return this; }
  done(flat) { let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(this.k, 4)); g.setIndex(this.i); if (flat) g = g.toNonIndexed(); g.computeVertexNormals(); return g; }
}
const TAU = Math.PI * 2;
function prism(sides, point, rough = 0) {                // a crystal (point > 0) or a column (point = 0), 1 tall, about 1 wide
  const S = new Shape(), R = i => .5 * (1 + rough * (rnd(i % sides + 3) - .5)), at = (i, y, k) => [Math.cos(i / sides * TAU) * R(i) * k, y, Math.sin(i / sides * TAU) * R(i) * k];
  for (let i = 0; i < sides; i++) { const top = 1 - point * (.75 + .5 * rnd(i % sides + 9)), t2 = 1 - point * (.75 + .5 * rnd((i + 1) % sides + 9)), a = S.v(...at(i, -.3, .82)), b = S.v(...at(i + 1, -.3, .82)), c = S.v(...at(i, top, 1)), d = S.v(...at(i + 1, t2, 1)), e = S.v(.08 * (point > 0), 1, .05 * (point > 0), 1); S.i.push(a, c, b, b, c, d, c, e, d); }
  return S.done(true);
}
function drips(seed) {                                   // icicles that share one root, 1 long and about 1 wide. First spare number: how far down
  const S = new Shape(); for (let k = 0; k < 9; k++) { const a = k * 2.4 + seed, d = k ? .13 + .36 * rnd(k + seed * 20) : 0, x = Math.cos(a) * d * 1.25, z = Math.sin(a) * d * .55, L = k ? .16 + .72 * rnd(k * 3 + seed * 31) ** 1.6 : 1, r0 = .055 + .075 * Math.sqrt(L);
    S.grid(7, 9, (u, v) => { const h = u * TAU, t = v ** .8, r = v > .999 ? 0 : r0 * (1 - t) ** .62 * (1 + .16 * Math.sin(t * L * 34 + k) + .10 * rnd(Math.round(v * 9) + k * 11)) * (1 + .35 * Math.exp(-t * L * 22)); return [x + Math.cos(h) * r + .05 * Math.sin(t * 3 + k) * t * L, .10 - t * (L + .10), z + Math.sin(h) * r, t, L, k / 9]; }); } return S.done(); }
const tiers = (F, f, low, high) => { const T = [F.y[0] + .3]; for (let i = 0; T[T.length - 1] > .4; i++) T.push(T[T.length - 1] - (low + (high - low) * rnd(f * 9 + i + 2))); T[T.length - 1] = -2.9; return T; };       // where a fall lands on a ledge and drops again
const slope = F => y => { const n = F.y.length; let i = 0; while (i < n - 2 && F.y[i + 1] > y) i++; const t = (F.y[i] - y) / (F.y[i] - F.y[i + 1]); return F.s[i] + (F.s[i + 1] - F.s[i]) * Math.min(1, Math.max(0, t)); };
export function cascade(falls) {                         // running water (or lava): it leaps off each ledge in an arc and lands on the next. Spare numbers: across (-1 to 1), how far down this drop, its height, a number of its own
  const S = new Shape(), mist = []; falls.forEach((F, f) => { const T = tiers(F, f, 4, 8.5), base = slope(F); for (let k = 0; k < T.length - 1; k++) { const rim = (j, x) => j && j < T.length - 1 ? .55 * Math.sin(x * 1.9 + j * 2 + f) + .40 * Math.sin(x * 4.3 + j) : 0, top = T[k], bot = T[k + 1], H = top - bot, id = f * 7 + k, wd = F.w * (.95 + .5 * rnd(id + 40)) * (1 + .12 * k), dx = (rnd(id + 60) - .5) * F.w * .8, d0 = k ? (rnd(id + 59) - .5) * F.w * .8 : 0, sT = base(top) - .05, sB = base(bot) - .55;
      for (let h = 0; h < 2; h++) S.grid(16, 34, (u, v) => { const q = v ** 1.5 * 1.03, a = u * 2 - 1, X = d0 + (dx - d0) * sm(0, .5, q) * .7 + a * wd * (1.05 - .16 * Math.sin(q * 3) + .30 * q * q + h * .22) * (k ? 1 : .35 + .65 * sm(0, .35, q)), y = top + .06 - q * H + rim(k, X) * (1 - q) + rim(k + 1, X) * q, s = Math.min(base(Math.max(y, bot)) - .16, sT + (sB - sT) * Math.min(1, Math.sqrt(q) * 1.08)); return [F.x + X, y, -s + h * .28 - .30 * a * a, a, q, H, id + .2 + h * .5]; });
      const n = k === T.length - 2 ? 9 : 4; for (let j = 0; j < n; j++) mist.push(F.x + dx * .7 + (rnd(id * 5 + j) - .5) * wd * 2.2, bot + .15, -sB + .5, (j + rnd(id + j)) / n * .999 + (n === 4 ? 1 : 0)); } }); return { g: S.done(), mist }; }
function icefall(falls) {                                // waterfalls that froze: tiers of ice, each a curtain of columns that ends in icicles. Spare numbers: how deep in a fold, how far down the tier, across, down
  const S = new Shape(), NU = 104, NV = 200, wave = (x, s) => { let a = 0; for (let k = 0; k < 3; k++) a += Math.sin(x * (1.7 + k * 1.3) + s * (2.1 + k) + 1.3 * Math.sin(x * (.6 + k * .4) + s)) / (k + 1); return a / 1.83; };
  falls.forEach((F, f) => { const H = F.y[0], T = tiers(F, f, 5, 10), base = slope(F), wide = y => (F.w * (1.25 + .018 * (H - y)) + .30 * wave(y * .55, f) * F.w) * (.22 + .78 * sm(H + .3, H - 3.5, y)) + 1.2 * sm(2.5, -2.6, y);
    S.grid(NU, NV, (u, v) => { const y0 = H + .3 - v * (H + 3.2), a = u * 2 - 1, x = a * wide(y0) * (1 + .10 * wave(y0 * 1.7, a > 0 ? f + 3 : f + 8)) + .5 * Math.sin(y0 * .33 + f * 2), y = y0 + 1.5 * wave(x * .55, f + 11) * (1 - sm(3, -1.5, y0)) * (1 - sm(H - 2, H, y0)); let k = 0; while (k < T.length - 2 && y < T[k + 1]) k++;           // the ledges run unevenly across
      const top = T[k], bot = T[k + 1], id = f * 7 + k, q = Math.min(1, Math.max(0, (top - y) / (top - bot))), sN = base(y0), sB = base(Math.max(bot, y0 - 4));
      const pipe = Math.abs(Math.sin(x * 2.3 + 1.5 * wave(x, id) + .10 * Math.sin(y0 * .5 + x))) ** .55, fine = Math.abs(Math.sin(x * 7.1 + 2.4 * wave(x * 2, id + 3))) ** .6, end = .62 + .42 * Math.abs(wave(x * 1.7, id + 5)) + .12 * fine, last = k === T.length - 2;
      const face = sN + (sB - sN) * sm(0, .45, q) * .55, edge = Math.sqrt(Math.max(0, 1 - Math.abs(a) ** 3)), thick = (.20 + .46 * pipe + .24 * fine + .26 * wave(x * .8, y0 * .45) + .07 * wave(x * 2.2, y0 * 1.3)) * (.7 + .3 * F.w), hang = last ? 1 : 1 - .75 * sm(end - .10, end + .04, q);
      return [F.x + x, y0, -(face * hang + (sN - .1) * (1 - hang)) + (thick * edge - .60 * (1 - edge)) * (.35 + .65 * hang) + .12, 1 - (.65 * pipe + .35 * fine), q, x, v]; }, true); }); return S.done(); }
function lump(seed) {                                    // a broken piece of rock or ice, about 1 wide
  const g = new THREE.IcosahedronGeometry(.5, 1), P = g.attributes.position, S = new Shape(); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), r = .72 + .55 * rnd(Math.round(x * 90) * 7 + Math.round(y * 90) * 13 + Math.round(z * 90) * 31 + seed); S.i.push(S.v(x * r, y * r, z * r)); } return S.done(true); }
// a snowy fir: a picture of a scanned tree on a card that turns to you. Spare numbers: which corner
function card() { const S = new Shape(), a = S.v(-.31, -.045, 0, 0, 0), b = S.v(.31, -.045, 0, 1, 0), c = S.v(.31, .955, 0, 1, 1), d = S.v(-.31, .955, 0, 0, 1); S.i.push(a, b, c, a, c, d); return S.done(); }
function flower() { const S = new Shape(), g = prism(6, .35, .3), P = g.attributes.position, o = new THREE.Matrix4(), v = new THREE.Vector3(); [[0, 7, 1.02, .85], [1, 5, .55, 1.15], [2, 1, 0, 1.35]].forEach(([l, n, lean, h]) => { for (let i = 0; i < n; i++) { const a = (i + l * .5) / n * TAU, e = new THREE.Euler(0, a, -lean * (.85 + .3 * rnd(i + l * 9)), 'YXZ'); o.makeRotationFromEuler(e); for (let j = 0; j < P.count; j++) { v.fromBufferAttribute(P, j); const t = v.y; v.set(v.x * .22, v.y * h * (.8 + .4 * rnd(i + l * 5)), v.z * .22).applyMatrix4(o); S.i.push(S.v(v.x, v.y, v.z, t, l)); } } }); return S.done(true); }
// The dragon, laid out straight: x to the side, y up, z backwards. The nose is at z = -3.5, the tail ends at z = 36.
// First spare number, the part: 0 body, 1 skull, 2 wing skin, 3 eye, 4 horn, claw and tooth, 5 back spike, 6 leg and wing bone, 7 jaw, 8 fire in the throat.
// Last spare number: the z of the bone it hangs on, for parts that stay stiff when the back bends (wings and legs).
const BODY_R = [[0, .60], [2.5, .50], [5, .54], [7.5, .78], [9.4, 1.18], [11.2, 1.30], [13.8, .98], [16.4, .70], [18.4, .84], [20.5, .60], [24, .42], [29, .26], [33.5, .16], [36, .05]];
const WING = 10.4, HIP = 18.2;
function dragonShape() {
  const S = new Shape(), R = z => { let i = 0; while (i < BODY_R.length - 2 && z > BODY_R[i + 1][0]) i++; const [a, p] = BODY_R[i], [b, q] = BODY_R[i + 1]; return p + (q - p) * sm(a, b, z); };
  S.grid(20, 110, (u, v) => { const z = v * 36, a = u * TAU, r = R(z), c = Math.cos(a); return [Math.sin(a) * r * .90, -c * r * (c > 0 ? 1.12 : 1.02), z, 0, z, u]; }, true);
  const tube = (P, part, hang = 0, n = 8, sides = 8) => { // a round limb through the points [x, y, z, thickness]
    const m = P.length - 1, V = P.map(p => new THREE.Vector3(...p)), c = new THREE.CatmullRomCurve3(V), t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), o = new THREE.Vector3();
    S.grid(sides, n * m, (u, v) => { const x = Math.min(v * m, m - 1e-4), i = x | 0, r = P[i][3] + (P[i + 1][3] - P[i][3]) * (x - i); c.getPoint(v, o); c.getTangent(v, t); a.set(.31, .87, .13).cross(t).normalize(); b.crossVectors(t, a); const h = u * TAU, p = Math.cos(h) * r, q = Math.sin(h) * r; return [o.x + a.x * p + b.x * q, o.y + a.y * p + b.y * q, o.z + a.z * p + b.z * q, part, v, u, hang]; });
  };
  for (let i = 0; i < 46; i++) {                          // spikes along the back, big on the neck and shoulders
    const z = .8 + i * .74, r = R(z), h = (.35 + .62 * Math.exp(-(((z - 7) / 6) ** 2))) * (1 - .55 * sm(18, 35, z)) * (i % 2 ? .72 : 1), y = r * .96, w = .07 + .06 * r, n = [S.v(0, y, z - .26, 5, z), S.v(w, y - .06, z + .1, 5, z), S.v(0, y, z + .42, 5, z), S.v(0, y + h, z + .42 + h * .85, 5, z, 1), S.v(-w, y - .06, z + .1, 5, z)];
    S.i.push(n[0], n[3], n[1], n[1], n[3], n[2], n[0], n[4], n[3], n[4], n[2], n[3]);
  }
  for (const f of [-1, 1]) { const n = [S.v(0, .02 * f, 33.4, 5, 33, .1), S.v(1.05, 0, 35.2, 5, 33, .5), S.v(0, 0, 38, 5, 33, 1), S.v(-1.05, 0, 35.2, 5, 33, .5)]; f > 0 ? S.i.push(n[0], n[2], n[1], n[0], n[3], n[2]) : S.i.push(n[0], n[1], n[2], n[0], n[2], n[3]); }  // the blade on the tail
  // the head
  const H = 1.22, loft = (K, part) => { const m = K.length - 1; S.grid(16, m * 4, (u, v) => { const x = Math.min(v * m, m - 1e-4), i = x | 0, f = sm(0, 1, x - i), a = K[i], b = K[i + 1], q = j => a[j] + (b[j] - a[j]) * f, t = u * TAU, c = -Math.cos(t), s = Math.sin(t), mid = (q(2) + q(3)) / 2, h = (q(2) - q(3)) / 2, sq = x => Math.sign(x) * Math.abs(x) ** .72; return [sq(s) * q(1) * H, (mid + sq(c) * h) * H, q(0) * H, part, q(0), u]; }); };
  loft([[.9, .46, .50, -.50], [.1, .84, .74, -.44], [-.5, .88, .80, -.32], [-1.0, .62, .64, -.26], [-1.7, .42, .35, -.24], [-2.5, .33, .23, -.24], [-3.1, .30, .26, -.25], [-3.4, .20, .16, -.24], [-3.52, .03, .0, -.12]], 1);
  loft([[.75, .44, -.15, -.50], [0, .62, -.28, -.70], [-.8, .50, -.34, -.66], [-1.8, .32, -.36, -.57], [-2.7, .24, -.36, -.54], [-3.15, .16, -.36, -.50], [-3.3, .03, -.40, -.44]], 7);
  const spike = (P, r, part = 4) => tube(P.map((p, i) => [p[0] * H, p[1] * H, p[2] * H, (r * (1 - i / (P.length - 1)) + .004) * H]), part, 0, 4, 6);
  for (const s of [-1, 1]) {
    spike([[s * .46, .60, -.3], [s * .74, .98, .7], [s * 1.04, 1.16, 2.1], [s * 1.20, 1.06, 3.5], [s * 1.08, 1.12, 4.8]], .23);            // horns
    spike([[s * .74, .34, 0], [s * 1.14, .46, .9], [s * 1.38, .38, 2.2]], .15); spike([[s * .70, -.05, .1], [s * 1.02, -.02, .75], [s * 1.10, -.10, 1.35]], .11); spike([[s * .50, -.62, -.2], [s * .68, -.92, .45], [s * .66, -1.0, 1.0]], .10, 7.5);
    tube([[s * .26, .34, -1.9, .04], [s * .52, .62, -1.25, .13], [s * .80, .80, -.55, .17], [s * .84, .78, .2, .06]].map(p => p.map(x => x * H)), 1, 0, 4, 6);                                  // brow
    spike([[s * .16, .20, -3.12], [s * .20, .36, -2.98], [s * .21, .42, -2.7]], .08, 1);
    for (let i = 0; i < 7; i++) { const z = -1.15 - i * .31, w = .50 - i * .036, h = i === 4 ? .34 : .17 + .07 * (i % 2); spike([[s * w, -.18, z], [s * (w + .02), -.2 - h * .5, z - .02], [s * (w - .02), -.2 - h, z + .03]], .055); spike([[s * (w - .08), -.42, z - .10], [s * (w - .07), -.42 + h * .4, z - .12], [s * (w - .08), -.42 + h * .85, z - .09]], .05, 7.5); }
    S.grid(8, 6, (u, v) => { const a = u * TAU, b = v * Math.PI; return [(s * .60 + Math.sin(b) * Math.cos(a) * .09) * H, (.42 + Math.cos(b) * .055 + Math.sin(a) * Math.sin(b) * .06) * H, (-1.02 + Math.sin(b) * Math.sin(a) * .20) * H, 3, 0, 0]; });
    // legs, drawn up under the body: thigh, shin, foot, claws
    const leg = (z, w, k, hang) => { const A = [[s * w * .8, -.20, z, .50 * k], [s * (w + .60), -1.15 * k, z + 1.1 * k, .38 * k], [s * (w + .66), -2.15 * k, z + .35 * k, .20 * k], [s * (w + .75), -2.75 * k, z + 1.5 * k, .20 * k], [s * (w + .75), -3.15 * k, z + 1.35 * k, .22 * k]]; tube(A, 6, hang, 5, 8); const f = A[4]; for (let i = -1; i < 3; i++) { const a = i === 2 ? Math.PI : i * .5, dx = Math.sin(a), dz = -Math.cos(a), P = [[f[0], f[1], f[2], .15 * k], [f[0] + dx * .55 * k, f[1] - .06 * k, f[2] + dz * .55 * k, .11 * k], [f[0] + dx * .95 * k, f[1] - .30 * k, f[2] + dz * .95 * k, .09 * k]]; tube(P, 6, hang, 3, 6); tube([P[2], [f[0] + dx * 1.22 * k, f[1] - .52 * k, f[2] + dz * 1.20 * k, .06 * k], [f[0] + dx * 1.24 * k, f[1] - .88 * k, f[2] + dz * 1.22 * k, .004]], 4, hang, 3, 6); } };
    leg(10.2, .72, .82, WING); leg(HIP, .50, 1.12, HIP);
    // wings: an arm, four long fingers, and skin between them
    const J = (x, y, z) => new THREE.Vector3(s * x, y, z), sh = J(.8, .75, WING), el = J(4.1, .9, 11.9), wr = J(6.6, 1.0, 5.6), root = J(.45, .5, 19.4), tips = [J(17.4, .7, 5.4), J(17.0, .45, 12.4), J(13.2, .4, 18.0), J(7.6, .45, 21.2)], v3 = p => [p.x, p.y, p.z];
    tube([[...v3(sh), .62], [...v3(el), .34], [...v3(wr), .27]], 6, WING, 8, 8);
    const ray = tips.map((t, i) => { const mid = wr.clone().lerp(t, .48).add(J(i < 2 ? .5 : .9, .28, i < 2 ? -1.5 : -.9 + i * .1).setY(.28)); return new THREE.QuadraticBezierCurve3(wr, mid, t); });
    for (const r of ray) tube([0, .33, .66, 1].map(t => [...v3(r.getPoint(t)), .19 * (1 - t) + .035]), 6, WING, 5, 6);
    tube([[...v3(wr), .16], [wr.x + s * .15, wr.y + .25, wr.z - .8, .11], [wr.x - s * .15, wr.y + .1, wr.z - 1.5, .005]], 4, WING, 4, 6);
    const skin = (f, n) => S.grid(n, 14, (u, v) => { const p = f(u, v); return [p.x, p.y - .55 * Math.sin(Math.PI * u) * v, p.z, 2, u, v, WING]; }), a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i < 3; i++) skin((u, v) => { const k = v * (1 - .20 * Math.sin(Math.PI * u) ** .8); ray[i].getPoint(k, a); ray[i + 1].getPoint(k, b); return a.lerp(b, u).clone(); }, 12);
    const arm = u => u < .5 ? sh.clone().lerp(el, u * 2) : el.clone().lerp(wr, u * 2 - 1);
    skin((u, v) => { const e = root.clone().lerp(tips[3], u), k = v * (1 - .22 * Math.sin(Math.PI * u) ** .8), q = arm(u); if (u > .5) { const r = ray[3].getPoint(k); return q.lerp(e, k).lerp(r, sm(.5, 1, u)); } return q.lerp(e, k); }, 16);
    skin((u, v) => { const q = arm(u), e = sh.clone().lerp(wr, u); e.z += .5 * Math.sin(Math.PI * u); e.y -= .1; return q.lerp(e, v); }, 10);
  }
  S.grid(8, 8, (u, v) => { const a = u * TAU, b = v * Math.PI; return [Math.sin(b) * Math.cos(a) * .26 * H, (-.36 + Math.cos(b) * .10) * H, (-.85 + Math.sin(b) * Math.sin(a) * 1.0) * H, 8, v, 0]; });
  return S.done();
}

/* ---------- shaders ---------- */
// things that stand on the rock or the ground. iM: place and size, iR: turn, stretch, a number of its own, lean
const propVS = grow => grow + TONE + `attribute vec4 aK,iM,iR;varying vec3 vP,vN,vQ;varying vec4 vI;uniform float uReach,uTime;
void main(){vec3 c=iM.xyz,q=position,n=normal;float s=iM.w;${grow ? 'float up=grow(-c.z,.5);c.y=-2.6+(c.y+2.6)*up;s*=smoothstep(1.,9.,uReach-length(c))*step(.5,up);' : ''}
  q.y*=iR.y;n.y/=iR.y;float a=iR.w,b=iR.x;q=vec3(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a),q.z);n=vec3(n.x*cos(a)-n.y*sin(a),n.x*sin(a)+n.y*cos(a),n.z);
  mat3 m=mat3(cos(b),0.,-sin(b),0.,1.,0.,sin(b),0.,cos(b));vQ=position;vP=c+m*q*s;vN=m*n;vI=vec4(aK.x,iR.z,aK.y,iR.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const firVS = grow => grow + `attribute vec4 aK,iM,iR;varying vec3 vP,vN,vQ;varying vec4 vI;uniform float uReach,uTime;
void main(){vec3 c=iM.xyz;float s=iM.w*1.12;${grow ? 'float up=grow(-c.z,.5);c.y=-2.6+(c.y+2.6)*up;s*=smoothstep(1.,9.,uReach-length(c))*step(.5,up);' : ''}vec2 f=normalize(cameraPosition.xz-c.xz+1e-4);vec3 r=vec3(f.y,0.,-f.x);float k=fract(iR.z*7.3)>.5?1.:0.,flip=fract(iR.z*13.7)>.5?1.:-1.;
  vP=c+(r*(position.x*flip+iR.w*position.y+sin(uTime*.8+c.x)*.006*position.y*position.y)+vec3(0.,position.y,0.))*s;vN=vec3(f.x,.3,f.y);vQ=position;vI=vec4((aK.x+k)*.5,aK.y,iR.z,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const DOOR = `if(vP.y<uClip)discard;`, HEAD = `uniform float uClip;varying vec3 vP,vN,vQ;varying vec4 vI;`;
const ICE = `vec3 icy(vec3 p,vec3 n,vec3 q,float tip,float seed){vec3 V=normalize(uCam-p),w=triW(n);grain(p);if(dot(n,V)<0.)n=-n;vec3 r=refract(-V,n,.76);
  vec3 a=t3(tM1,vec3(p.x,p.y*.4,p.z)+seed*7.,.55,w),in_=texture2D(tM1,(p.xz+p.y*vec2(.4,.7))*.21+r.xz*.35+seed).rgb;vec4 m=n3(tM1N,vec3(p.x,p.y*.4,p.z)+seed*7.,.55,w);vec3 N=normalize(n+m.xyz*.45+(vec3(vn(p.zy*vec2(5.,1.2)),.5,vn(p.xy*vec2(5.,1.2)+7.))-.5)*.35);
  float fr=.04+.96*pow(1.-max(dot(N,V),0.),4.),thin=clamp(tip,0.,1.);vec3 am=mix(vec3(.58,.66,.78),vec3(.075,.12,.19),uDark),sunC=mix(vec3(2.6,1.8,1.1),vec3(.40,.50,.66),uDark),L=mix(uSun,KEY,uDark);
  float edge=1.-abs(dot(n,V)),str=smoothstep(.12,.42,dot(a,vec3(.33)));vec3 c=(mix(vec3(.030,.135,.185),vec3(.20,.46,.54),thin*thin*.8+.45*edge)+a*a*vec3(.95,1.15,1.20)*1.7+vec3(.30,.40,.42)*str*.55+in_*in_*vec3(.30,.75,.86)*1.2)*am*mix(1.25,1.75,uDark);            // white cracks near the skin, blue depth behind them
  c+=am*fr*mix(.8,1.25,clamp(N.y*.5+.5,0.,1.))+vec3(.35,.70,.78)*sunC*pow(max(dot(-V,L),0.),3.)*(.10+.25*thin)*(1.-uDark)+sunC*(spec(N,V,L,90.).x*1.3+spec(N,V,L,18.).x*.18);
  vec3 d=vec3(0.,0.,-5.2)-p;c+=vec3(1.1,.50,.16)*uDark*(.10+.35*max(dot(N,normalize(d)),0.))*14./(18.+dot(d,d));
  float sn=smoothstep(.52,.78,N.y+(vn(p.xz*6.)-.5)*.35);return mix(c,vec3(.80,.84,.90)*(mix(vec3(.55,.65,.82),vec3(.070,.105,.18),uDark)+sunC*max(dot(N,L),0.)*.5),sn*.9);}`;
const BODY = {
  // clear ice: it bends the sky behind it, is white at the root and catches the low sun
  drip: `void main(){${DOOR}vec3 n=normalize(vN),V=normalize(uCam-vP);if(dot(n,V)<0.)n=-n;float t=vI.x,l=length(vP-uCam);n=normalize(n+(vec3(vn(vec2(vP.x*7.,vP.y*9.)),vn(vP.yz*11.),vn(vec2(vP.z*7.,vP.y*8.)))-.5)*.75*smoothstep(40.,6.,l));
    float fr=pow(1.-max(dot(n,V),0.),2.6),m=vn(vec2(vP.x*5.+vP.z*4.,vP.y*1.6))*.6+vn(vP.xy*13.+vP.z*9.)*.4,milk=clamp(smoothstep(.40,.0,t)*.60+smoothstep(.50,.80,m)*.60,0.,1.);vec3 r=refract(-V,n,.80),L=mix(uSun,KEY,uDark),am=mix(vec3(.60,.72,.86),vec3(.085,.145,.215),uDark),sc=mix(vec3(2.7,1.9,1.2),vec3(.42,.54,.70),uDark);r.y=abs(r.y)*.6+.05;
    vec3 c=mix(mood(normalize(r))*vec3(.26,.56,.66),vec3(.70,.84,.90)*am,milk*.80)+am*fr*.65+sc*vec3(.62,.86,.95)*pow(max(dot(-V,L),0.),4.)*.22*(1.-milk*.5)+sc*(spec(n,V,L,60.).x*1.6+spec(n,V,L,12.).x*.25);gl_FragColor=vec4(airP(c,vP),1.);}`,
  ice: ICE + `void main(){${DOOR}gl_FragColor=vec4(airP(icy(vP,normalize(vN),vQ,vQ.y,vI.y),vP),1.);}`,
  fir: `uniform sampler2D tFir;void main(){${DOOR}vec4 t=texture2D(tFir,vI.xy);if(t.a<.40)discard;vec3 s=t.rgb;float lum=dot(s,vec3(.33)),up=vQ.y;vec3 V=normalize(vP-uCam);
    vec3 li=mix(vec3(.44,.53,.68),vec3(.072,.108,.180),uDark)*(.40+.60*up)*1.3+mix(vec3(1.55,1.05,.65),vec3(.25,.31,.42),uDark)*(.25+.75*smoothstep(.0,.7,up))*(.55+.45*smoothstep(.2,.6,lum))*mix(.40+.9*pow(max(dot(V,uSun),0.),4.),1.,uDark);
    s=mix(s*vec3(.80,.95,.90),vec3(.86,.90,.96)*(.75+.35*lum),smoothstep(.16,.42,lum));gl_FragColor=vec4(airP(s*li,vP),1.);}`,
  rock: `void main(){${DOOR}vec3 n=normalize(vN),d=vec3(0.,0.,-5.2)-vP;gl_FragColor=vec4(airP(coat(vP,n,0.,.35+.65*smoothstep(-4.4,1.,vP.y),.6)*(.50+.75*hash(vec2(vI.y,2.)))*mix(1.,.22+.78*smoothstep(.5,.36,abs(fract(atan(vQ.z,vQ.x)*.95493)-.5)),step(abs(n.y),.6))*(1.-.35*step(.0,vI.w-1.5)*step(abs(n.y),.6)*smoothstep(.93,1.,fract(vQ.y*vI.w*1.7+vI.y*9.)))+vec3(.10,.04,.014)*uDark*max(dot(n,normalize(d)),0.)*8./(20.+dot(d,d)),vP),1.);}`
};
const icefallVS = `attribute vec4 aK;varying vec3 vP,vN;varying vec4 vI;void main(){vP=position;vN=normal;vI=aK;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const icefallFS = `uniform float uClip;varying vec3 vP,vN;varying vec4 vI;void main(){${DOOR}if(spread(vP)<.5)discard;vec3 V=normalize(uCam-vP),n=normalize(vN);if(dot(n,V)<0.)n=-n;float dp=vI.x,q=vI.y,l=length(uCam-vP);vec3 w=triW(n);grain(vP);vec3 s=vec3(vP.x,vP.y*.30,vP.z);vec4 m=n3(tM1N,s,.8,w);vec3 a=t3(tM1,s,.45,w);float hs=vn(vec2(vP.x*11.+vP.z*3.,vP.y*.7)),h2=vn(vec2(vP.x*27.,vP.y*1.8+vP.z*5.)),h3=vn(vec2(vP.x*5.,vP.y*3.4));
  vec3 N=normalize(n+m.xyz*.9+vec3((hs-.5)*1.1+(h2-.5)*.7,(h3-.5)*.35,0.)*smoothstep(90.,20.,l));
  float ao=mix(1.,.16,smoothstep(.20,.95,dp)),str=dot(a,vec3(.33)),milk=clamp(.18+.42*smoothstep(.75,.15,dp)+.9*(str-.32)+.75*(hs*.6+h2*.4-.5)+.55*(h3-.5),0.,1.);
  vec3 L=mix(uSun,KEY,uDark),sc=mix(vec3(2.7,1.9,1.2),vec3(.42,.54,.70),uDark),am=mix(vec3(.50,.60,.74),vec3(.085,.130,.195),uDark)*(.55+.45*N.y)+mix(vec3(.60,.38,.22),vec3(0.),uDark)*pow(.5+.5*dot(N,normalize(vec3(uSun.x,.1,uSun.z))),2.)*.6;
  vec3 b=mix(vec3(.10,.30,.39),vec3(.86,.91,.94),smoothstep(.0,.75,milk));float sn=smoothstep(.40,.62,n.y*.8+N.y*.2+(vn(vP.xz*3.)-.5)*.30);b=mix(b,vec3(.84,.88,.92),sn);N=normalize(mix(N,n,sn*.7));
  vec3 c=b*(am*ao+sc*max(dot(N,L),0.)*ao*.8)+mix(vec3(.018,.105,.135),vec3(.006,.034,.046),uDark)*(1.-sn)*(1.-milk*.7)*(.4+.6*ao)+sc*(spec(N,V,L,90.).x*1.3+spec(N,V,L,14.).x*.12)*ao*(1.-sn)+am*pow(1.-max(dot(N,V),0.),4.)*.35*ao;gl_FragColor=vec4(airP(c,vP),1.);}`;
// giant kelp: a long stem with a leaf every bit of the way up. aK for the stem: across, up, 0, 0; for a leaf: across, where on the stem, which way, along the leaf
const kelpVS = `attribute vec4 aK,iM,iR;varying vec3 vP,vN;varying vec4 vI;uniform float uTime;
vec3 stem(float v,float s){return iM.xyz+vec3(0.,v*s,0.)+vec3(sin(uTime*.55+iM.x*.3+v*3.2+iR.z*6.),0.,cos(uTime*.45+iM.z*.3+v*2.6))*(.07*s*v*v+.12*v);}
void main(){float s=iM.w,v=aK.y,t=aK.w;vec3 c=stem(v,s);if(t>0.){float a=aK.z+iR.x+v*s*.4+sin(uTime*.6+v*9.+iR.z*20.)*.35,L=(.55+.65*fract(aK.z*3.7+iR.z*5.))*(1.-.35*v)*(.55+s*.05);vec3 d=vec3(cos(a),0.,sin(a)),r=vec3(-d.z,0.,d.x);float b=sin(uTime*1.1+v*14.+t*3.)*.18*t;
    float w=.105*L*pow(sin(3.1416*pow(t*.97+.02,.62)),.8);vP=c+d*t*L*.92+vec3(0.,(.55*t-.75*t*t+b*.6)*L,0.)+(r*(1.+.0*b)+vec3(0.,.25*sin(t*17.),0.))*aK.x*w+r*b*L*.4;vN=normalize(vec3(0.,1.,0.)-d*(.55-1.5*t)+r*aK.x*.4);vI=vec4(aK.x,v,iR.z,t*L*6.);}
  else{float a=iR.x;vec3 r=normalize(vec3(uCam.z-c.z,0.,c.x-uCam.x)+1e-4);vP=c+r*aK.x*.022*(1.3-v);vN=normalize(uCam-c+r*aK.x*2.);vI=vec4(aK.x*.3,v,iR.z,-1.);}gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`.replace('uniform float uTime;', 'uniform float uTime;uniform vec3 uCam;');
const kelpFS = `uniform float uClip;varying vec3 vP,vN;varying vec4 vI;void main(){${DOOR}if(length(vP-uCam)<.8+hash(gl_FragCoord.xy)*1.2)discard;vec3 a=mix(vec3(.30,.27,.055),vec3(.36,.19,.05),step(.7,vI.z));float x=vI.x,ve=abs(fract(vI.w*2.2+abs(x)*.9)-.5)*2.;
  if(vI.w>0.)a*=.60+.55*vn(vec2(x*2.5,vI.w*3.)+vI.z*40.)+.30*smoothstep(.70,1.,ve)-.25*smoothstep(.12,.0,abs(x));else a*=.6;vec3 V=normalize(vP-uCam),n=normalize(vN);if(dot(n,V)>0.)n=-n;float th=pow(max(dot(V,SEA),0.),2.);
  vec3 c=a*(sea(vP,n,.35+.65*vI.y,1.)+vec3(1.2,1.35,.55)*(.12+.9*th)*(.3+.7*vI.y)*mix(1.,.16,uDark));gl_FragColor=vec4(airP(c,vP),1.);}`;
// corals: scans of real ones, in the colours they have when they live. aT: where on the picture. iR: turn, stretch, a number of its own, lean
const coralVS = grow => grow + `attribute vec2 aT;attribute vec4 iM,iR;varying vec3 vP;varying vec4 vI,vA;uniform float uReach;
void main(){vec3 c=iM.xyz;float s=iM.w;${grow ? 'float up=grow(-c.z,.5);c.y=-2.6+(c.y+2.6)*up;s*=smoothstep(1.,9.,uReach-length(c))*step(.5,up);' : ''}
  float a=iR.w,b=iR.x;vec3 q=position*vec3(1.,iR.y,1.);q=vec3(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a),q.z);vP=c+vec3(q.x*cos(b)+q.z*sin(b),q.y,-q.x*sin(b)+q.z*cos(b))*s;vI=vec4(aT,iR.z,position.y);vA=vec4(cos(b),sin(b),cos(a),sin(a));gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const coralFS = `uniform float uClip;varying vec3 vP;varying vec4 vI,vA;void main(){${DOOR}vec3 m=texture2D(tM3N,vI.xy).xyz*2.-1.,t=texture2D(tM3,vI.xy).rgb,V=normalize(uCam-vP);m=vec3(m.x*vA.z-m.y*vA.w,m.x*vA.w+m.y*vA.z,m.z);vec3 n=normalize(vec3(m.x*vA.x+m.z*vA.y,m.y,-m.x*vA.y+m.z*vA.x)+1e-4);
  float h=vI.z,g=dot(t,vec3(.3,.5,.2)),up=vI.w;vec3 a=h<.20?vec3(.95,.50,.20):h<.32?vec3(.60,.50,.17):h<.46?vec3(.95,.68,.15):h<.60?vec3(.62,.36,.78):h<.75?vec3(1.05,.36,.42):h<.88?vec3(.95,.78,.52):vec3(.28,.52,.72);
  a=a*min(g*6.8,1.5)*mix(vec3(1.),t/max(g,.02),.5);a=mix(a,vec3(.82,.78,.66)*min(g*6.,1.3),smoothstep(.45,1.,up)*smoothstep(.1,.8,n.y)*.45);
  vec3 c=a*sea(vP,n,.30+.70*smoothstep(0.,.45,up),1.)*1.35+a*vec3(.10,.24,.24)*pow(1.-abs(dot(n,V)),3.)*mix(1.,.25,uDark);c+=a*a*vec3(.22,.62,.80)*(.15+.5*up)*uDark;vec3 d=vec3(0.,0.,-5.2)-vP;c+=a*vec3(1.6,.75,.25)*uDark*max(dot(n,normalize(d)),0.)*9./(14.+dot(d,d));gl_FragColor=vec4(airP(c,vP),1.);}`;
// fish: photos of real ones, wrapped round a body. A school swims in a wide circle, all heading the same way
// iM: middle of the circle, how wide it is. iR: how far along, how far out, how high (0 to 1), and its size
const fishVS = `attribute vec2 aT;attribute vec4 iM,iR;varying vec3 vP,vN;varying vec2 vT;uniform float uTime,uReach,uHome;uniform vec3 uCam;void main(){float z=iM.w,k=fract(z*50.)>.5?1.:-1.,R=z*(.80+.45*iR.y),t=k*(uTime*.62/z+iR.x*min(1.9,3.6/z))+iM.x*2.,b=uTime*.9+iR.x*40.;
  vec3 c=iM.xyz+vec3(cos(t)*R,(iR.z-.5)*z*.62+sin(t*2.)*.10*z+.05*sin(b),sin(t)*R*1.25),f=normalize(vec3(-sin(t)*k,.16*cos(t*2.)*k+.05*cos(b),cos(t)*1.25*k)),r=normalize(cross(f,vec3(0.,1.,0.))),u=cross(r,f);
  vec3 q=position;float e=.5-q.x,sp=7.5+4.*iR.y,w=sp*uTime+iR.z*50.;q.z+=sin(w-e*4.6)*.085*e*e+sin(w*.5)*.006;q*=iR.w*uHome*smoothstep(0.,8.,uReach-length(c))*smoothstep(.9,2.4,length(c-uCam));
  vP=c+f*q.x+u*q.y+r*q.z;vN=f*normal.x+u*normal.y+r*normal.z;vT=aT;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const fishFS = `uniform sampler2D tFish;uniform float uClip;varying vec3 vP,vN;varying vec2 vT;void main(){${DOOR}vec4 t=texture2D(tFish,vT);if(t.a<.5)discard;vec3 n=normalize(vN),V=normalize(uCam-vP);if(dot(n,V)<0.)n=-n;
  vec3 a=t.rgb*vec3(1.22,1.,.92);float g=dot(a,vec3(.3,.5,.2));vec3 c=a*(sea(vP,normalize(n+vec3(0.,.35,0.)),.9,1.)*.95+vec3(.10,.17,.18)*mix(1.,.15,uDark))+vec3(.55,.75,.75)*(.25+g)*pow(max(dot(reflect(-V,n),SEA),0.),14.)*.5*mix(1.,.12,uDark);gl_FragColor=vec4(airP(c,vP),1.);}`;
// manta rays. x: out along the wing, y: up, z: back. aK: 0 front to 1 back, how far out, top or belly, part
const mantaVS = `attribute vec4 aK,iM,iR;varying vec3 vP,vN;varying vec4 vI;uniform float uTime,uReach,uHome;void main(){float R=iM.w,k=iR.z>.5?1.:-1.,t=k*uTime*.85/R+iR.x*6.2832,b=uTime*1.25+iR.x*30.;
  vec3 c=iM.xyz+vec3(cos(t)*R,sin(t*1.7+iR.x*9.)*1.1,sin(t)*R*1.15),f=normalize(vec3(-sin(t)*k,.10*cos(t*1.7+iR.x*9.),cos(t)*1.15*k)),r=normalize(cross(f,vec3(-.35*k*cos(t),1.,-.35*k*sin(t)))),u=cross(r,f);
  vec3 q=position,n=normal;float x=abs(q.x),ph=b-x*1.5-q.z*.5,am=.36*pow(x,1.45),dy=(.52*pow(x,.45)*sin(ph)-am*1.5*cos(ph))*sign(q.x);q.y+=am*sin(ph)+.05*x;q.x*=1.-.10*x*sin(ph)*sin(ph);n=normalize(vec3(n.x-n.y*dy,n.y,n.z));q*=iR.y*uHome*smoothstep(0.,8.,uReach-length(c));
  vP=c+r*q.x+u*q.y-f*q.z;vN=r*n.x+u*n.y-f*n.z;vI=vec4(position.x,position.z,aK.z,aK.w);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const mantaFS = `uniform float uClip;varying vec3 vP,vN;varying vec4 vI;void main(){${DOOR}vec3 n=normalize(vN),V=normalize(uCam-vP);if(!gl_FrontFacing)n=-n;float x=abs(vI.x),z=vI.y,m=vn(vI.xy*9.)*.6+vn(vI.xy*31.)*.4,top=step(.5,vI.z);
  vec3 b=mix(vec3(.022,.027,.034),vec3(.055,.062,.070),m);float sh=smoothstep(.09,.0,abs(z+.13-.42*x+.05*sin(x*9.))-.035)*smoothstep(.10,.20,x)*smoothstep(.62,.40,x);b=mix(b,vec3(.40,.42,.42),sh*(.55+.4*m));                                                 // dark back with two pale marks on the shoulders
  vec3 w=mix(vec3(.60,.62,.60),vec3(.13,.15,.17),smoothstep(.42,.95,x+.10*m)+smoothstep(.20,.34,z)*.8);w*=1.-.75*smoothstep(.62,.72,vn(vI.xy*13.+40.))*step(x,.32)*smoothstep(.0,.12,z);float gi=abs(fract((z+.20)*13.)-.5);w*=1.-.7*smoothstep(.18,.05,gi)*smoothstep(.015,.0,abs(x-.105-.10*z)-.035)*step(-.20,z)*step(z,.10);   // pale belly with spots and gills
  vec3 a=mix(w,b,top);vec3 c=a*(sea(vP,n,.95,1.)*1.1+vec3(.02,.05,.06))+vec3(.35,.55,.60)*pow(max(dot(reflect(-V,n),SEA),0.),10.)*.16*mix(1.,.2,uDark);gl_FragColor=vec4(airP(c,vP),1.);}`;
const anemVS = TONE + `attribute vec4 aK,iM;attribute vec2 iR;attribute float iT;varying vec3 vP,vN;varying vec4 vI;varying float vT;uniform float uTime;void main(){float t0=max(uTime-iT,0.);vT=exp(-t0*.8)*step(iT,uTime);float v=aK.x,a=aK.y+iM.w*6.,r0=aK.z,s=iM.z*.95;vec3 d=vec3(cos(a),0.,sin(a));
  float o=mix(.55+.5*r0,.08,clamp(vT*2.-.9,0.,1.)),L=(1.15-.35*r0)*(1.-.35*clamp(vT*2.-1.,0.,1.));vec3 q=d*(r0*.34+sin(v*1.5)*o*L)+vec3(0.,.12+L*v*cos(v*o),0.);q+=vec3(sin(uTime*.9+a*3.+v*3.+iM.x),0.,cos(uTime*.8+a*2.+v*3.))*.13*v*v;
  q+=position*(1.-.42*v)*(1.+.60*smoothstep(.78,.90,v))*sqrt(max(0.,1.-pow(max((v-.90)/.10,0.),2.)));vP=vec3(iM.x,-4.2,iM.y)+q*s;vN=normal;vI=vec4(v,iR.x,0.,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const anemFS = `uniform float uClip;varying vec3 vP,vN;varying vec4 vI;varying float vT;void main(){${DOOR}vec3 a=vI.y<.4?vec3(.62,.36,.38):vI.y<.7?vec3(.42,.50,.34):vec3(.50,.42,.58),tc=vI.y<.4?vec3(.75,.22,.50):vI.y<.7?vec3(.45,.75,.40):vec3(.40,.36,.80),n=normalize(vN),V=normalize(uCam-vP);float t=smoothstep(.86,.97,vI.x),r=pow(1.-abs(dot(n,V)),2.);
  vec3 b=mix(a*(.55+.45*vI.x)*(.85+.3*vn(vec2(vI.x*40.,vI.y*90.))),tc,t),L=(vec3(.13,.40,.47)*(.7+.5*n.y)*1.3+vec3(1.45,1.8,1.45)*caustic(vP.xz*.55)*.6)*mix(vec3(1.),vec3(.22,.32,.55),uDark);vec3 c=b*L*(.35+.75*vI.x)+b*r*L*.8+tc*t*.16*uDark;c+=mix(a,tc,t)*vT*(.25+.9*t);gl_FragColor=vec4(airP(c,vP),1.);}`;
const flowerVS = TONE + `attribute vec4 aK,iM;attribute vec2 iR;attribute float iT;varying vec3 vP,vN,vQ;varying vec4 vI;varying float vT;uniform float uTime;void main(){float t0=max(uTime-iT,0.);vT=exp(-t0*.8)*step(iT,uTime);float a=iM.w*6.28,s=iM.z*(1.+.12*vT*sin(t0*14.));mat3 m=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a));vP=vec3(iM.x,-4.25,iM.y)+m*position*s;vN=m*normal;vQ=position*2.;vI=vec4(aK.x,iR.x,aK.y,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const flowerFS = ICE + `uniform float uClip;varying vec3 vP,vN,vQ;varying vec4 vI;varying float vT;void main(){${DOOR}vec3 a=vI.y<.6?vec3(.85,.42,.16):vec3(.25,.52,.68);float r=length(vQ);vec3 c=icy(vP,normalize(vN),vQ,.4+vI.x*.6,vI.y)+a*exp(-r*2.3)*(.55+3.*vT)+a*vT*.35;gl_FragColor=vec4(airP(c,vP),1.);}`;
const flakeVS = `attribute vec4 iM;attribute vec2 iR;attribute float iT;varying vec2 vQ;varying vec3 vP;varying vec3 vI;varying float vT;uniform float uTime;void main(){float t0=max(uTime-iT,0.);vT=exp(-t0*.8)*step(iT,uTime);vec3 c=iM.xyz;c.y+=1.9*(1.-exp(-t0*2.2))*exp(-t0*.30)*step(iT,uTime);c.y+=sin(uTime*.16+iR.x*20.)*1.4;c.x+=sin(uTime*.11+iR.x*33.)*.9;
  float a=uTime*(.18+.2*iR.x)+iR.x*30.+4.*vT,b=sin(uTime*.23+iR.x*50.)*.9;vec2 p=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*iM.w*.30;vP=c+vec3(p.x*cos(b),p.y,p.x*sin(b));vQ=position.xy;vI=vec3(iR,b);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const flakeFS = `uniform float uClip;varying vec2 vQ;varying vec3 vP,vI;varying float vT;void main(){if(vP.y<max(uClip,-4.2))discard;float r=length(vQ);if(r>1.)discard;float a=atan(vQ.y,vQ.x),k=1.0472;a=abs(mod(a,k)-k*.5);vec2 q=r*vec2(cos(a),sin(a));q=vec2(q.x*.866+q.y*.5,abs(q.y*.866-q.x*.5));q=r*vec2(cos(k*.5-a),sin(k*.5-a));float px=fwidth(r)+.004,h=vI.x,d=q.y-.022;
  for(int i=0;i<4;i++){float f=float(i),x=.24+.19*f+.05*sin(h*40.+f*3.),l=(.30-.045*f)*(.6+.6*hash(vec2(h,f)));vec2 z=q-vec2(x,0.);float u=clamp(dot(z,vec2(.5,.866)),0.,l);d=min(d,length(z-vec2(.5,.866)*u)-.017);}
  d=max(d,q.x-.97);d=min(d,abs(q.x*.93+q.y*.36-.20-.06*h)-.014);float on=smoothstep(px,-px,d),gl=exp(-max(d,0.)*16.)*.22;vec3 a2=vec3(.62,.70,.82);float l=length(vP-uCam);gl_FragColor=vec4(a2*(on*.60+gl*.35)*(1.-smoothstep(.85,1.,r))*(1.+2.8*vT)*exp(-l*.012)*smoothstep(1.,4.,l)*(.7+.4*pow(abs(sin(uTime*.7+h*30.)),8.)),1.);}`;
const flameVS = `attribute vec4 iM;attribute vec2 iR;attribute float iT;varying vec3 vP,vC;varying vec3 vI;varying float vT;uniform float uTime;uniform vec3 uCam;void main(){float t0=max(uTime-iT,0.);vT=exp(-t0*.8)*step(iT,uTime);float z=iM.z*(1.45+.35*vT);vec3 c=vec3(iM.x,-4.2,iM.y);vec2 f=normalize(uCam.xz-c.xz+1e-4);
  float fw=min(z*.85,max(length(uCam.xz-c.xz)-1.2,0.));vP=c+vec3(f.x,0.,f.y)*fw+vec3(f.y,0.,-f.x)*position.x*z*1.25+vec3(0.,(position.y*.5+.5)*z*3.5,0.);vC=c;vI=vec3(iM.w,iR.x,z);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
// The flame is a volume: for every pixel the shader walks through it from front to back and adds up the glow. The noise is a folded wave (gyroid), carried upwards and faster near the tip.
const flameFS = `uniform float uClip;varying vec3 vP,vC,vI;varying float vT;float gy(vec3 p){return dot(sin(p),cos(p.yzx));}
void main(){if(vP.y<uClip)discard;float z=vI.z,l=length(vP-uCam),sd=vI.x*31.7+vI.y*17.;vec3 d=(vP-uCam)/l,o=(uCam-vC)/z;float dh=dot(d.xz,d.xz),tm=-dot(o.xz,d.xz)/max(dh,1e-3),near=smoothstep(60.,14.,l);int N=near>.6?22:near>.0?14:8;float st=1.9/float(N),t=max(tm-.95,.0)+st*hash(gl_FragCoord.xy+fract(uTime)*61.);vec3 e=vec3(0.);float T=uTime*1.55+sd,tall=2.5*(.80+.35*fract(vI.x*7.3)+.35*vT);
  vec2 c1=.30*vec2(cos(sd),sin(sd)),c2=.34*vec2(cos(sd+2.3),sin(sd+2.3));
  for(int i=0;i<22;i++){if(i>=N)break;vec3 p=o+d*t;t+=st;float y=p.y/tall;if(y<0.||y>1.2)continue;
    p.xz+=vec2(sin(p.y*1.9-T*2.1+sd)+.6*sin(p.y*4.3-T*3.7),cos(p.y*1.6-T*1.8+sd*2.)+.6*sin(p.y*3.9-T*3.3+2.))*.13*y;                                    // the whole flame sways
    vec3 q=vec3(p.x*2.7,p.y*1.25-T*2.3,p.z*2.7)+sd;q+=.70*vec3(gy(q*.8),.4*gy(q*.7+4.),gy(q.zxy*.8));float n=gy(q)*.52,m=gy(q*vec3(2.2,1.7,2.2)+vec3(0.,-T*1.6,3.));n+=m*.30;if(near>0.)n+=gy(q*vec3(4.7,3.4,4.7)+vec3(5.,-T*3.4,0.))*.17*near;
    float k=1.6*(1.+y),s=max(max(.46*pow(max(1.-y,0.),1.25)-length(p.xz),.32*pow(max(1.-y*1.55,0.),1.2)-length(p.xz-c1*(1.-y*.4))),.27*pow(max(1.-y*2.1,0.),1.2)-length(p.xz-c2));
    s+=.05+n*(.16+.36*smoothstep(.0,.55,y))-.24*smoothstep(.35,1.15,y);if(s<=0.)continue;                                             // three tongues grown together, torn by the noise
    float b=smoothstep(0.,.30,s)*smoothstep(-.02,.10,y),f=1.-min(abs(n*.9+m*.5),1.);f*=f;float h=clamp(b*(.30+.85*f)*(1.20-.85*y),0.,1.);e+=mix(mix(vec3(.85,.045,.002),vec3(2.4,.46,.030),smoothstep(.04,.42,h)),vec3(3.6,1.65,.36),smoothstep(.48,1.,h))*b*(.10+1.15*f*f);}
  e*=st*2.3*(.90+.10*sin(uTime*11.+sd))*(1.+1.3*vT);gl_FragColor=vec4(e*smoothstep(1.2,4.,l)*exp(-l*.007),1.);}`;
const lampVS = `attribute vec4 aK,iM;attribute vec2 iR;attribute float iT;varying vec3 vP,vN;varying vec4 vI;varying float vT;uniform float uTime;void main(){float t0=max(uTime-iT,0.);vT=exp(-t0*.8)*step(iT,uTime);vec3 c=iM.xyz;c.y+=1.9*(1.-exp(-t0*2.2))*exp(-t0*.30)*step(iT,uTime);c.y+=sin(uTime*.16+iR.x*20.)*1.4;c.x+=sin(uTime*.11+iR.x*33.)*.9;float a=sin(uTime*.5+iR.x*30.)*.12+vT*sin(t0*8.)*.2;vec3 q=position;q=vec3(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a),q.z);vP=c+q*iM.w*.85;vN=normal;vI=vec4(aK.xy,iR);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const lampFS = `uniform float uClip;varying vec3 vP,vN;varying vec4 vI;varying float vT;void main(){if(vP.y<max(uClip,-4.2))discard;float v=vI.y,sm=abs(fract(vI.x*4.)-.5),seam=smoothstep(.012,.0,sm),cr=vn(vec2(vI.x*34.,v*9.))*.6+vn(vec2(vI.x*90.,v*40.))*.4,hoop=smoothstep(.022,.010,abs(v-.018));vec3 n=normalize(vN),V=normalize(uCam-vP);     // rice paper around a small flame
  float fl=.86+.14*vn(vec2(uTime*5.+vI.z*50.,vI.z*9.)),d=length(vec2(v-.06,.30)),in_=.115/(d*d+.03)*fl;vec3 pa=vI.w<.5?vec3(1.0,.40,.105):vI.w<.8?vec3(1.0,.52,.20):vec3(.95,.22,.07);vec3 c=pa*in_*(.72+.45*cr)*(.55+.45*abs(dot(n,V)))*1.25+vec3(1.4,.75,.25)*exp(-d*d*90.)*0.;
  c*=1.-.45*seam;c=mix(c,vec3(.035,.018,.010),hoop);c+=pa*vec3(.05,.03,.03);if(!gl_FrontFacing)c=pa*in_*1.5+vec3(3.6,1.9,.65)*smoothstep(.16,.03,v)*fl;c*=1.+1.4*vT;gl_FragColor=vec4(airP(c,vP),1.);}`;
// sheets of ice, or lumps of rock, thrown up when something big breaks through. uSplash: place and time
const chunkVS = `attribute vec4 aK,iS;varying vec3 vP,vN,vQ;varying vec4 vI;uniform float uTime;uniform vec4 uSplash;void main(){float t=uSplash.w+.15-iS.w*.9,a=iS.x*6.2832,on=step(0.,t)*step(t,8.);vec3 c=uSplash.xyz+vec3(cos(a),0.,sin(a))*(1.4+(2.+5.*iS.y)*max(t,0.))+vec3(0.,(7.+9.*iS.z)*t-3.4*t*t,0.);float b=t*(1.+3.*iS.w)+a,d=t*(.7+2.*iS.y);
  vec3 q=position*vec3(1.,.28,1.)*(.35+1.5*iS.w*iS.w),n=normal;mat3 m=mat3(cos(b),sin(b),0.,-sin(b),cos(b),0.,0.,0.,1.)*mat3(1.,0.,0.,0.,cos(d),sin(d),0.,-sin(d),cos(d));vP=c+m*q*on;vN=m*n;vQ=position*2.;vI=vec4(0.,iS.x,0.,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const ringVS = `attribute vec4 iM,iR;varying vec3 vP;varying vec4 vI;uniform float uTime,uAt,uReach;void main(){float d=iR.y-uAt,hit=exp(-max(-d,0.)*.35)*step(d,0.);vec3 q=position*(1.+.9*hit*(1.-exp(d*.3)))*iM.w;float a=uTime*.3+iR.x;q=vec3(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a),q.z);vec3 f=normalize(vec3(iR.z,iR.w,-1.)),r=normalize(cross(f,vec3(0.,1.,0.))),u=cross(r,f);vP=iM.xyz+r*q.x+u*q.y-f*q.z;vI=vec4(iR.x,hit,smoothstep(0.,10.,uReach-length(iM.xyz)*step(iM.z,0.))*smoothstep(46.,18.,d)*smoothstep(-14.,-3.,d),atan(position.y,position.x));gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const ringFS = `uniform float uClip;varying vec3 vP;varying vec4 vI;void main(){if(vP.y<uClip)discard;float dash=.80+.20*sin(uTime*60.+vI.x);vec3 a=tube(vI.x);gl_FragColor=vec4((a*1.5+vec3(.55)*dash)*vI.z*(.75+3.*vI.y),1.);}`;
const cubeVS = `attribute vec4 iM;attribute vec2 iR;attribute float iT;varying vec3 vP,vQ;varying vec3 vI;varying float vT;uniform float uTime;void main(){float t0=max(uTime-iT,0.);vT=exp(-t0*.8)*step(iT,uTime);vec3 c=iM.xyz;c.y+=1.9*(1.-exp(-t0*2.2))*exp(-t0*.30)*step(iT,uTime);c.y+=sin(uTime*.16+iR.x*20.)*1.4;c.x+=sin(uTime*.11+iR.x*33.)*.9;float a=uTime*(.3+.4*iR.x)+iR.x*20.+vT*5.,b=uTime*.27+iR.y*9.;mat3 m=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a))*mat3(1.,0.,0.,0.,cos(b),sin(b),0.,-sin(b),cos(b));vQ=position;vP=c+m*position*iM.w*.72;vI=vec3(iR,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const cubeFS = `uniform float uClip;varying vec3 vP,vQ,vI;varying float vT;void main(){if(vP.y<max(uClip,-4.2))discard;vec3 q=abs(vQ);float a=max(q.x,max(q.y,q.z)),c=min(q.x,min(q.y,q.z)),e=q.x+q.y+q.z-a-c,l=length(vP-uCam),w=.035+l*.0011;vec3 n=normalize(cross(dFdx(vP),dFdy(vP))),V=normalize(uCam-vP),t=tube(floor(vI.y*34.));float fr=pow(1.-abs(dot(n,V)),3.);
  vec3 r=reflect(-V,n);float y=level(vP+r*3.)*1.,s=smoothstep(.12,.02,abs(fract(y)-.5));gl_FragColor=vec4(((t*1.3+vec3(.5))*smoothstep(w,w*.4,1.-e)*.95+t*(exp(-(1.-e)*6.)*.13+.012)+fr*(vec3(.06,.07,.10)+tube(floor(y))*s*.25))*(1.+3.*vT)*exp(-l*.008)*smoothstep(1.,4.,l),1.);}`;
const spurtVS = `attribute vec4 iM,iS;varying vec2 vQ;varying vec3 vC,vP;uniform float uTime,uReach,uHome;void main(){float per=3.4+2.*fract(iM.x*7.1),cy=uTime/per+fract(iM.x*3.7+iM.z*1.3),t=(fract(cy)*per-iS.w*1.1),on=step(0.,t),a=iS.x*6.2832,pw=iM.w*(.6+.6*fract(floor(cy)*.37+iM.x));vec3 c=iM.xyz+vec3(cos(a),0.,sin(a))*iS.y*1.5*max(t,0.)*sqrt(pw)*.5+vec3(0.,(3.2+3.4*iS.z)*sqrt(pw)*t-3.2*t*t,0.);float s=(.05+.12*iS.y*iS.y)*(.6+.4*pw)*on*uHome*smoothstep(0.,6.,uReach-length(iM.xyz));
  vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vP=c+(r*position.x+u*position.y)*s;vQ=position.xy;vC=mix(vec3(5.,2.2,.45),vec3(2.4,.30,.02),clamp(t*.7,0.,1.))*step(iM.y-.1,c.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const spurtFS = `uniform float uClip;varying vec2 vQ;varying vec3 vC,vP;void main(){float r=dot(vQ,vQ);if(r>1.||vP.y<uClip||port(vP)<0.)discard;gl_FragColor=vec4(vC*(exp(-r*5.)*.22+exp(-r*26.)*1.5)*(1.-r),1.);}`;
const NS = 48, GAP = .8;                                 // the dragon's spine: so many points, so far apart
const dragonVS = `attribute vec4 aK;varying vec3 vP,vN,vQ;varying vec4 vI;uniform vec3 uSpine[${NS}],uUp[${NS}];uniform float uTime,uBig,uWing,uJaw;
void main(){vec3 q=position,n=normal;float at=aK.w>.5?aK.w:q.z,x=abs(q.x),s=sign(q.x);
  if(aK.w>10.&&aK.w<11.&&q.y>.0){float t=uTime*1.55,a1=mix(1.30,.16+.46*sin(t),uWing),a2=mix(-1.2,-.16+.62*sin(t-1.15),uWing),k=smoothstep(3.5,15.,x),a=a1+a2*.62*k,w=x*mix(.42,1.,uWing);vec2 d=vec2(cos(a),sin(a));q=vec3(s*(d.x*w-d.y*(q.y-.6)),.6+d.y*w+d.x*(q.y-.6),q.z);n=vec3(n.x*d.x-s*n.y*d.y,s*n.x*d.y+n.y*d.x,n.z);}
  if(aK.x>6.5&&aK.x<7.8){float a=uJaw;vec2 r=q.yz-vec2(-.42,.35);q.yz=vec2(-.42,.35)+vec2(r.x*cos(a)+r.y*sin(a),r.y*cos(a)-r.x*sin(a));}
  float f=clamp(at/${GAP},0.,${(NS - 2.01).toFixed(2)});int i=int(f);float k=fract(f);vec3 a=uSpine[i],b=uSpine[i+1],c=uSpine[min(i+2,${NS - 1})],o=uSpine[max(i-1,0)],p=mix(a,b,k);vec3 T=normalize(mix(o-b,a-c,k)),U=normalize(mix(uUp[i],uUp[i+1],k)),S=normalize(cross(T,U));U=cross(S,T);
  float dz=aK.w>.5?q.z-at:min(q.z,0.);vP=p+(S*q.x+U*q.y-T*dz)*uBig;vN=normalize(S*n.x+U*n.y-T*n.z);vQ=position;vI=aK;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const dragonFS = `uniform sampler2D tSkin;uniform float uClip,uHit,uFire;varying vec3 vP,vN,vQ;varying vec4 vI;void main(){if(vP.y<uClip)discard;float part=floor(vI.x+.01);
  vec3 V=normalize(uCam-vP),n=part==2.?normalize(cross(dFdx(vP),dFdy(vP))):normalize(vN);if(dot(n,V)<0.)n=-n;
  float fr=pow(1.-max(dot(n,V),0.),3.),fl=exp(-max(uTime-uHit,0.)*.7)*step(uHit,uTime),run=pow(.5+.5*sin(vI.y*.42+uTime*2.),5.);
  vec3 sky=vec3(.17,.10,.10)*(.55+.45*n.y),lava=vec3(.85,.17,.025)*max(-n.y*.8+.2,0.)*(.35+.9*exp(-(vP.y+4.2)*.10)),back=vec3(2.6,1.05,.36)*pow(max(dot(n,normalize(vec3(.15,.55,-1.))),0.),1.5),L=sky+lava+back,rim=vec3(2.3,.62,.13)*fr,c;
  if(part==0.||part==1.||part==6.||part==7.){
    bool body=part==0.;float along=body?vI.y*2.6:part==6.?vI.y*22.:vI.y*8.,round_=body?vI.z*26.:part==6.?vI.z*10.:vI.z*22.;                    // scales, laid like roof tiles
    vec2 g=vec2(round_+.5*mod(floor(along),2.),along),f=fract(g)-.5;float l=length(vP-uCam),fine=smoothstep(34.,12.,l),e=length(f*vec2(1.,.75)+vec2(0.,.22)),gap=smoothstep(.40,.62,e),h=hash(floor(g));
    vec3 bw=triW(normalize(vec3(vQ.x,vQ.y,.2)));grain(vQ);vec4 lk=n3(tSkin,vQ,.55,bw)*.65+n3(tSkin,vQ,1.7,bw)*.5;vec3 rk=t3(tM2,vQ,.42,bw);       // leather and stone, scanned
    n=normalize(n+(vec3(f.x,0.,f.y)*.8+.25*(h-.5))*fine*.5+lk.xyz*1.1);
    float under=body?smoothstep(.17,.09,min(vI.z,1.-vI.z)):0.,pl=fract(vI.y*1.25+.10*vn(vec2(vI.y*3.,vI.z*30.))),plate=smoothstep(.0,.10,pl)*smoothstep(1.,.90,pl);
    vec3 alb=mix(vec3(.050,.034,.036),vec3(.105,.060,.052),h*fine+(1.-fine)*.5);alb=mix(alb,vec3(.16,.080,.052)*(.45+.55*plate),under);alb*=.28+2.9*dot(rk,vec3(.33));
    c=alb*L*(1.-.55*gap*fine)*(part==7.?.45:1.05)+rim*(part==7.?.06:.20);vec3 hh=normalize(V+normalize(vec3(.15,.55,-1.)));c+=vec3(1.6,.75,.35)*pow(max(dot(n,hh),0.),22.)*(part==7.?.05:.30);
    float hot=body?smoothstep(15.5,8.,vI.y)*smoothstep(-1.,3.,vI.y):0.,crack=smoothstep(.12,.0,abs(vn(vec2(vI.y*.9,vI.z*9.))-.5));                       // the fire inside shows through the chest and the throat
    c+=vec3(3.4,.78,.09)*((1.-plate)*under*hot*vn(vec2(vI.y*2.1-uTime*.4,vI.z*24.))*(.18+.75*uFire+.45*run)+gap*fine*(1.-under)*hot*.10*(.3+run+2.*uFire)+crack*(body?1.:.0)*.10*(.25+run));c+=vec3(3.,.7,.1)*gap*fl*.6;
    if(part==1.||part==7.)c+=vec3(2.6,.55,.06)*uFire*(part==1.?smoothstep(-.1,-.36,vQ.y)*.14:smoothstep(-.50,-.42,vQ.y)*.16);}
  else if(part==2.){float u=vI.y,v=vI.z,m=vn(vec2(u*7.+vQ.x*.4,v*9.)),edge=.985-.05*smoothstep(.45,.8,vn(vQ.xz*2.3));if(v>edge)discard;                     // skin: dark, but light shines through it
    float fold=.5+.5*sin(u*6.2832*3.+v*2.),vein=smoothstep(.045,.0,abs(vn(vec2(u*5.+v*2.,v*6.)+floor(vQ.x*.2))-.5)),bone=smoothstep(.0,.16,min(u,1.-u)),thru=abs(dot(n,normalize(vec3(.15,.45,-1.))));
    grain(vQ);vec4 lk=n3(tSkin,vQ,.30,vec3(0.,1.,0.));n=normalize(n+lk.xzy*.8);m=clamp(m+lk.x*.9,0.,1.4);c=vec3(.060,.022,.020)*L*(.75+.5*m)+vec3(.62,.075,.012)*(.08+.42*thru)*(.35+.65*bone)*(.55+.55*m)*(.75+.25*fold)*(1.-.45*vein)*mix(1.,.55,smoothstep(.75,1.,v))+vec3(1.6,.36,.05)*smoothstep(edge-.035,edge,v)*.30+rim*.10;c+=vec3(2.2,.5,.07)*vein*fl*.5;}
  else if(part==3.)c=vec3(9.,4.2,.7)*(1.-.92*smoothstep(.05,.02,abs(vQ.z+1.25)));
  else if(part==8.){if(uFire<.02)discard;c=vec3(4.2,1.05,.10)*uFire*(.5+.8*vn(vQ.xz*6.+uTime*4.));}
  else if(part==5.)c=mix(vec3(.040,.026,.028),vec3(.16,.085,.06),vI.z)*L*1.3+rim*.10;
  else c=mix(vec3(.055,.040,.038),vec3(.34,.25,.19),vI.y)*L*1.5*(.8+.2*sin(vI.y*60.))+rim*.35;
  gl_FragColor=vec4(mix(c,fog(c,vP),.22),1.);}`;
// what comes out of its mouth: puffs that start small and white hot, and grow and cool as they fly
const breathVS = `attribute vec4 iS;varying vec2 vQ;varying vec3 vI,vP;uniform vec3 uMouth,uAim;uniform float uTime,uFire;void main(){float t=fract(iS.w+uTime*.85),far=pow(t,.72);vec3 a=normalize(cross(uAim,vec3(.1,1.,.2))),b=cross(uAim,a);float w=iS.x*6.2832+t*2.5,r=(.10+3.3*t*t+.7*t)*sqrt(iS.y);
  vec3 c=uMouth+uAim*far*19.+(a*cos(w)+b*sin(w))*r+vec3(0.,1.8*t*t,0.);float s=(.24+2.7*pow(t,.85))*(.6+.6*iS.z)*step(iS.y*.98,uFire);
  vec3 h=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vQ=position.xy;vP=c+(h*position.x+u*position.y)*s;vI=vec3(t,iS.x*37.,iS.z);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const breathFS = `uniform float uClip,uFire;varying vec2 vQ;varying vec3 vI,vP;void main(){float r=length(vQ);if(r>1.||vP.y<uClip)discard;float t=vI.x,n=vn(vQ*2.2+vI.y+vec2(0.,-uTime*1.5))*.6+vn(vQ*5.+vI.y*1.7+uTime)*.4,q=1.-2.*abs(n-.5),a=smoothstep(1.,.3,r+(n-.5)*1.2)*smoothstep(1.,.45,t)*mix(1.,smoothstep(.45,.95,q)*1.5,smoothstep(.05,.35,t));if(a<.01)discard;
  gl_FragColor=vec4(mix(mix(vec3(3.2,1.35,.24),vec3(1.9,.33,.025),smoothstep(0.,.20,t)),vec3(.60,.05,.005),smoothstep(.25,.75,t+(.5-n)*.4))*a*uFire*mix(.60,.30,smoothstep(0.,.4,t)),1.);}`;

/* ---------- building ---------- */
export function build({ mat, U, COMMON, GROW, world, river, spots, falls, night, height, sea }) {
  const { inst, shape, sq, slotA, slotB, light, uSplash, uHit, turn, path } = night.kit, C = COMMON, u = x => ({ value: x }), sets = [];
  const put = (scene, w, g, m, order = 0) => { const o = new THREE.Mesh(g, m.in(w)); o.frustumCulled = false; o.renderOrder = order; o.userData.on = [w]; scene.add(o); return o; };
  const two = { side: THREE.DoubleSide }, clip = [], uAt = u(0), uHome = u(1);          // uHome: how much is left of what flies around, 0 back at the carving
  const props = (scene, w, g, body, A, B, grow) => A.length && put(scene, w, inst(g, A.length / 4, { iM: A, iR: B }), mat((body === 'fir' ? firVS : propVS)(grow ? GROW : ''), C + HEAD + BODY[body], {}, body === 'fir' ? two : {}));
  const S = night.solid, Gl = night.glow, xs = s => river(s);
  const strip = new Shape(); strip.grid(1, 14, (a, v) => [0, v, 0, a * 2 - 1, v, 0, 0]); for (let i = 0; i < 26; i++) strip.grid(1, 5, (a, t) => [0, 0, 0, a * 2 - 1, .06 + .92 * (i + rnd(i) * .5) / 26, i * 2.39996, Math.max(t, .001)]);
  // everything that hangs from or stands on the canyon: spots.down and spots.up are points on the rock, [x, y, z, how flat]
  const pick = (list, n, ok) => { const r = list.filter(ok); for (let i = r.length - 1; i > 0; i--) { const j = rnd(i + 17) * (i + 1) | 0;[r[i], r[j]] = [r[j], r[i]]; } return r.slice(0, n); };

  /* 1: frozen */
  const crystal = prism(6, .28, .35), column = prism(6, 0, .15), tree = card();
  { const sets = [0, 1, 2].map(() => [[], []]), ringed = q => q[2] < -199 && Math.hypot(q[0], q[1] - 8) < 13.5, add = (q, s, h, i) => { const [A, B] = sets[i % 3]; A.push(q[0], q[1] + .10, q[2], s); B.push(rnd(i + 5) * 6.28, h / s, rnd(i + 9), 0); };
    pick(spots.drip, 900, q => !ringed(q) && q[3] > 1.4 && q[2] < -196 && (Math.sin(q[0] * .9 + 2 * Math.sin(q[1] * .5)) + rnd(q[0] * 9 + q[1] * 5) > 1.05)).forEach((q, i) => { const h = Math.min(q[3] * .9, (.35 + 1.9 * rnd(i) ** 2.2) * (q[2] < -190 ? 1.7 : 1)); add(q, .40 + h * .34, h, i); });
    pick(spots.drip, 330, q => ringed(q) && (Math.hypot(q[0], q[1] - 8) < 11.6 || rnd(q[0] * 9 + q[2] * 7) < .06)).forEach((q, i) => { const n = .5 + .5 * Math.sin(q[0] * 1.15 + 1.7 * Math.sin(q[0] * .55 + q[2] * .4)), h = Math.min(q[3] * .75, .7 + 5.2 * n ** 2 * (.35 + .65 * rnd(i))); add(q, .55 + h * .20, h, i + 7); });
    falls.forEach((F, f) => { const base = slope(F), T = tiers(F, f, 5, 10); for (let i = 0; i < 54; i++) { const k = 1 + i % (T.length - 2), a = rnd(i * 3 + f) * 1.9 - .95, y = T[k] + 1.0 + 1.1 * Math.sin(a * 5 + k * 2); if (T.length < 3 || y < 2.2) continue;            // and under each ledge of the frozen falls
      const h = Math.min(y + 1.6, (1.0 + 3.6 * rnd(i + 70) ** 1.6) * (.7 + .3 * F.w)); add([F.x + a * F.w * 1.35, y, -base(y) + .30 + .45 * (1 - a * a)], .55 + h * .24, h, i + f); } });
    sets.forEach(([A, B], k) => props(world, 1, drips(k), 'drip', A, B, true)); }
  put(world, 1, icefall(falls), mat(icefallVS, C + ICE + icefallFS, {}, two));
  { const A = [], B = [], add = (x, z, s, i) => { if (Math.abs(x - xs(-z)) < 3.2 + s) return; A.push(x, -2.60 - s * .02, z, s); B.push(rnd(i + 3) * 6.28, .16 + .12 * rnd(i + 4), rnd(i + 5), (rnd(i + 6) - .5) * 1.25); };       // slabs of ice, pushed up where the plates meet and piled at the foot of the arch
    for (const [z0, k, n, big] of [[-128, .30, 34, 1.5], [-150, -.42, 46, 2.0], [-168, .22, 52, 2.3], [-184, -.18, 60, 2.5]]) for (let i = 0; i < n; i++) { const x = (i / n - .5) * 84 + rnd(i + z0) * 3; add(x, z0 + x * k + 2.4 * Math.sin(x * .35) + 1.6 * rnd(i * 3 + n), big * (.35 + .75 * rnd(i + n) ** 1.6), i + n * 7); }
    for (let i = 0; i < 110; i++) { const x = (rnd(i + 900) - .5) * 92, s = .7 + 2.1 * rnd(i + 910) ** 1.5; add(x, -198.5 + 3.2 * rnd(i + 920) - (Math.abs(x) < 9 ? 1 : 0), s, i + 900); }
    props(world, 1, prism(6, 0, .9), 'ice', A, B, true); }
  { const A = [], B = []; pick(spots.up, 330, q => q[2] < -44 && q[1] > -2.2 && q[1] < 13).forEach((q, i) => { A.push(q[0], q[1] - .12, q[2], 1.0 + 1.9 * rnd(i + 2) ** 1.5); B.push(rnd(i) * 6, 1, rnd(i + 4), (rnd(i + 6) - .5) * .12); }); props(world, 1, tree, 'fir', A, B, true); }
  { const A = [], B = [], F = [], FB = [];                // spires, two leaning gates, and snowy islets with firs
    for (let i = 0; i < 40; i++) { const z = 114 - i * 4.9, side = i % 2 ? 1 : -1, far = rnd(i + 3), x = path(Math.max(z, 0))[0] + side * (8.5 + 30 * far ** 1.4 + (z < 0 ? 9 : 0)), h = 3 + 11 * far + 5 * rnd(i + 8); for (let j = 0; j < 8; j++) { const a = rnd(i * 9 + j) * 6.28, r = j ? .16 + .26 * rnd(i * 7 + j) : 0, k = j ? .25 + .5 * rnd(i * 5 + j) : 1; A.push(x + Math.cos(a) * h * r * .7, -4.5, z + Math.sin(a) * h * r * .7, h * .20 * (.5 + .7 * k)); B.push(-a, 5.2 * k * (.8 + .4 * rnd(i + j)), rnd(i * 3 + j), j ? -r * 1.15 : (rnd(i) - .5) * .2); } }
    for (const [z, w, h] of [[103, 8.5, 14], [38, 9, 12.5]]) for (const s of [-1, 1]) for (let j = 0; j < 4; j++) { A.push(path(z)[0] + s * (w + j * .9), -4.6, z + (j % 2 - .5) * 1.8, 2.1 - j * .3); B.push(0, (h * 1.30 - j * 2.6) / (2.1 - j * .3), rnd(j + z), s * (.60 - j * .09)); }
    props(S, 1, crystal, 'ice', A, B);
    [[0, 9, -19, 96, 1], [1, 11, 24, 82, 2], [2, 9, -21, 58, 4], [3, 10, 20, 47, 5], [0, 12, -24, 24, 3], [2, 12, 25, 12, 1], [1, 22, -44, -30, 2], [3, 26, 42, -46, 5], [0, 34, 4, -96, 4]].forEach(([k, s, x, z, t], i) => { const I = [k, s, x, -3.6 + s * .02, z, t, rnd(i)]; clip.push([1, I]); const p = shape[k].top; for (let j = 0; j < 26; j++) { const e = (rnd(i * 40 + j) * p.length / 3 | 0) * 3, q = turn(I, p[e], p[e + 1], p[e + 2]); F.push(...q, s * (.14 + .20 * rnd(i * 3 + j))); FB.push(rnd(j) * 6, 1, rnd(j + i), 0); } });
    for (let i = 0; i < 420; i++) { const z = 116 - 260 * rnd(i + 90), s = i % 2 ? 1 : -1, x = s * (30 + 48 * rnd(i + 190)); F.push(x, -4.3 + (Math.abs(x) - 30) * .10, z, 4 + 6 * rnd(i + 290)); FB.push(rnd(i) * 6, 1, rnd(i + 7), 0); }
    props(S, 1, tree, 'fir', F, FB); }
  put(S, 1, slotA(flower()), mat(flowerVS, C + flowerFS));
  put(Gl, 1, slotB(sq), mat(flakeVS, C + flakeFS, {}, light));
  const seeds = []; for (let i = 0; i < 90; i++) seeds.push(rnd(i + 1), rnd(i + 101), rnd(i + 201), rnd(i + 301));
  put(S, 1, inst(lump(1), 90, { iS: seeds }), mat(chunkVS, C + HEAD + BODY.ice, { uSplash }));

  /* 2: under the sea */
  const bin = Uint8Array.from(atob(sea.b64), c => c.charCodeAt(0)).buffer, near = [];                                // near: what is only drawn while you are close to it
  const corals = ['hi', 'lo'].map(key => sea.parts.map(({ [key]: { v, i } }) => { const a = new Int16Array(bin, v[0], v[1] * 6), p = [], t = [], g = new THREE.BufferGeometry(); for (let j = 0; j < v[1]; j++) { p.push(a[j * 6] / 32000, a[j * 6 + 1] / 32000, a[j * 6 + 2] / 32000); t.push((a[j * 6 + 4] & 65535) / 65535, (a[j * 6 + 5] & 65535) / 65535); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, i[0], i[1]), 1)); return g; }));                                         // lo: a light version for small and far ones
  // elkhorn, table, brain, cauliflower, bushy, leafy, finger, staghorn: how often, how big, how deep it sits
  const KIND = [[.10, 1.5, .02], [.13, 1.7, .02], [.15, 1.0, .14], [.14, .8, .08], [.12, .8, .05], [.10, .9, .04], [.10, .8, .05], [.16, 1.3, .06]];
  const head = (L, x, y, z, R, k) => { const n = 6 + 7 * R | 0; for (let i = 0; i < n; i++) { const a = i * 2.39996 + rnd(k) * 6, d = R * Math.sqrt(i / n) * (.8 + .4 * rnd(k + i)), t = d / R; L.push([x + Math.cos(a) * d, y + .16 * R * (1 - t * t), z + Math.sin(a) * d, (.95 - .55 * t) * (.6 + .6 * rnd(k * 3 + i)) * (.55 + .25 * R)]); } };       // many corals growing together, big ones in the middle
  const reef = (scene, list, grow) => { const sets = {}, m = mat(coralVS(grow ? GROW : ''), C + coralFS); list.forEach(([x, y, z, big, turn, lean], i) => { let k = 0, r = rnd(Math.floor(x * .35) * 7 + Math.floor(z * .35) * 13) * .55 + rnd(i + 41) * .45; while (k < 7 && r > KIND[k][0]) r -= KIND[k++][0]; const s = KIND[k][1] * big, o = sets[Math.floor(z / 14) + '/' + k + (s < .45)] ||= { k, small: s < .45, a: [], b: [], z0: 1e9, z1: -1e9 }; o.a.push(x, y - KIND[k][2] * s, z, s); o.b.push(turn ?? rnd(i + 1) * TAU, .85 + .35 * rnd(i + 2), (rnd(Math.floor(x * .5) * 3 + Math.floor(z * .4) * 17 + k) * .7 + rnd(i + 3) * .3), lean ?? (rnd(i + 4) - .5) * .35); o.z0 = Math.min(o.z0, z); o.z1 = Math.max(o.z1, z); });
    for (const o of Object.values(sets)) { const e = (o.small ? [1] : [0, 1]).map(q => put(scene, 2, inst(corals[q][o.k], o.a.length / 4, { iM: o.a, iR: o.b }), m)); near.push([scene, e, o.z0, o.z1]); } };
  { const out = q => { const l = Math.hypot(q[3], q[4]) || 1; return [q[3] / l, q[4] / l]; }, free = ([x, y, z, s]) => Math.abs(x - xs(-z)) > .8 + s * .9 || y + s < height(-z) - .7, L = pick(spots.up, 420, q => q[1] < 6 && q[2] < -8).map((q, i) => [q[0], q[1], q[2], .45 + 1.1 * rnd(i) ** 2]);
    pick(spots.side, 620, q => q[1] < 4 && q[1] > -2.3 && q[2] < -6).forEach((q, i) => { const [a, b] = out(q); L.push([q[0] - a * .06, q[1] - .05, q[2] - b * .06, (.30 + .75 * rnd(i + 300) ** 2) * (q[2] < -44 ? 1.4 : 1), Math.atan2(b, -a), .35 + .6 * rnd(i + 31)]); });                                       // on the walls, leaning out
    pick(spots.side, 760, q => q[1] < -1.2 && q[2] < -5).forEach((q, i) => { const [a, b] = out(q), d = .1 + 1.5 * rnd(i + 77) ** 2; L.push([q[0] + a * d, -2.62, q[2] + b * d, (.25 + .8 * rnd(i + 500) ** 2) * (q[2] < -44 ? 1.5 : 1)]); });                                                             // along the foot of the walls
    for (let i = 0; i < 96; i++) { const s = i < 26 ? 20 + 3.4 * i : 104 + 100 * rnd(i + 3), e = i % 2 ? 1 : -1, R = i < 26 ? .5 + .4 * rnd(i) : .8 + 1.1 * rnd(i + 8); head(L, xs(s) + e * (i < 26 ? 1.5 + R + .8 * rnd(i + 60) : 1.8 + R + 15 * rnd(i + 60) ** 1.4), -2.68, -s, R, i + 700); }
    for (let i = 0; i < 44; i++) { const s = 8 + 2.5 * i, R = .30 + .28 * rnd(i + 5); head(L, xs(s) + (rnd(i + 21) > .5 ? 1 : -1) * (1.0 + R + .7 * rnd(i + 66)), -2.66, -s, R, i + 1300); }
    reef(world, L.filter(free), true); }
  { const ASP = .6, NX = 16, NY = 8, fish = sea.fish.map(({ t, a }, k) => { const S = new Shape(), T = []; for (const s of [1, -1]) { const o = S.n; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { S.v(i / NX - .5, (.5 - j / NY) * ASP, s * (t[j][i] + .0015)); T.push((i / NX * .992 + .004 + k % 2) / 2, 1 - (j / NY * .992 + .004 + (k >> 1)) / 2); } for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) if (a[j][i]) { const p = o + j * (NX + 1) + i, q = p + 1, r = p + NX + 1, u = r + 1; s > 0 ? S.i.push(p, r, q, q, r, u) : S.i.push(p, q, r, q, u, r); } } const g = S.done(); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 2)); return g; });
    // [kind, x, y, z, how wide the circle, how many, how long]. Kinds: snapper, butterflyfish, sergeant, trevally
    const m = mat(fishVS, C + fishFS, { uHome }, two), shoal = (scene, list) => fish.forEach((g, k) => { const A = [], B = []; list.forEach(([f, x, y, z, r, n, s], j) => { if (f === k) for (let i = 0; i < n; i++) { A.push(x, y, z, r + (j % 2 ? .011 : .001)); B.push((i + rnd(j * 99 + i)) / n, rnd(j * 77 + i + 5), rnd(j * 55 + i + 9), s * (.8 + .4 * rnd(i + j))); } }); if (A.length) put(scene, 2, inst(g, A.length / 4, { iM: A, iR: B }), m); });
    shoal(world, [[2, 20, 1.3, .3, 1.5, 12, .17], [1, 27, -1.3, -.2, 1.1, 5, .20], [0, 36, 1.3, .7, 2.2, 46, .26], [1, 48, -1.7, -.7, 1.3, 6, .24], [2, 56, 1.5, .2, 2.2, 26, .22], [0, 72, -1.8, 1.4, 2.9, 64, .30], [1, 84, 2.4, -.8, 1.5, 7, .28], [3, 98, 1.5, 2.6, 4.2, 14, .72], [0, 118, -3, .6, 3.8, 84, .34], [2, 132, 4, -.4, 3.0, 34, .27], [1, 142, -5, -1.0, 2.0, 9, .30], [3, 160, 0, 4.4, 7.0, 22, .95], [0, 178, 5, 1.0, 4.6, 90, .36], [2, 196, -5, .4, 3.6, 40, .30]].map(([f, s, dx, dy, r, n, l]) => [f, xs(s) + dx, height(s) + dy, -s - 4, r, n, l]));
    shoal(S, [[0, -6, 0, 92, 4, 80, .36], [2, 8, 1, 76, 3.6, 40, .32], [3, -4, 7, 48, 7, 26, 1.0], [0, 9, 0, 32, 4.4, 80, .36], [1, -7, -2.4, 60, 2.2, 10, .32], [1, 4, -2.2, 20, 1.8, 8, .30], [0, 0, .4, -5.2, 5.6, 70, .32], [3, 26, 12, 50, 10, 24, 1.1]]); }
  { const M = new Shape(), N = 22, le = x => -.40 + .10 * sm(0, .16, x) + .40 * x ** 1.55 + .12 * sm(.8, 1, x), te = x => .40 - .30 * sm(0, .30, x) + .15 * x ** 2.2;                                      // the manta: front and back edge of the wing, x from the middle to the tip
    for (const top of [1, 0]) M.grid(N * 2, 12, (a, v) => { const x = (a - .5) * 2, e = Math.sign(x) * Math.abs(x) ** 1.25, u = Math.abs(e), c = .5 - .5 * Math.cos(v * Math.PI), l = le(u), b = Math.max(te(u), l + .012), h = (.125 * (1 - u) ** 2.6 + .035 * (1 - u) + .003) * Math.sqrt(Math.max(0, 1 - (1 - 2 * c ** .72) ** 2)); return [e, (top ? 1 : -.62) * h, l + (b - l) * c, c, u, top, 0]; }, top === 1);
    for (const s of [-1, 1]) M.grid(6, 6, (a, v) => { const h = a * TAU; return [s * (.115 + .022 * v + .012 * Math.cos(h) * (1 - v * .3)), -.012 - .05 * v * v + .036 * Math.sin(h) * (1 - .45 * v), -.33 - .20 * v, v, .1, 1, 1]; });                     // the two flaps beside its mouth
    M.grid(5, 8, (a, v) => { const h = a * TAU, r = .014 * (1 - v) + .002; return [Math.cos(h) * r, .012 + Math.sin(h) * r, .34 + v * .85, 1, 0, 1, 2]; });
    const g = M.done(), m = mat(mantaVS, C + mantaFS, { uHome }, two), rays = (scene, list) => { const A = [], B = []; list.forEach(([x, y, z, r, s], i) => { A.push(x, y, z, r); B.push(rnd(i * 7 + 3), s, i % 2, 0); }); put(scene, 2, inst(g, A.length / 4, { iM: A, iR: B }), m); };
    rays(world, [[xs(62), height(62) + 2.6, -66, 4.5, 1.3], [xs(96) + 1, height(96) + 3.4, -104, 7, 1.9], [xs(128), 3.6, -136, 9, 2.4], [xs(150) - 3, 6.5, -160, 12, 2.6], [xs(170), 2.2, -178, 10, 2.2], [4, 8, -196, 15, 3]]); rays(S, [[-3, 2.4, 84, 9, 2.4], [5, 5, 58, 12, 2.8], [-2, 1.6, 34, 10, 2.3], [3, 9, 10, 15, 3.2]]); }
  { const A = [], K = [], KB = []; for (let i = 0; i < 200; i++) { const z = 116 - 190 * rnd(i + 11), s = i % 2 ? 1 : -1, x = path(Math.max(0, z))[0] + s * (3.4 + 24 * rnd(i + 31) ** 1.4); A.push([x, -4.25, z, .7 + 2.3 * rnd(i + 51) ** 2.2]); } for (let i = 0; i < 54; i++) { const d = 116 - 2.3 * i, R = 1 + 1.5 * rnd(i + 90); head(A, path(d)[0] + (i % 2 ? 1 : -1) * (2.6 + R + 11 * rnd(i + 61) ** 1.6), -4.3, d, R, i + 900); } reef(S, A);
    for (let i = 0; i < 280; i++) { const z = 116 - 210 * rnd(i + 311), s = i % 2 ? 1 : -1, c = Math.floor(rnd(i + 17) * 26), x = s * (9 + 24 * rnd(c + 40)) + (rnd(i + 5) - .5) * 7; K.push(x, -4.3, z, 5 + 13 * rnd(i + 331)); KB.push(rnd(i) * 6, 1, rnd(c + 8), 0); } put(S, 2, inst(strip.done(), K.length / 4, { iM: K, iR: KB }), mat(kelpVS, C + kelpFS, {}, two));
    [[0, 9, -19, 1.5, 90, 1, .2], [1, 10, 22, 2.5, 76, 2, .5], [2, 8, -17, -.5, 62, 4, .8], [3, 12, 24, 4, 48, 5, .1], [0, 11, -23, 3, 28, 3, .4], [2, 12, 22, 2, 14, 1, .9], [1, 24, -44, 8, -26, 2, .3], [3, 26, 40, 9, -44, 5, .6], [2, 7, 13, -2.4, 101, 2, .7]].forEach(I => clip.push([2, I])); }
  { const T = new Shape(); for (let i = 0; i < 46; i++) { const l = i < 22 ? 1 : i < 36 ? .6 : .2, a = i * 2.39996; T.grid(6, 8, (h, v) => [Math.cos(h * TAU) * .05, 0, Math.sin(h * TAU) * .05, [0, .2, .42, .62, .78, .87, .93, .98, 1][Math.round(v * 8)], a, l], true); } const g = T.done(), n = g.attributes.normal, p = g.attributes.position; for (let i = 0; i < p.count; i++) n.setXYZ(i, p.getX(i) * 20, .1, p.getZ(i) * 20); put(S, 2, slotA(g), mat(anemVS, C + anemFS, {}, two)); }

  const bigOne = { value: new THREE.Matrix4() }; put(world, 2, ...night.kit.whale(bigOne));         // by day a whale circles in front of the ring

  /* 3: fire */
  const spurts = (scene, list) => { const A = [], B = []; list.forEach(([x, y, z, p], k) => { for (let i = 0; i < 46; i++) { A.push(x, y, z, p); B.push(rnd(k * 50 + i), rnd(k * 51 + i + 9), rnd(k * 53 + i + 19), rnd(k * 57 + i + 29)); } }); put(scene, 3, inst(sq, A.length / 4, { iM: A, iS: B }), mat(spurtVS, C + spurtFS, { uHome }, light), 7); };
  spurts(world, [16, 27, 40, 55, 70, 88, 108, 124, 140, 158, 176, 192].map((s, i) => [xs(s) + (i % 2 ? 1 : -1) * (s < 100 ? 1.5 : 7), -2.6, -s, s < 100 ? .8 : 2.2]));
  spurts(Gl, [[-9, 99, 2], [10, 86, 3], [-13, 68, 4], [12, 50, 3], [-10, 34, 3], [11, 16, 2.4], [-24, -20, 8], [26, -36, 9], [4, -60, 12]].map(([x, z, p]) => [x, -4.2, z, p]));
  { const A = [], B = []; for (let k = 0; k < 34; k++) { const z = 114 - k * 5.4, side = k % 2 ? 1 : -1, far = rnd(k + 23), x0 = path(Math.max(z, 0))[0] + side * (9 + 26 * far ** 1.3 + (z < 0 ? 8 : 0)), h = 2.5 + 13 * far * rnd(k + 6) + 3 * rnd(k + 61), w = .62 + .45 * far; for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { const x = (i + (j & 1) * .5) * w * .98, y = j * w * .85, r = Math.hypot(x, y) / w; if (r > 5.1) continue; const q = r + 1.3 * rnd(k * 7 + (Math.atan2(y, x) * 2 | 0)), t = h * (q < 2.2 ? 1 : q < 3.4 ? .72 : q < 4.6 ? .38 : .13) * (.90 + .16 * rnd(k * 50 + i * 7 + j)); A.push(x0 + x, -4.6, z + y, w * 1.12); B.push(.5236, t / w, rnd(i * 9 + j + k), 0); } } props(S, 3, column, 'rock', A, B);
    [[1, 16, -30, -3.6, 60, 2, .3], [3, 15, 31, -3.4, 30, 1, .6], [0, 24, -42, -3, -34, 2, .3], [2, 26, 44, -3, -52, 5, .6]].forEach(I => clip.push([3, I])); }
  put(Gl, 3, slotA(sq), mat(flameVS, C + flameFS, {}, light));
  { const L = new Shape(); L.grid(18, 12, (a, v) => { const r = v < .98 ? .50 + .34 * Math.sin(Math.min(1, v * 1.25) * 1.75) - (v > .72 ? (v - .72) ** 2 * 9.5 : 0) : .02, h = a * TAU; return [Math.sin(h) * r, v * 1.7 - .8, Math.cos(h) * r, a, v]; }); put(S, 3, slotB(L.done()), mat(lampVS, C + lampFS, {}, two)); }
  put(S, 3, inst(lump(2), 90, { iS: seeds }), mat(chunkVS, C + HEAD + BODY.rock, { uSplash }));
  // the dragon: one body, two places
  const body = dragonShape(), dragon = (scene, big) => { const D = { big, uSpine: u(Array.from({ length: NS }, () => new THREE.Vector3())), uUp: u(Array.from({ length: NS }, () => new THREE.Vector3(0, 1, 0))), uWing: u(1), uJaw: u(0), uFire: u(0) }; D.o = put(scene, 3, body, mat(dragonVS, C + dragonFS, { uSpine: D.uSpine, uUp: D.uUp, uBig: u(big), uWing: D.uWing, uJaw: D.uJaw, uFire: D.uFire, uHit }, two)); return D; };
  const nightDragon = dragon(S, .96), dayDragon = dragon(world, .95), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), t3 = new THREE.Vector3(), sky = new THREE.Vector3(0, 1, 0), uMouth = u(new THREE.Vector3()), uAim = u(new THREE.Vector3(0, 0, 1));
  { const F = []; for (let i = 0; i < 150; i++) F.push(rnd(i), rnd(i + 200), rnd(i + 400), (i + rnd(i + 600)) / 150); const o = put(Gl, 3, inst(sq, 150, { iS: F }), mat(breathVS, C + breathFS, { uMouth, uAim, uFire: nightDragon.uFire }, light), 9); nightDragon.breath = o; }
  function pose(D, way, at, step, time, up) {             // lay the spine along the way, starting at the head, then let the neck, the body and the tail move
    const P = D.uSpine.value, Q = D.uUp.value, gap = GAP * D.big; let a = at, run = 0; way(a, P[0]); t1.copy(P[0]);
    for (let i = 1; i < NS; i++) { let guard = 60; for (;;) { way(a + step, t2); const d = t1.distanceTo(t2); if (run + d < gap && guard--) { run += d; a += step; t1.copy(t2); continue; } const f = Math.min(1, (gap - run) / Math.max(d, 1e-4)); P[i].lerpVectors(t1, t2, f); a += step * f; t1.copy(P[i]); run = 0; break; } }
    t3.copy(up); for (let i = NS - 1; i >= 0; i--) { const A = P[Math.max(0, i - 1)], B = P[Math.min(NS - 1, i + 1)]; t2.subVectors(A, B).normalize(); t3.lerp(up, .10 * (1 - Math.abs(t2.y))); t3.addScaledVector(t2, -t3.dot(t2)); if (t3.lengthSq() < 1e-3) t3.set(0, 0, 1); t3.normalize(); Q[i].copy(t3); }
    for (let i = 0; i < NS; i++) { const z = i * GAP, neck = 1 - sm(0, 9.5, z), tail = sm(17, 36, z), A = P[Math.max(0, i - 1)], B = P[Math.min(NS - 1, i + 1)]; t2.subVectors(A, B).normalize(); t1.crossVectors(t2, Q[i]);
      D.off[i].copy(t1).multiplyScalar((neck * .75 * Math.sin(time * .8) + tail * 2.0 * Math.sin(time * 1.3 - z * .28)) * D.big).addScaledVector(Q[i], (1.25 * Math.sin(Math.PI * Math.min(1, z / 10)) - .38 * Math.sin(time * 1.55 - .5) * sm(3, 10, z) * (1 - tail) + tail * .9 * Math.sin(time * 1.55 - z * .22)) * D.big); }
    for (let i = 0; i < NS; i++) P[i].add(D.off[i]);
    t1.subVectors(P[5], P[7]).normalize(); t3.copy(t1).sub(Q[5]).setY(0).normalize(); t3.y = -.20 + .15 * t1.y; t3.normalize();       // the neck bends until the head looks ahead
    for (let i = 5; i >= 0; i--) { t2.copy(t1).lerp(t3, sm(-1, 6, 6 - i) * .92).normalize(); P[i].copy(P[i + 1]).addScaledVector(t2, gap); Q[i].addScaledVector(t2, -Q[i].dot(t2)).normalize(); }
  }
  for (const D of [nightDragon, dayDragon]) D.off = Array.from({ length: NS }, () => new THREE.Vector3());

  /* 4: light */
  const hoop = new THREE.TorusGeometry(1, .011, 8, 84), rings = [], RA = [], RB = [], NA = [], NB = [];
  for (let s = 13, i = 0; s < 210; s += 6.6, i++) { rings.push(s); RA.push(xs(s), height(s), -s, s < 110 ? 1.75 : 2.6); RB.push(i, s, (xs(s + 2) - xs(s - 2)) / 4, (height(s + 2) - height(s - 2)) / 4); }
  for (let d = 114, i = 0; d > 12; d -= 6.8, i++) { rings.push(342 - d); const p = path(d), a = path(d - 2), b = path(d + 2); NA.push(p[0], p[1], d, 2.7); NB.push(i, 342 - d, (a[0] - b[0]) / 4, (a[1] - b[1]) / 4); }
  put(world, 4, inst(hoop, RA.length / 4, { iM: RA, iR: RB }), mat(ringVS, C + ringFS, { uAt }, light), 8); put(Gl, 4, inst(hoop, NA.length / 4, { iM: NA, iR: NB }), mat(ringVS, C + ringFS, { uAt }, light));
  { const box = new THREE.BoxGeometry(2, 2, 2); put(Gl, 4, slotB(box), mat(cubeVS, C + cubeFS, {}, light)); }

  // islands standing in the ice, the sand and the lava
  for (let w = 1; w < 4; w++) for (let k = 0; k < 4; k++) { const A = [], B = []; clip.forEach(([v, I], i) => { if (v === w && I[0] === k) { A.push(I[2], I[3], I[4], I[1]); B.push(I[5], rnd(i), I[6], 0); } }); if (A.length) night.isles(w, k, A, B); }

  return {
    rings,
    move(w, s, ph, time, ways) {
      if (w === 2) { const z = s < 222 ? -s : 342 - s; for (const [scene, e, a, b] of near) { const on = (scene === world) === s < 222 && a < z + 2 && b > z - 78, d = z - b, close = d < 13; e.forEach((o, i) => { o.visible = on && (e.length < 2 || (i === 0) === close); o.renderOrder = Math.max(0, d) * .001; }); } }
      uAt.value = s; uHome.value = s < 222 ? 1 : U.uNight.value ** 2;
      if (w === 2 && s > 60 && s < 222) { const a = -time * .055 + 2.2, y = 4.5 + Math.sin(time * .1) * 1.5; t1.set(Math.cos(a) * 17, y, -176 + Math.sin(a) * 21); t2.set(Math.cos(a - .05) * 17, y, -176 + Math.sin(a - .05) * 21); t3.set(-.18 * Math.cos(a), 1, 0); bigOne.value.lookAt(t1, t2, t3).scale(t3.set(2.5, 2.5, 2.5)).setPosition(t1); }
      if (w === 3) {
        if (s > 150) {                                    // it comes out of the lava with its wings folded, opens them, breathes fire, and flies over you
          const D = nightDragon, fire = sm(75.5, 73, ph) * (1 - sm(66, 64, ph)); D.uWing.value = sm(86, 78, ph); pose(D, (a, o) => { ways.dragon(a, o); o.x += night.side * 1.5 * sm(52, 60, a); return o; }, ph, .14, time, sky); D.uFire.value = fire * (.86 + .14 * Math.sin(time * 9)); D.uJaw.value = .05 + .04 * Math.sin(time * .9) + .42 * Math.max(fire, sm(79, 76, ph) * (1 - sm(64, 60, ph)) * .7, sm(35, 33, ph) * (1 - sm(30, 28, ph)));
          const P = D.uSpine.value; uAim.value.subVectors(P[0], P[1]).normalize(); uMouth.value.copy(P[0]).addScaledVector(uAim.value, 1.7 * D.big).addScaledVector(D.uUp.value[0], -.62 * D.big); uAim.value.y -= .28; uAim.value.x += .42 + .25 * Math.sin(time * .7); uAim.value.normalize(); D.breath.visible = fire > .01;
        }
        const D = dayDragon; D.o.visible = s > 70 && s < 222; if (D.o.visible) { const c = time * .16; t3.set(-.55 * Math.cos(c), 1, -.55 * Math.sin(c)); pose(D, (a, o) => o.set(Math.cos(a) * 25, 25 + 2.5 * Math.sin(a * 2), -210 + Math.sin(a) * 20), -c, .012, time, D.lean = (D.lean || new THREE.Vector3()).copy(t3)); }
      }
    }
  };
}
