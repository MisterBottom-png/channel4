import { PANIC_SPEED, SCARED_FROM } from '../data/numbers.ts';
import { thing } from '../data/things.ts';
import { isHeld } from '../physics/glue.ts';
import { say } from '../world/events.ts';
import { between, chance, frozen, type Body, type World } from '../world/world.ts';
import { couldEat } from './eat.ts';
import { go, homeward, nearEdge } from './walk.ts';

/** An animal burns or a hunter comes close: it runs fast in a silly line. */
export function panic(world: World, tick: number): void {
  for (const b of world.bodies) {
    const { legs, walkSpeed } = thing(b.kind);
    if (!legs || b.leaving) continue;
    const before = b.panic;
    b.panic = Math.max(0, b.panic - tick);

    const burning = b.powers.has('fire');
    const hunter = burning ? null : nearestHunter(world, b);
    if (burning) b.panic = Math.max(b.panic, 0.3);
    if (hunter) b.panic = 1.2;
    if (b.panic <= 0) {
      if (before > 0) { b.think = 0; b.goX = b.goZ = 0; }
      continue;
    }
    if (before <= 0) { say(world, 'panicked', b, { by: hunter }); b.think = 0; }
    if (b.flat > 0 || isHeld(world, b)) continue;
    if (frozen(b)) { b.goX = b.goZ = 0; continue; }

    if (b.think <= 0) {
      b.think = between(world, 0.25, 0.7);
      if (hunter) b.heading = Math.atan2(b.x - hunter.x, b.z - hunter.z) + between(world, -0.9, 0.9);
      else b.heading += between(world, -1.5, 1.5);
      const water = burning ? waterAhead(world, b) : null;
      if (water !== null) b.heading = water;
      // Usually it sees the edge in time.
      if (nearEdge(b, 3) && chance(world, 0.75)) b.heading = homeward(b) + between(world, -0.8, 0.8);
    }
    go(b, walkSpeed * PANIC_SPEED);
  }
}

function nearestHunter(world: World, b: Body): Body | null {
  let best: Body | null = null, bestFar = SCARED_FROM;
  for (const o of world.bodies) {
    if (!couldEat(o, b) || !(thing(o.kind).legs || o.powers.has('hungry'))) continue;
    const far = Math.hypot(o.x - b.x, o.y - b.y, o.z - b.z) - o.reach;
    if (far < bestFar) { best = o; bestFar = far; }
  }
  return best;
}

/** A burning animal foolishly runs away from the water. */
function waterAhead(world: World, b: Body): number | null {
  for (const m of world.marks) {
    if (m.type === 'puddle' && Math.hypot(m.x - b.x, m.z - b.z) < m.size + 2) {
      return Math.atan2(b.x - m.x, b.z - m.z) + between(world, -0.4, 0.4);
    }
  }
  return null;
}
