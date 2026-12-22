import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ISLAND_RADIUS, MAX_THINGS } from '../src/data/numbers.ts';
import { kinds } from '../src/data/things.ts';
import { addThing, dropFromSky, makeWorld, random, type World } from '../src/world/world.ts';
import { checkSane, keepFlat, move, speedOf, sunk } from './help.ts';

function drop30(start: number, seconds: number, each: (world: World) => void): World {
  const world = makeWorld(start);
  for (let i = 0; i < MAX_THINGS; i++) {
    dropFromSky(world);
    move(world, 0.12, () => each(world));
  }
  move(world, seconds, () => each(world));
  return world;
}

function checkNothingSankOrFlew(world: World, start: number): void {
  for (const b of world.bodies) {
    if (b.y < -1) continue; // slid off the edge, which is fair
    assert.ok(sunk(b) < 0.1, `start ${start}: ${b.kind} sank ${sunk(b).toFixed(2)}`);
    assert.ok(b.y < 6, `start ${start}: ${b.kind} is up at ${b.y.toFixed(1)}`);
    assert.ok(Math.hypot(b.x, b.z) < ISLAND_RADIUS + 3, `start ${start}: ${b.kind} is far away`);
  }
}

test('drop 30 things: after 10 s nothing has sunk or flown away', () => {
  // The island may tip here, so things may slide off. They may not sink or fly.
  for (let start = 1; start <= 12; start++) {
    checkNothingSankOrFlew(drop30(start, 10, checkSane), start);
  }
});

test('30 things set down gently on a flat island all stay and lie still', () => {
  const spots: [number, number][] = [[10.2, 3.4]];
  for (let x = -3; x <= 3; x++) {
    for (let z = -3; z <= 3; z++) if (Math.hypot(x, z) <= 3) spots.push([x * 3.4, z * 3.4]);
  }
  assert.equal(spots.length, MAX_THINGS);
  for (let start = 1; start <= 12; start++) {
    const world = makeWorld(start);
    for (const [x, z] of spots) {
      addThing(world, kinds[Math.floor(random(world) * kinds.length)]!, x, 0.5, z, random(world) * 6);
    }
    const count = world.bodies.length;
    move(world, 10, () => {
      checkSane(world);
      keepFlat(world);
    });
    assert.equal(world.bodies.length, count, `start ${start}: something left by itself`);
    checkNothingSankOrFlew(world, start);
    for (const b of world.bodies) {
      const limit = b.kind === 'rock' ? 0.5 : 0.1; // an uneven rock wobbles for a while
      assert.ok(speedOf(b) < limit, `start ${start}: ${b.kind} still moves at ${speedOf(b).toFixed(2)}`);
    }
  }
});

test('30 things cost less than 3 ms for each picture', () => {
  const world = makeWorld(4);
  for (let i = 0; i < MAX_THINGS; i++) { dropFromSky(world); move(world, 0.12); }
  const begin = performance.now();
  move(world, 10);
  const each = (performance.now() - begin) / 600;
  assert.ok(each < 3, `it costs ${each.toFixed(2)} ms`);
});
