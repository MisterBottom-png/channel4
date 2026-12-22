import type { GameEvent } from '../world/events.ts';
import type { World } from '../world/world.ts';
import { any, spotOn, type Puffs } from './puffs.ts';

// What the prizes add to the air: cold smoke, the rings of a shout, and a bang.

/** Cold smoke is heavy: it falls down the sides and slides over the ground. */
export function coldSmoke(puffs: Puffs, world: World, dt: number): void {
  for (const b of world.bodies) {
    if (!b.powers.has('ice') || Math.random() > dt * (4 + b.reach * 3) * puffs.part) continue;
    puffs.add({ ...spotOn(b, any(-0.4, 0.5)), type: 'smoke', vx: any(-0.7, 0.7), vy: any(-1, -0.4), vz: any(-0.7, 0.7), size: 0.14 + b.reach * 0.1, grow: 0.5, life: 1.3, from: '#dff4ff', to: '#ffffff' });
  }
}

/** One wave that runs out over the ground. */
export function ring(puffs: Puffs, e: GameEvent): void {
  const many = 14, fast = 9 * Math.sqrt(e.size);
  for (let i = 0; i < many; i++) {
    const a = (i / many) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a), out = 0.7 * e.size;
    puffs.add({ type: 'smoke', x: e.x + x * out, y: e.y + 0.1, z: e.z + z * out, vx: x * fast, vz: z * fast, size: 0.22, grow: 0.5, life: 0.45, from: '#ffb3a8', to: '#ffffff' });
  }
}

export function bangPuffs(puffs: Puffs, e: GameEvent): void {
  const wide = 1.6 * e.size ** 0.75;
  puffs.cloud(16, e, wide * 1.4, { type: 'flame', vy: 6, size: 0.9 * wide, grow: 0.5, life: 0.45 });
  puffs.cloud(14, e, wide * 1.6, { type: 'smoke', from: '#6b6470', to: '#cfc8cf', vy: 4, size: 0.7 * wide, grow: 1.4, life: 1.3 });
}
