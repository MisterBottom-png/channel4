import { FIRE_CHANCE, FIRE_REACH, GROW_BACK, SOOT_TIME } from '../data/numbers.ts';
import { thing } from '../data/things.ts';
import { gapBetween, gapToPoint } from '../physics/bump.ts';
import { say } from '../world/events.ts';
import { chance, removeThing, type Body, type World } from '../world/world.ts';
import { addPower } from './powers.ts';

const TOUCH = 0.12;

/** Dry, not burning yet, and not just burnt: there is something left to burn. */
const canCatch = (b: Body): boolean =>
  thing(b.kind).burns && !b.leaving && !b.powers.has('water') && !b.powers.has('fire') && b.soot <= 0;

/** Something burning is close to something dry that can burn. */
export function burn(world: World, tick: number): void {
  for (const a of world.bodies.filter((b) => b.powers.has('fire'))) {
    if (a.powers.get('fire')! <= 0) { burntOut(world, a); continue; }
    // A thing that cannot burn is only hot. It lights what it touches.
    const reach = thing(a.kind).burns ? FIRE_REACH : TOUCH;
    for (const b of world.bodies) {
      if (a === b || !canCatch(b) || gapBetween(a, b, reach + 1) > reach) continue;
      if (chance(world, FIRE_CHANCE * tick)) addPower(world, b, 'fire', a);
    }
  }
  for (const m of world.marks) {
    if (m.type !== 'campfire') continue;
    for (const b of world.bodies) {
      if (!canCatch(b) || gapToPoint(b, m.x, 0.4, m.z) > FIRE_REACH) continue;
      if (chance(world, FIRE_CHANCE * tick)) {
        addPower(world, b, 'fire');
      }
    }
  }
}

function burntOut(world: World, b: Body): void {
  b.powers.delete('fire'); // only here: the other parts of a lump burn out by themselves
  say(world, 'lostPower', b, { power: 'fire' });
  const { burnsTo } = thing(b.kind);
  if (!burnsTo) return;
  say(world, 'burntOut', b);
  if (burnsTo === 'soot') { b.soot = SOOT_TIME; return; }
  leaveStump(world, b);
  if (burnsTo === 'ash' && b.y < b.reach + 1) {
    world.marks.push({ type: 'ash', x: b.x, z: b.z, left: 20, power: null, size: 1.5 * b.size });
  }
  removeThing(world, b);
}

/** Only a tree that still stood in the ground leaves a stump to grow back from. */
export function leaveStump(world: World, b: Body): void {
  if (!b.rooted) return;
  world.marks.push({ type: 'stump', x: b.x, z: b.z, left: GROW_BACK, power: null, size: 0.5 });
}
