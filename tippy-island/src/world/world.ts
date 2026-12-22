import { BOUNCE, GRIP, ISLAND_RADIUS, MAX_THINGS, SKY_HEIGHT } from '../data/numbers.ts';
import { kinds, thing, type Kind } from '../data/things.ts';
import { say, type GameEvent } from './events.ts';

/** One hard body built from balls. Position is its middle point (centre of weight). */
export interface Body {
  id: number;
  kind: Kind;
  weight: number;
  bounce: number;
  grip: number;
  stands: boolean;
  balls: { x: number; y: number; z: number; r: number }[]; // from the middle point
  middle: number; // height of the middle point above the feet
  reach: number; // everything is within this distance of the middle point
  spinInv: number[]; // inverse inertia in the body's own directions, 3x3
  spinInvNow: number[]; // the same, turned the way the body is turned now

  x: number; y: number; z: number;
  qx: number; qy: number; qz: number; qw: number;
  vx: number; vy: number; vz: number;
  wx: number; wy: number; wz: number;
  // Where it was one step ago, so the picture can glide between steps.
  old: { x: number; y: number; z: number; qx: number; qy: number; qz: number; qw: number };

  offGround: number; // seconds since it last stood on the island
  limp: number; // seconds left without the standing force
  leaving: boolean; // jumping off because the island is full
}

export interface World {
  time: number;
  nextId: number;
  luck: number; // state of the one random number maker
  bodies: Body[]; // oldest first
  events: GameEvent[];
  hand: { id: number; x: number; y: number; z: number } | null;
  // Degrees. (x, z) points to the side that is down.
  tilt: { x: number; z: number; speedX: number; speedZ: number };
}

export function makeWorld(startNumber: number): World {
  return {
    time: 0,
    nextId: 1,
    luck: startNumber >>> 0,
    bodies: [],
    events: [],
    hand: null,
    tilt: { x: 0, z: 0, speedX: 0, speedZ: 0 },
  };
}

/** The one random number maker: 0 to 1. Same start number, same luck. */
export function random(world: World): number {
  world.luck = (world.luck + 0x6d2b79f5) >>> 0;
  let t = world.luck;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function makeBody(id: number, kind: Kind): Body {
  const spec = thing(kind);

  // Each ball weighs as much as its volume says.
  let total = 0, mx = 0, my = 0, mz = 0;
  for (const [x, y, z, r] of spec.balls) {
    const part = r ** 3;
    total += part;
    mx += x * part; my += y * part; mz += z * part;
  }
  mx /= total; my /= total; mz /= total;
  const balls = spec.balls.map(([x, y, z, r]) => ({ x: x - mx, y: y - my, z: z - mz, r }));

  // How hard it is to spin around each direction.
  let xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0, reach = 0;
  for (const b of balls) {
    const m = (spec.weight * b.r ** 3) / total;
    const own = 0.4 * m * b.r * b.r;
    xx += own + m * (b.y * b.y + b.z * b.z);
    yy += own + m * (b.x * b.x + b.z * b.z);
    zz += own + m * (b.x * b.x + b.y * b.y);
    xy -= m * b.x * b.y; xz -= m * b.x * b.z; yz -= m * b.y * b.z;
    reach = Math.max(reach, Math.hypot(b.x, b.y, b.z) + b.r);
  }
  const a = yy * zz - yz * yz, b = xz * yz - xy * zz, c = xy * yz - xz * yy;
  const det = xx * a + xy * b + xz * c;
  const spinInv = [
    a / det, b / det, c / det,
    b / det, (xx * zz - xz * xz) / det, (xy * xz - xx * yz) / det,
    c / det, (xy * xz - xx * yz) / det, (xx * yy - xy * xy) / det,
  ];

  return {
    id, kind, weight: spec.weight, bounce: BOUNCE, grip: GRIP, stands: spec.stands,
    balls, middle: my, reach, spinInv, spinInvNow: spinInv.slice(),
    x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1,
    vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0,
    old: { x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1 },
    offGround: Infinity, limp: 0, leaving: false,
  };
}

/** Things on their way down past the edge no longer count. */
const isHere = (b: Body): boolean => !b.leaving && b.y > -2;

/** Puts a thing with its feet at (x, feet, z), turned by `turn` radians. */
export function addThing(world: World, kind: Kind, x: number, feet: number, z: number, turn = 0): Body {
  const here = world.bodies.filter(isHere);
  if (here.length >= MAX_THINGS) {
    const oldest = here.find((b) => b.id !== world.hand?.id);
    if (oldest) jumpOff(world, oldest);
  }
  const body = makeBody(world.nextId++, kind);
  body.x = x; body.y = feet + body.middle; body.z = z;
  body.qy = Math.sin(turn / 2); body.qw = Math.cos(turn / 2);
  body.old = { x: body.x, y: body.y, z: body.z, qx: 0, qy: body.qy, qz: 0, qw: body.qw };
  world.bodies.push(body);
  return body;
}

/** One hop from wherever it is to past the edge. It touches nothing on the way. */
function jumpOff(world: World, body: Body): void {
  const out = Math.hypot(body.x, body.z);
  const angle = out > 0.1 ? Math.atan2(body.z, body.x) : random(world) * Math.PI * 2;
  const speed = Math.max(3, ISLAND_RADIUS + 3 - out); // it is in the air for about 1 s
  body.leaving = true;
  body.vx = Math.cos(angle) * speed; body.vz = Math.sin(angle) * speed; body.vy = 11;
  body.wx = body.wy = body.wz = 0;
  say(world, 'jumpedOff', body.id);
}

export function countThings(world: World): number {
  let n = 0;
  for (const b of world.bodies) if (isHere(b)) n++;
  return n;
}

export const findBody = (world: World, id: number): Body | undefined =>
  world.bodies.find((b) => b.id === id);

/** The island a visit starts with. The places are chosen so it starts in balance. */
export function startIsland(world: World): void {
  addThing(world, 'house', -4.5, 0, -4, 0.5);
  addThing(world, 'tree', 5.5, 0, -5);
  addThing(world, 'tree', 7.5, 0, -2);
  addThing(world, 'tree', -8, 0, 4);
  addThing(world, 'rock', 4.5, 0, 5);
  addThing(world, 'cow', 1.5, 0, 7, 1);
  addThing(world, 'chicken', -3, 0, 3, 2);
  addThing(world, 'chicken', -1.5, 0, 4.5, -1);
  addThing(world, 'wolf', 3, 0, -4, -0.6);
}

/**
 * Drops a normal-sized thing from the sky. Of a few lucky places it takes the
 * one that keeps the island most in balance, because 30 things dropped just
 * anywhere are heavy enough to tip each other off.
 */
export function dropFromSky(world: World): Body {
  const normal = kinds.filter((k) => k !== 'giantCow');
  const kind = normal[Math.floor(random(world) * normal.length)]!;
  let pushX = 0, pushZ = 0;
  for (const b of world.bodies) {
    if (!isHere(b)) continue;
    pushX += b.weight * b.x; pushZ += b.weight * b.z;
  }
  let best = { x: 0, z: 0, push: Infinity };
  for (let i = 0; i < 8; i++) {
    const out = Math.sqrt(random(world)) * (ISLAND_RADIUS - 3);
    const angle = random(world) * Math.PI * 2;
    const x = Math.cos(angle) * out, z = Math.sin(angle) * out;
    const push = Math.hypot(pushX + thing(kind).weight * x, pushZ + thing(kind).weight * z);
    if (push < best.push) best = { x, z, push };
  }
  return addThing(world, kind, best.x, SKY_HEIGHT, best.z, random(world) * Math.PI * 2);
}
