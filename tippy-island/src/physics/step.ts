import {
  CHUTE_SPEED, FLY_HIGH, FLY_LOW, GONE_BELOW, GRAVITY, HARD_HIT, ISLAND_RADIUS, LIMP_TIME, ROLL_GRIP,
  SMALL_STEPS, STAND_DAMPING, STAND_SPRING, STEP, TOP_SPEED, TOP_SPIN,
} from '../data/numbers.ts';
import { thing } from '../data/things.ts';
import { say } from '../world/events.ts';
import { removeThing, type Body, type Hit, type World } from '../world/world.ts';
import { eachTouch, findGround, findPairs, newSpeeds, pushApart, turn, type Touch } from './bump.ts';
import { pullToHand } from './grab.ts';
import { gravityNow, stepTilt } from './tilt.ts';

const hitPower = new Map<Body, number>(); // how hard each body was hit in this small step
const FASTEST_HIT_KEPT = 1.5; // slower bumps are of no interest to the rules

/** Moves the whole world on by 1/60 s. */
export function stepPhysics(world: World): void {
  const { bodies } = world;
  for (const b of bodies) {
    const o = b.old;
    o.x = b.x; o.y = b.y; o.z = b.z;
    o.qx = b.qx; o.qy = b.qy; o.qz = b.qz; o.qw = b.qw;
  }
  stepTilt(world);
  const pull = gravityNow(world);
  const dt = STEP / SMALL_STEPS;

  for (let i = 0; i < SMALL_STEPS; i++) {
    for (const b of bodies) if (!b.rooted) move(b, dt);
    findPairs(world);
    const pairs = pushApart(0);
    findGround(world);
    pushApart(pairs);
    for (const b of bodies) if (!b.rooted) forces(world, b, pull, dt);
    newSpeeds();
    noteHits(world);
  }
  noteGround(world);

  world.time += STEP;
  for (let i = bodies.length - 1; i >= 0; i--) {
    const b = bodies[i]!;
    b.limp = Math.max(0, b.limp - STEP);
    if (b.y > GONE_BELOW || b.id === world.hand?.id) continue;
    if (!b.leaving) say(world, 'fellOff', b);
    removeThing(world, b);
  }
}

function forces(world: World, b: Body, [gx, gy, gz]: readonly number[], dt: number): void {
  const legs = thing(b.kind).legs;
  const upright = legs || b.flat > 0 || (thing(b.kind).roots && !b.fallen);
  if (b.id === world.hand?.id) {
    pullToHand(world, b, dt);
    standUp(b, dt);
    return;
  }
  b.vx += gx! * dt; b.vy += gy! * dt; b.vz += gz! * dt;
  if (b.leaving) return;

  const flying = b.lift > 0 && b.y > -3;
  if (flying) fly(world, b, dt);
  if (b.chute && b.vy < -CHUTE_SPEED) {
    b.vy += (-CHUTE_SPEED - b.vy) * Math.min(1, 6 * dt);
  }
  const onFeet = b.limp <= 0 && b.offGround < 0.1;
  if ((upright && onFeet) || (flying && b.limp <= 0) || b.chute) standUp(b, dt);
  if (legs && b.limp <= 0 && (onFeet || flying)) face(b, dt);
}

/** Wings push up with `lift` times the weight of their thing, at most. */
function fly(world: World, b: Body, dt: number): void {
  const middle = (FLY_LOW + FLY_HIGH) / 2, swing = (FLY_HIGH - FLY_LOW) / 2;
  const height = b.flyAt ?? middle + swing * Math.sin(world.time * 0.6 + b.id);
  const wanted = GRAVITY + (Math.max(height, b.middle + 0.3) - b.y) * 9 - b.vy * 5;
  b.vy += Math.min(Math.max(wanted, 0), GRAVITY * b.lift) * dt;
  // In the air there is no grip, so wings also do the steering.
  let ax = (b.goX - b.vx) * 1.5, az = (b.goZ - b.vz) * 1.5;
  const out = Math.hypot(b.x, b.z);
  if (out > ISLAND_RADIUS - 2) { ax -= (b.x / out) * 6; az -= (b.z / out) * 6; }
  const push = Math.hypot(ax, az);
  const k = push > 9 ? 9 / push : 1;
  b.vx += ax * k * dt; b.vz += az * k * dt;
}

function move(b: Body, dt: number): void {
  const speed = Math.hypot(b.vx, b.vy, b.vz);
  if (speed > TOP_SPEED) {
    const k = TOP_SPEED / speed;
    b.vx *= k; b.vy *= k; b.vz *= k;
  }
  const spin = Math.hypot(b.wx, b.wy, b.wz);
  let calm = Math.min(1, TOP_SPIN / (spin || 1)) * (1 - 0.3 * dt); // spinning slowly fades
  if (b.offGround === 0) calm *= Math.max(0, 1 - (ROLL_GRIP * dt) / (spin || 1));
  b.wx *= calm; b.wy *= calm; b.wz *= calm;

  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  turn(b, b.wx * dt, b.wy * dt, b.wz * dt);
  turnInertia(b);
}

/** Turns the body's own inertia the way the body is turned now. */
function turnInertia(b: Body): void {
  const { qx: x, qy: y, qz: z, qw: w, spinInv: i, spinInvNow: o } = b;
  const r0 = 1 - 2 * (y * y + z * z), r1 = 2 * (x * y - w * z), r2 = 2 * (x * z + w * y);
  const r3 = 2 * (x * y + w * z), r4 = 1 - 2 * (x * x + z * z), r5 = 2 * (y * z - w * x);
  const r6 = 2 * (x * z - w * y), r7 = 2 * (y * z + w * x), r8 = 1 - 2 * (x * x + y * y);
  const row = (a: number, c: number, d: number, at: number): void => {
    const p = a * i[0]! + c * i[3]! + d * i[6]!;
    const q = a * i[1]! + c * i[4]! + d * i[7]!;
    const s = a * i[2]! + c * i[5]! + d * i[8]!;
    o[at] = p * r0 + q * r1 + s * r2;
    o[at + 1] = p * r3 + q * r4 + s * r5;
    o[at + 2] = p * r6 + q * r7 + s * r8;
  };
  row(r0, r1, r2, 0);
  row(r3, r4, r5, 3);
  row(r6, r7, r8, 6);
}

/** The soft force that turns a body back onto its feet. */
function standUp(b: Body, dt: number): void {
  // The body's own up direction.
  const ux = 2 * (b.qx * b.qy - b.qw * b.qz);
  const uy = 1 - 2 * (b.qx * b.qx + b.qz * b.qz);
  const uz = 2 * (b.qy * b.qz + b.qw * b.qx);
  // Turn around the line that brings it to straight up the shortest way.
  let ax = -uz, az = ux;
  const lean = Math.hypot(ax, az);
  const angle = Math.atan2(lean, uy);
  if (lean > 1e-6) { ax /= lean; az /= lean; } else { ax = 1; az = 0; }
  const pull = Math.min(angle, 1) * STAND_SPRING;
  b.wx += (ax * pull - b.wx * STAND_DAMPING) * dt;
  b.wz += (az * pull - b.wz * STAND_DAMPING) * dt;
  b.wy -= b.wy * 3 * dt;
}

/** Turns a walking animal to look where it goes. */
function face(b: Body, dt: number): void {
  if (Math.hypot(b.goX, b.goZ) < 0.1) return;
  const fx = 2 * (b.qx * b.qz + b.qw * b.qy), fz = 1 - 2 * (b.qx * b.qx + b.qy * b.qy);
  const angle = Math.atan2(fz * b.goX - fx * b.goZ, fz * b.goZ + fx * b.goX);
  b.wy += (angle * 60 - b.wy * 12) * dt;
}

function noteHits(world: World): void {
  hitPower.clear();
  eachTouch((t) => {
    hitPower.set(t.a, (hitPower.get(t.a) ?? 0) + t.pushN / t.a.weight);
    if (!t.b) return;
    hitPower.set(t.b, (hitPower.get(t.b) ?? 0) + t.pushN / t.b.weight);
    if (t.hit > FASTEST_HIT_KEPT) keepHit(world, t, t.b);
  });
  for (const [b, power] of hitPower) {
    if (power < HARD_HIT || b.rooted) continue;
    if (b.limp <= 0) say(world, 'hardHit', b);
    b.limp = LIMP_TIME;
  }
}

/** Keeps the hardest hit of each pair until the rules have looked at it. */
function keepHit(world: World, t: Touch, b: Body): void {
  let hit: Hit | undefined = world.hits.find((h) => h.a === t.a && h.b === b);
  if (hit && hit.speed >= t.hit) return;
  if (!hit) world.hits.push((hit = { a: t.a, b, nx: 0, ny: 0, nz: 0, speed: 0 }));
  hit.nx = t.nx; hit.ny = t.ny; hit.nz = t.nz; hit.speed = t.hit;
}

const UP = 0.3; // a touch this much from below counts as standing on it
const standing = new Set<Body>();

/** Notes who stands on the island, also on top of something else. */
function noteGround(world: World): void {
  standing.clear();
  const held = world.hand?.id;
  for (const b of world.bodies) if (b.rooted) standing.add(b);
  const spread = (t: Touch): void => {
    if (t.a.id !== held && t.ny > UP && (!t.b || standing.has(t.b))) standing.add(t.a);
    if (t.b && t.b.id !== held && t.ny < -UP && standing.has(t.a)) standing.add(t.b);
  };
  let before = -1;
  while (standing.size !== before) { before = standing.size; eachTouch(spread); }
  for (const b of world.bodies) {
    b.offGround = standing.has(b) ? 0 : b.offGround + STEP;
    if (b.offGround > 0) continue;
    b.chute = false;
    if (canRoot(world, b)) takeRoot(b);
  }
}

/** A whole tree that stands still and upright on the grass takes root. */
function canRoot(world: World, b: Body): boolean {
  return thing(b.kind).roots && !b.rooted && !b.fallen && !b.powers.has('wings') && !b.powers.has('hungry')
    && b.limp <= 0 && b.id !== world.hand?.id
    && 1 - 2 * (b.qx * b.qx + b.qz * b.qz) > 0.985
    && Math.abs(b.y - b.middle) < 0.12
    && Math.hypot(b.x, b.z) < ISLAND_RADIUS
    && Math.hypot(b.vx, b.vy, b.vz) < 1;
}

function takeRoot(b: Body): void {
  b.rooted = true;
  b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0;
  const k = Math.hypot(b.qy, b.qw);
  b.qy /= k; b.qw /= k; b.qx = b.qz = 0;
  b.y = b.middle;
}
