import { CHASE_SPEED, FLY_HIGH, HOP_EVERY, HUNT_FROM, ISLAND_RADIUS, LUMP_SPIN, PULL_SPEED } from '../data/numbers.ts';
import { thing } from '../data/things.ts';
import { addSpeed, isHeld, minds, type Lump } from '../physics/glue.ts';
import { between, chance, frozen, type Body, type World } from '../world/world.ts';
import { wants } from './eat.ts';

/** What each thing does by itself: stroll, stop, or go after food. */
export function walk(world: World, tick: number): void {
  for (const b of world.bodies) {
    const { legs, walkSpeed } = thing(b.kind);
    b.think -= tick;
    if (b.flat > 0 || b.leaving || isHeld(world, b) || frozen(b)) { b.goX = b.goZ = 0; continue; }
    if (b.panic > 0) continue; // the panic rule steers

    const food = findFood(world, b);
    b.flyAt = food ? Math.min(Math.max(food.y, b.middle + 0.1), FLY_HIGH) : null;
    if (food) {
      const angle = Math.atan2(food.x - b.x, food.z - b.z);
      if (legs || b.lift > 0) {
        b.heading = angle;
        go(b, (walkSpeed || 1.5) * CHASE_SPEED * Math.sqrt(b.size));
      } else hop(world, b, angle);
      b.think = 0;
      continue;
    }
    if (!legs) {
      b.goX = b.goZ = 0;
      if (b.powers.has('hungry')) hop(world, b, random4(world));
      continue;
    }
    if (b.lump && minds(b.lump).length > 1) {
      ownWay(world, b, b.lump);
      continue;
    }
    if (b.think <= 0) {
      const stop = chance(world, 0.4);
      b.think = stop ? between(world, 1, 3) : between(world, 1.5, 4);
      if (!stop) b.heading += between(world, -1.6, 1.6);
      go(b, stop ? 0 : walkSpeed);
    }
    if (Math.hypot(b.goX, b.goZ) > 0 && nearEdge(b, b.lump ? 4 : 2.5)) {
      b.heading = homeward(b);
      go(b, walkSpeed);
    }
  }
}

/**
 * Several animals in one lump all want another way. Each pulls across the line
 * to the middle of the lump, so together they go round and round. A little of
 * what it wants for itself makes the circle wander.
 */
function ownWay(world: World, b: Body, lump: Lump): void {
  if (b.think <= 0) {
    b.think = between(world, 1.5, 4);
    b.way = random4(world);
  }
  const { walkSpeed } = thing(b.kind);
  const spin = lump.parts[0]!.id % 2 ? LUMP_SPIN : -LUMP_SPIN;
  // Further out they also drift home, so they do not dance off the edge.
  const home = Math.max(0, Math.hypot(lump.x, lump.z) - 3) * 0.05;
  const x = spin * (b.z - lump.z) + 0.4 * walkSpeed * Math.sin(b.way) - home * lump.x;
  const z = -spin * (b.x - lump.x) + 0.4 * walkSpeed * Math.cos(b.way) - home * lump.z;
  b.heading = Math.atan2(x, z);
  go(b, Math.min(Math.hypot(x, z), walkSpeed * PULL_SPEED));
}

const random4 = (world: World): number => between(world, -Math.PI, Math.PI);

export function go(b: Body, speed: number): void {
  b.goX = Math.sin(b.heading) * speed;
  b.goZ = Math.cos(b.heading) * speed;
}

/** Is it close to the edge and still going outwards? */
export const nearEdge = (b: Body, room: number): boolean =>
  Math.hypot(b.x, b.z) > ISLAND_RADIUS - room && b.x * Math.sin(b.heading) + b.z * Math.cos(b.heading) > 0;

export const homeward = (b: Body): number => Math.atan2(-b.x, -b.z);

function findFood(world: World, b: Body): Body | null {
  const hungry = b.powers.has('hungry');
  if (!hungry && !thing(b.kind).hunter && !thing(b.kind).glutton) return null;
  let best: Body | null = null, bestFar = hungry ? Infinity : HUNT_FROM;
  for (const o of world.bodies) {
    // It does not look for things that hang in the air or fall past the edge.
    if (!wants(b, o) || o.y < 0 || (b.lift <= 0 && o.y > o.reach + b.reach * 2)) continue;
    const far = Math.hypot(o.x - b.x, o.z - b.z) - o.reach;
    if (far < bestFar) { best = o; bestFar = far; }
  }
  return best;
}

/** Things without legs hop. */
function hop(world: World, b: Body, angle: number): void {
  if (b.think > 0 || b.offGround > 0.1) return;
  b.think = HOP_EVERY * between(world, 0.8, 1.2);
  const inward = Math.hypot(b.x, b.z) > ISLAND_RADIUS - 2 ? homeward(b) : angle;
  b.heading = inward;
  addSpeed(b, Math.sin(inward) * 3.5, 5.5, Math.cos(inward) * 3.5);
}
