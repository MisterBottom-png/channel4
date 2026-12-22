// Melts a short list of round parts together, like clay pressed with a thumb,
// and turns the result into triangles. Only numbers here, no graphics, so it
// can be tested alone.

type P3 = [x: number, y: number, z: number];

export interface Part {
  egg?: P3; // radii
  to?: P3; // a rounded stick from `at` to here
  box?: P3; // half sizes, with corners as round as `round`
  ring?: P3; // a ring in the x-y plane: wide, high, thick
  at: P3;
  r?: number; // of a stick, at its start
  r2?: number; // and at its end
  round?: number;
  lean?: number; // turned around x, in radians
  roll?: number; // turned around z
  color: string;
  melt?: number; // how far it melts into what is already there
  both?: boolean; // the same on the left and on the right
  paint?: boolean; // only colour, no clay
  cut?: boolean; // takes clay away
  // What moves in the shader, from 0 to 1.
  leg?: number; // swings. 1 and -1 swing opposite ways, and so do left and right
  head?: number; // nods
  tail?: number; // wags
}

export interface Recipe {
  parts: Part[];
  cell: number; // size of the little cubes: smaller gives more triangles
}

export interface Clay {
  place: Float32Array; normal: Float32Array;
  color: Float32Array; // red, green, blue, and how dark the folds are
  bend: Float32Array; // leg, head, tail
  index: Uint32Array;
}

const known = new Map<string, P3>();
export function rgb(hex: string): P3 {
  let c = known.get(hex);
  if (!c) known.set(hex, (c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as P3));
  return c;
}
const clamp = (n: number): number => Math.min(Math.max(n, 0), 1);

// Much faster than Math.hypot, and this runs very often.
const long = (x: number, y: number, z: number): number => Math.sqrt(x * x + y * y + z * z);

/** Distance to one part. Below 0 is inside. */
function away(p: Part, px: number, py: number, pz: number): number {
  let x = p.both ? Math.abs(px) : px, y = py, z = pz;
  if (p.to) {
    const [ax, ay, az] = p.at, dx = p.to[0] - ax, dy = p.to[1] - ay, dz = p.to[2] - az;
    const t = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz));
    return long(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - p.r! - ((p.r2 ?? p.r!) - p.r!) * t;
  }
  x -= p.at[0]; y -= p.at[1]; z -= p.at[2];
  if (p.lean) { const c = Math.cos(p.lean), s = Math.sin(p.lean), old = y; y = y * c + z * s; z = z * c - old * s; }
  if (p.roll) { const c = Math.cos(p.roll), s = Math.sin(p.roll), old = x; x = x * c + y * s; y = y * c - old * s; }
  if (p.egg) {
    const [a, b, c] = p.egg;
    const near = long(x / a, y / b, z / c), far = long(x / (a * a), y / (b * b), z / (c * c));
    return far < 1e-9 ? -Math.min(a, b, c) : (near * (near - 1)) / far;
  }
  if (p.ring) {
    const [a, b, thick] = p.ring, k = Math.hypot(x / a, y / b) || 1e-9;
    return Math.hypot(Math.hypot(x, y) * (1 - 1 / k), z) - thick;
  }
  const round = p.round ?? 0.1, [a, b, c] = p.box!;
  const qx = Math.abs(x) - a + round, qy = Math.abs(y) - b + round, qz = Math.abs(z) - c + round;
  return long(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - round;
}

/** Distance to all parts melted together. */
export function distance(parts: readonly Part[], x: number, y: number, z: number): number {
  let d = Infinity;
  for (const p of parts) {
    if (p.paint) continue;
    const e = away(p, x, y, z), k = p.melt ?? 0.08;
    if (p.cut) { const h = clamp(0.5 - (0.5 * (d + e)) / k); d = d + (-e - d) * h + k * h * (1 - h); continue; }
    if (d === Infinity) { d = e; continue; }
    const h = clamp(0.5 + (0.5 * (d - e)) / k);
    d = d + (e - d) * h - k * h * (1 - h);
  }
  return d;
}

/** Colour and movement of a spot on the surface: the nearest parts, softly mixed. */
function skin(parts: readonly Part[], x: number, y: number, z: number, soft: number): number[] {
  const out = [0, 0, 0, 0, 0, 0];
  let d = Infinity;
  for (const p of parts) {
    const e = away(p, x, y, z);
    if (p.cut && Math.abs(e) > soft * 2) continue;
    const near = p.paint || p.cut ? clamp(0.5 - e / soft) : d === Infinity ? 1 : clamp(0.5 + (d - e) / soft);
    if (!p.paint && !p.cut) d = Math.min(d, e);
    const [r, g, b] = rgb(p.color);
    const side = p.both ? Math.sign(x) || 1 : 1;
    const mine = p.paint || p.cut ? [r, g, b, out[3]!, out[4]!, out[5]!] : [r, g, b, (p.leg ?? 0) * side, p.head ?? 0, p.tail ?? 0];
    for (let i = 0; i < 6; i++) out[i]! += (mine[i]! - out[i]!) * near;
  }
  return out;
}

export function makeClay({ parts, cell }: Recipe): Clay {
  // The box around everything.
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) {
    if (p.paint || p.cut) continue;
    const big = p.egg ? Math.max(...p.egg) : p.box ? Math.hypot(...p.box) : p.ring ? Math.max(p.ring[0], p.ring[1]) + p.ring[2] : Math.max(p.r!, p.r2 ?? 0);
    for (const at of p.to ? [p.at, p.to] : [p.at]) {
      for (let i = 0; i < 3; i++) {
        low[i] = Math.min(low[i]!, at[i]! - big, i === 0 && p.both ? -at[i]! - big : Infinity);
        high[i] = Math.max(high[i]!, at[i]! + big);
      }
    }
  }
  const [nx, ny, nz] = [0, 1, 2].map((i) => Math.ceil((high[i]! - low[i]!) / cell) + 5) as P3;
  const start = low.map((n) => n - cell * 2);
  const at = (i: number, j: number, k: number): number => i + nx * (j + ny * k);
  const field = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        field[at(i, j, k)] = distance(parts, start[0]! + i * cell, start[1]! + j * cell, start[2]! + k * cell);
      }
    }
  }

  // One point in every little cube that the surface goes through.
  const dots = new Int32Array(field.length).fill(-1);
  const place: number[] = [], index: number[] = [];
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        let sx = 0, sy = 0, sz = 0, n = 0;
        for (let c = 0; c < 8; c++) {
          for (const bit of [1, 2, 4]) {
            if (c & bit) continue;
            const a = [c & 1, (c >> 1) & 1, (c >> 2) & 1], b = c | bit;
            const da = field[at(i + a[0]!, j + a[1]!, k + a[2]!)]!, db = field[at(i + (b & 1), j + ((b >> 1) & 1), k + ((b >> 2) & 1))]!;
            if (da < 0 === db < 0) continue;
            const t = da / (da - db);
            sx += a[0]! + (bit === 1 ? t : 0); sy += a[1]! + (bit === 2 ? t : 0); sz += a[2]! + (bit === 4 ? t : 0);
            n++;
          }
        }
        if (!n) continue;
        dots[at(i, j, k)] = place.length / 3;
        place.push(start[0]! + (i + sx / n) * cell, start[1]! + (j + sy / n) * cell, start[2]! + (k + sz / n) * cell);
      }
    }
  }
  // Four neighbours make a square across every line that crosses the surface.
  const square = (a: number, b: number, c: number, d: number, turn: boolean): void => {
    const [p, q, r, s] = [dots[a]!, dots[b]!, dots[c]!, dots[d]!];
    if (turn) index.push(p, r, q, p, s, r); else index.push(p, q, r, p, r, s);
  };
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const here = field[at(i, j, k)]! < 0;
        if (here !== field[at(i + 1, j, k)]! < 0) square(at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k), !here);
        if (here !== field[at(i, j + 1, k)]! < 0) square(at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1), !here);
        if (here !== field[at(i, j, k + 1)]! < 0) square(at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k), !here);
      }
    }
  }

  const count = place.length / 3;
  const normal = new Float32Array(count * 3), color = new Float32Array(count * 4), bend = new Float32Array(count * 3);
  const e = cell * 0.25;
  for (let i = 0; i < count; i++) {
    let x = place[i * 3]!, y = place[i * 3 + 1]!, z = place[i * 3 + 2]!, gx = 0, gy = 0, gz = 0;
    for (let round = 0; round < 3; round++) {
      gx = distance(parts, x + e, y, z) - distance(parts, x - e, y, z);
      gy = distance(parts, x, y + e, z) - distance(parts, x, y - e, z);
      gz = distance(parts, x, y, z + e) - distance(parts, x, y, z - e);
      const k = 1 / (Math.hypot(gx, gy, gz) || 1);
      gx *= k; gy *= k; gz *= k;
      if (round === 2) break;
      // Onto the real surface, but never far, so no triangle turns over.
      const d = Math.max(-cell * 0.3, Math.min(cell * 0.3, distance(parts, x, y, z)));
      x -= gx * d; y -= gy * d; z -= gz * d;
    }
    place[i * 3] = x; place[i * 3 + 1] = y; place[i * 3 + 2] = z;
    normal.set([gx, gy, gz], i * 3);
    // Folds: is there clay close in front of this spot?
    let fold = 0;
    for (const [far, much] of [[0.5, 0.5], [1.2, 0.35], [2.5, 0.2]] as const) {
      const h = far * cell * 1.6;
      fold += much * clamp(1 - distance(parts, x + gx * h, y + gy * h, z + gz * h) / h);
    }
    const s = skin(parts, x, y, z, cell * 0.7);
    color.set([s[0]!, s[1]!, s[2]!, 1 - clamp(fold)], i * 4);
    bend.set([s[3]!, s[4]!, s[5]!], i * 3);
  }
  return { place: new Float32Array(place), normal, color, bend, index: new Uint32Array(index) };
}
