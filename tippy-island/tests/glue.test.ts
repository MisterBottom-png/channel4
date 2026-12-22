import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LUMP_LIMIT, STEP } from '../src/data/numbers.ts';
import type { Kind } from '../src/data/things.ts';
import { join } from '../src/physics/glue.ts';
import { letGo, moveHand, pickUp } from '../src/physics/grab.ts';
import { pullOff } from '../src/rules/lumps.ts';
import { addPower, givePower, takePower } from '../src/rules/powers.ts';
import { addThing, removeThing, type Body, type World } from '../src/world/world.ts';
import { addGiant, checkSane, happened, move, play, quietWorld, sunk, worstGlue } from './help.ts';

/** Puts b next to a, a little into it, and glues them. */
function glue(world: World, a: Body, kind: Kind, dx: number, dz = 0, up = 0): Body {
  addPower(world, a, 'sticky');
  const b = addThing(world, kind, a.x + dx, up, a.z + dz);
  move(world, STEP);
  assert.ok(a.lump && a.lump === b.lump, `${a.kind} and ${kind} should be one lump`);
  return b;
}

test('a lump keeps the weight, the push and the spin of its parts', () => {
  const world = quietWorld();
  const a = addThing(world, 'cow', 0, 10, 0), b = addThing(world, 'rock', 0, 10, 1.9);
  a.vx = 3; b.vx = -2; b.vy = 1; a.wy = 2; b.wz = -3;
  const sums = (): number[] => {
    const all = [0, 0, 0];
    for (const { weight, vx, vy, vz } of [a, b]) { all[0]! += weight * vx; all[1]! += weight * vy; all[2]! += weight * vz; }
    return all;
  };
  const before = sums();
  // Glue without a step of gravity in between.
  join(world, a, b, 0, a.y, 1.2);
  const l = a.lump!;
  assert.equal(l.weight, a.weight + b.weight);
  assert.ok(Math.abs(l.x - (a.x * 10 + b.x * 15) / 25) < 1e-9);
  before.forEach((n, i) => assert.ok(Math.abs(n - [l.vx, l.vy, l.vz][i]! * l.weight) < 1e-9));
});

test('water washes all the glue off at once, and glue does not hold on wet things', () => {
  const world = quietWorld();
  const cow = addThing(world, 'cow', 0, 0, 0);
  const wolf = glue(world, cow, 'wolf', 1.25);
  const chicken = glue(world, cow, 'chicken', -0.8);
  assert.equal(cow.lump!.parts.length, 3);
  givePower(world, chicken, 'water');
  assert.ok(!cow.lump && !wolf.lump && !chicken.lump && world.lumps.length === 0);
  assert.ok(happened(world, 'washed'));
  addPower(world, cow, 'sticky');
  assert.ok(!cow.powers.has('sticky'));
});

test('fire spreads through the whole lump and melts the glue after 6 s', () => {
  const world = quietWorld();
  const cow = addThing(world, 'cow', 0, 0, 0);
  const rock = glue(world, cow, 'rock', 1.4);
  addPower(world, cow, 'fire');
  assert.ok(rock.powers.has('fire'));
  play(world, 5.7);
  assert.ok(cow.lump, 'melted too early');
  play(world, 0.6);
  assert.ok(!cow.lump && happened(world, 'melted'));
  play(world, 7);
  assert.ok(!cow.powers.has('fire') && !rock.powers.has('fire'), 'burnt out');
});

test('something glued to a burning lump burns too, and taking the fire off puts out all of it', () => {
  const world = quietWorld();
  const cow = addThing(world, 'cow', 0, 0, 0);
  addPower(world, cow, 'fire');
  const rock = glue(world, cow, 'rock', 1.4);
  play(world, 0.2);
  assert.ok(rock.powers.has('fire'));
  takePower(world, rock, 'fire');
  assert.ok(!cow.powers.has('fire') && !rock.powers.has('fire') && cow.lump);
});

test('giant, wings, bouncy and hungry stay on their own part', () => {
  for (const power of ['giant', 'wings', 'bouncy', 'hungry'] as const) {
    const world = quietWorld();
    const cow = addThing(world, 'cow', 0, 0, 0);
    const chicken = glue(world, cow, 'chicken', 0.8);
    addPower(world, chicken, power);
    play(world, 3, () => { checkSane(world); assert.ok(worstGlue(world) < 1e-6); });
    assert.ok(chicken.powers.has(power) && !cow.powers.has(power));
    assert.ok(!chicken.gone && !cow.gone, 'nobody eats a part of its own lump');
    if (power === 'giant') assert.deepEqual([cow.lump!.weight, chicken.size, cow.size], [18, 2, 1]);
  }
});

test('one sticky power joins one thing, and 6 parts is the limit', () => {
  const world = quietWorld();
  const row = [addThing(world, 'chicken', 0, 0, 0)];
  for (let i = 1; i < LUMP_LIMIT; i++) row.push(glue(world, row.at(-1)!, 'chicken', 0.57));
  assert.equal(row[0]!.lump!.parts.length, LUMP_LIMIT);
  assert.ok(row.every((c) => !c.powers.has('sticky')));
  const last = row.at(-1)!;
  addPower(world, last, 'sticky');
  const extra = addThing(world, 'chicken', last.x + 0.57, 0, last.z);
  move(world, STEP);
  assert.ok(!extra.lump && !last.powers.has('sticky'), 'the glue is used up');
});

test('wings on a cow carry a glued chicken, wings on a chicken only make the cow hop', () => {
  const highest = (who: 'cow' | 'chicken'): number => {
    const world = quietWorld(3);
    const cow = addThing(world, 'cow', 0, 0, 0);
    const chicken = glue(world, cow, 'chicken', 0.8);
    addPower(world, who === 'cow' ? cow : chicken, 'wings');
    let high = 0;
    play(world, 12, () => { high = Math.max(high, cow.y); });
    assert.ok(cow.lump);
    return high;
  };
  assert.ok(highest('cow') > 3);
  const hop = highest('chicken');
  assert.ok(hop > 1.1 && hop < 2.5, `hopped to ${hop.toFixed(1)}`);
});

test('a cow can walk with a house on its head', () => {
  for (let start = 1; start <= 5; start++) {
    const world = quietWorld(start);
    const cow = addThing(world, 'cow', 0, 0, 0, start);
    addPower(world, cow, 'sticky');
    const house = addThing(world, 'house', 0.1 * start, 2.2, 0, start);
    play(world, 1);
    assert.ok(cow.lump && cow.flat <= 0);
    let far = 0;
    play(world, 20, () => { far = Math.max(far, Math.hypot(cow.x, cow.z)); });
    assert.ok(house.y > 2.5, `start ${start}: the house fell over`);
    assert.ok(far > 3, `start ${start}: only walked ${far.toFixed(1)}`);
  }
});

test('a very hard hit breaks off the part that was hit, a soft one does not', () => {
  const after = (speed: number): boolean => {
    const world = quietWorld();
    const cow = addThing(world, 'cow', 0, 0, 0);
    glue(world, cow, 'wolf', 1.25);
    const rock = addThing(world, 'rock', -3, 0.3, 0);
    pickUp(world, rock.id);
    letGo(world, [speed, 0, 0]);
    play(world, 1);
    return cow.lump !== null;
  };
  assert.ok(after(4));
  assert.ok(!after(16));
});

test('you can carry a whole lump, and pull one part out of the middle', () => {
  const world = quietWorld();
  const a = addThing(world, 'chicken', 0, 0, 0);
  const b = glue(world, a, 'chicken', 0.57), c = glue(world, b, 'chicken', 0.57), d = glue(world, c, 'chicken', 0.57);
  pickUp(world, a.id);
  moveHand(world, [0, 5, 0]);
  play(world, 1.5, () => checkSane(world));
  assert.ok(d.y > 3 && a.lump!.parts.length === 4);
  pullOff(world, b);
  assert.ok(!a.lump && !b.lump && c.lump && c.lump === d.lump);
  letGo(world);
  play(world, 2, () => checkSane(world));
});

test('a part that is gone leaves the others whole', () => {
  const world = quietWorld();
  const a = addThing(world, 'chicken', 0, 0, 0);
  const b = glue(world, a, 'chicken', 0.57), c = glue(world, b, 'chicken', 0.57);
  removeThing(world, c);
  assert.ok(a.lump && a.lump === b.lump && a.lump.parts.length === 2);
  removeThing(world, b);
  assert.ok(!a.lump && world.lumps.length === 0);
});

test('growing or going flat in a lump keeps the glue shut and nobody under the grass', () => {
  const world = quietWorld();
  const cow = addThing(world, 'cow', 0, 0, 0);
  const chicken = glue(world, cow, 'chicken', 0.8);
  for (const change of [
    () => addPower(world, chicken, 'giant'), () => addPower(world, cow, 'giant'),
    () => takePower(world, chicken, 'giant'), () => { addGiant(world, 'house', cow.x, 7, cow.z); },
  ]) {
    change();
    play(world, 5, () => {
      checkSane(world);
      assert.ok(worstGlue(world) < 1e-6);
      for (const b of world.bodies) assert.ok(sunk(b) < 0.7 * b.size);
    });
  }
});
