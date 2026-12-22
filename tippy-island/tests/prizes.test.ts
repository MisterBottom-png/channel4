// The things and powers you win with stickers.
import assert from 'node:assert/strict';
import test from 'node:test';
import { STEP } from '../src/data/numbers.ts';
import { powerNames, type Power } from '../src/data/powers.ts';
import { kinds } from '../src/data/things.ts';
import { join } from '../src/physics/glue.ts';
import { addPower, givePower } from '../src/rules/powers.ts';
import { step } from '../src/world/step.ts';
import { addThing, frozen, fromSky, makeWorld, random, startIsland, type Body, type World } from '../src/world/world.ts';
import { checkSane, happened, keepFlat, play, playUntil, quietWorld, sunk } from './help.ts';

const flat = (w: World, seconds: number): void => play(w, seconds, () => keepFlat(w));
const has = (b: Body): Power[] => [...b.powers.keys()].sort();

test('tiny is half the size and an eighth of the weight, and giant and tiny cancel out', () => {
  const w = quietWorld(), cow = addThing(w, 'cow', 0, 0, 0);
  addPower(w, cow, 'tiny');
  assert.equal(cow.weight, 10 / 8);
  assert.equal(cow.size, 0.5);
  addPower(w, cow, 'giant');
  assert.deepEqual([cow.size, cow.weight, has(cow)], [1, 10, []]);
  addPower(w, cow, 'giant'); addPower(w, cow, 'tiny');
  assert.deepEqual([cow.size, cow.weight, has(cow)], [1, 10, []]);
});

test('ice slides at once where others stand', () => {
  const slid = (power: Power | null): number => {
    const w = quietWorld(), house = addThing(w, 'house', 0, 0, 0);
    if (power) addPower(w, house, power);
    play(w, 1.5, () => { w.tilt = { x: 5, z: 0, speedX: 0, speedZ: 0 }; });
    return Math.hypot(house.x, house.z);
  };
  assert.ok(slid(null) < 0.2 && slid('ice') > 1);
});

test('fire and ice: the ice melts and leaves the thing wet, whichever comes first', () => {
  for (const [first, then] of [['ice', 'fire'], ['fire', 'ice']] as const) {
    const w = quietWorld(), cow = addThing(w, 'cow', 0, 0, 0);
    givePower(w, cow, first); givePower(w, cow, then);
    assert.deepEqual(has(cow), ['water'], `${first}, then ${then}`);
    assert.ok(happened(w, 'thawed', cow));
  }
});

test('water and ice: frozen solid, it cannot walk, and a small push sends it far', () => {
  for (const [first, then] of [['ice', 'water'], ['water', 'ice']] as const) {
    const w = quietWorld(), wolf = addThing(w, 'wolf', 0, 0, 0);
    givePower(w, wolf, first); givePower(w, wolf, then);
    assert.ok(frozen(wolf) && happened(w, 'froze', wolf));
    flat(w, 3);
    assert.ok(Math.hypot(wolf.x, wolf.z) < 0.05, 'it did not walk');
    wolf.vx = 3;
    flat(w, 2);
    assert.ok(wolf.x > 3.5, `it slid ${wolf.x.toFixed(1)}`);
  }
});

test('ice spreads through a whole lump, and one flame melts all of it', () => {
  const w = quietWorld();
  const a = addThing(w, 'cow', 0, 0, 0), b = addThing(w, 'wolf', 1.8, 0, 0);
  join(w, a, b, 0.9, 0.6, 0);
  givePower(w, a, 'ice');
  flat(w, 1);
  assert.ok(a.powers.has('ice') && b.powers.has('ice'));
  assert.equal(b.grip, 0.03);
  givePower(w, b, 'fire');
  flat(w, 0.5);
  assert.ok(!a.powers.has('ice') && !b.powers.has('ice') && !a.powers.has('fire'));
  assert.ok(a.powers.has('water') && b.powers.has('water'));
});

test('a loud thing shouts now and then and pushes others away, but not itself', () => {
  const w = quietWorld(), cow = addThing(w, 'cow', 0, 0, 0), chicken = addThing(w, 'chicken', 1.8, 0, 0), far = addThing(w, 'rock', 10, 0, 0);
  addPower(w, cow, 'loud');
  assert.ok(playUntil(w, 1, () => { keepFlat(w); return happened(w, 'shout', cow); }));
  assert.ok(chicken.vx > 4, `${chicken.vx}`);
  assert.ok(Math.abs(far.vx) < 0.5 && Math.hypot(cow.vx, cow.vz) < 2);
  flat(w, 12);
  const shouts = w.events.filter((e) => e.name === 'shout').length;
  assert.ok(shouts >= 4 && shouts <= 8, `${shouts} shouts in 12 s`);
});

test('a barrel goes bang when it burns, and when it is hit hard, but not when it is only pushed', () => {
  const w = quietWorld(), barrel = addThing(w, 'barrel', 0, 0, 0), chicken = addThing(w, 'chicken', 2, 0, 0);
  givePower(w, barrel, 'fire');
  flat(w, 1.5);
  assert.ok(!barrel.gone);
  assert.ok(playUntil(w, 1.5, () => { keepFlat(w); return barrel.gone; }));
  assert.ok(Math.hypot(chicken.vx, chicken.vy, chicken.vz) > 6);

  const v = quietWorld(), hit = addThing(v, 'barrel', 0, 0, 0), rock = addThing(v, 'rock', -4, 0.1, 0);
  rock.vx = 15;
  flat(v, 1);
  assert.ok(hit.gone && happened(v, 'bang'));

  const u = quietWorld(), safe = addThing(u, 'barrel', 0, 0, 0), wolf = addThing(u, 'wolf', -2, 0, 0);
  wolf.vx = 3;
  flat(u, 3);
  assert.ok(!safe.gone);
});

test('a bang breaks the house next to it, and a barrel that drops from the sky lands in one piece', () => {
  const w = quietWorld(), house = addThing(w, 'house', 3, 0, 0);
  givePower(w, addThing(w, 'barrel', 0, 0, 0), 'fire');
  flat(w, 3);
  assert.ok(house.gone && happened(w, 'smashed', house));
  const barrel = fromSky(w, 'barrel', -5, 0);
  flat(w, 6);
  assert.ok(!barrel.gone && barrel.y < 1.2);
});

test('a pig eats anything lighter without the hungry power, and nothing heavier', () => {
  const w = quietWorld(), pig = addThing(w, 'pig', 0, 0, 0), chicken = addThing(w, 'chicken', 1.3, 0, 0), cow = addThing(w, 'cow', -4, 0, 0);
  pig.full = 0;
  flat(w, 8);
  assert.ok(chicken.gone && happened(w, 'ate', chicken) && !cow.gone);
});

test('what lands on a sheep bounces, and nobody is hurt', () => {
  const w = quietWorld(), sheep = addThing(w, 'sheep', 0, 0, 0), rock = fromSky(w, 'rock', 0, 0);
  let high = 0, landed = false;
  play(w, 3, () => {
    keepFlat(w);
    if (happened(w, 'landed', rock)) landed = true;
    if (landed) high = Math.max(high, rock.y);
  });
  assert.ok(high > 4, `only ${high.toFixed(1)} high`);
  assert.ok(sheep.flat === 0 && !happened(w, 'squashed'));
});

test('with the moon on, things fall slowly and jump high', () => {
  const run = (moon: boolean): { fall: number; jump: number } => {
    const w = quietWorld();
    w.moon = moon;
    const rock = addThing(w, 'rock', 0, 10, 0), cow = addThing(w, 'cow', 6, 0, 0);
    let fall = 0, jump = 0;
    cow.vy = 6;
    play(w, 6, () => { keepFlat(w); if (!fall && rock.y < 1) fall = w.time; jump = Math.max(jump, cow.y); });
    return { fall, jump };
  };
  const day = run(false), night = run(true);
  assert.ok(night.fall > day.fall * 1.8 && night.jump > day.jump * 2, JSON.stringify([day, night]));
});

test('when the island is full, the oldest thing waves before it jumps, also with the moon on', () => {
  for (const moon of [false, true]) {
    const w = quietWorld();
    w.moon = moon;
    const first = addThing(w, 'cow', 2, 0, 0);
    for (let i = 0; i < 30; i++) addThing(w, 'chicken', (i % 6) * 2 - 5, 0, Math.floor(i / 6) * 2 - 5);
    assert.ok(first.leaving && first.wave > 0);
    const { x } = first;
    play(w, 0.5);
    assert.equal(first.x, x);
    assert.ok(playUntil(w, 12, () => first.gone));
    assert.ok(!happened(w, 'fellOff', first) && !happened(w, 'slipped', first));
    assert.ok(Math.hypot(first.x, first.z) > 12.5, 'it jumped clear of the edge');
  }
});

test('prizes do not drop from the sky before you have won them', () => {
  const w = makeWorld(3);
  startIsland(w);
  const seen = new Set<string>();
  play(w, 90, () => { for (const b of w.bodies) seen.add(b.kind); });
  assert.ok(!['pig', 'barrel', 'sheep'].some((k) => seen.has(k)));
});

test('every two powers on every prize, with the moon on and off: nothing breaks', () => {
  const pairs = powerNames.flatMap((p, i) => powerNames.slice(i + 1).map((q) => [p, q] as const));
  for (const kind of ['pig', 'barrel', 'sheep'] as const) {
    pairs.forEach(([p, q], i) => {
      const w = quietWorld(i);
      w.moon = i % 2 === 1;
      const b = addThing(w, kind, 0, 0, 0);
      addThing(w, 'chicken', 1.5, 0, 0);
      givePower(w, b, p);
      if (!b.gone) givePower(w, b, q);
      play(w, 2);
      checkSane(w);
    });
  }
});

test('60 seconds of nonsense with everything you can win, and the same moves give the same island', () => {
  const run = (start: number): string => {
    const w = makeWorld(start);
    startIsland(w);
    w.kinds = [...kinds];
    for (let i = 0; i < 60 / STEP; i++) {
      if (i % 40 === 0) {
        const b = w.bodies[Math.floor(random(w) * w.bodies.length)];
        if (b && !b.leaving) givePower(w, b, powerNames[Math.floor(random(w) * powerNames.length)]!);
      }
      if (i % 90 === 0) addThing(w, kinds[Math.floor(random(w) * kinds.length)]!, random(w) * 14 - 7, 4, random(w) * 14 - 7);
      if (i % 600 === 0) w.moon = !w.moon;
      step(w);
      checkSane(w);
      for (const b of w.bodies) assert.ok(sunk(b) < 0.6, `${b.kind} is ${sunk(b).toFixed(2)} under the grass`);
    }
    return JSON.stringify(w.bodies.map((b) => [b.kind, b.x, b.y, b.z, [...b.powers]]));
  };
  for (const start of [1, 2]) run(start);
  assert.equal(run(3), run(3));
});
