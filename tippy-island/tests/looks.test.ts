import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SLOW_PICTURE } from '../src/data/numbers.ts';
import { kinds, thing } from '../src/data/things.ts';
import { distance, makeClay } from '../src/looks/clay.ts';
import { recipeFor, recipes, shapeNames } from '../src/looks/shapes.ts';
import { makeWatch } from '../src/looks/slow.ts';

const clay = new Map(shapeNames.map((name) => [name, makeClay(recipeFor(name))]));

test('every thing is made of 1,500 to 3,000 triangles', () => {
  for (const kind of kinds) {
    const many = clay.get(kind)!.index.length / 3;
    assert.ok(many >= 1500 && many <= 3000, `${kind} has ${many}`);
  }
});

test('every clay shape is closed and has no broken numbers', () => {
  for (const [name, c] of clay) {
    for (const list of [c.place, c.normal, c.color, c.bend]) for (const v of list) assert.ok(Number.isFinite(v), name);
    // In a closed shape every side is used once in each direction.
    const sides = new Map<string, number>();
    for (let i = 0; i < c.index.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        const a = c.index[i + k]!, b = c.index[i + ((k + 1) % 3)]!;
        const key = a < b ? `${a},${b}` : `${b},${a}`;
        sides.set(key, (sides.get(key) ?? 0) + (a < b ? 1 : -1));
      }
    }
    for (const [key, sum] of sides) assert.equal(sum, 0, `${name} is open at ${key}`);
  }
});

test('things look as big as they are: feet on the grass, and the clay covers the physics balls', () => {
  for (const kind of kinds) {
    const { place } = clay.get(kind)!, spec = thing(kind);
    let low = Infinity, high = -Infinity;
    for (let i = 1; i < place.length; i += 3) { low = Math.min(low, place[i]!); high = Math.max(high, place[i]!); }
    assert.ok(Math.abs(low) < 0.16, `${kind} stands at ${low}`);
    assert.ok(Math.abs(high - spec.size) < spec.size * 0.25, `${kind} is ${high} high, not ${spec.size}`);
    for (const [x, y, z] of spec.balls) {
      assert.ok(distance(recipes[kind].parts, x, y, z) < 0, `the middle of a ball of the ${kind} is outside its clay`);
    }
  }
});

test('a slow phone gets a simpler picture after 2 seconds, a fast one never does', () => {
  let steps = 0;
  const watch = makeWatch(() => steps++);
  for (let i = 0; i < 600; i++) watch(1000 / 60);
  assert.equal(steps, 0);
  watch(5000); // the page was asleep, that is not slow
  for (let i = 0; i < 30; i++) watch(1000 / 60);
  assert.equal(steps, 0);
  for (let t = 0; t < 4100; t += SLOW_PICTURE * 1.5) watch(SLOW_PICTURE * 1.5);
  assert.ok(steps >= 1 && steps <= 2, `${steps} steps`);
});
