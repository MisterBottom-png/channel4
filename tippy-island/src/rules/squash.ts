import { FLAT_TIME, SQUASH_TIMES } from '../data/numbers.ts';
import { thing } from '../data/things.ts';
import { say } from '../world/events.ts';
import { reshape, type Body, type World } from '../world/world.ts';

/** Something much heavier lands on an animal: it goes flat, then pops back up. */
export function squash(world: World, tick: number): void {
  for (const h of world.hits) {
    if (h.a.gone || h.b.gone || Math.abs(h.ny) < 0.45) continue;
    const [top, under] = h.ny > 0 ? [h.a, h.b] : [h.b, h.a];
    if (!thing(under.kind).legs || under.leaving || top.weight < under.weight * SQUASH_TIMES) continue;
    if (under.flat <= 0) {
      say(world, 'squashed', under, { from: top.id });
      layFlat(under);
    }
    under.flat = FLAT_TIME;
    reshape(under);
  }
  for (const b of world.bodies) {
    if (b.flat <= 0) continue;
    b.flat = Math.max(0, b.flat - tick);
    if (b.flat > 0) continue;
    reshape(b);
    if (b.offGround < 0.2) b.vy += 5;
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
