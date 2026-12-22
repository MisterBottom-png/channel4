import { thing } from '../data/things.ts';
import { addSpeed, addSpeedToAll, isHeld, mover, together } from '../physics/glue.ts';
import { say } from '../world/events.ts';
import { removeThing, type Body, type Hit, type World } from '../world/world.ts';
import { leaveStump } from './burn.ts';

/** Weight x speed of a hit is over the limit: the tree falls, the house breaks. */
export function smash(world: World): void {
  for (const h of world.hits) {
    if (h.soft) continue;
    tryBreak(world, h, h.b, h.a, 1);
    tryBreak(world, h, h.a, h.b, -1);
  }
}

function tryBreak(world: World, h: Hit, victim: Body, hitter: Body, way: 1 | -1): void {
  const limit = thing(victim.kind).smashAt;
  if (limit === null || victim.gone || hitter.gone || victim.leaving) return;
  const heavy = mover(hitter).weight;
  if (together(victim, hitter) || heavy * h.speed <= limit) return;

  // From the hitter to the victim.
  const dx = -h.nx * way, dy = -h.ny * way, dz = -h.nz * way;
  say(world, 'smashed', victim, { by: hitter, how: dy < -0.6 ? 'above' : 'side' });
  if (!hitter.rooted && !isHeld(world, hitter)) {
    // It goes on through, a little slower.
    const now = hitter.vx * dx + hitter.vy * dy + hitter.vz * dz;
    const more = Math.max(0, h.speed * 0.6 - now);
    addSpeedToAll(hitter, dx * more, dy * more, dz * more);
  }
  breakThing(world, victim, dx, dz, Math.min((heavy * h.speed) / victim.weight, 9));
}

/** A tree falls over, a house breaks into pieces. */
export function breakThing(world: World, victim: Body, dx: number, dz: number, push: number): void {
  if (thing(victim.kind).roots && !victim.fallen) {
    leaveStump(world, victim);
    victim.rooted = false;
    victim.fallen = true;
    addSpeed(victim, dx * push, 2, dz * push);
    if (!victim.lump) { victim.wx += dz * 3; victim.wz -= dx * 3; }
    return;
  }
  removeThing(world, victim);
}
