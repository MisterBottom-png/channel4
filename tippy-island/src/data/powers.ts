import { BOUNCE, FIRE_TOP, GRIP, ICE_GRIP } from './numbers.ts';

// A new power is one new entry here. They are applied in this order, whatever
// order you drop them in: size powers, then surface powers, then the rest.

export interface PowerSpec {
  label: string;
  color: string;
  size?: number; // multiply
  weight?: number; // multiply
  bounce?: number; // replace
  grip?: number; // replace
  cancels?: 'giant' | 'tiny'; // both are gone when they meet
  lift?: number; // pushes up with this many times its own weight
  voicePitch?: number; // multiply. Half the pitch is also twice as long
  voice?: 'chatters' | 'shakes' | 'crackles' | 'bubbles' | 'growls' | 'boings'; // what it adds to a voice
  shared?: boolean; // spreads through a whole lump
  lasts: number; // seconds, or Infinity: until you take it off
  onGround: 'campfire' | 'puddle' | 'ball'; // when dropped on empty ground
}

export const powers = {
  giant: { label: 'Giant', color: '#8e5bd6', size: 2, weight: 8, voicePitch: 0.5, cancels: 'tiny', lasts: Infinity, onGround: 'ball' },
  tiny: { label: 'Tiny', color: '#ffc83d', size: 0.5, weight: 0.125, voicePitch: 2, cancels: 'giant', lasts: Infinity, onGround: 'ball' },
  bouncy: { label: 'Bouncy', color: '#ff6fae', bounce: 0.9, voice: 'boings', lasts: Infinity, onGround: 'ball' },
  ice: { label: 'Ice', color: '#8fdcf5', grip: ICE_GRIP, voice: 'chatters', shared: true, lasts: Infinity, onGround: 'ball' },
  sticky: { label: 'Sticky', color: '#5fe01a', lasts: Infinity, onGround: 'ball' },
  water: { label: 'Water', color: '#2f8fe8', voice: 'bubbles', shared: true, lasts: 15, onGround: 'puddle' },
  fire: { label: 'Fire', color: '#ff7a1a', voicePitch: 1.3, voice: 'crackles', shared: true, lasts: FIRE_TOP, onGround: 'campfire' },
  wings: { label: 'Wings', color: '#ffffff', lift: 2, voice: 'shakes', lasts: Infinity, onGround: 'ball' },
  hungry: { label: 'Hungry', color: '#c22a3a', voice: 'growls', lasts: Infinity, onGround: 'ball' },
  loud: { label: 'Loud', color: '#ff5a4a', lasts: Infinity, onGround: 'ball' },
} satisfies Record<string, PowerSpec>;

export type Power = keyof typeof powers;
export const powerNames = Object.keys(powers) as Power[];
export const powerSpec = (power: Power): PowerSpec => powers[power];
/** What is on the shelf from the start. The others are prizes. */
export const startPowers: Power[] = ['fire', 'water', 'wings', 'giant', 'hungry', 'bouncy'];

export interface Stack { size: number; weight: number; bounce: number; grip: number; lift: number }

/** All powers a thing holds, worked out into a few numbers. */
export function stack(held: Iterable<Power>): Stack {
  const has = new Set(held);
  const all: Stack = { size: 1, weight: 1, bounce: BOUNCE, grip: GRIP, lift: 0 };
  for (const name of powerNames) {
    if (!has.has(name)) continue;
    const p = powerSpec(name);
    all.size *= p.size ?? 1;
    all.weight *= p.weight ?? 1;
    all.bounce = p.bounce ?? all.bounce;
    all.grip = p.grip ?? all.grip;
    all.lift = p.lift ?? all.lift;
  }
  if (has.has('ice') && has.has('water')) all.lift = 0; // wings freeze too
  return all;
}
