import { FLAT_TIME, SQUASH_TIMES } from '../data/numbers.ts';
import { thing } from '../data/things.ts';
import { addSpeed, changeShape, mover, together } from '../physics/glue.ts';
import { say } from '../world/events.ts';
import type { Body, World } from '../world/world.ts';

/** Something much heavier lands on an animal: it goes flat, then pops back up. */
export function squash(world: World, tick: number): void {
  for (const h of world.hits) {
    if (h.soft || h.a.gone || h.b.gone || together(h.a, h.b) || Math.abs(h.ny) < 0.45) continue;
    const [top, under] = h.ny > 0 ? [h.a, h.b] : [h.b, h.a];
    if (!thing(under.kind).legs || under.leaving || mover(top).weight < mover(under).weight * SQUASH_TIMES) continue;
    if (under.flat <= 0) {
      say(world, 'squashed', under, { by: top });
      if (!under.lump) layFlat(under);
    }
    under.flat = FLAT_TIME;
    changeShape(under);
  }
  for (const b of world.bodies) {
    if (b.flat <= 0) continue;
    b.flat = Math.max(0, b.flat - tick);
    if (b.flat > 0) continue;
    changeShape(b);
    if (b.offGround < 0.2) addSpeed(b, 0, 5, 0);
    say(world, 'poppedUp', b);
  }
}

/** Keeps only the way it faces, so the pancake lies on the ground. */
function layFlat(b: Body): void {
  const k = Math.hypot(b.qy, b.qw);
  if (k > 1e-6) { b.qy /= k; b.qw /= k; } else { b.qy = 0; b.qw = 1; }
  b.qx = b.qz = 0;
  b.wx = b.wy = b.wz = 0;
  b.goX = b.goZ = 0;
}
