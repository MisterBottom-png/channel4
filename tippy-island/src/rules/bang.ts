import { BANG_BURNS, BANG_FUSE, BANG_HIT, BANG_REACH, FIRE_TOP, LIMP_TIME } from '../data/numbers.ts';
import { thing } from '../data/things.ts';
import { gapToPoint } from '../physics/bump.ts';
import { addSpeed, isHeld, mover, together } from '../physics/glue.ts';
import { say } from '../world/events.ts';
import { removeThing, type Body, type World } from '../world/world.ts';
import { addPower } from './powers.ts';
import { breakThing } from './smash.ts';

/** Some things go bang when they burn or are hit hard. */
export function bang(world: World, tick: number): void {
  for (const h of world.hits) {
    if (h.soft || h.speed < 5 || together(h.a, h.b)) continue;
    if (thing(h.a.kind).bang && mover(h.b).weight * h.speed > BANG_HIT) h.a.fuse = 0;
    if (thing(h.b.kind).bang && mover(h.a).weight * h.speed > BANG_HIT) h.b.fuse = 0;
  }
  for (const b of [...world.bodies]) {
    if (!thing(b.kind).bang || b.gone || b.leaving) continue;
    b.fuse -= tick;
    const burnt = (b.powers.get('fire') ?? Infinity) <= FIRE_TOP - BANG_BURNS;
    if (b.fuse <= 0 || burnt || b.limp > LIMP_TIME - 2 * tick) goOff(world, b);
  }
}

/** Pushes everything near it away, breaks and lights things, and sets off the next one. */
function goOff(world: World, b: Body): void {
  const { x, y, z } = b, strong = b.size ** 0.75;
  removeThing(world, b);
  say(world, 'bang', b);
  for (const o of [...world.bodies]) {
    if (o.leaving || o.gone) continue;
    const near = 1 - Math.max(0, gapToPoint(o, x, y, z)) / (BANG_REACH * strong);
    if (near <= 0) continue;
    if (thing(o.kind).bang) o.fuse = Math.min(o.fuse, BANG_FUSE);
    const dx = o.x - x, dz = o.z - z, far = Math.hypot(dx, dz) || 1;
    const { smashAt, burns, soft } = thing(o.kind);
    if (smashAt !== null && 200 * near * strong > smashAt) {
      say(world, 'smashed', o, { by: b, how: 'bang' });
      breakThing(world, o, dx / far, dz / far, 7);
      if (o.gone) continue;
    }
    const speed = (20 * near * strong) / Math.max(o.weight, 1) ** 0.3;
    o.knocked = { by: b, at: world.time, how: 'bang', hard: 500 * near };
    if (!isHeld(world, o)) addSpeed(o, (dx / far) * speed, speed * 0.7, (dz / far) * speed);
    if (!soft && !o.rooted) o.limp = Math.max(o.limp, 0.8);
    if (burns && near > 0.6 && !o.powers.has('water') && o.soot <= 0) addPower(world, o, 'fire', b);
  }
}
