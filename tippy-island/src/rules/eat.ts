import { BITE_TIME, FULL_TIME } from '../data/numbers.ts';
import { thing } from '../data/things.ts';
import { gapBetween } from '../physics/bump.ts';
import { together } from '../physics/glue.ts';
import { say } from '../world/events.ts';
import { between, chance, removeThing, type Body, type World } from '../world/world.ts';
import { addPower } from './powers.ts';

const TOUCH = 0.12;

/** Would `a` eat `b` if it could? Hungry things eat anything lighter. Hunters eat small animals. */
export const wants = (a: Body, b: Body): boolean => !together(a, b) && couldEat(a, b);

/** The same, but also for something glued to it. It cannot reach that, but it stays scary. */
export function couldEat(a: Body, b: Body): boolean {
  if (a === b || a.leaving || b.leaving || a.flat > 0 || b.weight >= a.weight) return false;
  if (a.powers.has('hungry')) return true;
  if (thing(a.kind).glutton) return a.full <= 0;
  return thing(a.kind).hunter && a.full <= 0 && thing(b.kind).legs && b.weight * 2 <= a.weight;
}

/** Something hungry touches something lighter: it is eaten, and the eater gets its powers. */
export function eat(world: World): void {
  // A hard bump throws them apart again at once, but it was a touch.
  const bumped = (a: Body, b: Body): boolean =>
    world.hits.some((h) => (h.a === a && h.b === b) || (h.a === b && h.b === a));
  for (const a of [...world.bodies]) {
    if (a.gone || a.full > 0) continue;
    const food = world.bodies.find((b) => wants(a, b) && (bumped(a, b) || gapBetween(a, b, 1) < TOUCH));
    if (!food) continue;
    removeThing(world, food);
    say(world, 'ate', food, { by: a });
    a.full = a.powers.has('hungry') ? BITE_TIME : thing(a.kind).glutton ? FULL_TIME / 2 : FULL_TIME;
    for (const power of food.powers.keys()) addPower(world, a, power);
    // A new one may drop from the sky later.
    if (chance(world, 0.5)) world.returns.push({ kind: food.kind, at: world.time + between(world, 10, 20) });
  }
}
