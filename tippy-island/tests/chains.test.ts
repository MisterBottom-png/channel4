// "Chains we want to see" from the plan. Nothing in the code makes them happen
// on purpose, so each is tried with several start numbers.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addPower } from '../src/rules/powers.ts';
import { addThing, countThings, makeWorld, startIsland } from '../src/world/world.ts';
import { addGiant, play, playUntil } from './help.ts';

const TRIES = 12;
const often = (one: (start: number) => boolean): number => {
  let yes = 0;
  for (let start = 1; start <= TRIES; start++) if (one(start)) yes++;
  return yes;
};

test('a cow burns, panics, runs through the trees, and the forest burns', () => {
  const yes = often((start) => {
    const world = makeWorld(start);
    const trees = [[3, 2], [3, 0], [3, -2], [5, 1], [5, -1], [-3, 2], [-3, 0], [-3, -2], [-5, 1], [-5, -1]].map(([x, z]) => addThing(world, 'tree', x!, 0, z!));
    const cow = addThing(world, 'cow', 0, 0, 0);
    play(world, 0.5);
    addPower(world, cow, 'fire');
    play(world, 25);
    return trees.filter((t) => t.gone).length >= 3;
  });
  assert.ok(yes >= TRIES / 2, `${yes} of ${TRIES}`);
});

test('a giant hungry cow eats a burning house and catches fire too', () => {
  const yes = often((start) => {
    const world = makeWorld(start);
    const house = addThing(world, 'house', 4, 0, 0);
    const cow = addGiant(world, 'cow', -4, 0, 0);
    addPower(world, house, 'fire');
    addPower(world, cow, 'hungry');
    return playUntil(world, 11, () => house.gone && cow.powers.has('fire'));
  });
  assert.ok(yes >= TRIES / 2, `${yes} of ${TRIES}`);
});

test('a giant cow lands on one side, the island tips, and the others slide off', () => {
  let lost = 0;
  for (let start = 1; start <= TRIES; start++) {
    const world = makeWorld(start);
    const others = [-6, -3, 0, 3, 6].map((z) => addThing(world, 'cow', 3, 0, z));
    play(world, 0.5);
    addGiant(world, 'cow', 10, 4, 0);
    play(world, 6);
    lost += others.filter((b) => b.gone || b.y < -1).length;
  }
  assert.ok(lost / TRIES >= 2, `on average ${(lost / TRIES).toFixed(1)} of 5`);
});

test('a bouncy rock squashes chicken after chicken', () => {
  const squashed: number[] = [];
  for (let start = 1; start <= TRIES; start++) {
    const world = makeWorld(start);
    for (let i = 0; i < 20; i++) addThing(world, 'chicken', (i % 5) * 1.8 - 3.6, 0, Math.floor(i / 5) * 1.8 - 2.7);
    addPower(world, addThing(world, 'rock', 0, 9, 0), 'bouncy');
    play(world, 12);
    squashed.push(world.events.filter((e) => e.name === 'squashed').length);
  }
  const all = squashed.reduce((a, b) => a + b, 0);
  assert.ok(all >= TRIES && Math.max(...squashed) >= 3, squashed.join(' '));
});

test('left alone for 3 minutes, the island is never empty and never full', () => {
  for (let start = 1; start <= 4; start++) {
    const world = makeWorld(start);
    startIsland(world);
    let least = 99, most = 0;
    play(world, 180, () => {
      const n = countThings(world);
      least = Math.min(least, n); most = Math.max(most, n);
    });
    assert.ok(least >= 3 && most <= 20, `start ${start}: between ${least} and ${most} things`);
  }
});
