import assert from 'node:assert/strict';
import { test } from 'node:test';
import { powerNames, stack } from '../src/data/powers.ts';
import { kinds, thing } from '../src/data/things.ts';
import { letGo, pickUp } from '../src/physics/grab.ts';
import { addPower, dropPower, givePower, newestPower, takePower } from '../src/rules/powers.ts';
import { addThing, countThings, makeWorld, type Body, type World } from '../src/world/world.ts';
import { addGiant, checkSane, happened, keepFlat, move, play, playUntil, quietWorld } from './help.ts';

/** Throws a at b along x, at this speed. */
function throwAt(world: World, a: Body, speed: number): void {
  pickUp(world, a.id);
  letGo(world, [speed, 1, 0]);
}

test('put every power on every thing, one pair at a time: nothing crashes', () => {
  for (const kind of kinds) {
    for (const power of powerNames) {
      const world = makeWorld(3);
      const b = addThing(world, kind, 0, 2, 0);
      addThing(world, 'chicken', 3, 0, 0);
      givePower(world, b, power);
      play(world, 15, () => checkSane(world));
      takePower(world, b, power);
      play(world, 1, () => checkSane(world));
    }
  }
});

test('every pair of powers on every thing: nothing crashes', () => {
  for (const kind of kinds) {
    for (const p of powerNames) {
      for (const q of powerNames) {
        const world = makeWorld(5);
        const b = addThing(world, kind, 0, 1, 0);
        addPower(world, b, p);
        addPower(world, b, q);
        play(world, 2.5, () => checkSane(world));
      }
    }
  }
});

test('the order you drop powers in does not matter', () => {
  assert.deepEqual(stack(['giant', 'wings', 'bouncy']), stack(['bouncy', 'wings', 'giant']));
});

test('giant is 2 times the size and 8 times the weight, once, and comes off again', () => {
  const world = makeWorld(1);
  const cow = addThing(world, 'cow', 0, 0, 0);
  addPower(world, cow, 'giant');
  addPower(world, cow, 'giant');
  assert.deepEqual([cow.size, cow.weight], [2, 80]);
  takePower(world, cow, 'giant');
  assert.deepEqual([cow.size, cow.weight, newestPower(cow)], [1, 10, null]);
  assert.ok(Math.abs(cow.y - cow.middle) < 1e-9, 'its feet stayed on the ground');
});

test('burn: fire spreads to dry things nearby, but not to wet ones', () => {
  let dry = 0, wet = 0;
  for (let start = 1; start <= 20; start++) {
    const world = makeWorld(start);
    addPower(world, addThing(world, 'house', 0, 0, 0), 'fire');
    const near = addThing(world, 'tree', 2.6, 0, 0);
    const damp = addThing(world, 'tree', -2.6, 0, 0);
    addPower(world, damp, 'water');
    play(world, 8);
    if (happened(world, 'caughtFire', near)) dry++;
    if (happened(world, 'caughtFire', damp)) wet++;
  }
  assert.ok(dry >= 17, `only ${dry} of 20 caught fire`);
  assert.equal(wet, 0);
});

test('burn: animals burn for 12 s and walk on black, trees leave a stump, houses leave ash', () => {
  const world = makeWorld(2);
  const cow = addThing(world, 'cow', 0, 0, 0);
  const tree = addThing(world, 'tree', 8, 0, 0);
  const house = addThing(world, 'house', -7, 0, 0);
  play(world, 0.2);
  for (const b of [tree, house]) addPower(world, b, 'fire');
  cow.powers.set('fire', 12);
  play(world, 11.5, () => { cow.x = cow.z = 0; });
  assert.ok(cow.powers.has('fire'));
  play(world, 1);
  assert.ok(cow.soot > 0 && !cow.gone);
  assert.ok(tree.gone && house.gone);
  assert.deepEqual(world.marks.map((m) => m.type).sort(), ['ash', 'stump']);
});

test('a rock does not burn. It is hot and lights what it touches', () => {
  const world = quietWorld();
  const rock = addThing(world, 'rock', 0, 0, 0);
  addPower(world, rock, 'fire');
  const far = addThing(world, 'house', 0, 0, 3.5);
  play(world, 5, () => keepFlat(world));
  assert.ok(!happened(world, 'caughtFire', far));
  let near = far;
  assert.ok(playUntil(world, 6, () => {
    keepFlat(world);
    if (near === far) near = addThing(world, 'house', rock.x + 2.2, 0, rock.z);
    return happened(world, 'caughtFire', near);
  }));
  play(world, 8);
  assert.ok(!rock.gone && rock.soot === 0);
});

test('wet: one splash puts out fires within 2.5 units and makes steam', () => {
  const world = makeWorld(1);
  const near = [0, 2, 4].map((i) => addThing(world, 'cow', i - 2, 0, 0));
  const far = addThing(world, 'house', 9, 0, 0);
  for (const b of [...near, far]) addPower(world, b, 'fire');
  dropPower(world, 'water', 0, 1);
  assert.ok(near.every((b) => !b.powers.has('fire') && !b.powers.has('water')));
  assert.ok(far.powers.has('fire'));
  assert.equal(world.events.find((e) => e.name === 'splash')!.count, 3);
  assert.ok(happened(world, 'steam'));
});

test('steam pushes light things up', () => {
  const world = makeWorld(1);
  const cow = addThing(world, 'cow', 0, 0, 0);
  const chicken = addThing(world, 'chicken', 1.6, 0, 0);
  addPower(world, cow, 'fire');
  addPower(world, cow, 'water');
  let top = 0;
  move(world, 1, () => { top = Math.max(top, chicken.y); });
  assert.ok(top > 2, `it went up to ${top.toFixed(1)}`);
});

test('water dries after 15 s', () => {
  const world = makeWorld(1);
  const house = addThing(world, 'house', 0, 0, 0);
  addPower(world, house, 'water');
  play(world, 14.5);
  assert.ok(house.powers.has('water'));
  play(world, 1);
  assert.ok(!house.powers.has('water'));
});

test('squash: 3 times heavier flattens an animal for 4 s, then it pops back up', () => {
  const world = makeWorld(1);
  const chicken = addThing(world, 'chicken', 0, 0, 0);
  move(world, 0.5);
  addThing(world, 'rock', 0.1, 4, 0);
  assert.ok(playUntil(world, 2, () => happened(world, 'squashed', chicken)));
  play(world, 3.7);
  assert.ok(chicken.flat > 0);
  assert.ok(playUntil(world, 3, () => happened(world, 'poppedUp', chicken)));
  assert.ok(!chicken.gone);
});

test('squash: something lighter does not', () => {
  const world = makeWorld(1);
  const wolf = addThing(world, 'wolf', 0, 0, 0);
  addThing(world, 'wolf', 0, 4, 0);
  move(world, 2);
  play(world, 0.2);
  assert.ok(!happened(world, 'squashed', wolf));
});

test('smash: a cow thrown at a house at speed 12 breaks it and flies on', () => {
  const world = makeWorld(1);
  const house = addThing(world, 'house', 4, 0, 0);
  const cow = addThing(world, 'cow', -1, 0.4, 0, Math.PI / 2);
  throwAt(world, cow, 12);
  assert.ok(playUntil(world, 1.5, () => house.gone));
  assert.ok(cow.vx > 3, `the cow goes on at ${cow.vx.toFixed(1)}`);
});

test('smash: a chicken never breaks a house, even at top speed', () => {
  const world = makeWorld(1);
  const house = addThing(world, 'house', 4, 0, 0);
  throwAt(world, addThing(world, 'chicken', 0, 1, 0), 24);
  play(world, 2);
  assert.ok(!house.gone);
});

test('a tree is fixed until a hard hit fells it, and grows back from the stump after 40 s', () => {
  const world = makeWorld(1);
  const tree = addThing(world, 'tree', 3, 0, 0);
  move(world, 1);
  assert.ok(tree.rooted);
  throwAt(world, addThing(world, 'wolf', 0, 0.5, 0), 8); // 4 x 8 is too soft
  play(world, 1);
  assert.ok(tree.rooted && tree.x === 3);
  throwAt(world, addThing(world, 'cow', 7, 0.5, 0), -14); // 10 x 14 is not
  assert.ok(playUntil(world, 1.5, () => tree.fallen));
  assert.ok(playUntil(world, 45, () => happened(world, 'grewBack')));
  assert.ok(world.time > 40);
});

test('a tree you pull out takes root again where you put it down', () => {
  const world = makeWorld(1);
  const tree = addThing(world, 'tree', 3, 0, 0);
  move(world, 1);
  pickUp(world, tree.id);
  world.hand!.x = -4; world.hand!.y = 5;
  move(world, 1.5);
  letGo(world);
  move(world, 3);
  assert.ok(tree.rooted && Math.abs(tree.x + 4) < 0.5);
});

test('eat: a hungry thing eats what is lighter and gets its powers', () => {
  const world = makeWorld(1);
  const cow = addThing(world, 'cow', 0, 0, 0);
  const wolf = addThing(world, 'wolf', 0, 0, 3);
  const house = addThing(world, 'house', 0, 0, -6);
  wolf.flat = 100; // so it cannot run off the edge
  addPower(world, wolf, 'bouncy');
  addPower(world, cow, 'hungry');
  assert.ok(playUntil(world, 20, () => wolf.gone));
  assert.ok(cow.powers.has('bouncy'));
  play(world, 5);
  assert.ok(!house.gone, 'the house is too heavy');
});

test('a wolf eats chickens by itself, and a giant hungry chicken eats a wolf', () => {
  let eaten = 0;
  for (let start = 1; start <= 10; start++) {
    const world = makeWorld(start);
    addThing(world, 'wolf', 0, 0, 0);
    for (const x of [-4, 4]) addThing(world, 'chicken', x, 0, 0);
    if (playUntil(world, 40, () => world.events.some((e) => e.name === 'ate' && e.kind === 'chicken'))) eaten++;
  }
  assert.ok(eaten >= 7, `only in ${eaten} of 10`);
  const world = makeWorld(1);
  const chicken = addGiant(world, 'chicken', 0, 0, 0);
  addPower(world, chicken, 'hungry');
  const wolf = addThing(world, 'wolf', 4, 0, 0);
  assert.ok(playUntil(world, 30, () => wolf.gone && !chicken.gone));
});

test('hungry things without legs hop to their food', () => {
  for (const kind of ['house', 'rock', 'tree'] as const) {
    const world = makeWorld(2);
    const b = addThing(world, kind, -4, 0, 0);
    move(world, 1);
    const food = addThing(world, 'chicken', 3, 0, 0);
    food.flat = 100; // so it stays where it is
    addPower(world, b, 'hungry');
    assert.ok(playUntil(world, 30, () => food.gone), `the ${kind} did not get there`);
  }
});

test('panic: a burning animal and one near a hunter run fast', () => {
  const world = makeWorld(1);
  const cow = addThing(world, 'cow', 0, 0, 0);
  play(world, 1);
  addPower(world, cow, 'fire');
  let fastest = 0;
  play(world, 4, () => { fastest = Math.max(fastest, Math.hypot(cow.vx, cow.vz)); });
  assert.ok(fastest > thing('cow').walkSpeed * 2);

  const other = makeWorld(1);
  const chicken = addThing(other, 'chicken', 3, 0, 0);
  addPower(other, addThing(other, 'cow', 0, 0, 0), 'hungry');
  play(other, 1);
  assert.ok(happened(other, 'panicked', chicken));
});

test('wings lift any thing to between 3 and 6 units, and it no longer pushes', () => {
  for (const kind of kinds) {
    const world = makeWorld(1);
    const b = addThing(world, kind, 5, 0, 0);
    move(world, 1);
    addPower(world, b, 'wings');
    move(world, 6);
    move(world, 10, () => assert.ok(b.y > 2.7 && b.y < 6.3, `${kind} is at ${b.y.toFixed(1)}`));
    assert.ok(Math.hypot(world.tilt.x, world.tilt.z) < 0.1);
    takePower(world, b, 'wings');
    move(world, 1.5);
    assert.ok(b.y < 3, `${kind} comes down again`);
  }
});

test('a bouncy rock bounces much higher than a normal one', () => {
  const high = [false, true].map((bouncy) => {
    const world = makeWorld(1);
    const rock = addThing(world, 'rock', 0, 5, 0);
    if (bouncy) addPower(world, rock, 'bouncy');
    let hit = false, top = 0;
    move(world, 2.2, () => { hit ||= rock.vy > 0.5; if (hit) top = Math.max(top, rock.y); });
    return top;
  });
  assert.ok(high[0]! < 1.2 && high[1]! > 3.5, high.join(' '));
});

test('a power dropped on empty ground waits for the first thing that touches it', () => {
  const world = makeWorld(1);
  dropPower(world, 'giant', 0, 0);
  dropPower(world, 'fire', 6, 0);
  assert.deepEqual(world.marks.map((m) => m.type), ['ball', 'campfire']);
  const cow = addThing(world, 'cow', 0, 1, 0);
  play(world, 1);
  assert.equal(cow.weight, 80);
  play(world, 10);
  assert.equal(world.marks.length, 0);
});

test('never empty: animals come on parachutes and a house drops in after 60 s', () => {
  const world = makeWorld(1);
  play(world, 40);
  assert.ok(countThings(world) >= 5, `only ${countThings(world)} things`);
  assert.ok(happened(world, 'parachute'));
  assert.ok(playUntil(world, 25, () => happened(world, 'newHouse')));
});

test('some of those who fell off come back from the sky after 5 to 15 s', () => {
  const world = makeWorld(1);
  for (let i = 0; i < 12; i++) addThing(world, 'house', 15, 0, i);
  for (let i = 0; i < 6; i++) addThing(world, 'rock', (i - 3) * 1.6, 0, 0);
  play(world, 3, () => keepFlat(world));
  const due = world.returns.map((r) => r.at - world.time);
  assert.ok(due.length >= 3 && due.length < 12, `${due.length} of 12 come back`);
  assert.ok(playUntil(world, 16, () => happened(world, 'cameBack')));
});
