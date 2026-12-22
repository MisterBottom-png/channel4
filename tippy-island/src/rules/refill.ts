import {
  COME_BACK, COME_BACK_CHANCE, FEW_EVERY, FEW_THINGS, HOUSE_AFTER, ISLAND_RADIUS, MAX_THINGS, SKY_HEIGHT,
} from '../data/numbers.ts';
import { kinds, thing } from '../data/things.ts';
import { say } from '../world/events.ts';
import { addThing, between, chance, countThings, isHere, random, type World } from '../world/world.ts';

/** Never empty, never too full. */
export function refill(world: World, tick: number): void {
  comeBack(world);
  growBack(world, tick);
  const count = countThings(world);

  // Few things left: a new animal comes down on a small parachute.
  if (count >= FEW_THINGS) world.nextFew = Math.max(world.nextFew, world.time + 1);
  else if (world.time >= world.nextFew) {
    world.nextFew = world.time + FEW_EVERY;
    const animals = kinds.filter((k) => thing(k).legs);
    const kind = animals[Math.floor(random(world) * animals.length)]!;
    const { x, z } = anywhere(world);
    const b = addThing(world, kind, x, SKY_HEIGHT, z, between(world, 0, 6));
    b.chute = true;
    say(world, 'parachute', b);
  }

  if (world.bodies.some((b) => isHere(b) && b.kind === 'house')) world.lastHouse = world.time;
  else if (world.time - world.lastHouse >= HOUSE_AFTER && count < MAX_THINGS) {
    world.lastHouse = world.time;
    const { x, z } = anywhere(world);
    say(world, 'newHouse', addThing(world, 'house', x, SKY_HEIGHT, z, between(world, 0, 6)));
  }
}

function anywhere(world: World): { x: number; z: number } {
  const out = Math.sqrt(random(world)) * (ISLAND_RADIUS - 4), angle = between(world, 0, Math.PI * 2);
  return { x: Math.cos(angle) * out, z: Math.sin(angle) * out };
}

/** Some of those who fell off drop from the sky again, right on top of the action. */
function comeBack(world: World): void {
  for (const e of world.events) {
    if (e.n > world.refilled && e.name === 'fellOff' && chance(world, COME_BACK_CHANCE)) {
      world.returns.push({ kind: e.kind!, at: world.time + between(world, ...COME_BACK) });
    }
  }
  world.refilled = world.said;

  const i = world.returns.findIndex((r) => r.at <= world.time);
  if (i < 0 || countThings(world) >= MAX_THINGS) return;
  const { kind } = world.returns.splice(i, 1)[0]!;
  const { x, z } = action(world);
  say(world, 'cameBack', addThing(world, kind, x, SKY_HEIGHT, z, between(world, 0, 6)));
}

/** Where something happened just now, or else on top of somebody. */
function action(world: World): { x: number; z: number } {
  const on = (p: { x: number; z: number }): boolean => Math.hypot(p.x, p.z) < ISLAND_RADIUS - 1.5;
  const recent = world.events.filter((e) => e.at > world.time - 5 && e.name !== 'fellOff' && e.y > 0 && on(e));
  const spot = recent.at(-1) ?? world.bodies.find((b) => isHere(b) && on(b));
  return spot ?? anywhere(world);
}

/** Trees grow back from the stump. */
function growBack(world: World, tick: number): void {
  for (const m of world.marks) {
    if (m.type !== 'stump' || m.left > 0) continue;
    const blocked = world.bodies.some((b) => b.y < 6 && Math.hypot(b.x - m.x, b.z - m.z) < b.reach + 0.7);
    if (blocked || countThings(world) >= MAX_THINGS) { m.left = -tick; continue; }
    m.left = -Infinity;
    const tree = addThing(world, 'tree', m.x, 0, m.z, between(world, 0, 6));
    say(world, 'grewBack', tree);
  }
  world.marks = world.marks.filter((m) => m.left !== -Infinity);
}
