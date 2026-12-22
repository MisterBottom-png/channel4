import {
  GONE_BELOW, HARD_HIT, LIMP_TIME, ROLL_GRIP, SMALL_STEPS, STAND_DAMPING, STAND_SPRING, STEP, TOP_SPEED, TOP_SPIN,
} from '../data/numbers.ts';
import { say } from '../world/events.ts';
import type { Body, World } from '../world/world.ts';
import { eachTouch, findGround, findPairs, newSpeeds, pushApart, turn, type Touch } from './bump.ts';
import { pullToHand } from './grab.ts';
import { gravityNow, stepTilt } from './tilt.ts';

const hit = new Map<Body, number>(); // how hard each body was hit in this small step

/** Moves the whole world on by 1/60 s. */
export function step(world: World): void {
  const { bodies } = world;
  for (const b of bodies) {
    const o = b.old;
    o.x = b.x; o.y = b.y; o.z = b.z;
    o.qx = b.qx; o.qy = b.qy; o.qz = b.qz; o.qw = b.qw;
  }
  stepTilt(world);
  const [gx, gy, gz] = gravityNow(world);
  const dt = STEP / SMALL_STEPS;

  for (let i = 0; i < SMALL_STEPS; i++) {
    for (const b of bodies) move(b, dt);
    findPairs(world);
    const pairs = pushApart(0);
    findGround(world);
    pushApart(pairs);
    for (const b of bodies) {
      if (b.id === world.hand?.id) {
        pullToHand(world, b, dt);
        standUp(b, dt);
      } else {
        b.vx += gx * dt; b.vy += gy * dt; b.vz += gz * dt;
        if (b.stands && b.limp <= 0 && b.offGround < 0.1) standUp(b, dt);
      }
    }
    newSpeeds();
    noteHits(world);
  }
  noteGround(world);

  world.time += STEP;
  for (const b of bodies) b.limp = Math.max(0, b.limp - STEP);
  for (let i = bodies.length - 1; i >= 0; i--) {
    const b = bodies[i]!;
    if (b.y > GONE_BELOW || b.id === world.hand?.id) continue;
    if (!b.leaving) say(world, 'fellOff', b.id);
    bodies.splice(i, 1);
  }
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

function noteHits(world: World): void {
  hit.clear();
  eachTouch((t) => {
    hit.set(t.a, (hit.get(t.a) ?? 0) + t.pushN / t.a.weight);
    if (t.b) hit.set(t.b, (hit.get(t.b) ?? 0) + t.pushN / t.b.weight);
  });
  for (const [b, power] of hit) {
    if (power < HARD_HIT) continue;
    b.limp = LIMP_TIME;
    say(world, 'hardHit', b.id);
  }
}

const UP = 0.3; // a touch this much from below counts as standing on it
const standing = new Set<Body>();

/** Notes who stands on the island, also on top of something else. */
function noteGround(world: World): void {
  standing.clear();
  const held = world.hand?.id;
  const spread = (t: Touch): void => {
    if (t.a.id !== held && t.ny > UP && (!t.b || standing.has(t.b))) standing.add(t.a);
    if (t.b && t.b.id !== held && t.ny < -UP && standing.has(t.a)) standing.add(t.b);
  };
  let before = -1;
  while (standing.size !== before) { before = standing.size; eachTouch(spread); }
  for (const b of world.bodies) b.offGround = standing.has(b) ? 0 : b.offGround + STEP;
}
