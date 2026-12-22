import { ISLAND_DEPTH, ISLAND_RADIUS, SOFT_BOUNCE } from '../data/numbers.ts';
import { thing } from '../data/things.ts';
import type { Body, World } from '../world/world.ts';
import { mover, together, type Mover } from './glue.ts';

/** One place where two balls, or a ball and the island, touch. */
export interface Touch {
  a: Body;
  b: Body | null; // null is the island
  ma: Mover; mb: Mover | null; // what moves: the thing, or its whole lump
  nx: number; ny: number; nz: number; // points away from b, towards a
  depth: number; // how far they overlap
  // From each middle point to the place they touch.
  ax: number; ay: number; az: number;
  bx: number; by: number; bz: number;
  // Two directions along the surface, for grip.
  sx: number; sy: number; sz: number;
  tx: number; ty: number; tz: number;
  massN: number; massS: number; massT: number;
  bounceTo: number; // wanted speed apart after the hit
  hit: number; // how fast they came together
  goS: number; goT: number; // wanted speed along the surface: walking feet
  pushN: number; pushS: number; pushT: number;
}

const OVERLAP_OK = 0.01; // a little overlap keeps resting things calm
const PUSH_PART = 0.2; // part of the overlap taken away in one small step
const PUSH_MOST = 0.1; // units in one small step
const DEEP = 0.1; // deeper than this in the island is urgent
const DEEP_PART = 0.6;
const BOUNCE_FROM = 1; // slower hits do not bounce
const ROUNDS = 6;

const pool: Touch[] = [];
let used = 0;

function touch(
  a: Body, b: Body | null,
  nx: number, ny: number, nz: number, depth: number,
  px: number, py: number, pz: number,
): void {
  const t = (pool[used] ??= {} as Touch);
  used++;
  t.a = a; t.b = b; t.nx = nx; t.ny = ny; t.nz = nz; t.depth = depth;
  const ma = (t.ma = mover(a)), mb = (t.mb = b && mover(b));
  t.ax = px - ma.x; t.ay = py - ma.y; t.az = pz - ma.z;
  if (mb) { t.bx = px - mb.x; t.by = py - mb.y; t.bz = pz - mb.z; } else { t.bx = t.by = t.bz = 0; }
}

// World places of all balls of all bodies, filled once per small step.
const place = new WeakMap<Body, Float64Array>();

export function placeBalls(body: Body): Float64Array {
  let p = place.get(body);
  if (!p) place.set(body, (p = new Float64Array(body.balls.length * 3)));
  const { qx, qy, qz, qw } = body;
  for (let i = 0; i < body.balls.length; i++) {
    const { x, y, z } = body.balls[i]!;
    const ux = 2 * (qy * z - qz * y), uy = 2 * (qz * x - qx * z), uz = 2 * (qx * y - qy * x);
    p[i * 3] = body.x + x + qw * ux + qy * uz - qz * uy;
    p[i * 3 + 1] = body.y + y + qw * uy + qz * ux - qx * uz;
    p[i * 3 + 2] = body.z + z + qw * uz + qx * uy - qy * ux;
  }
  return p;
}

// The island seen from the side: flat top, and a slope from the edge to the tip below.
const slope = Math.hypot(ISLAND_RADIUS, ISLAND_DEPTH);
const slopeOut = ISLAND_DEPTH / slope, slopeDown = -ISLAND_RADIUS / slope;
const TOP_LAYER = 1.5; // a ball no deeper than this is pushed back up, not out

function touchIsland(body: Body, x: number, y: number, z: number, r: number): void {
  if (y >= r || y < -ISLAND_DEPTH - r) return;
  const out = Math.hypot(x, z);
  if (out >= ISLAND_RADIUS + r) return;
  const dx = out > 1e-6 ? x / out : 1, dz = out > 1e-6 ? z / out : 0;

  let no: number, ny: number, gap: number; // normal (outwards, up) and distance
  const beside = (out - ISLAND_RADIUS) * slopeOut + y * slopeDown; // above 0 is outside
  if (out <= ISLAND_RADIUS && y > -TOP_LAYER && (y >= 0 || beside < 0)) {
    no = 0; ny = 1; gap = y;
  } else {
    // Along the slope: 0 at the edge, 1 at the tip.
    const along = ((ISLAND_RADIUS - out) * ISLAND_RADIUS - y * ISLAND_DEPTH) / (slope * slope);
    if (along <= 0) {
      const eo = out - ISLAND_RADIUS;
      gap = Math.hypot(eo, y);
      if (gap < 1e-9) { no = 0; ny = 1; } else { no = eo / gap; ny = y / gap; }
    } else {
      no = slopeOut; ny = slopeDown; gap = beside;
    }
  }
  const depth = r - gap;
  if (depth <= 0) return;
  const nx = no * dx, nz = no * dz;
  touch(body, null, nx, ny, nz, depth, x - nx * r, y - ny * r, z - nz * r);
}

/** Finds every place where two things touch. Starts a new list of touches. */
export function findPairs(world: World): void {
  used = 0;
  const { bodies } = world;
  for (const b of bodies) if (!b.leaving) placeBalls(b);

  // First whole things, then only the balls of pairs that are close.
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i]!;
    if (a.leaving) continue;
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j]!;
      if (b.leaving || (a.rooted && b.rooted) || together(a, b)) continue;
      const reach = a.reach + b.reach;
      const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
      if (dx * dx + dy * dy + dz * dz < reach * reach) touchPair(a, b);
    }
  }
}

/**
 * Adds every place where something touches the island. This runs after things
 * are pushed off each other, so the ground always has the last word.
 */
export function findGround(world: World): void {
  for (const b of world.bodies) {
    if (b.leaving || b.rooted || b.y > b.reach) continue;
    const p = placeBalls(b);
    for (let i = 0; i < b.balls.length; i++) {
      touchIsland(b, p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!, b.balls[i]!.r);
    }
  }
}

function touchPair(a: Body, b: Body): void {
  const pa = place.get(a)!, pb = place.get(b)!;
  for (let i = 0; i < a.balls.length; i++) {
    const ra = a.balls[i]!.r;
    const x = pa[i * 3]!, y = pa[i * 3 + 1]!, z = pa[i * 3 + 2]!;
    for (let j = 0; j < b.balls.length; j++) {
      const rb = b.balls[j]!.r;
      const dx = x - pb[j * 3]!, dy = y - pb[j * 3 + 1]!, dz = z - pb[j * 3 + 2]!;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= (ra + rb) * (ra + rb)) continue;
      const d = Math.sqrt(d2);
      const depth = ra + rb - d;
      const nx = d > 1e-6 ? dx / d : 0, ny = d > 1e-6 ? dy / d : 1, nz = d > 1e-6 ? dz / d : 0;
      const half = ra - depth / 2;
      touch(a, b, nx, ny, nz, depth, x - nx * half, y - ny * half, z - nz * half);
    }
  }
}

/** How much a push of 1 at (rx,ry,rz) in direction n changes the speed there. */
function ease(b: Mover, rx: number, ry: number, rz: number, nx: number, ny: number, nz: number): number {
  if (b.rooted) return 0;
  const cx = ry * nz - rz * ny, cy = rz * nx - rx * nz, cz = rx * ny - ry * nx;
  const m = b.spinInvNow;
  return 1 / b.weight
    + cx * (m[0]! * cx + m[1]! * cy + m[2]! * cz)
    + cy * (m[3]! * cx + m[4]! * cy + m[5]! * cz)
    + cz * (m[6]! * cx + m[7]! * cy + m[8]! * cz);
}

const easeBoth = (t: Touch, nx: number, ny: number, nz: number): number =>
  ease(t.ma, t.ax, t.ay, t.az, nx, ny, nz) + (t.mb ? ease(t.mb, t.bx, t.by, t.bz, nx, ny, nz) : 0);

/** Pushes a body: `jx,jy,jz` at (rx,ry,rz). Changes speed, not place. */
function kick(b: Mover, rx: number, ry: number, rz: number, jx: number, jy: number, jz: number): void {
  if (b.rooted) return;
  b.vx += jx / b.weight; b.vy += jy / b.weight; b.vz += jz / b.weight;
  const cx = ry * jz - rz * jy, cy = rz * jx - rx * jz, cz = rx * jy - ry * jx;
  const m = b.spinInvNow;
  b.wx += m[0]! * cx + m[1]! * cy + m[2]! * cz;
  b.wy += m[3]! * cx + m[4]! * cy + m[5]! * cz;
  b.wz += m[6]! * cx + m[7]! * cy + m[8]! * cz;
}

/** The same push, but on place and turn. Speeds stay as they are. */
function shove(b: Mover, rx: number, ry: number, rz: number, jx: number, jy: number, jz: number): void {
  if (b.rooted) return;
  b.x += jx / b.weight; b.y += jy / b.weight; b.z += jz / b.weight;
  const cx = ry * jz - rz * jy, cy = rz * jx - rx * jz, cz = rx * jy - ry * jx;
  const m = b.spinInvNow;
  turn(b,
    m[0]! * cx + m[1]! * cy + m[2]! * cz,
    m[3]! * cx + m[4]! * cy + m[5]! * cz,
    m[6]! * cx + m[7]! * cy + m[8]! * cz);
}

/** Turns a body by a small angle around each direction. */
export function turn(b: Mover, x: number, y: number, z: number): void {
  const { qx, qy, qz, qw } = b;
  let nx = qx + 0.5 * (x * qw + y * qz - z * qy);
  let ny = qy + 0.5 * (y * qw + z * qx - x * qz);
  let nz = qz + 0.5 * (z * qw + x * qy - y * qx);
  let nw = qw - 0.5 * (x * qx + y * qy + z * qz);
  const k = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw);
  b.qx = nx * k; b.qy = ny * k; b.qz = nz * k; b.qw = nw * k;
}

/**
 * Pushes apart what overlaps, for all touches from number `first` on.
 * This adds no speed, so it cannot explode. Returns the number of touches.
 */
export function pushApart(first: number): number {
  for (let i = first; i < used; i++) {
    const t = pool[i]!;
    t.massN = 1 / easeBoth(t, t.nx, t.ny, t.nz);
    if (t.depth <= OVERLAP_OK) continue;
    const over = t.depth - OVERLAP_OK;
    const push = !t.b && over > DEEP ? over * DEEP_PART : Math.min(over * PUSH_PART, PUSH_MOST);
    const j = push * t.massN;
    shove(t.ma, t.ax, t.ay, t.az, t.nx * j, t.ny * j, t.nz * j);
    if (t.mb) shove(t.mb, t.bx, t.by, t.bz, -t.nx * j, -t.ny * j, -t.nz * j);
  }
  return used;
}

/** Speed of a against b at the place they touch, along a direction. */
function speedAlong(t: Touch, x: number, y: number, z: number): number {
  const { ma: a, mb: b } = t;
  let s = x * (a.vx + a.wy * t.az - a.wz * t.ay)
    + y * (a.vy + a.wz * t.ax - a.wx * t.az)
    + z * (a.vz + a.wx * t.ay - a.wy * t.ax);
  if (b) {
    s -= x * (b.vx + b.wy * t.bz - b.wz * t.by)
      + y * (b.vy + b.wz * t.bx - b.wx * t.bz)
      + z * (b.vz + b.wx * t.by - b.wy * t.bx);
  }
  return s;
}

function kickBoth(t: Touch, x: number, y: number, z: number): void {
  kick(t.ma, t.ax, t.ay, t.az, x, y, z);
  if (t.mb) kick(t.mb, t.bx, t.by, t.bz, -x, -y, -z);
}

/** Works out the new speeds: no moving into each other, bounce, and grip. */
export function newSpeeds(): void {
  for (let i = 0; i < used; i++) {
    const t = pool[i]!;
    // Any direction along the surface, then the one square to it.
    if (Math.abs(t.nx) < 0.7) {
      const k = 1 / Math.hypot(t.ny, t.nz);
      t.sx = 0; t.sy = t.nz * k; t.sz = -t.ny * k;
    } else {
      const k = 1 / Math.hypot(t.nx, t.nz);
      t.sx = -t.nz * k; t.sy = 0; t.sz = t.nx * k;
    }
    t.tx = t.ny * t.sz - t.nz * t.sy; t.ty = t.nz * t.sx - t.nx * t.sz; t.tz = t.nx * t.sy - t.ny * t.sx;
    t.massS = 1 / easeBoth(t, t.sx, t.sy, t.sz);
    t.massT = 1 / easeBoth(t, t.tx, t.ty, t.tz);
    t.pushN = t.pushS = t.pushT = 0;
    const speed = speedAlong(t, t.nx, t.ny, t.nz);
    t.hit = -speed;
    // Walking: the feet try to move over the ground at the wanted speed.
    // Grip limits this too, so nobody walks up a slope they would slide down.
    let gx = 0, gz = 0;
    if (t.ny > 0.5 && t.a.limp <= 0) { gx += t.a.goX; gz += t.a.goZ; }
    if (t.b && t.ny < -0.5 && t.b.limp <= 0) { gx -= t.b.goX; gz -= t.b.goZ; }
    t.goS = gx * t.sx + gz * t.sz; t.goT = gx * t.tx + gz * t.tz;
    let bounce = t.b ? Math.max(t.a.bounce, t.b.bounce) : t.a.bounce;
    if (t.b && (thing(t.a.kind).soft || thing(t.b.kind).soft)) bounce = Math.max(bounce, SOFT_BOUNCE);
    t.bounceTo = speed < -BOUNCE_FROM ? -speed * bounce : 0;
  }
  for (let round = 0; round < ROUNDS; round++) {
    for (let i = 0; i < used; i++) {
      const t = pool[i]!;
      const wantN = Math.max(0, t.pushN + (t.bounceTo - speedAlong(t, t.nx, t.ny, t.nz)) * t.massN);
      const dn = wantN - t.pushN;
      t.pushN = wantN;
      kickBoth(t, t.nx * dn, t.ny * dn, t.nz * dn);

      // Grip can only be so strong: grip x how hard they are pressed together.
      const most = (t.b ? Math.min(t.a.grip, t.b.grip) : t.a.grip) * t.pushN;
      let s = t.pushS + (t.goS - speedAlong(t, t.sx, t.sy, t.sz)) * t.massS;
      let u = t.pushT + (t.goT - speedAlong(t, t.tx, t.ty, t.tz)) * t.massT;
      const grip = Math.hypot(s, u);
      if (grip > most) { s *= most / grip; u *= most / grip; }
      const ds = s - t.pushS, du = u - t.pushT;
      t.pushS = s; t.pushT = u;
      kickBoth(t, t.sx * ds + t.tx * du, t.sy * ds + t.ty * du, t.sz * ds + t.tz * du);
    }
  }
}

/** Calls `see` for each touch of this small step. */
export function eachTouch(see: (t: Touch) => void): void {
  for (let i = 0; i < used; i++) see(pool[i]!);
}

/** Smallest gap between two things. Counting stops at `most`. */
export function gapBetween(a: Body, b: Body, most: number): number {
  const far = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) - a.reach - b.reach;
  if (far > most) return most;
  const pa = placeBalls(a), pb = placeBalls(b);
  let gap = most;
  for (let i = 0; i < a.balls.length; i++) {
    for (let j = 0; j < b.balls.length; j++) {
      gap = Math.min(gap, Math.hypot(
        pa[i * 3]! - pb[j * 3]!, pa[i * 3 + 1]! - pb[j * 3 + 1]!, pa[i * 3 + 2]! - pb[j * 3 + 2]!,
      ) - a.balls[i]!.r - b.balls[j]!.r);
    }
  }
  return gap;
}

/** Gap between a thing and a point. */
export function gapToPoint(b: Body, x: number, y: number, z: number): number {
  const p = placeBalls(b);
  let gap = Infinity;
  for (let i = 0; i < b.balls.length; i++) {
    gap = Math.min(gap, Math.hypot(p[i * 3]! - x, p[i * 3 + 1]! - y, p[i * 3 + 2]! - z) - b.balls[i]!.r);
  }
  return gap;
}
