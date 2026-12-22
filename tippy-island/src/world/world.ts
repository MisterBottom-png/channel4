import { FLAT_GRIP, ISLAND_RADIUS, MAX_THINGS, MOON_PULL, SKY_HEIGHT, WAVE_TIME } from '../data/numbers.ts';
import { stack, type Power } from '../data/powers.ts';
import { startKinds, thing, type Kind } from '../data/things.ts';
import { detach, isHeld, type Lump } from '../physics/glue.ts';
import { say, type GameEvent } from './events.ts';

/** One hard body built from balls. Position is its middle point (centre of weight). */
export interface Body {
  id: number;
  kind: Kind;
  // Worked out from the thing's own numbers and its powers, by reshape().
  size: number; // 1 is normal
  weight: number;
  bounce: number;
  lift: number;
  grip: number;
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

  lump: Lump | null; // what it is glued into
  powers: Map<Power, number>; // seconds left. The last one you added is last
  offGround: number; // seconds since it last stood on the island
  limp: number; // seconds left without the standing force
  leaving: boolean; // jumping off because the island is full
  wave: number; // seconds it still waves before it jumps
  gone: boolean; // no longer in the world
  rooted: boolean; // fixed to the ground
  fallen: boolean; // a smashed tree, never takes root again
  chute: boolean; // comes down on a parachute
  flat: number; // seconds left as a pancake
  heat: number; // seconds its unused glue has been burning
  soot: number; // seconds left black and smoking
  full: number; // seconds until it wants to eat again
  fuse: number; // seconds until it goes bang
  shout: number; // seconds until a loud thing makes its next sound

  // What happened to it, for the stickers.
  sky: boolean; // still falling from the sky
  slipped: boolean; // lost over the edge
  bounces: number; // without a stop
  rests: number; // seconds it has been lying on the ground
  fell: number; // its speed up or down one step ago
  knocked: { by: Body; at: number; how: 'hit' | 'shout' | 'bang'; hard: number } | null; // who pushed it last
  thrown: { at: number; x: number; z: number } | null; // when and where you let go of it

  // What it wants. Rules decide this, physics carries it out.
  goX: number; goZ: number; // wanted speed along the ground
  flyAt: number | null; // wanted height, when it is after something
  think: number; // seconds until it changes its mind
  heading: number; // radians, for walking and panic
  way: number; // radians, how far it strays from the circle when glued to another animal
  panic: number; // seconds of panic left
}

/** Something on the ground that is not a thing. */
export interface Mark {
  type: 'campfire' | 'puddle' | 'ball' | 'stump' | 'ash';
  x: number; z: number;
  left: number; // seconds
  power: Power | null; // for a ball
  size: number;
}

/** Two things that hit each other since the rules last ran. */
export interface Hit {
  a: Body; b: Body;
  nx: number; ny: number; nz: number; // points from b to a
  speed: number;
  soft: boolean; // one of them is soft, so nobody is hurt
}

export interface World {
  time: number;
  steps: number;
  nextId: number;
  luck: number; // state of the one random number maker
  kinds: Kind[]; // what may come from the sky: the start set, and prizes you have
  moon: boolean; // everything falls slowly
  bodies: Body[]; // oldest first
  lumps: Lump[];
  marks: Mark[];
  hits: Hit[];
  events: GameEvent[];
  said: number;
  returns: { kind: Kind; at: number }[]; // things that will drop from the sky again
  nextFew: number; // when the next parachute may come
  lastHouse: number; // when there last was a house
  refilled: number; // number of the last event the refill rule has read
  hand: { id: number; x: number; y: number; z: number } | null;
  // Degrees. (x, z) points to the side that is down.
  tilt: { x: number; z: number; speedX: number; speedZ: number };
}

export function makeWorld(startNumber: number): World {
  return {
    time: 0, steps: 0, nextId: 1, luck: startNumber >>> 0,
    kinds: [...startKinds], moon: false,
    bodies: [], lumps: [], marks: [], hits: [], events: [], said: 0, returns: [],
    nextFew: 0, lastHouse: 0, refilled: 0, hand: null,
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
export const chance = (world: World, part: number): boolean => random(world) < part;
export const between = (world: World, low: number, high: number): number => low + random(world) * (high - low);

/** Wet and icy: it cannot move and slides everywhere. */
export const frozen = (b: Body): boolean => b.powers.has('ice') && b.powers.has('water');

/** Height of the lowest point of a body. */
export function lowest(b: Body): number {
  const upX = 2 * (b.qx * b.qy + b.qw * b.qz), upY = 1 - 2 * (b.qx * b.qx + b.qz * b.qz);
  const upZ = 2 * (b.qy * b.qz - b.qw * b.qx);
  let low = Infinity;
  for (const p of b.balls) low = Math.min(low, b.y + upX * p.x + upY * p.y + upZ * p.z - p.r);
  return low;
}

/**
 * Works out a body's numbers again after its powers or shape changed.
 */
export function reshape(b: Body): void {
  const spec = thing(b.kind);
  const now = stack(b.powers.keys());
  const flat = b.flat > 0;

  const own = spec.balls.map(([x, y, z, r]) => (flat
    ? { x: x * 1.2, y: r * 0.25, z: z * 1.2, r: r * 0.25 }
    : { x, y, z, r }));
  // Each ball weighs as much as its volume says.
  let total = 0, mx = 0, my = 0, mz = 0;
  for (const { x, y, z, r } of own) {
    const part = r ** 3;
    total += part;
    mx += x * part; my += y * part; mz += z * part;
  }
  mx /= total; my /= total; mz /= total;

  const before = b.balls.length ? lowest(b) : b.y;
  b.size = now.size;
  b.weight = spec.weight * now.weight;
  b.bounce = now.bounce;
  b.lift = now.lift;
  b.grip = flat ? Math.min(FLAT_GRIP, now.grip) : now.grip;
  b.middle = my * now.size;
  b.balls = own.map(({ x, y, z, r }) => ({
    x: (x - mx) * now.size, y: (y - my) * now.size, z: (z - mz) * now.size, r: r * now.size,
  }));

  // Whatever way it lies, its lowest point stays where it was.
  const lift = before - lowest(b);
  b.y += lift; b.old.y += lift;

  // How hard it is to spin around each direction.
  let xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0, reach = 0;
  for (const p of b.balls) {
    const m = (b.weight * (p.r / now.size) ** 3) / total;
    const self = 0.4 * m * p.r * p.r;
    xx += self + m * (p.y * p.y + p.z * p.z);
    yy += self + m * (p.x * p.x + p.z * p.z);
    zz += self + m * (p.x * p.x + p.y * p.y);
    xy -= m * p.x * p.y; xz -= m * p.x * p.z; yz -= m * p.y * p.z;
    reach = Math.max(reach, Math.hypot(p.x, p.y, p.z) + p.r);
  }
  b.reach = reach;
  const a = yy * zz - yz * yz, d = xz * yz - xy * zz, c = xy * yz - xz * yy;
  const det = xx * a + xy * d + xz * c;
  b.spinInv = [
    a / det, d / det, c / det,
    d / det, (xx * zz - xz * xz) / det, (xy * xz - xx * yz) / det,
    c / det, (xy * xz - xx * yz) / det, (xx * yy - xy * xy) / det,
  ];
}

/** Things on their way down past the edge no longer count. */
export const isHere = (b: Body): boolean => !b.leaving && !b.gone && b.y > -2;

/** Puts a thing with its feet at (x, feet, z), turned by `turn` radians. */
export function addThing(world: World, kind: Kind, x: number, feet: number, z: number, turn = 0): Body {
  const here = world.bodies.filter(isHere);
  if (here.length >= MAX_THINGS) {
    const oldest = here.find((b) => !isHeld(world, b));
    if (oldest) jumpOff(world, oldest);
  }
  const qy = Math.sin(turn / 2), qw = Math.cos(turn / 2);
  const body: Body = {
    id: world.nextId++, kind,
    size: 1, weight: 1, bounce: 0, lift: 0, grip: 0, balls: [], middle: 0, reach: 0,
    spinInv: [], spinInvNow: new Array<number>(9).fill(0),
    x, y: feet, z, qx: 0, qy, qz: 0, qw,
    vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0,
    old: { x, y: feet, z, qx: 0, qy, qz: 0, qw },
    lump: null, powers: new Map(), offGround: Infinity, limp: 0,
    leaving: false, wave: 0, gone: false, rooted: false, fallen: false, chute: false,
    flat: 0, heat: 0, soot: 0, full: thing(kind).hunter || thing(kind).glutton ? between(world, 6, 12) : 0,
    goX: 0, goZ: 0, flyAt: null, think: 0, heading: turn, way: 0, panic: 0,
    fuse: Infinity, shout: 0, sky: false, slipped: false, bounces: 0, rests: 0, fell: 0, knocked: null, thrown: null,
  };
  reshape(body);
  world.bodies.push(body);
  return body;
}

/** Drops a thing from the sky. What goes bang comes on a parachute. */
export function fromSky(world: World, kind: Kind, x: number, z: number): Body {
  const b = addThing(world, kind, x, SKY_HEIGHT, z, random(world) * Math.PI * 2);
  b.sky = true;
  b.chute = thing(kind).bang ?? false;
  return b;
}

/** Takes a thing out of the world at once: eaten, burnt or broken. */
export function removeThing(world: World, body: Body): void {
  detach(world, body);
  body.gone = true;
  if (world.hand?.id === body.id) world.hand = null;
  const i = world.bodies.indexOf(body);
  if (i >= 0) world.bodies.splice(i, 1);
}

/** The island is full: it waves first. */
function jumpOff(world: World, body: Body): void {
  detach(world, body);
  body.leaving = true;
  body.rooted = false;
  body.wave = WAVE_TIME;
  body.vx = body.vy = body.vz = body.wx = body.wy = body.wz = 0;
  say(world, 'jumpedOff', body);
}

/** One hop from wherever it is to past the edge. It touches nothing on the way. */
export function hopOff(world: World, body: Body): void {
  const out = Math.hypot(body.x, body.z);
  const angle = out > 0.1 ? Math.atan2(body.z, body.x) : random(world) * Math.PI * 2;
  const speed = Math.max(3, ISLAND_RADIUS + 3 - out) * Math.sqrt(world.moon ? MOON_PULL : 1); // it is in the air for about 1 s
  body.vx = Math.cos(angle) * speed; body.vz = Math.sin(angle) * speed; body.vy = 11 * Math.sqrt(world.moon ? MOON_PULL : 1);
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
 * Drops something from the sky. Of a few lucky places it takes the one that
 * keeps the island most in balance, because 30 things dropped just anywhere
 * are heavy enough to tip each other off.
 */
export function dropFromSky(world: World, wanted?: Kind): Body {
  const kind = wanted ?? world.kinds[Math.floor(random(world) * world.kinds.length)]!;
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
  return fromSky(world, kind, best.x, best.z);
}
