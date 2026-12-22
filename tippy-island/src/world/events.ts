import type { Power } from '../data/powers.ts';
import type { Kind } from '../data/things.ts';
import type { Body, World } from './world.ts';

// What just happened. Looks read this list now; sound and stickers will later.
export type EventName =
  | 'hardHit' | 'thrown' | 'fellOff' | 'jumpedOff'
  | 'gotPower' | 'lostPower' | 'caughtFire' | 'burntOut' | 'splash' | 'steam'
  | 'squashed' | 'poppedUp' | 'smashed' | 'ate' | 'panicked'
  | 'glued' | 'glueLost' | 'melted' | 'washed' | 'brokeApart' | 'pulledOff'
  | 'cameBack' | 'parachute' | 'grewBack' | 'newHouse';

export interface GameEvent {
  n: number; // events are counted, so a reader knows what it has seen
  name: EventName;
  at: number; // world time in seconds
  who: number; // id of the body it happened to, or 0
  kind: Kind | null;
  from: number; // id of the body that did it, or 0
  power: Power | null;
  count: number; // splash: fires it put out. Glue: parts in the lump
  x: number; y: number; z: number; // where
  size: number;
}

const KEEP = 300;

export function say(world: World, name: EventName, who: Body | null, more: Partial<GameEvent> = {}): void {
  world.events.push({
    n: ++world.said, name, at: world.time,
    who: who?.id ?? 0, kind: who?.kind ?? null, from: 0, power: null, count: 0,
    x: who?.x ?? 0, y: who?.y ?? 0, z: who?.z ?? 0, size: who?.size ?? 1,
    ...more,
  });
  if (world.events.length > KEEP) world.events.shift();
}
