import { BALL_TIME, CAMPFIRE_TIME, ISLAND_RADIUS, PUDDLE_SIZE, PUDDLE_TIME, SPLASH_REACH } from '../data/numbers.ts';
import { powerSpec, type Power } from '../data/powers.ts';
import { gapToPoint } from '../physics/bump.ts';
import { addSpeed, changeShape, isHeld, lumpOf, mover } from '../physics/glue.ts';
import { say } from '../world/events.ts';
import { frozen, type Body, type World } from '../world/world.ts';
import { washGlue } from './lumps.ts';

/** Shared powers belong to a whole lump, all others to one part. */
const holders = (b: Body, power: Power): Body[] => (powerSpec(power).shared ? [...lumpOf(b)] : [b]);

/** Gives a thing a power. It can hold each power only once. */
export function addPower(world: World, b: Body, power: Power, from: Body | null = null): void {
  if (b.gone || b.leaving) return;
  const all = holders(b, power);
  // Fire and ice meet: the ice melts and leaves it wet.
  if ((power === 'fire' && b.powers.has('ice')) || (power === 'ice' && b.powers.has('fire'))) { thaw(world, b); return; }
  if (power === 'water') washGlue(world, b);
  const { cancels } = powerSpec(power);
  if (cancels && b.powers.has(cancels)) { takePower(world, b, cancels); return; }
  // Fire and water meet: both are gone.
  const enemy = power === 'fire' ? 'water' : power === 'water' ? 'fire' : null;
  if (enemy && b.powers.has(enemy)) {
    for (const p of all) p.powers.delete(enemy);
    steam(world, b);
    return;
  }
  if (power === 'sticky' && b.powers.has('water')) { say(world, 'glueLost', b, { count: 1 }); return; }
  for (const p of all) addOne(world, p, power, from);
}

function addOne(world: World, b: Body, power: Power, from: Body | null): void {
  const isNew = !b.powers.has(power);
  b.powers.delete(power); // the newest is always last
  b.powers.set(power, powerSpec(power).lasts);
  if (!isNew) return;
  if (power === 'wings' || power === 'hungry') b.rooted = false; // pulls itself out of the ground
  if (power === 'hungry') b.full = 0;
  if (power === 'loud') b.shout = 0.15;
  changeShape(b);
  say(world, power === 'fire' && from ? 'caughtFire' : 'gotPower', b, { power, by: from });
  if (frozen(b) && (power === 'ice' || power === 'water')) say(world, 'froze', b);
}

function thaw(world: World, b: Body): void {
  const all = [...lumpOf(b)];
  say(world, 'thawed', b);
  for (const p of all) {
    for (const old of ['fire', 'ice'] as const) if (p.powers.delete(old)) say(world, 'lostPower', p, { power: old });
    changeShape(p);
  }
  washGlue(world, b);
  for (const p of all) addPower(world, p, 'water');
}

export function takePower(world: World, b: Body, power: Power): void {
  if (!b.powers.has(power)) return;
  for (const p of holders(b, power)) {
    if (!p.powers.delete(power)) continue;
    p.flyAt = null;
    changeShape(p);
    say(world, 'lostPower', p, { power });
  }
}

export const newestPower = (b: Body): Power | null => [...b.powers.keys()].at(-1) ?? null;

/** A puff that pushes light things nearby up. */
function steam(world: World, b: Body): void {
  say(world, 'steam', b);
  for (const o of world.bodies) {
    if (o.rooted || o.leaving || mover(o).weight > 6 || isHeld(world, o)) continue;
    if (gapToPoint(o, b.x, b.y, b.z) > SPLASH_REACH) continue;
    addSpeed(o, 0, 11 / Math.sqrt(o.weight), 0);
    o.limp = 0.5;
  }
}

/** Water lands: fires near it go out, everything else near it gets wet. */
export function splash(world: World, x: number, y: number, z: number, from: Body | null = null): void {
  const near = world.bodies.filter((b) => !b.leaving && gapToPoint(b, x, y, z) <= SPLASH_REACH);
  let count = near.filter((b) => b.powers.has('fire')).length;
  for (const m of world.marks) {
    if (m.type !== 'campfire' || Math.hypot(m.x - x, m.z - z, y) > SPLASH_REACH + 0.5) continue;
    m.left = 0;
    count++;
  }
  say(world, 'splash', null, { x, y, z, count, by: from });
  for (const b of near) addPower(world, b, 'water');
}

/** You drop a power on a thing. */
export function givePower(world: World, b: Body, power: Power): void {
  if (power === 'water') splash(world, b.x, b.y, b.z, b);
  else addPower(world, b, power);
}

/** You drop a power on empty ground. */
export function dropPower(world: World, power: Power, x: number, z: number): void {
  if (Math.hypot(x, z) > ISLAND_RADIUS) return;
  const type = powerSpec(power).onGround;
  if (type === 'puddle') splash(world, x, 0.2, z);
  world.marks.push({
    type, x, z, power, size: type === 'puddle' ? PUDDLE_SIZE : 0.5,
    left: { campfire: CAMPFIRE_TIME, puddle: PUDDLE_TIME, ball: BALL_TIME }[type],
  });
}

/** Powers that run out, and marks that fade. */
export function timers(world: World, tick: number): void {
  for (const b of world.bodies) {
    b.soot = Math.max(0, b.soot - tick);
    b.full = Math.max(0, b.full - tick);
    for (const [power, left] of b.powers) {
      if (left === Infinity) continue;
      b.powers.set(power, left - tick);
      // Fire that ends is the burn rule's job. Everything else just stops.
      if (left - tick <= 0 && power !== 'fire') takePower(world, b, power);
    }
  }
  for (const m of world.marks) m.left -= tick;
  world.marks = world.marks.filter((m) => m.left > 0 || m.type === 'stump');
}

/** The first thing that touches a glowing ball gets its power. */
export function groundPowers(world: World): void {
  for (const m of world.marks) {
    if (m.type !== 'ball') continue;
    const who = world.bodies.find((b) => !b.leaving && gapToPoint(b, m.x, 0.5, m.z) < 0.5);
    if (!who) continue;
    m.left = 0;
    addPower(world, who, m.power!);
  }
  world.marks = world.marks.filter((m) => m.left > 0 || m.type === 'stump');
}
