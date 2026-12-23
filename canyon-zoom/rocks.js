// The rock towers in the lake around the stone ring. Each one is a closed shape: a pillar with ledges, cracks and a worn top.
import * as THREE from 'three';
const WATER = -2.6, TAU = Math.PI * 2, rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
function vn(x, y, z) { const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), s = t => t * t * (3 - 2 * t), u = s(x - a), v = s(y - b), w = s(z - c), m = (p, q, t) => p + (q - p) * t;
  return m(m(m(h3(a, b, c), h3(a + 1, b, c), u), m(h3(a, b + 1, c), h3(a + 1, b + 1, c), u), v), m(m(h3(a, b, c + 1), h3(a + 1, b, c + 1), u), m(h3(a, b + 1, c + 1), h3(a + 1, b + 1, c + 1), u), v), w); }
const ridge = (x, y, z) => 1 - Math.abs(vn(x, y, z) * 2 - 1);
// x, z: where it stands, R: how wide, H: how tall. The camera flies along x = 0, so nothing stands closer to it than 14 metres
const LEFT = [[-52, -208, 7.5, 19], [-61, -207, 7, 14], [-69, -204, 9, 28], [-80, -201, 10, 22], [-93, -194, 13, 35], [-109, -187, 12, 25], [-66, -180, 5.5, 17], [-59, -183, 4.2, 10], [-53, -186, 2.4, 4.5], [-33, -171, 2.2, 5.6], [-29.8, -173, 1.4, 2.6], [-37, -168, 1.3, 1.7], [-21.5, -188, 1.1, 1.8]];
const RIGHT = [[53, -208, 7.5, 23], [63, -206, 8, 17], [73, -204, 9.5, 30], [85, -199, 11, 23], [99, -192, 13, 36], [113, -186, 12, 26], [54, -180, 4.8, 14.5], [60, -177, 5, 9], [48.5, -184, 2.4, 4.2], [25, -184, 1.6, 3.2], [28.2, -181, 1.1, 1.5], [32, -161, 1.7, 3.1]];
function tower([X, Z, R, H], seed, S) {
  const big = R > 4, N = big ? 84 : 48, M = big ? 64 : 34, first = S.p.length / 3, turn = rnd(seed) * TAU, flat = .72 + .22 * rnd(seed + 1), lean = (rnd(seed + 2) - .5) * .16, D = 3.2, tall = H + D, k = 1 / (1.1 + R * .22), at = [];
  for (let j = 0; j <= M; j++) {
    const v = j / M, t = 1 - (1 - v) ** 1.12, y = -D + t * tall, up = Math.max(0, y / H);
    const body = (1 - .34 * up) * Math.max(0, 1 - up ** 3.4) ** .62 * (1 + .16 * sm(.12, -.05, up));                                                          // the waves have worn a wide foot
    for (let i = 0; i < N; i++) {
      const a = i / N * TAU, cx = Math.cos(a), cz = Math.sin(a), q = R * body, px = X + cx * q, pz = Z + cz * q * flat, Y = y + (vn(px * .22, 3, pz * .22) - .5) * 2.4;
      const butt = ridge(px * k * .55 + seed, Y * k * .10, pz * k * .55), lump = vn(px * k, Y * k * .8, pz * k + seed), fine = vn(px * k * 3.1, Y * k * 3.4, pz * k * 3.1), crack = sm(.80, .97, ridge(px * k * 1.3 + 9, Y * k * .22, pz * k * 1.3 + seed));
      const bed = Y / (.55 + R * .16), f = bed - Math.floor(bed), ledge = sm(0, .22, f) * (1 - .55 * sm(.35, 1, f)) * (.4 + 1.1 * h3(Math.floor(bed) + 50, seed, 1));                   // layers of hard and soft stone
      const r = q * (1 + (butt - .55) * .52 + (lump - .5) * .46 + (fine - .5) * .16 + (ledge - .4) * .15 - crack * .20) * (j === M ? 0 : 1), x = cx * r, z = cz * r * flat, c = Math.cos(turn), s = Math.sin(turn);
      S.p.push(X + x * c - z * s + lean * y, WATER + y + (up > .5 ? (lump - .5) * R * .7 * sm(.5, 1, up) * (1 - v) * 4 : 0), Z + x * s + z * c); S.o.push(Math.min(1, Math.max(.22, .52 + (lump - .5) * .7 + (butt - .5) * .5 - crack * .4 + (ledge - .4) * .15 + .16 * up)));
      if (j < M) { const n = first + j * N, i1 = (i + 1) % N; S.i.push(n + i, n + N + i, n + i1, n + i1, n + N + i, n + N + i1); }
    }
  }
}
export function towers(spots) {
  const out = []; let seed = 5; for (const list of [LEFT, RIGHT]) for (const part of [q => q[2] > 6.5, q => q[2] <= 6.5]) {
    const S = { p: [], o: [], i: [] }; for (const q of list.filter(part)) tower(q, seed += 7, S);
    const g = new THREE.BufferGeometry(), n = S.o.length; g.setAttribute('position', new THREE.Float32BufferAttribute(S.p, 3)); g.setIndex(S.i); g.computeVertexNormals(); g.setAttribute('aP', g.attributes.position); g.setAttribute('aN', g.attributes.normal);
    const L = new Uint8Array(n * 4); S.o.forEach((o, i) => { L[i * 4] = Math.sqrt(o) * 255; L[i * 4 + 3] = 255; }); g.setAttribute('aL', new THREE.BufferAttribute(L, 4, true)); g.setAttribute('aUV', new THREE.BufferAttribute(new Uint8Array(n * 2), 2)); g.computeBoundingSphere();
    const N = g.attributes.normal; for (let i = 0; i < n; i += 5) { const y = S.p[i * 3 + 1], ny = N.getY(i), at = [S.p[i * 3], y, S.p[i * 3 + 2]]; if (y < WATER + .3) continue; if (ny > .72) spots.up.push([...at, ny]); else if (ny > -.2 && ny < .5 && i % 3 === 0) spots.side.push([...at, N.getX(i), N.getZ(i)]); }
    out.push(g);
  } return out;
}
// where water can run down the front of a tower: at x, how far down the river the rock begins, for every height from the top to the lake
export function fall(geos, x, w) {
  const step = .6, best = new Map(); for (const g of geos) { const P = g.attributes.position, ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const a = ix[i], b = ix[i + 1], xa = P.getX(a), xb = P.getX(b); for (const [m, n] of [[a, b], [b, ix[i + 2]], [ix[i + 2], a]]) { const p = P.getX(m), q = P.getX(n); if ((p - x) * (q - x) > 0 || p === q) continue; const t = (x - p) / (q - p), y = P.getY(m) + (P.getY(n) - P.getY(m)) * t, z = P.getZ(m) + (P.getZ(n) - P.getZ(m)) * t, k = Math.round(y / step); if (!(best.get(k) >= z)) best.set(k, z); } } }
  const ks = [...best.keys()].sort((a, b) => b - a), y = [], s = []; let far = 1e9; for (const k of ks) { if (k * step < -2.5) break; far = Math.min(far, -best.get(k)); y.push(k * step); s.push(far); } return { x, w, y, s };
}
