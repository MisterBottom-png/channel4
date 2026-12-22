import type { Power } from '../data/powers.ts';
import type { Kind } from '../data/things.ts';
import type { Body, World } from './world.ts';

// What just happened. Looks, sound and stickers read this list.
export type EventName =
  | 'hardHit' | 'thrown' | 'slipped' | 'fellOff' | 'jumpedOff' | 'landed'
  | 'gotPower' | 'lostPower' | 'caughtFire' | 'burntOut' | 'splash' | 'steam' | 'thawed' | 'froze'
  | 'squashed' | 'poppedUp' | 'smashed' | 'ate' | 'panicked' | 'bang' | 'shout'
  | 'glued' | 'glueLost' | 'melted' | 'washed' | 'brokeApart' | 'pulledOff'
  | 'cameBack' | 'parachute' | 'grewBack' | 'newHouse';

export interface GameEvent {
  n: number; // events are counted, so a reader knows what it has seen
  name: EventName;
  at: number; // world time in seconds
  who: number; // id of the body it happened to, or 0
  kind: Kind | null;
  wore: Power[]; // its powers at that moment
  from: number; // id of the body that did it, or 0
  fromKind: Kind | null;
  fromWore: Power[];
  how: string; // smashed: 'above'. slipped: what pushed it, 'hit' 'shout' or 'bang'
  power: Power | null;
  count: number; // splash: fires it put out. Glue: parts in the lump
  x: number; y: number; z: number; // where
  size: number;
}

const KEEP = 300;

/** `by` is the body that did it. It may be gone already. */
export function say(world: World, name: EventName, who: Body | null, { by, ...more }: Partial<GameEvent> & { by?: Body | null } = {}): void {
  world.events.push({
    n: ++world.said, name, at: world.time,
    who: who?.id ?? 0, kind: who?.kind ?? null, wore: who ? [...who.powers.keys()] : [],
    from: by?.id ?? 0, fromKind: by?.kind ?? null, fromWore: by ? [...by.powers.keys()] : [], how: '', power: null, count: 0,
    x: who?.x ?? 0, y: who?.y ?? 0, z: who?.z ?? 0, size: who?.size ?? 1,
    ...more,
  });
  if (world.events.length > KEEP) world.events.shift();
}
