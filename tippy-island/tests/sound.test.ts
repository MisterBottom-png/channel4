import assert from 'node:assert/strict';
import { test } from 'node:test';
import { powerNames } from '../src/data/powers.ts';
import { addPower } from '../src/rules/powers.ts';
import { Ears, hitTone, toneOf, type Heard } from '../src/sound/ears.ts';
import { makeSound, soundNames, whoStops } from '../src/sound/mixer.ts';
import { Luck, RATE } from '../src/sound/tools.ts';
import { step } from '../src/world/step.ts';
import { addThing, makeWorld, startIsland, type World } from '../src/world/world.ts';
import { keepFlat } from './help.ts';

const ears = (): Ears => { const luck = new Luck(5); return new Ears(() => luck.next()); };
/** Plays the game and gives all there was to hear. */
function listenTo(world: World, seconds: number, e = ears(), each?: () => void): (Heard & { at: number })[] {
  const all: (Heard & { at: number })[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    step(world);
    each?.();
    for (const h of e.listen(world)) all.push({ ...h, at: world.time });
  }
  return all;
}
/** How often the wave repeats each second, around one moment. */
function pitchAt(sound: Float32Array, second: number, low: number, high: number): number {
  const from = Math.round(second * RATE), long = Math.round(RATE * 0.05);
  let best = 0, most = -Infinity;
  for (let lag = Math.floor(RATE / high); lag <= RATE / low; lag++) {
    let sum = 0;
    for (let i = 0; i < long; i++) sum += sound[from + i]! * (sound[from + i + lag] ?? 0);
    if (sum > most) { most = sum; best = lag; }
  }
  return RATE / best;
}
const quiet = (): World => { const w = makeWorld(3); w.nextFew = w.lastHouse = Infinity; return w; };

test('every sound is whole, starts and ends softly, and is a little different each time', () => {
  for (const name of soundNames) {
    const a = makeSound(name, 0), b = makeSound(name, 1);
    let top = 0;
    for (const v of a) { assert.ok(Number.isFinite(v), name); top = Math.max(top, Math.abs(v)); }
    assert.ok(top > 0.2, `${name} is not silent`);
    if (['wind', 'crackle', 'bubbles'].includes(name)) continue; // these go round and round
    assert.ok(Math.abs(a[0]!) < 0.2 && Math.abs(a.at(-1)!) < 0.05, `${name} clicks: ${a[0]} ${a.at(-1)}`);
    assert.ok(a.length !== b.length || a.some((v, i) => Math.abs(v - b[i]!) > 0.01), `${name} is always the same`);
  }
});

test('a moo falls from about 130 to 100, a howl goes up, holds and falls', () => {
  const moo = makeSound('moo', 0), long = moo.length / RATE;
  assert.ok(long > 0.75 && long < 1.1, `${long} s`);
  const start = pitchAt(moo, long * 0.15, 70, 200), end = pitchAt(moo, long * 0.85, 70, 200);
  assert.ok(start > 115 && start < 138 && end > 95 && end < 112, `${start} to ${end}`);
  const howl = makeSound('howl', 0), l = howl.length / RATE;
  const [a, b, c, d] = [0.05, 0.4, 0.6, 0.93].map((p) => pitchAt(howl, l * p, 250, 800)) as [number, number, number, number];
  assert.ok(b > a * 1.4 && Math.abs(b / c - 1) < 0.1 && d < c * 0.8, `${a} ${b} ${c} ${d}`);
});

test('a giant cow is half as high, a flying one shakes 6 times a second, and one that is both does both', () => {
  const world = quiet();
  const tone = (...powers: ('giant' | 'wings' | 'fire')[]): ReturnType<typeof toneOf> => {
    const b = addThing(world, 'cow', 0, 0, 0);
    for (const p of powers) addPower(world, b, p);
    return toneOf(b);
  };
  assert.deepEqual([tone().pitch, tone().shakes], [1, 0]);
  assert.deepEqual([tone('giant').pitch, tone('giant').shakes], [0.5, 0]);
  assert.deepEqual([tone('wings').pitch, tone('wings').shakes], [1, 6]);
  assert.deepEqual([tone('wings', 'giant').pitch, tone('wings', 'giant').shakes], [0.5, 6]);
  assert.ok(tone('fire').pitch > 1 && tone('fire').crackles);
});

test('every power changes the voice, except sticky and loud, which change who hears it', () => {
  const world = quiet();
  const plain = toneOf(addThing(world, 'wolf', 5, 0, 0));
  for (const power of powerNames) {
    const b = addThing(world, 'wolf', 0, 0, 0);
    addPower(world, b, power);
    if (power === 'sticky' || power === 'loud') assert.deepEqual(toneOf(b), plain); else assert.notDeepEqual(toneOf(b), plain, power);
  }
  const w = quiet(), cow = addThing(w, 'cow', 0, 0, 0);
  addPower(w, cow, 'sticky');
  addThing(w, 'chicken', 0.9, 0, 0);
  const e = ears();
  listenTo(w, 1, e);
  assert.ok(cow.lump, 'they are glued');
  addPower(w, cow, 'giant');
  const said = e.listen(w).filter((h) => h.speaker).map((h) => h.sound);
  assert.deepEqual(said.sort(), ['cluck', 'moo']);
});

test('hits are louder and deeper with weight, and louder with speed', () => {
  assert.ok(hitTone(10, 10).loud > hitTone(1, 10).loud && hitTone(10, 10).pitch < hitTone(1, 10).pitch);
  assert.ok(hitTone(10, 15).loud > hitTone(10, 5).loud);
  const landing = (kind: 'cow' | 'chicken'): Heard => {
    const world = quiet();
    addThing(world, kind, 0, 3, 0);
    const thuds = listenTo(world, 1.5, ears(), () => keepFlat(world)).filter((h) => h.sound === 'thud');
    assert.ok(thuds.length >= 1 && thuds.length <= 2, `${kind}: ${thuds.length} thuds`);
    return thuds[0]!;
  };
  assert.ok(landing('cow').loud > landing('chicken').loud);
});

test('things that stand still make no hits', () => {
  const world = quiet();
  startIsland(world);
  const heard = listenTo(world, 8);
  assert.deepEqual(heard.filter((h) => ['thud', 'knocks', 'rumble'].includes(h.sound) && !h.speaker), []);
  assert.ok(heard.some((h) => h.speaker), 'but somebody says something');
});

test('what falls off cries once, long and fading, and then says nothing more', () => {
  const world = quiet();
  const cow = addThing(world, 'cow', 14, 0, 0);
  const heard = listenTo(world, 3).filter((h) => h.speaker === cow).map((h) => h.sound);
  assert.equal(heard.filter((s) => s === 'longMoo').length, 1);
  assert.equal(heard.at(-1), 'longMoo');
  const cry = makeSound('longMoo', 0), part = cry.length / 8;
  const loud = (i: number): number => Math.sqrt(cry.slice(i * part, (i + 1) * part).reduce((s, v) => s + v * v, 0) / part);
  assert.ok(cry.length / RATE > 2 && loud(7) < loud(2) * 0.1);
});

test('at most 12 sounds: loud, close and new ones win over soft, far and old ones', () => {
  const full = Array.from({ length: 11 }, () => ({ worth: 1, since: 9.5 }));
  assert.equal(whoStops(full.slice(1), 0.1, 10, 11), -1, 'there is room');
  assert.equal(whoStops(full, 0.1, 10, 11), null, 'a far sound does not push out a close one');
  assert.equal(whoStops(full.map((p, i) => (i === 4 ? { ...p, since: 5 } : p)), 0.9, 10, 11), 4, 'the oldest goes');
  assert.equal(whoStops(full.map((p, i) => (i === 7 ? { ...p, worth: 0.2 } : p)), 0.9, 10, 11), 7, 'the softest goes');
});

test('listening never changes the game', () => {
  const run = (hear: boolean): string => {
    const world = makeWorld(77), e = ears();
    startIsland(world);
    addPower(world, world.bodies[0]!, 'fire');
    for (let i = 0; i < 900; i++) { step(world); if (hear) e.listen(world); }
    return JSON.stringify([world.luck, world.bodies.map((b) => [b.kind, b.x, b.y, b.z])]);
  };
  assert.equal(run(true), run(false));
});
