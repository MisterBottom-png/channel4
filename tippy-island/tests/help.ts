import assert from 'node:assert/strict';
import { ISLAND_DEPTH, ISLAND_RADIUS, STEP } from '../src/data/numbers.ts';
import type { Kind } from '../src/data/things.ts';
import { spotNow } from '../src/physics/glue.ts';
import { stepPhysics } from '../src/physics/step.ts';
import { addPower } from '../src/rules/powers.ts';
import { step } from '../src/world/step.ts';
import { addThing, makeWorld, type Body, type World } from '../src/world/world.ts';
import type { EventName } from '../src/world/events.ts';

/** Only physics: nobody walks, burns or eats. */
export const move = (world: World, seconds: number, each?: () => void): void => {
  for (let i = 0; i < Math.round(seconds / STEP); i++) { stepPhysics(world); each?.(); }
};
/** The whole game: physics and rules. */
export const play = (world: World, seconds: number, each?: () => void): void => {
  for (let i = 0; i < Math.round(seconds / STEP); i++) { step(world); each?.(); }
};
/** Plays until something is true. Fails if it takes longer than `most` seconds. */
export function playUntil(world: World, most: number, done: () => boolean): boolean {
  for (let i = 0; i < Math.round(most / STEP); i++) { step(world); if (done()) return true; }
  return false;
}

export const happened = (world: World, name: EventName, who?: Body): boolean =>
  world.events.some((e) => e.name === name && (!who || e.who === who.id));

export const keepFlat = (world: World): void => { world.tilt = { x: 0, z: 0, speedX: 0, speedZ: 0 }; };

export function addGiant(world: World, kind: Kind, x: number, feet: number, z: number): Body {
  const b = addThing(world, kind, x, feet, z);
  addPower(world, b, 'giant');
  return b;
}

export const speedOf = (b: Body): number => Math.hypot(b.vx, b.vy, b.vz);

/** How deep the deepest ball is under the grass. Balls past the edge do not count. */
export function sunk(b: Body): number {
  let deepest = 0;
  for (const { x, y, z, r } of b.balls) {
    const ux = 2 * (b.qy * z - b.qz * y), uy = 2 * (b.qz * x - b.qx * z), uz = 2 * (b.qx * y - b.qy * x);
    const px = b.x + x + b.qw * ux + b.qy * uz - b.qz * uy;
    const py = b.y + y + b.qw * uy + b.qz * ux - b.qx * uz;
    const pz = b.z + z + b.qw * uz + b.qx * uy - b.qy * ux;
    // Under the grass, but not in the open air beside the cone of rock.
    const out = Math.hypot(px, pz) - ISLAND_RADIUS;
    const inRock = out < 0 && out * ISLAND_DEPTH < py * ISLAND_RADIUS;
    if (inRock && b.y > -1) deepest = Math.max(deepest, r - py);
  }
  return deepest;
}

export function checkSane(world: World): void {
  for (const b of world.bodies) {
    for (const n of [b.x, b.y, b.z, b.qw, b.vx, b.vy, b.vz, b.wx, b.wy, b.wz]) {
      assert.ok(Number.isFinite(n), `${b.kind} has a broken number`);
    }
    if (!b.leaving) assert.ok(b.y < 40, `${b.kind} flew up to ${b.y.toFixed(1)}`);
  }
}

/** An island where nothing drops from the sky. */
export function quietWorld(start = 1): World {
  const world = makeWorld(start);
  world.nextFew = world.lastHouse = Infinity;
  return world;
}

/** How far the lump's glue has come apart. */
export function worstGlue(world: World): number {
  let worst = 0;
  for (const l of world.lumps) {
    for (const g of l.glue) {
      const p = spotNow(g.a, g.onA), q = spotNow(g.b, g.onB);
      worst = Math.max(worst, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
    }
  }
  return worst;
}
