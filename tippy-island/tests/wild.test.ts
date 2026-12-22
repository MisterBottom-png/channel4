import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kinds } from '../src/data/things.ts';
import { powerNames } from '../src/data/powers.ts';
import { letGo, moveHand, pickUp, throwSpeed } from '../src/physics/grab.ts';
import { dropPower, givePower } from '../src/rules/powers.ts';
import { addThing, countThings, dropFromSky, makeWorld, random, startIsland, type World } from '../src/world/world.ts';
import { checkSane, play, speedOf, sunk } from './help.ts';

/** Wild play with things and powers, all decided by the start number. */
function wildPlay(start: number, seconds: number, each: (world: World) => void): World {
  const world = makeWorld(start);
  startIsland(world);
  for (let i = 0; i < seconds * 2; i++) {
    if (!world.hand && countThings(world) < 12) dropFromSky(world);
    const power = powerNames[Math.floor(random(world) * powerNames.length)]!;
    if (random(world) < 0.3) dropPower(world, power, random(world) * 16 - 8, random(world) * 16 - 8);
    else if (random(world) < 0.5) {
      const b = world.bodies[Math.floor(random(world) * world.bodies.length)];
      if (b) givePower(world, b, power);
    }
    if (random(world) < 0.4) {
      const kind = kinds[Math.floor(random(world) * kinds.length)]!;
      addThing(world, kind, random(world) * 16 - 8, 4, random(world) * 16 - 8, random(world) * 6);
    }
    const some = world.bodies[Math.floor(random(world) * world.bodies.length)];
    if (some && some.y > 0) {
      pickUp(world, some.id);
      moveHand(world, [random(world) * 20 - 10, 4, random(world) * 20 - 10]);
    }
    play(world, 0.3, () => each(world));
    letGo(world, throwSpeed([0, 0, 0], [random(world) * 3 - 1.5, 0, random(world) * 3 - 1.5], 0.08));
    play(world, 0.2, () => each(world));
  }
  return world;
}

for (let start = 1; start <= 4; start++) {
  test(`90 s of wild play never breaks the game (start number ${start})`, () => {
    wildPlay(start, 90, (world) => {
      checkSane(world);
      assert.ok(countThings(world) <= 30);
      for (const b of world.bodies) {
        assert.ok(sunk(b) < 0.7 * b.size, `${b.kind} was pushed ${sunk(b).toFixed(2)} into the ground`);
      }
    });
  });
}

test('the same start number and the same moves give the same result', () => {
  const picture = (start: number): string => {
    const w = wildPlay(start, 20, () => {});
    return JSON.stringify([w.tilt, w.events, w.bodies.map((b) => [b.kind, b.x, b.y, b.z, b.qw, speedOf(b)])]);
  };
  assert.equal(picture(7), picture(7));
  assert.notEqual(picture(7), picture(8));
});
