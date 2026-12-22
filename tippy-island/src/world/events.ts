import type { World } from './world.ts';

// What just happened. Looks, sound and stickers will read this list later.
export type EventName = 'hardHit' | 'thrown' | 'fellOff' | 'jumpedOff';

export interface GameEvent {
  name: EventName;
  who: number; // id of the body
  at: number; // world time in seconds
}

const KEEP = 200;

export function say(world: World, name: EventName, who: number): void {
  world.events.push({ name, who, at: world.time });
  if (world.events.length > KEEP) world.events.shift();
}
