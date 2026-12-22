// The checks from the plan that fit step 1, plus the start numbers it promises.
// They run without any graphics: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRIP, ISLAND_RADIUS, MAX_THINGS, STEP, TILT_LIMIT, TOP_THROW } from '../src/data/numbers.ts';
import { kinds, type Kind } from '../src/data/things.ts';
import { fingerBefore, letGo, moveHand, pickUp, throwSpeed } from '../src/physics/grab.ts';
import { step } from '../src/physics/step.ts';
import { tiltDegrees } from '../src/physics/tilt.ts';
import {
  addThing, countThings, dropFromSky, findBody, makeWorld, random, startIsland, type Body, type World,
} from '../src/world/world.ts';

const run = (world: World, seconds: number, each?: () => void): void => {
  for (let i = 0; i < Math.round(seconds / STEP); i++) { step(world); each?.(); }
};

const speedOf = (b: Body): number => Math.hypot(b.vx, b.vy, b.vz);

/** How deep the deepest ball is under the grass. Balls past the edge do not count. */
function sunk(b: Body): number {
  let deepest = 0;
  for (const { x, y, z, r } of b.balls) {
    const ux = 2 * (b.qy * z - b.qz * y), uy = 2 * (b.qz * x - b.qx * z), uz = 2 * (b.qx * y - b.qy * x);
    const px = b.x + x + b.qw * ux + b.qy * uz - b.qz * uy;
    const py = b.y + y + b.qw * uy + b.qz * ux - b.qx * uz;
    const pz = b.z + z + b.qw * uz + b.qx * uy - b.qy * ux;
    if (Math.hypot(px, pz) < ISLAND_RADIUS && b.y > -1) deepest = Math.max(deepest, r - py);
  }
  return deepest;
}

function checkSane(world: World): void {
  for (const b of world.bodies) {
    for (const n of [b.x, b.y, b.z, b.qw, b.vx, b.vy, b.vz, b.wx, b.wy, b.wz]) {
      assert.ok(Number.isFinite(n), `${b.kind} has a broken number`);
    }
    if (!b.leaving) assert.ok(b.y < 26, `${b.kind} flew up to ${b.y.toFixed(1)}`);
  }
}

function drop30(start: number, seconds: number, each: (world: World) => void): World {
  const world = makeWorld(start);
  for (let i = 0; i < MAX_THINGS; i++) {
    dropFromSky(world);
    run(world, 0.12, () => each(world));
  }
  run(world, seconds, () => each(world));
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
  const normal = kinds.filter((k) => k !== 'giantCow');
  for (let start = 1; start <= 12; start++) {
    const world = makeWorld(start);
    for (const [x, z] of spots) {
      addThing(world, normal[Math.floor(random(world) * normal.length)]!, x, 0.5, z, random(world) * 6);
    }
    const count = world.bodies.length;
    run(world, 10, () => {
      checkSane(world);
      world.tilt = { x: 0, z: 0, speedX: 0, speedZ: 0 };
    });
    assert.equal(world.bodies.length, count, `start ${start}: something left by itself`);
    checkNothingSankOrFlew(world, start);
    for (const b of world.bodies) {
      const limit = b.kind === 'rock' ? 0.5 : 0.1; // an uneven rock wobbles for a while
      assert.ok(speedOf(b) < limit, `start ${start}: ${b.kind} still moves at ${speedOf(b).toFixed(2)}`);
    }
  }
});

test('the first island stays calm when nobody touches it', () => {
  const world = makeWorld(1);
  startIsland(world);
  const places = world.bodies.map((b) => ({ x: b.x, z: b.z }));
  run(world, 60);
  assert.equal(countThings(world), 9);
  assert.ok(tiltDegrees(world) < 1, `it tips ${tiltDegrees(world).toFixed(1)} degrees`);
  world.bodies.forEach((b, i) => {
    const moved = Math.hypot(b.x - places[i]!.x, b.z - places[i]!.z);
    assert.ok(moved < 0.5, `${b.kind} moved ${moved.toFixed(2)} by itself`);
  });
});

function mostTilt(kind: Kind, out: number): number {
  const world = makeWorld(1);
  addThing(world, kind, out, 0, 0);
  let most = 0;
  run(world, 4, () => { most = Math.max(most, tiltDegrees(world)); });
  return most;
}

test('a giant cow at the edge tips the island to between 18 and 20 degrees', () => {
  for (const out of [10, 11, 11.5]) {
    const most = mostTilt('giantCow', out);
    assert.ok(most >= 18 && most <= TILT_LIMIT + 1e-9, `at ${out} it tips ${most.toFixed(1)}`);
  }
});

test('a normal cow at the edge tips it about 2 degrees', () => {
  const most = mostTilt('cow', 11);
  assert.ok(most > 1.8 && most < 3, `it tips ${most.toFixed(1)}`);
});

test('the island tips down towards the heavy side', () => {
  for (const [x, z] of [[8, 0], [-8, 0], [0, 8], [0, -8]] as const) {
    const world = makeWorld(1);
    addThing(world, 'house', x, 0, z);
    run(world, 3);
    assert.ok(world.tilt.x * x + world.tilt.z * z > 0);
  }
});

/** How far a thing moves in 4 s on an island held at this angle. */
function slideOn(kind: Kind, degrees: number, grip = GRIP): number {
  const world = makeWorld(1);
  const body = addThing(world, kind, -4, 0, 0, 0.7);
  body.grip = grip;
  run(world, 1);
  const from = body.x;
  run(world, 4, () => { world.tilt = { x: degrees, z: 0, speedX: 0, speedZ: 0 }; });
  return body.x - from;
}

test('things start to slide at about 11 degrees', () => {
  for (const kind of kinds.filter((k) => k !== 'rock')) {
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
  run(world, 3);
  assert.ok(tiltDegrees(world) > 4);
  pickUp(world, house.id);
  moveHand(world, [9, 5, 0]);
  run(world, 4);
  assert.ok(tiltDegrees(world) < 0.2, `still tips ${tiltDegrees(world).toFixed(2)}`);
  assert.ok(Math.abs(house.y - 5) < 0.1, 'it hangs at the hand');
});

test('heavy things follow the finger slower', () => {
  const left = (['chicken', 'cow', 'house', 'giantCow'] as Kind[]).map((kind) => {
    const world = makeWorld(1);
    const body = addThing(world, kind, 0, 5, 0);
    pickUp(world, body.id);
    moveHand(world, [6, body.y, 0]);
    run(world, 0.3);
    return 6 - body.x;
  });
  for (let i = 1; i < left.length; i++) assert.ok(left[i]! > left[i - 1]!, left.join(' '));
});

test('a thrown thing flies off the edge and is gone', () => {
  const world = makeWorld(1);
  const cow = addThing(world, 'cow', 0, 3, 0);
  pickUp(world, cow.id);
  letGo(world, [TOP_THROW, 0, 0]);
  run(world, 5);
  assert.equal(world.bodies.length, 0);
  assert.ok(world.events.some((e) => e.name === 'fellOff' && e.who === cow.id));
});

test('animals tumble after a hard fall, then get back on their feet', () => {
  for (const kind of ['chicken', 'wolf', 'cow'] as Kind[]) {
    const world = makeWorld(1);
    const body = addThing(world, kind, 0, 15, 0);
    body.wx = 3; body.wz = 2;
    run(world, 6);
    assert.ok(world.events.some((e) => e.name === 'hardHit'));
    const up = 1 - 2 * (body.qx ** 2 + body.qz ** 2);
    assert.ok(up > 0.95, `${kind} is still lying down`);
  }
});

test('at 30 things, one more makes the oldest jump off', () => {
  const world = makeWorld(1);
  for (let i = 0; i < MAX_THINGS; i++) addThing(world, 'chicken', (i % 6) * 2 - 5, 0, Math.floor(i / 6) * 2 - 4);
  const oldest = world.bodies[0]!.id;
  run(world, 1);
  addThing(world, 'cow', 0, 5, 0);
  assert.equal(countThings(world), MAX_THINGS);
  assert.equal(findBody(world, oldest)?.leaving, true);
  run(world, 5);
  assert.equal(findBody(world, oldest), undefined);
});

/** Wild play, all decided by the start number. */
function wildPlay(start: number, seconds: number, each: (world: World) => void): World {
  const world = makeWorld(start);
  startIsland(world);
  for (let i = 0; i < seconds * 2; i++) {
    if (!world.hand && countThings(world) < 12) dropFromSky(world);
    if (random(world) < 0.4) {
      const kind = kinds[Math.floor(random(world) * kinds.length)]!;
      addThing(world, kind, random(world) * 16 - 8, 4, random(world) * 16 - 8, random(world) * 6);
    }
    const some = world.bodies[Math.floor(random(world) * world.bodies.length)];
    if (some && some.y > 0) {
      pickUp(world, some.id);
      moveHand(world, [random(world) * 20 - 10, 4, random(world) * 20 - 10]);
    }
    run(world, 0.3, () => each(world));
    letGo(world, throwSpeed([0, 0, 0], [random(world) * 3 - 1.5, 0, random(world) * 3 - 1.5], 0.08));
    run(world, 0.2, () => each(world));
  }
  return world;
}

test('wild throwing never breaks the physics', () => {
  for (let start = 1; start <= 3; start++) {
    wildPlay(start, 120, (world) => {
      checkSane(world);
      for (const b of world.bodies) {
        assert.ok(sunk(b) < 0.5, `start ${start}: ${b.kind} was pushed ${sunk(b).toFixed(2)} into the ground`);
      }
    });
  }
});

test('the same start number and the same moves give the same result', () => {
  const picture = (start: number): string => {
    const w = wildPlay(start, 20, () => {});
    return JSON.stringify([w.tilt, w.events, w.bodies.map((b) => [b.kind, b.x, b.y, b.z, b.qw, speedOf(b)])]);
  };
  assert.equal(picture(7), picture(7));
  assert.notEqual(picture(7), picture(8));
});

test('30 things cost less than 3 ms for each picture', () => {
  const world = makeWorld(4);
  for (let i = 0; i < MAX_THINGS; i++) { dropFromSky(world); run(world, 0.12); }
  const begin = performance.now();
  run(world, 10);
  const each = (performance.now() - begin) / 600;
  assert.ok(each < 3, `it costs ${each.toFixed(2)} ms`);
});
