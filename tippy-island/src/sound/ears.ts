import { FALL_CRY_BELOW, SOFTEST_HIT, WINGS_SHAKE } from '../data/numbers.ts';
import { powerSpec } from '../data/powers.ts';
import { thing } from '../data/things.ts';
import { lumpOf, mover, type Mover } from '../physics/glue.ts';
import type { GameEvent } from '../world/events.ts';
import { findBody, type Body, type World } from '../world/world.ts';
import type { effects } from './effects.ts';
import { cries, type voices } from './voices.ts';

// Decides what there is to hear. It only watches the game and never changes it.
// It knows nothing about loudspeakers, so it can be tested without one.

export type SoundName = keyof typeof voices | keyof typeof effects;

/** What the powers of a thing do to its voice. */
export interface Tone {
  pitch: number; // half as high is also twice as long
  shakes: number; // times a second
  crackles: boolean;
  bubbles: boolean;
  growls: boolean;
  boings: boolean;
  chatters: boolean;
}

export interface Heard {
  sound: SoundName;
  speaker: Body | null; // whose voice it is. Its powers change it while it plays
  x: number; y: number; z: number;
  loud: number; // 1 is a normal voice
  pitch: number; // on top of the tone of the speaker
}

export function toneOf(b: Body): Tone {
  const tone: Tone = { pitch: 1, shakes: 0, crackles: false, bubbles: false, growls: false, boings: false, chatters: false };
  for (const name of b.powers.keys()) {
    const p = powerSpec(name);
    tone.pitch *= p.voicePitch ?? 1;
    if (p.voice === 'shakes') tone.shakes = WINGS_SHAKE;
    else if (p.voice) tone[p.voice] = true;
  }
  return tone;
}

/** Harder is louder, heavier is louder and deeper. */
export function hitTone(weight: number, speed: number): { loud: number; pitch: number } {
  return {
    loud: Math.min(1.5, 0.05 + 0.055 * speed * weight ** 0.25),
    pitch: Math.min(Math.max(1.9 * weight ** -0.24 * (8 / Math.max(speed, 1)) ** 0.15, 0.4), 2),
  };
}

const SHOUT = 1.7;

interface Known { speakAt: number; vx: number; vy: number; vz: number; hitAt: number; cried: boolean }

export class Ears {
  private world: World | null = null;
  private seen = 0;
  private held = 0;
  private known = new Map<number, Known>();
  private list: Heard[] = [];
  private spoke = new Set<Body>();
  private lastIdle = 0;
  private luck: () => number;

  constructor(luck: () => number = Math.random) { this.luck = luck; }

  /** Everything new to hear since the last time it was asked. */
  listen(world: World): Heard[] {
    if (world !== this.world) { this.world = world; this.seen = world.said; this.held = this.lastIdle = 0; this.known.clear(); }
    this.list = [];
    this.spoke.clear();
    for (const e of world.events) if (e.n > this.seen) this.react(world, e);
    this.seen = world.said;

    const hand = world.hand?.id ?? 0;
    if (hand !== this.held && hand) { const b = findBody(world, hand); if (b) this.speak(b); }
    this.held = hand;

    if (this.hello) {
      this.hello = false;
      const [first] = world.bodies.filter((b) => thing(b.kind).legs).sort((a, b) => b.weight - a.weight);
      if (first) this.speak(first);
    }

    const struck = new Set<Mover>();
    for (const b of world.bodies) this.watch(world, b, struck);
    if (this.known.size > 80) {
      const here = new Set(world.bodies.map((b) => b.id));
      for (const id of this.known.keys()) if (!here.has(id)) this.known.delete(id);
    }
    return this.list;
  }

  /** The heaviest animal says hello after the first tap, so you hear that the sound works. */
  greet(): void { this.hello = true; }
  private hello = false;

  private between(low: number, high: number): number { return low + this.luck() * (high - low); }
  private effect(sound: SoundName, at: { x: number; y: number; z: number }, loud = 1, pitch = 1): void {
    this.list.push({ sound, speaker: null, x: at.x, y: at.y, z: at.z, loud, pitch: pitch * this.between(0.93, 1.08) });
  }

  /** A thing uses its voice. In a lump all of them do, at once. */
  private speak(b: Body, loud = 1, pitch = 1): void {
    // Each sound of a loud thing pushes others away, so the game says when it makes one.
    if (b.powers.has('loud') && loud < SHOUT) return;
    for (const p of loud < SHOUT ? lumpOf(b) : [b]) {
      if (this.spoke.has(p) || this.known.get(p.id)?.cried) continue;
      this.spoke.add(p);
      this.list.push({ sound: thing(p.kind).voice, speaker: p, x: p.x, y: p.y, z: p.z, loud, pitch: pitch * this.between(0.94, 1.07) });
      const k = this.known.get(p.id);
      if (k) k.speakAt = this.world!.time + this.pause(p);
    }
  }

  /** Seconds until it has something to say again. */
  private pause(b: Body): number {
    if (b.powers.has('fire') || b.panic > 0) return this.between(1.2, 2.6);
    if (b.powers.has('wings')) return this.between(2.5, 5);
    if (thing(b.kind).legs || b.powers.has('hungry')) return this.between(4, 10);
    return this.between(15, 40);
  }

  private watch(world: World, b: Body, struck: Set<Mover>): void {
    let k = this.known.get(b.id);
    if (!k) {
      this.known.set(b.id, (k = { speakAt: 0, vx: b.vx, vy: b.vy, vz: b.vz, hitAt: 0, cried: false }));
      k.speakAt = world.time + this.pause(b) * this.between(0.1, 0.9);
    }
    const held = lumpOf(b).some((p) => p.id === world.hand?.id);

    // Over the edge: one long cry that fades away in the clouds.
    if (!k.cried && !held && b.y < FALL_CRY_BELOW && b.vy < -2) {
      const { voice } = thing(b.kind);
      this.list = this.list.filter((h) => h.speaker !== b);
      this.list.push({ sound: cries[voice], speaker: b, x: b.x, y: b.y, z: b.z, loud: 1.1, pitch: this.between(0.94, 1.07) });
      k.cried = true;
    }

    // A hit is a sudden loss of speed. One sound is enough for a whole lump.
    const m = mover(b), before = Math.hypot(k.vx, k.vy, k.vz);
    const lost = before > 0 ? before - (k.vx * m.vx + k.vy * m.vy + k.vz * m.vz) / before : 0;
    if (lost > SOFTEST_HIT && !struck.has(m) && !held && !b.rooted && b.y > 0 && world.time > k.hitAt) {
      struck.add(m);
      k.hitAt = world.time + 0.12;
      const { loud, pitch } = hitTone(m.weight, lost), { voice, legs } = thing(b.kind);
      if (lumpOf(b).some((p) => p.powers.has('bouncy'))) this.effect('boing', b, loud * 0.8, pitch);
      // What has no mouth is heard by what it is made of.
      else if (legs) this.effect('thud', b, loud, pitch);
      else { this.effect(voice === 'rumble' ? 'rumble' : 'knocks', b, loud, pitch * 1.4); if (m.weight > 50) this.effect('thud', b, loud, pitch); }
    }
    k.vx = m.vx; k.vy = m.vy; k.vz = m.vz;

    // Now and then somebody says something, but never all in one moment.
    if (world.time < k.speakAt || k.cried) return;
    if (b.lump && b.lump.parts[0] !== b) return;
    if (world.time - this.lastIdle < 0.3 && b.panic <= 0) { k.speakAt = world.time + this.between(0.3, 1.2); return; }
    this.lastIdle = world.time;
    this.speak(b, b.panic > 0 ? 1 : 0.7);
  }

  private react(world: World, e: GameEvent): void {
    const b = findBody(world, e.who);
    switch (e.name) {
      case 'gotPower':
        if (e.power === 'fire') this.effect('fwoosh', e, 0.9);
        else if (e.power === 'sticky') this.effect('squelch', e, 0.8);
        else if (e.power === 'ice') this.effect('freeze', e, 0.7, 1.2);
        else if (e.power !== 'water') this.effect('pop', e, 0.7, e.power === 'giant' ? 0.6 : e.power === 'tiny' ? 1.7 : 1);
        if (b) this.speak(b);
        break;
      case 'caughtFire': this.effect('fwoosh', e, 0.8); if (b) this.speak(b); break;
      case 'lostPower': this.effect('pop', e, 0.5, 0.75); break;
      case 'burntOut': this.effect('puff', e, 0.7); break;
      case 'splash': this.effect('splash', e, 1); break;
      case 'shout': if (b) this.speak(b, SHOUT); break;
      case 'bang': this.effect('bang', e, 1.5, e.size ** -0.5); break;
      case 'froze': this.effect('freeze', e, 0.9, e.size ** -0.4); break;
      case 'steam': case 'thawed': this.effect('hiss', e, 0.7); break;
      case 'squashed': this.effect('splat', e, 1, e.size ** -0.7); if (b) this.speak(b, 0.9, 1.35); break;
      case 'poppedUp': this.effect('pop', e, 0.8, e.size ** -0.7); break;
      case 'smashed': if (e.how !== 'bang') this.effect(e.kind === 'house' ? 'crash' : 'snap', e, 1.2, e.size ** -0.5); break;
      case 'ate': {
        const eater = findBody(world, e.from);
        this.effect('gulp', eater ?? e, 1, (eater?.size ?? 1) ** -0.7);
        break;
      }
      case 'glued': this.effect('squelch', e, 1, 0.85); break;
      case 'glueLost': case 'melted': case 'washed': this.effect('pull', e, 0.7); break;
      case 'brokeApart': case 'pulledOff': this.effect('pull', e, 1); break;
      case 'thrown': this.effect('swoosh', e, 0.7, e.size ** -0.6); break;
      case 'cameBack': case 'newHouse': this.effect('whistle', e, 0.35, 1.2); break;
      case 'grewBack': this.effect('pop', e, 0.8, 0.7); break;
      case 'hardHit': case 'panicked': case 'jumpedOff': case 'parachute': if (b) this.speak(b); break;
      default:
    }
  }
}
