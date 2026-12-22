import {
  GRAVITY, MOON_PULL, STEP, TILT_CURVE, TILT_DAMPING, TILT_FULL_PUSH, TILT_LIMIT, TILT_SPRING,
} from '../data/numbers.ts';
import type { World } from '../world/world.ts';
import { isHeld, mover } from './glue.ts';

/** Seconds a thing may be off the ground (a tiny hop) and still push. */
const STILL_ON_GROUND = 0.1;

export const tiltDegrees = (world: World): number => Math.hypot(world.tilt.x, world.tilt.z);

/** Everything on the ground pushes its side down. Further out pushes more. */
export function stepTilt(world: World): void {
  let pushX = 0, pushZ = 0;
  for (const b of world.bodies) {
    if (b.leaving || isHeld(world, b) || mover(b).offGround > STILL_ON_GROUND) continue;
    pushX += b.weight * b.x;
    pushZ += b.weight * b.z;
  }
  const push = Math.hypot(pushX, pushZ);
  const wanted = push > 0 ? (Math.min(push / TILT_FULL_PUSH, 1) ** TILT_CURVE * TILT_LIMIT) / push : 0;

  const t = world.tilt;
  t.speedX += ((pushX * wanted - t.x) * TILT_SPRING - t.speedX * TILT_DAMPING) * STEP;
  t.speedZ += ((pushZ * wanted - t.z) * TILT_SPRING - t.speedZ * TILT_DAMPING) * STEP;
  t.x += t.speedX * STEP;
  t.z += t.speedZ * STEP;

  // The swing may not go past the limit either.
  const now = Math.hypot(t.x, t.z);
  if (now > TILT_LIMIT) {
    const nx = t.x / now, nz = t.z / now;
    t.x = nx * TILT_LIMIT; t.z = nz * TILT_LIMIT;
    const out = t.speedX * nx + t.speedZ * nz;
    if (out > 0) { t.speedX -= out * nx; t.speedZ -= out * nz; }
  }
}

/** The moon makes everything fall slowly. */
export const pullOf = (world: World): number => GRAVITY * (world.moon ? MOON_PULL : 1);

/** For the physics the island stays flat and gravity turns instead. */
export function gravityNow(world: World): [number, number, number] {
  const degrees = tiltDegrees(world);
  const pull = pullOf(world);
  if (degrees < 1e-9) return [0, -pull, 0];
  const angle = (degrees * Math.PI) / 180;
  const side = (pull * Math.sin(angle)) / degrees;
  return [world.tilt.x * side, -pull * Math.cos(angle), world.tilt.z * side];
}
