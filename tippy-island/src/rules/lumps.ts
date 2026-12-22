import { LUMP_BREAK, MELT_TIME, WEAK_HOP, WEAK_HOP_EVERY } from '../data/numbers.ts';
import { powerNames, powerSpec } from '../data/powers.ts';
import {
  addSpeedToAll, canFly, changeShape, detach, lumpOf, mover, spotNow, together, unglue, type Lump,
} from '../physics/glue.ts';
import { say, type EventName } from '../world/events.ts';
import type { Body, World } from '../world/world.ts';
import { addPower } from './powers.ts';

// How a lump comes apart: water, fire, a very hard hit, or you pull.

/** All glue of a lump is gone at once. */
function fallApart(world: World, lump: Lump, name: EventName): void {
  for (const g of lump.glue) {
    const [x, y, z] = spotNow(g.a, g.onA);
    say(world, name, g.a, { by: g.b, count: lump.parts.length, x, y, z });
  }
  unglue(world, lump, () => true);
}

/** Water washes off all glue, and a sticky power that was not used yet. */
export function washGlue(world: World, b: Body): void {
  for (const p of lumpOf(b)) if (p.powers.delete('sticky')) say(world, 'glueLost', p, { count: 1 });
  if (b.lump) fallApart(world, b.lump, 'washed');
}

/** A very hard hit breaks the glue of the part that was hit. */
export function breakGlue(world: World): void {
  for (const h of world.hits) {
    if (h.soft || h.a.gone || h.b.gone || together(h.a, h.b)) continue;
    const wa = mover(h.a).weight, wb = mover(h.b).weight;
    if (((wa * wb) / (wa + wb)) * h.speed <= LUMP_BREAK) continue;
    for (const [hit, by] of [[h.a, h.b], [h.b, h.a]] as const) {
      if (!hit.lump) continue;
      say(world, 'brokeApart', hit, { by, count: hit.lump.parts.length });
      detach(world, hit);
    }
  }
}

/** Fire spreads through a lump and melts the glue after a while. */
export function meltGlue(world: World, tick: number): void {
  for (const lump of [...world.lumps]) {
    const icy = lump.parts.find((p) => p.powers.has('ice'));
    if (icy && lump.parts.some((p) => p.powers.has('fire'))) { addPower(world, icy, 'fire'); continue; }
    // Something new was glued on: it gets what the others already have.
    for (const power of powerNames) {
      if (!powerSpec(power).shared) continue;
      const from = lump.parts.find((p) => p.powers.has(power));
      if (!from) continue;
      for (const p of lump.parts) {
        if (p.powers.has(power)) continue;
        p.powers.set(power, from.powers.get(power)!);
        if (power === 'ice') changeShape(p);
        if (power === 'fire') say(world, 'caughtFire', p, { power, by: from });
      }
    }
    lump.heat = lump.parts.some((p) => p.powers.has('fire')) ? lump.heat + tick : 0;
    if (lump.heat >= MELT_TIME) fallApart(world, lump, 'melted');
  }
  for (const b of world.bodies) {
    b.heat = b.powers.has('fire') && b.powers.has('sticky') ? b.heat + tick : 0;
    if (b.heat < MELT_TIME) continue;
    b.powers.delete('sticky');
    say(world, 'melted', b, { count: 1 });
  }
}

/** Wings that are too weak for their lump only make it hop. */
export function weakHops(world: World, tick: number): void {
  for (const lump of world.lumps) {
    lump.think -= tick;
    if (lump.think > 0 || lump.offGround > 0.1 || canFly(lump)) continue;
    if (!lump.parts.some((p) => p.lift > 0) || lump.parts.some((p) => p.id === world.hand?.id)) continue;
    lump.think = WEAK_HOP_EVERY;
    addSpeedToAll(lump.parts[0]!, 0, WEAK_HOP, 0);
  }
}

/** You pull one part out of its lump. */
export function pullOff(world: World, b: Body): void {
  if (!b.lump) return;
  say(world, 'pulledOff', b, { count: b.lump.parts.length });
  detach(world, b);
}
