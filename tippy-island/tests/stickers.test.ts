import assert from 'node:assert/strict';
import test from 'node:test';
import { MAX_THINGS } from '../src/data/numbers.ts';
import type { Power } from '../src/data/powers.ts';
import { prizes, sticker, stickerIds, type StickerId } from '../src/data/stickers.ts';
import { startKinds, type Kind } from '../src/data/things.ts';
import { startPowers } from '../src/data/powers.ts';
import { join } from '../src/physics/glue.ts';
import { letGo, pickUp } from '../src/physics/grab.ts';
import { addPower, dropPower, givePower } from '../src/rules/powers.ts';
import { Watcher } from '../src/stickers/check.ts';
import { step } from '../src/world/step.ts';
import { addThing, dropFromSky, fromSky, makeWorld, startIsland, type Body, type World } from '../src/world/world.ts';
import { keepFlat, quietWorld } from './help.ts';

const put = (w: World, kind: Kind, x: number, z = 0, powers: Power[] = [], feet = 0): Body => {
  const b = addThing(w, kind, x, feet, z);
  for (const p of powers) addPower(w, b, p);
  return b;
};
/** Glues a row of things together, without waiting until they touch. */
function glued(w: World, kinds: Kind[], each: (b: Body, i: number) => void = () => {}): Body[] {
  const row = kinds.map((k, i) => put(w, k, i * 0.85, 0));
  row.forEach((b, i) => { if (i) join(w, row[i - 1]!, b, i * 0.85 - 0.4, 0.4, 0); });
  row.forEach(each);
  return row;
}
const throwIt = (w: World, b: Body, speed: [number, number, number]): void => { pickUp(w, b.id); letGo(w, speed); };

/** How to make each one, and for how long to play. `each` runs before every step. */
type Way = (w: World) => void | ((w: World) => void);
const ways: Record<StickerId, Way> = {
  hotBeef: (w) => { givePower(w, put(w, 'cow', 0), 'fire'); },
  airCow: (w) => { givePower(w, put(w, 'cow', 0), 'wings'); },
  beefComet: (w) => { put(w, 'cow', 0, 0, ['fire', 'wings']); },
  bigBird: (w) => { put(w, 'chicken', 0, 0, ['giant']); },
  tooMuchChicken: (w) => { put(w, 'chicken', 0, 0, ['giant', 'wings', 'hungry']); },
  steamBath: (w) => { givePower(w, put(w, 'cow', 0, 0, ['fire']), 'water'); },
  rubberRock: (w) => { put(w, 'rock', 0, 0, ['bouncy']); },
  skyHouse: (w) => { put(w, 'house', 0, 0, ['wings']); },
  angrySalad: (w) => { put(w, 'tree', 0, 0, ['hungry']); },
  homeEating: (w) => { put(w, 'house', 0, 0, ['hungry']); },
  wetDog: (w) => { put(w, 'wolf', 0, 0, ['water']); },
  powerMad: (w) => { put(w, 'cow', 0, 0, ['fire', 'wings', 'giant', 'hungry', 'bouncy']); },

  cowAteHouse: (w) => { put(w, 'house', 0); put(w, 'cow', 3.6, 0, ['giant', 'hungry']); },
  chickensRevenge: (w) => { put(w, 'wolf', 0); put(w, 'chicken', 2, 0, ['giant', 'hungry']); },
  bowling: (w) => {
    for (const z of [-1.2, 0, 1.2]) put(w, 'chicken', 10.4, z);
    throwIt(w, put(w, 'rock', 6, 0, ['giant'], 0.2), [20, 1, 0]);
  },
  flatPack: (w) => { put(w, 'house', 0); put(w, 'rock', 0, 0, ['giant'], 9); },
  rainingCows: (w) => { put(w, 'wolf', 0); pickUp(w, put(w, 'cow', 0, 0, [], 4).id); letGo(w); },
  fireDrill: (w) => { for (let i = 0; i < 5; i++) put(w, 'cow', i * 4 - 8, 0, ['fire']); },
  fireChief: (w) => { for (const x of [-1.2, 0, 1.2]) put(w, 'chicken', x, 0, ['fire']); dropPower(w, 'water', 0, 1); },
  spicyDinner: (w) => { put(w, 'chicken', 0, 0, ['fire']); put(w, 'wolf', 1.5, 0, ['hungry']); },
  bigTilt: (w) => { put(w, 'cow', 10.5, 0, ['giant']); },
  everybodyOff: (w) => { for (let i = 0; i < 5; i++) put(w, 'chicken', 14 + i, 0); },
  nothingLeft: () => {},
  bounceChampion: (w) => { put(w, 'rock', 0, 0, ['bouncy'], 9); return keepFlat; },
  bullseye: (w) => { put(w, 'house', 0); throwIt(w, put(w, 'cow', -6, 0, [], 1), [22, 1, 0]); },
  foodChain: (w) => { put(w, 'chicken', 0); put(w, 'wolf', 1.1).full = 0; return (now) => { if (Math.abs(now.time - 2) < 0.01 && now.bodies[0]) put(now, 'cow', now.bodies[0].x + 2, now.bodies[0].z, ['hungry']); }; },
  noMoreForest: (w) => { for (const x of [-3, 0, 3]) put(w, 'tree', x, 0, ['fire']); },
  homeRun: (w) => { throwIt(w, put(w, 'chicken', -8, 0, [], 2), [22, 9, 0]); },

  chickenSnake: (w) => {
    // The real way: one sticky chicken after the other.
    let last = put(w, 'chicken', 0);
    return (now) => {
      keepFlat(now);
      if (now.bodies.length < 5 && now.bodies.length === (last.lump?.parts.length ?? 1)) last = put(now, 'chicken', last.x, last.z, ['sticky'], last.y + 0.6);
    };
  },
  roundAndRound: (w) => {
    const cow = put(w, 'cow', 0, 0, ['sticky']), wolf = put(w, 'wolf', 2.4, 0);
    wolf.heading = 2;
    return (now) => { keepFlat(now); if (!cow.lump) { wolf.vx = (cow.x - wolf.x) * 2; wolf.vz = (cow.z - wolf.z) * 2; } };
  },
  mobileHome: (w) => { put(w, 'cow', 0, 0, ['sticky']); put(w, 'house', 0, 0, [], 1.9); return keepFlat; },
  flyingParty: (w) => { glued(w, ['chicken', 'chicken', 'chicken', 'cow'], (b) => { if (b.kind === 'cow') addPower(w, b, 'wings'); }); },
  sharedPain: (w) => { givePower(w, glued(w, ['chicken', 'chicken', 'wolf'])[0]!, 'fire'); },
  fallingToBits: (w) => { givePower(w, glued(w, ['chicken', 'chicken', 'chicken', 'wolf'])[0]!, 'fire'); },

  breakfast: (w) => { put(w, 'pig', 0, 0, ['fire']); },
  pocketWolf: (w) => { put(w, 'wolf', 0, 0, ['tiny']); put(w, 'chicken', 0.72, 0, ['hungry']); },
  chainBang: (w) => { givePower(w, put(w, 'barrel', 0), 'fire'); put(w, 'barrel', 2.5); put(w, 'barrel', 5); },
  cowOnIce: (w) => { put(w, 'cow', 9, 0, ['ice']); put(w, 'house', 10.5, 5, ['giant']); },
  softLanding: (w) => { put(w, 'sheep', 0); fromSky(w, 'wolf', 0, 0); },
  mooBlast: (w) => { for (const z of [-1.4, 0, 1.4]) put(w, 'chicken', 10.9, z); put(w, 'cow', 9, 0, ['giant', 'loud']); },
};

function playFor(w: World, seconds: number, each?: ((w: World) => void) | void, watcher = new Watcher()): Set<StickerId> {
  const got = new Set<StickerId>();
  for (let i = 0; i < seconds * 60; i++) {
    each?.(w);
    step(w);
    for (const m of watcher.look(w)) got.add(m.id);
  }
  return got;
}

test('there are 40 stickers, 28 of them for the start set, and each has its own name and hint', () => {
  assert.equal(stickerIds.length, 40);
  assert.equal(stickerIds.filter((id) => !sticker(id).prize).length, 28);
  for (const what of ['name', 'hint'] as const) assert.equal(new Set(stickerIds.map((id) => sticker(id)[what])).size, 40);
});

for (const id of stickerIds) {
  test(`you can get: ${sticker(id).name}`, () => {
    const w = quietWorld(7), each = ways[id](w);
    const start = new Set([...w.bodies.map((b) => b.kind)]);
    assert.ok(playFor(w, id === 'roundAndRound' ? 60 : 25, each).has(id), w.events.slice(-12).map((e) => `${e.at.toFixed(1)} ${e.name} ${e.kind}`).join(', '));
    if (!sticker(id).prize) assert.ok([...start].every((k) => startKinds.includes(k)));
  });
}

test('the 28 start stickers never need a power you do not have yet', () => {
  for (const id of stickerIds) {
    const s = sticker(id);
    const needs = [...(s.powers ?? []), ...(s.wore ?? []), ...(s.byWore ?? [])];
    if (!s.prize) assert.ok(needs.every((p) => startPowers.includes(p)), id);
  }
});

test('things that jump off a full island do not count', () => {
  const w = quietWorld();
  for (let i = 0; i < MAX_THINGS; i++) put(w, 'chicken', (i % 6) * 2 - 5, Math.floor(i / 6) * 2 - 5);
  const got = playFor(w, 8, () => { keepFlat(w); if (w.bodies.length < 45) dropFromSky(w, 'chicken'); });
  assert.ok(w.events.some((e) => e.name === 'jumpedOff'));
  assert.ok(!got.has('everybodyOff') && !got.has('homeRun') && !got.has('nothingLeft'));
});

test('left alone, the island gives almost nothing away', () => {
  for (const start of [1, 2, 3]) {
    const w = makeWorld(start);
    startIsland(w);
    const got = playFor(w, 60);
    assert.ok(got.size <= 1, [...got].join());
  }
});

test('one moment is one sticker, and the same thing again later is a new moment', () => {
  const w = quietWorld(), cow = put(w, 'cow', 0), eyes = new Watcher();
  givePower(w, cow, 'wings');
  let times = 0;
  const look = (): void => { times += eyes.look(w).filter((m) => m.id === 'airCow').length; };
  for (let i = 0; i < 60; i++) { step(w); look(); }
  assert.equal(times, 1);
  cow.powers.delete('wings');
  step(w); look();
  givePower(w, cow, 'wings');
  step(w); look();
  assert.equal(times, 2);
  givePower(w, put(w, 'cow', 5), 'wings');
  step(w); look(); step(w); look();
  assert.equal(times, 3, 'and so is another cow, while the first still flies');
});

test('looking for stickers never changes the game', () => {
  const run = (watch: boolean): string => {
    const w = makeWorld(5), eyes = new Watcher();
    startIsland(w);
    for (let i = 0; i < 900; i++) {
      if (i === 60) givePower(w, w.bodies.find((b) => b.kind === 'cow')!, 'fire');
      if (i === 200) givePower(w, w.bodies.find((b) => b.kind === 'wolf') ?? w.bodies[0]!, 'giant');
      step(w);
      if (watch) eyes.look(w);
    }
    return JSON.stringify(w.bodies.map((b) => [b.kind, b.x, b.y, b.z, [...b.powers]]));
  };
  assert.equal(run(true), run(false));
});

test('a prize for every 5 stickers, and what you win was not on the shelf', () => {
  assert.deepEqual(prizes.map((p) => p.at), [5, 10, 15, 20, 25, 30, 35, 40]);
  for (const { prize } of prizes) {
    if ('kind' in prize) assert.ok(!startKinds.includes(prize.kind));
    if ('power' in prize) assert.ok(!startPowers.includes(prize.power));
  }
});

