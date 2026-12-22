import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRIP, MAX_THINGS, TILT_LIMIT, TOP_THROW } from '../src/data/numbers.ts';
import { kinds, type Kind } from '../src/data/things.ts';
import { fingerBefore, letGo, moveHand, pickUp, throwSpeed } from '../src/physics/grab.ts';
import { tiltDegrees } from '../src/physics/tilt.ts';
import { addThing, countThings, findBody, makeWorld, startIsland } from '../src/world/world.ts';
import { addGiant, move } from './help.ts';

test('the first island stays calm when nobody touches it', () => {
  const world = makeWorld(1);
  startIsland(world);
  const places = world.bodies.map((b) => ({ x: b.x, z: b.z }));
  move(world, 60);
  assert.equal(countThings(world), 9);
  assert.ok(tiltDegrees(world) < 1, `it tips ${tiltDegrees(world).toFixed(1)} degrees`);
  world.bodies.forEach((b, i) => {
    const moved = Math.hypot(b.x - places[i]!.x, b.z - places[i]!.z);
    assert.ok(moved < 0.5, `${b.kind} moved ${moved.toFixed(2)} by itself`);
  });
});

function mostTilt(kind: Kind, out: number, giant = false): number {
  const world = makeWorld(1);
  if (giant) addGiant(world, kind, out, 0, 0); else addThing(world, kind, out, 0, 0);
  let most = 0;
  move(world, 4, () => { most = Math.max(most, tiltDegrees(world)); });
  return most;
}

test('a giant cow at the edge tips the island to between 18 and 20 degrees', () => {
  for (const out of [10.5, 11, 11.5]) {
    const most = mostTilt('cow', out, true);
    assert.ok(most >= 18 && most <= TILT_LIMIT + 1e-9, `at ${out} it tips ${most.toFixed(1)}`);
  }
});

test('a normal cow at the edge tips it a little, but less than 3 degrees', () => {
  const most = mostTilt('cow', 11);
  assert.ok(most > 1 && most < 3, `it tips ${most.toFixed(1)}`);
});

test('the island tips down towards the heavy side', () => {
  for (const [x, z] of [[8, 0], [-8, 0], [0, 8], [0, -8]] as const) {
    const world = makeWorld(1);
    addThing(world, 'house', x, 0, z);
    move(world, 3);
    assert.ok(world.tilt.x * x + world.tilt.z * z > 0);
  }
});

/** How far a thing moves in 4 s on an island held at this angle. */
function slideOn(kind: Kind, degrees: number, grip = GRIP): number {
  const world = makeWorld(1);
  const body = addThing(world, kind, -4, 0, 0, 0.7);
  body.grip = grip;
  move(world, 1);
  const from = body.x;
  move(world, 4, () => { world.tilt = { x: degrees, z: 0, speedX: 0, speedZ: 0 }; });
  return body.x - from;
}

// A tree is fixed to the ground, and a rock rolls.
const sliders = kinds.filter((k) => k !== 'rock' && k !== 'tree');

test('things start to slide at about 11 degrees', () => {
  for (const kind of sliders) {
    assert.ok(slideOn(kind, 9) < 0.6, `${kind} already slides at 9 degrees`);
    assert.ok(slideOn(kind, 13) > 3, `${kind} does not slide at 13 degrees`);
  }
});

test('with the grip of ice a thing slides at about 2 degrees', () => {
  assert.ok(slideOn('house', 1, 0.03) < 0.1);
  assert.ok(slideOn('house', 3, 0.03) > 1);
});

test('a rock rolls almost at once', () => {
  assert.ok(slideOn('rock', 2) > 1 && slideOn('rock', 3) > 3);
});

test('a throw takes the speed of the finger, up to the limit', () => {
  const slow = throwSpeed([0, 0, 0], [0.4, 0, 0], 0.08);
  assert.ok(Math.abs(slow[0] - 5) < 1e-9);
  const fast = throwSpeed([0, 0, 0], [50, 0, 20], 0.08);
  assert.ok(Math.abs(Math.hypot(...fast) - TOP_THROW) < 1e-9);
});

test('only the last 0.08 s of the finger count', () => {
  const path = [{ t: 0, x: 0, y: 0 }, { t: 0.5, x: 90, y: 0 }, { t: 0.55, x: 100, y: 0 }];
  assert.equal(fingerBefore(path, 0.6).x, 90);
  assert.equal(fingerBefore(path, 1).x, 100, 'a finger that stopped does not throw');
});

test('a held thing does not push, and lifting it swings the island back', () => {
  const world = makeWorld(1);
  const house = addThing(world, 'house', 9, 0, 0);
  move(world, 3);
  assert.ok(tiltDegrees(world) > 3);
  pickUp(world, house.id);
  moveHand(world, [9, 5, 0]);
  move(world, 4);
  assert.ok(tiltDegrees(world) < 0.2, `still tips ${tiltDegrees(world).toFixed(2)}`);
  assert.ok(Math.abs(house.y - 5) < 0.1, 'it hangs at the hand');
});

test('heavy things follow the finger slower', () => {
  const left = (['chicken', 'cow', 'house', 'giant cow'] as const).map((kind) => {
    const world = makeWorld(1);
    const body = kind === 'giant cow' ? addGiant(world, 'cow', 0, 5, 0) : addThing(world, kind, 0, 5, 0);
    pickUp(world, body.id);
    moveHand(world, [6, body.y, 0]);
    move(world, 0.3);
    return 6 - body.x;
  });
  for (let i = 1; i < left.length; i++) assert.ok(left[i]! > left[i - 1]!, left.join(' '));
});

test('a thrown thing flies off the edge and is gone', () => {
  const world = makeWorld(1);
  const cow = addThing(world, 'cow', 0, 3, 0);
  pickUp(world, cow.id);
  letGo(world, [TOP_THROW, 0, 0]);
  move(world, 5);
  assert.equal(world.bodies.length, 0);
  assert.ok(world.events.some((e) => e.name === 'fellOff' && e.who === cow.id));
});

test('animals tumble after a hard fall, then get back on their feet', () => {
  for (const kind of ['chicken', 'wolf', 'cow'] as Kind[]) {
    const world = makeWorld(1);
    const body = addThing(world, kind, 0, 15, 0);
    body.wx = 3; body.wz = 2;
    move(world, 6);
    assert.ok(world.events.some((e) => e.name === 'hardHit'));
    const up = 1 - 2 * (body.qx ** 2 + body.qz ** 2);
    assert.ok(up > 0.95, `${kind} is still lying down`);
  }
});

test('at 30 things, one more makes the oldest jump off', () => {
  const world = makeWorld(1);
  for (let i = 0; i < MAX_THINGS; i++) addThing(world, 'chicken', (i % 6) * 2 - 5, 0, Math.floor(i / 6) * 2 - 4);
  const oldest = world.bodies[0]!.id;
  move(world, 1);
  addThing(world, 'cow', 0, 5, 0);
  assert.equal(countThings(world), MAX_THINGS);
  assert.equal(findBody(world, oldest)?.leaving, true);
  move(world, 5);
  assert.equal(findBody(world, oldest), undefined);
});
