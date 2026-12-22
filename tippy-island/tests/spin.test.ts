// What step 3 has to pass.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STEP } from '../src/data/numbers.ts';
import { addPower } from '../src/rules/powers.ts';
import { addThing } from '../src/world/world.ts';
import { play, quietWorld, worstGlue } from './help.ts';

test('a cow and a wolf in one lump spin, and never shake or explode', () => {
  let spun = 0;
  for (let start = 1; start <= 24; start++) {
    const world = quietWorld(start);
    const cow = addThing(world, 'cow', 0, 0, 0, start);
    addPower(world, cow, 'sticky');
    // They meet from another side each time.
    addThing(world, 'wolf', Math.sin(start * 1.7) * 2.4, 0, Math.cos(start * 1.7) * 2.4, start * 2.1);
    const wolf = world.bodies[1]!;
    for (let i = 0; i < 300 && !cow.lump; i++) {
      wolf.vx = (cow.x - wolf.x) * 2; wolf.vz = (cow.z - wolf.z) * 2;
      play(world, STEP);
    }
    assert.ok(cow.lump, `start ${start}: they never touched`);
    play(world, 1);
    let turns = 0, wx = 0, wy = 0, wz = 0, jumps = 0, low = 9, high = -9;
    play(world, 30, () => {
      const l = cow.lump!;
      turns += (l.wy * STEP) / (2 * Math.PI);
      jumps += Math.hypot(l.wx - wx, l.wy - wy, l.wz - wz);
      ({ wx, wy, wz } = l);
      low = Math.min(low, cow.y); high = Math.max(high, cow.y);
      assert.ok(Math.hypot(l.vx, l.vy, l.vz) < 6, `start ${start}: it shot away`);
      assert.ok(Math.hypot(l.wx, l.wy, l.wz) < 8, `start ${start}: it spun too fast`);
    });
    assert.ok(high - low < 0.1, `start ${start}: it went up and down ${(high - low).toFixed(2)}`);
    // Shaking would be many small changes of spin, in every step.
    assert.ok(jumps / 1800 < 0.05, `start ${start}: it shook ${(jumps / 1800).toFixed(3)}`);
    assert.ok(worstGlue(world) < 1e-6);
    if (Math.abs(turns) >= 3) spun++;
  }
  assert.ok(spun >= 20, `only ${spun} of 24 went round 3 times`);
});
