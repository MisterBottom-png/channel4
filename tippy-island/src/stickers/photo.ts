import { ISLAND_RADIUS, PHOTO_AFTER } from '../data/numbers.ts';
import type { StickerId } from '../data/stickers.ts';
import type { World } from '../world/world.ts';
import type { Moment } from './check.ts';

/** What a hidden camera should look at. */
export interface Scene { x: number; y: number; z: number; wide: number; faces?: { x: number; z: number } }

const MOST_WIDE = 12;

/** Around everybody who is in it, wherever they are by now. */
export function frame(m: Moment): Scene {
  if (m.y < -1) return overEdge(m);
  const here = m.bodies.filter((b) => !b.gone);
  if (!here.length) return { x: m.x, y: m.y, z: m.z, wide: Math.max(m.wide, 2.4) };
  const middle = (of: (b: (typeof here)[number]) => number): number => {
    const all = here.map(of);
    return (Math.min(...all) + Math.max(...all)) / 2;
  };
  const x = middle((b) => b.x), y = middle((b) => b.y), z = middle((b) => b.z);
  const reach = Math.max(...here.map((b) => Math.hypot(b.x - x, b.y - y, b.z - z) + b.reach));
  const [b] = here, wide = Math.min(Math.max(reach * 1.25, m.wide, 1.3), MOST_WIDE);
  // One thing alone is nicer from the front.
  const faces = here.length === 1 && b ? { x: 2 * (b.qx * b.qz + b.qw * b.qy), z: 1 - 2 * (b.qx * b.qx + b.qy * b.qy) } : undefined;
  return { x, y, z, wide, ...(faces && { faces }) };
}

/** The last one that fell, and the edge it fell from. */
function overEdge(m: Moment): Scene {
  const b = m.bodies.find((o) => !o.gone && Math.abs(o.x - m.x) + Math.abs(o.z - m.z) < 4) ?? m, off = Math.hypot(b.x, b.z) || 1;
  const x = (b.x + (b.x / off) * ISLAND_RADIUS) / 2, z = (b.z + (b.z / off) * ISLAND_RADIUS) / 2, y = b.y / 2 + 0.3;
  return { x, y, z, wide: Math.min(Math.max(Math.hypot(b.x - x, b.y - y, b.z - z) + 1.8, m.wide), MOST_WIDE) };
}

/** Waits a moment after it happened, and then takes one photo at a time. What falls does not wait. */
export class Photographer {
  private queue: Moment[] = [];
  private busy = false;
  private take: (s: Scene) => Promise<string>;
  private ready: (id: StickerId, photo: string) => void;
  constructor(take: (s: Scene) => Promise<string>, ready: (id: StickerId, photo: string) => void) { this.take = take; this.ready = ready; }

  ask(m: Moment): void { this.queue.push(m); }

  /** Once for each picture, right after the island is drawn. */
  update(world: World): void {
    const next = this.queue[0];
    if (this.busy || !next || (world.time >= next.at && world.time < next.at + (next.y < -1 ? 0 : PHOTO_AFTER))) return;
    this.queue.shift();
    this.busy = true;
    // Without a photo the sticker still counts.
    this.take(frame(next)).catch(() => '').then((photo) => { this.busy = false; this.ready(next.id, photo); });
  }
}
