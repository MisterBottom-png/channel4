import type { World } from '../world/world.ts';
import { addPower } from './powers.ts';

/** Whoever walks through a puddle gets wet. A burning one makes steam and uses some of it up. */
export function wet(world: World): void {
  for (const m of world.marks) {
    if (m.type !== 'puddle') continue;
    for (const b of world.bodies) {
      if (b.leaving || b.y > b.middle + 0.3 || Math.hypot(b.x - m.x, b.z - m.z) > m.size) continue;
      if (b.powers.has('fire')) m.left -= 5;
      addPower(world, b, 'water');
    }
  }
}
