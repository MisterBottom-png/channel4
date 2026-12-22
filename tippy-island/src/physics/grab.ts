import {
  HOLD_LAG, HOLD_SPRING, HOLD_TOP_PULL, THROW_LIFT, THROW_TIME, TOP_THROW,
} from '../data/numbers.ts';
import { say } from '../world/events.ts';
import { follow, lumpOf, mover } from './glue.ts';
import { findBody, lowest, type Body, type World } from '../world/world.ts';

export type Point = [x: number, y: number, z: number];

export function pickUp(world: World, id: number): void {
  const body = findBody(world, id);
  if (!body || body.leaving) return;
  for (const p of lumpOf(body)) p.limp = 0;
  body.rooted = false; // pulled out of the ground, roots and all
  body.chute = body.sky = false;
  world.hand = { id, x: body.x, y: body.y, z: body.z };
}

/** Moves the point the held thing is pulled to. */
export function moveHand(world: World, [x, y, z]: Point): void {
  if (world.hand) Object.assign(world.hand, { x, y, z });
}

export function letGo(world: World, speed: Point = [0, 0, 0]): void {
  const body = world.hand && findBody(world, world.hand.id);
  world.hand = null;
  if (!body) return;
  const m = mover(body);
  [m.vx, m.vy, m.vz] = speed;
  if (body.lump) follow(body.lump);
  // Let go high up, it falls like something from the sky.
  if (lowest(body) > 1.5) for (const p of lumpOf(body)) p.sky = true;
  const flat = Math.hypot(speed[0], speed[2]);
  if (flat < 1) return;
  for (const p of lumpOf(body)) { p.thrown = { at: world.time, x: body.x, z: body.z }; p.knocked = null; p.shout = 0; }
  // A thrown thing tumbles forward, small things faster than big ones.
  const spin = 0.35 / Math.max(body.reach, 0.5);
  m.wx = speed[2] * spin; m.wy = 0; m.wz = -speed[0] * spin;
  say(world, 'thrown', body);
}

/** A soft spring pulls the held thing to the hand. Heavy things follow slower. */
export function pullToHand(world: World, body: Body, dt: number): void {
  const hand = world.hand!;
  const m = mover(body); // you hold one part, and the whole lump comes along
  const w = HOLD_SPRING / m.weight ** HOLD_LAG;
  let ax = (hand.x - body.x) * w * w - m.vx * 2 * w;
  let ay = (hand.y - body.y) * w * w - m.vy * 2 * w;
  let az = (hand.z - body.z) * w * w - m.vz * 2 * w;
  const pull = Math.hypot(ax, ay, az);
  if (pull > HOLD_TOP_PULL) {
    const k = HOLD_TOP_PULL / pull;
    ax *= k; ay *= k; az *= k;
  }
  m.vx += ax * dt; m.vy += ay * dt; m.vz += az * dt;
}

export interface FingerSpot { t: number; x: number; y: number } // t in seconds

/** Where the finger was THROW_TIME ago. A finger that stopped was already here. */
export function fingerBefore(path: FingerSpot[], now: number): FingerSpot {
  let spot = path[0]!;
  for (const p of path) if (p.t <= now - THROW_TIME) spot = p;
  return { ...spot, t: Math.max(spot.t, now - THROW_TIME) };
}

/** Speed of a throw from two hand points `seconds` apart. */
export function throwSpeed(from: Point, to: Point, seconds: number): Point {
  const time = Math.max(seconds, 0.03); // a very short flick is not a cannon
  const v: Point = [(to[0] - from[0]) / time, (to[1] - from[1]) / time, (to[2] - from[2]) / time];
  const limit = (): void => {
    const speed = Math.hypot(...v);
    if (speed > TOP_THROW) for (let i = 0; i < 3; i++) v[i]! *= TOP_THROW / speed;
  };
  limit();
  v[1] += Math.hypot(v[0], v[2]) * THROW_LIFT;
  limit();
  return v;
}
