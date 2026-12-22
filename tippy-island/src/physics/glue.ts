import { LUMP_LIMIT } from '../data/numbers.ts';
import { thing } from '../data/things.ts';
import { say } from '../world/events.ts';
import { lowest, reshape, type Body, type World } from '../world/world.ts';
import { eachTouch, placeBalls } from './bump.ts';

// Two glued things become one hard body. There are no joints that could shake
// or break: a lump moves as one, and its parts only follow.

/** Anything that moves as one piece: a thing alone, or a lump. */
export interface Mover {
  x: number; y: number; z: number; // the middle point
  qx: number; qy: number; qz: number; qw: number;
  vx: number; vy: number; vz: number;
  wx: number; wy: number; wz: number;
  weight: number;
  spinInv: number[]; // inverse inertia, see Body
  spinInvNow: number[];
  rooted: boolean;
  offGround: number;
}

interface Pose { x: number; y: number; z: number; qx: number; qy: number; qz: number; qw: number }

/** One place where two parts are glued, as each part sees it (see `spotOn`). */
export interface Glue { a: Body; b: Body; onA: Spot; onB: Spot }
type Spot = [number, number, number];

export interface Lump extends Mover {
  parts: Body[];
  poses: Pose[]; // where each part sits, as the lump sees it
  glue: Glue[]; // always one less than there are parts, so it never makes a ring
  heat: number; // seconds it has been burning
  think: number; // seconds until weak wings try another hop
}

/** What moves when you push this thing. */
export const mover = (b: Body): Mover => b.lump ?? b;
/** The thing and everything glued to it. */
export const lumpOf = (b: Body): Body[] => b.lump?.parts ?? [b];
export const together = (a: Body, b: Body): boolean => a === b || (a.lump !== null && a.lump === b.lump);
export const isHeld = (world: World, b: Body): boolean =>
  world.hand !== null && (b.id === world.hand.id || (b.lump !== null && b.lump.parts.some((p) => p.id === world.hand!.id)));

export const liftOf = (parts: readonly Body[]): number => parts.reduce((sum, b) => sum + b.weight * b.lift, 0);
/** Are all wings together strong enough for the whole lump? */
export const canFly = (l: Lump): boolean => liftOf(l.parts) > l.weight * 1.05;

/** Animals of this lump that stand on their own feet and want to go somewhere. */
export const minds = (lump: Lump): Body[] =>
  lump.parts.filter((p) => thing(p.kind).legs && p.flat <= 0 && p.offGround < 0.3);

/** Turns a vector the way a pose is turned. */
function turned(q: Pose, x: number, y: number, z: number): Spot {
  const ux = 2 * (q.qy * z - q.qz * y), uy = 2 * (q.qz * x - q.qx * z), uz = 2 * (q.qx * y - q.qy * x);
  return [
    x + q.qw * ux + q.qy * uz - q.qz * uy,
    y + q.qw * uy + q.qz * ux - q.qx * uz,
    z + q.qw * uz + q.qx * uy - q.qy * ux,
  ];
}
const back = (q: Pose): Pose => ({ ...q, qx: -q.qx, qy: -q.qy, qz: -q.qz });

// A spot on a part is measured from its feet, in parts of its size. So the
// glue stays at the same place on the cow when the cow grows or goes flat.
const wide = (b: Body): number => b.size * (b.flat > 0 ? 1.2 : 1);
const tall = (b: Body): number => b.size * (b.flat > 0 ? 0.25 : 1);

function spotOn(b: Body, x: number, y: number, z: number): Spot {
  const [lx, ly, lz] = turned(back(b), x - b.x, y - b.y, z - b.z);
  return [lx / wide(b), (ly + b.middle) / tall(b), lz / wide(b)];
}

/** Where a spot is, measured from the middle point of its part. */
export const spotInside = (b: Body, [x, y, z]: Spot): Spot => [x * wide(b), y * tall(b) - b.middle, z * wide(b)];

/** Where a spot on a part is in the world now. */
export function spotNow(b: Body, spot: Spot): Spot {
  const [tx, ty, tz] = turned(b, ...spotInside(b, spot));
  return [b.x + tx, b.y + ty, b.z + tz];
}

/** Puts the parts where the lump is now, and gives them its speed. */
export function follow(lump: Lump): void {
  for (let i = 0; i < lump.parts.length; i++) {
    const b = lump.parts[i]!, p = lump.poses[i]!;
    const [rx, ry, rz] = turned(lump, p.x, p.y, p.z);
    b.x = lump.x + rx; b.y = lump.y + ry; b.z = lump.z + rz;
    const { qx, qy, qz, qw } = lump;
    b.qx = qw * p.qx + qx * p.qw + qy * p.qz - qz * p.qy;
    b.qy = qw * p.qy - qx * p.qz + qy * p.qw + qz * p.qx;
    b.qz = qw * p.qz + qx * p.qy - qy * p.qx + qz * p.qw;
    b.qw = qw * p.qw - qx * p.qx - qy * p.qy - qz * p.qz;
    b.vx = lump.vx + lump.wy * rz - lump.wz * ry;
    b.vy = lump.vy + lump.wz * rx - lump.wx * rz;
    b.vz = lump.vz + lump.wx * ry - lump.wy * rx;
    b.wx = lump.wx; b.wy = lump.wy; b.wz = lump.wz;
  }
}

/**
 * Adds all balls together and works out the new weight, middle point and
 * inertia. The parts stay where they are, and no speed or spin gets lost.
 */
function build(lump: Lump): void {
  const { parts } = lump;
  let weight = 0, x = 0, y = 0, z = 0, vx = 0, vy = 0, vz = 0;
  for (const b of parts) {
    weight += b.weight;
    x += b.x * b.weight; y += b.y * b.weight; z += b.z * b.weight;
    vx += b.vx * b.weight; vy += b.vy * b.weight; vz += b.vz * b.weight;
  }
  x /= weight; y /= weight; z /= weight;

  let xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0, lx = 0, ly = 0, lz = 0;
  for (const b of parts) {
    const p = placeBalls(b);
    let total = 0;
    for (const { r } of b.balls) total += r ** 3;
    b.balls.forEach(({ r }, i) => {
      const m = (b.weight * r ** 3) / total, own = 0.4 * m * r * r;
      const dx = p[i * 3]! - x, dy = p[i * 3 + 1]! - y, dz = p[i * 3 + 2]! - z;
      xx += own + m * (dy * dy + dz * dz);
      yy += own + m * (dx * dx + dz * dz);
      zz += own + m * (dx * dx + dy * dy);
      xy -= m * dx * dy; xz -= m * dx * dz; yz -= m * dy * dz;
      const rx = p[i * 3]! - b.x, ry = p[i * 3 + 1]! - b.y, rz = p[i * 3 + 2]! - b.z;
      const ux = b.vx + b.wy * rz - b.wz * ry, uy = b.vy + b.wz * rx - b.wx * rz, uz = b.vz + b.wx * ry - b.wy * rx;
      lx += m * (dy * uz - dz * uy) + own * b.wx;
      ly += m * (dz * ux - dx * uz) + own * b.wy;
      lz += m * (dx * uy - dy * ux) + own * b.wz;
    });
  }
  const a = yy * zz - yz * yz, d = xz * yz - xy * zz, c = xy * yz - xz * yy;
  const det = xx * a + xy * d + xz * c;
  const e = (xx * zz - xz * xz) / det, f = (xy * xz - xx * yz) / det, g = (xx * yy - xy * xy) / det;
  const inv = [a / det, d / det, c / det, d / det, e, f, c / det, f, g];

  Object.assign(lump, {
    weight, x, y, z, qx: 0, qy: 0, qz: 0, qw: 1,
    vx: vx / weight, vy: vy / weight, vz: vz / weight,
    wx: inv[0]! * lx + inv[1]! * ly + inv[2]! * lz,
    wy: inv[3]! * lx + inv[4]! * ly + inv[5]! * lz,
    wz: inv[6]! * lx + inv[7]! * ly + inv[8]! * lz,
    spinInv: inv, spinInvNow: inv.slice(),
    poses: parts.map((b) => ({ x: b.x - x, y: b.y - y, z: b.z - z, qx: b.qx, qy: b.qy, qz: b.qz, qw: b.qw })),
  });
  follow(lump);
}

/** Makes lumps (or lone things) out of parts that belonged together until now. */
function regroup(world: World, parts: Body[], glue: Glue[], heat: number): void {
  const left = new Set(parts);
  for (const start of parts) {
    if (!left.delete(start)) continue;
    const group = [start];
    for (const b of group) {
      for (const g of glue) {
        const other = g.a === b ? g.b : g.b === b ? g.a : null;
        if (other && left.delete(other)) group.push(other);
      }
    }
    if (group.length === 1) { start.lump = null; continue; }
    const lump: Lump = {
      x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0,
      weight: 0, spinInv: [], spinInvNow: [], rooted: false,
      offGround: Math.min(...group.map((b) => b.offGround)),
      parts: group, poses: [], glue: glue.filter((g) => group.includes(g.a)), heat, think: 0,
    };
    for (const b of group) b.lump = lump;
    build(lump);
    world.lumps.push(lump);
  }
}

function dissolve(world: World, lump: Lump): void {
  world.lumps.splice(world.lumps.indexOf(lump), 1);
}

/** Glues two things, or two lumps, exactly where they touch. */
export function join(world: World, a: Body, b: Body, x: number, y: number, z: number): boolean {
  if (together(a, b) || lumpOf(a).length + lumpOf(b).length > LUMP_LIMIT) return false;
  const parts = [...lumpOf(a), ...lumpOf(b)];
  const glue = [...(a.lump?.glue ?? []), ...(b.lump?.glue ?? []), { a, b, onA: spotOn(a, x, y, z), onB: spotOn(b, x, y, z) }];
  const heat = Math.max(a.lump?.heat ?? 0, b.lump?.heat ?? 0);
  for (const l of new Set([a.lump, b.lump])) if (l) dissolve(world, l);
  for (const p of parts) { p.rooted = false; p.chute = false; } // a glued tree comes out of the ground
  regroup(world, parts, glue, heat);
  return true;
}

/** Takes away some of the glue. What still holds together stays a lump. */
export function unglue(world: World, lump: Lump, gone: (g: Glue) => boolean): void {
  dissolve(world, lump);
  regroup(world, lump.parts, lump.glue.filter((g) => !gone(g)), lump.heat);
}

/** Takes one part out of its lump. */
export function detach(world: World, b: Body): void {
  if (b.lump) unglue(world, b.lump, (g) => g.a === b || g.b === b);
}

/** Works out a thing's shape again. In a lump, everything glued to it moves along. */
export function changeShape(b: Body): void {
  const { lump } = b;
  if (!lump) { reshape(b); return; }
  const low = (): number => Math.min(...lump.parts.map(lowest));
  const before = low();
  reshape(b);
  const done = new Set([b]);
  for (const p of done) {
    for (const g of lump.glue) {
      const other = g.a === p ? g.b : g.b === p ? g.a : null;
      if (!other || done.has(other)) continue;
      done.add(other); // a Set walks on over what is added while it walks
      const [x, y, z] = spotNow(p, g.a === p ? g.onA : g.onB);
      const [ox, oy, oz] = spotNow(other, g.a === p ? g.onB : g.onA);
      other.x += x - ox; other.y += y - oy; other.z += z - oz;
    }
  }
  const lift = Math.max(0, before - low()); // never into the ground
  for (const p of lump.parts) p.y += lift;
  build(lump);
}

/** Pushes a thing, so that alone it would get this much faster. A lump gets less, and turns. */
export function addSpeed(b: Body, x: number, y: number, z: number): void {
  if (b.rooted) return;
  if (!b.lump) { b.vx += x; b.vy += y; b.vz += z; return; }
  pushAt(b.lump, b, x * b.weight, y * b.weight, z * b.weight);
  follow(b.lump);
}

/** Pushes a mover at the middle of one of its parts. */
export function pushAt(m: Mover, b: Body, jx: number, jy: number, jz: number): void {
  m.vx += jx / m.weight; m.vy += jy / m.weight; m.vz += jz / m.weight;
  if (m === b) return;
  const rx = b.x - m.x, ry = b.y - m.y, rz = b.z - m.z;
  twist(m, ry * jz - rz * jy, rz * jx - rx * jz, rx * jy - ry * jx);
}

/** Turns a mover without moving it. */
export function twist(m: Mover, x: number, y: number, z: number): void {
  const i = m.spinInvNow;
  m.wx += i[0]! * x + i[1]! * y + i[2]! * z;
  m.wy += i[3]! * x + i[4]! * y + i[5]! * z;
  m.wz += i[6]! * x + i[7]! * y + i[8]! * z;
}

/** Speeds up a whole thing or lump evenly. */
export function addSpeedToAll(b: Body, x: number, y: number, z: number): void {
  const m = mover(b);
  if (m.rooted) return;
  m.vx += x; m.vy += y; m.vz += z;
  if (b.lump) follow(b.lump);
}

/** A sticky thing joins with the next thing it touches. Runs after every small step. */
export function stick(world: World): void {
  const sticky: { a: Body; b: Body; x: number; y: number; z: number }[] = [];
  eachTouch((t) => {
    if (!t.b || !(t.a.powers.has('sticky') || t.b.powers.has('sticky'))) return;
    const m = mover(t.a);
    sticky.push({ a: t.a, b: t.b, x: m.x + t.ax, y: m.y + t.ay, z: m.z + t.az });
  });
  for (const { a, b, x, y, z } of sticky) {
    if (together(a, b)) continue;
    const giver = a.powers.has('sticky') ? a : b.powers.has('sticky') ? b : null;
    if (!giver) continue; // one sticky power joins one thing
    const other = giver === a ? b : a;
    giver.powers.delete('sticky');
    // Glue does not hold on a wet thing, and it is used up on a full lump.
    const holds = !other.powers.has('water') && join(world, a, b, x, y, z);
    say(world, holds ? 'glued' : 'glueLost', giver, { from: other.id, count: lumpOf(giver).length, x, y, z });
  }
}
