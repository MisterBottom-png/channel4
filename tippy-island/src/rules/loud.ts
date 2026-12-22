import { SHOUT_REACH } from '../data/numbers.ts';
import { gapToPoint } from '../physics/bump.ts';
import { addSpeed, isHeld, together } from '../physics/glue.ts';
import { say } from '../world/events.ts';
import { between, type World } from '../world/world.ts';

/** Each sound a loud thing makes pushes nearby things away. */
export function loud(world: World, tick: number): void {
  for (const b of world.bodies) {
    if (!b.powers.has('loud') || b.leaving || b.y < -2) continue;
    b.shout -= tick;
    if (b.shout > 0) continue;
    b.shout = b.panic > 0 ? between(world, 0.9, 1.6) : between(world, 1.8, 3.2);
    say(world, 'shout', b);
    const reach = SHOUT_REACH * Math.sqrt(b.size);
    for (const o of world.bodies) {
      if (o.leaving || o.rooted || together(o, b) || isHeld(world, o)) continue;
      const near = 1 - Math.max(0, gapToPoint(o, b.x, b.y, b.z) - b.reach) / reach;
      if (near <= 0) continue;
      const dx = o.x - b.x, dz = o.z - b.z, far = Math.hypot(dx, dz) || 1;
      const speed = (3 + 7 * Math.min(near, 1)) * Math.min(1.7, Math.sqrt(b.weight / o.weight));
      addSpeed(o, (dx / far) * speed, Math.min(speed * 0.3, 3), (dz / far) * speed);
      o.limp = Math.max(o.limp, 0.4);
      o.knocked = { by: b, at: world.time, how: 'shout', hard: Math.max(speed * b.weight, o.knocked?.by === b ? o.knocked.hard : 0) + 0.01 };
    }
  }
}
