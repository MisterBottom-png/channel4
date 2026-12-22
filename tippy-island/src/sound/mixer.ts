import { MOST_SOUNDS, SLOW_PITCH } from '../data/numbers.ts';
import type { World } from '../world/world.ts';
import { toneOf, type Heard, type SoundName } from './ears.ts';
import { effects } from './effects.ts';
import { Luck, RATE } from './tools.ts';
import { voices, type Recipe } from './voices.ts';

// Plays what the ears hear, with Web Audio: at most 12 sounds, bent by powers
// while they play, and never too loud together.

const recipes = { ...voices, ...effects } as Record<SoundName, Recipe>;
export const soundNames = Object.keys(recipes) as SoundName[];
const VARIANTS = 4; // of each sound, so 5 chickens are not one machine
const once: SoundName[] = ['wind', 'crackle', 'bubbles', 'chatter'];
/** How strong each sound is as it comes out of its recipe, set by measuring them. */
const levels: Partial<Record<SoundName, number>> = {
  moo: 1.2, howl: 0.5, creak: 1.8, rumble: 0.9, knocks: 2, longMoo: 0.95, longCluck: 0.75, longHowl: 0.5, whistle: 0.35,
  thud: 0.9, boing: 0.9, growl: 2, crackle: 3, bubbles: 0.7, gulp: 0.8, snap: 2.2, pop: 0.7, hiss: 0.7, pull: 0.8,
  oink: 1.3, baa: 1.1, bonk: 1.4, longOink: 0.8, longBaa: 0.8, chatter: 1.3, bang: 1, freeze: 0.9, click: 0.9, bells: 0.55,
};

/** Works a sound out, and makes them all equally strong. */
export function makeSound(name: SoundName, variant: number): Float32Array {
  const out = recipes[name](new Luck(variant * 101 + name.length * 13 + name.charCodeAt(0)));
  let top = 1e-6;
  for (const v of out) top = Math.max(top, Math.abs(v));
  const loud = (0.9 * (levels[name] ?? 1)) / top;
  for (let i = 0; i < out.length; i++) out[i]! *= loud;
  return out;
}

export interface Playing { worth: number; since: number }
/**
 * Room for one more sound. Loud, close and new ones win over soft, far and old ones.
 * Says which one has to stop, -1 if there is room, or null if the new one is not worth it.
 */
export function whoStops(playing: readonly Playing[], worth: number, now: number, most: number): number | null {
  if (playing.length < most) return -1;
  let weakest = 0, least = Infinity;
  playing.forEach((p, i) => {
    const left = p.worth * 0.5 ** (now - p.since);
    if (left < least) { least = left; weakest = i; }
  });
  return worth > least ? weakest : null;
}

/** Where the listener is: how far to the side a sound comes from (-1 to 1), and how near (1 is normal). */
export type Place = (x: number, y: number, z: number) => { side: number; near: number };

interface Sound extends Playing {
  heard: Heard;
  stages: SoundName[]; // still to play: a growl, the voice, a boing
  source: AudioBufferSourceNode;
  shake: OscillatorNode; depth: GainNode; bend: GainNode; shaken: GainNode;
  out: GainNode; side: StereoPannerNode;
  over: Partial<Record<'crackle' | 'bubbles' | 'chatter', { source: AudioBufferSourceNode; gain: GainNode }>>;
  speed: number;
}

export interface Mixer {
  /** Must be called from a tap: phones only then allow sound. */
  wake(): void;
  /** Is there somebody to hear it? */
  awake(): boolean;
  turn(on: boolean): void;
  slow(on: boolean): void;
  hear(world: World, heard: Heard[], place: Place): void;
  /** A sound of the page itself: the camera, a prize. It comes from nowhere. */
  chime(sound: SoundName, loud?: number): void;
  /** Works out one more sound ahead of time. Gives false when all are ready. */
  prepare(): boolean;
  count(): number;
}

export function makeMixer(): Mixer {
  const numbers = new Map<string, Float32Array>(), buffers = new Map<string, AudioBuffer>();
  const todo = soundNames.flatMap((name) => Array.from({ length: once.includes(name) ? 1 : VARIANTS }, (_, v) => [name, v] as const));
  let ctx: AudioContext | null = null, bus: GainNode, master: GainNode, breeze: { source: AudioBufferSourceNode; gain: GainNode };
  let on = true, time = 1; // time: 1, or less in slow motion
  let playing: Sound[] = [];

  function numbersOf(name: SoundName, variant: number): Float32Array {
    const key = name + variant;
    let n = numbers.get(key);
    if (!n) numbers.set(key, (n = makeSound(name, variant)));
    return n;
  }
  function bufferOf(name: SoundName): AudioBuffer {
    const variant = once.includes(name) ? 0 : Math.floor(Math.random() * VARIANTS), key = name + variant;
    let b = buffers.get(key);
    if (!b) {
      const from = numbersOf(name, variant);
      b = ctx!.createBuffer(1, from.length, RATE);
      b.getChannelData(0).set(from);
      buffers.set(key, b);
    }
    return b;
  }

  function start(): void {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    bus = ctx.createGain();
    bus.gain.value = 0.55;
    // The limiter: many sounds together get softer, and a rounded top stops the rest.
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -12; limit.knee.value = 6; limit.ratio.value = 12;
    limit.attack.value = 0.003; limit.release.value = 0.18;
    const top = ctx.createWaveShaper(), curve = new Float32Array(1025);
    for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / 512 - 1) * 1.25) * 0.95;
    top.curve = curve;
    master = ctx.createGain();
    bus.connect(limit).connect(top).connect(master).connect(ctx.destination);

    const source = loop('wind'), gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(gain).connect(bus);
    source.start();
    breeze = { source, gain };
  }
  function loop(name: SoundName): AudioBufferSourceNode {
    const s = ctx!.createBufferSource();
    s.buffer = bufferOf(name);
    s.loop = true;
    return s;
  }
  const glide = (p: AudioParam, to: number, seconds = 0.05): void => { p.setTargetAtTime(to, ctx!.currentTime, seconds); };

  function settle(): void { // the sound machine sleeps when nobody listens
    if (!ctx) return;
    if (on && !document.hidden) void ctx.resume().catch(() => {}); else void ctx.suspend().catch(() => {});
  }
  document.addEventListener('visibilitychange', settle);

  const speedOf = (s: Sound): number => s.heard.pitch * (s.heard.speaker ? toneOf(s.heard.speaker).pitch : 1) * time;

  /** Half as high is also stronger, so a giant is never hard to hear. */
  const worthOf = (h: Heard, near: number): number => h.loud * near * (h.speaker ? toneOf(h.speaker).pitch ** -0.7 : 1);

  /** Plays the next part: a growl first if it is hungry, a boing last if it is bouncy. */
  function next(s: Sound): void {
    const name = s.stages.shift();
    if (!name) { finish(s); return; }
    s.bend.disconnect();
    s.source = ctx!.createBufferSource();
    s.source.buffer = bufferOf(name);
    s.speed = speedOf(s);
    s.source.playbackRate.value = s.speed;
    s.bend.connect(s.source.playbackRate);
    s.source.connect(s.shaken);
    s.source.onended = () => {
      if (!playing.includes(s)) return;
      const b = s.heard.speaker;
      if (b && !s.stages.length && name === s.heard.sound && toneOf(b).boings) s.stages.push('boing');
      next(s);
    };
    s.source.start();
  }
  function finish(s: Sound, seconds = 0.03): void {
    playing = playing.filter((p) => p !== s);
    const end = ctx!.currentTime + seconds * 5;
    glide(s.out.gain, 0, seconds);
    try { s.source.stop(end); } catch { /* it had ended */ }
    for (const o of Object.values(s.over)) o.source.stop(end);
    s.shake.stop(end);
    s.shake.onended = () => { s.side.disconnect(); s.bend.disconnect(); };
  }

  function play(h: Heard, place: Place): void {
    const now = ctx!.currentTime, { side, near } = place(h.x, h.y, h.z), worth = worthOf(h, near);
    if (h.speaker) {
      // One mouth, one voice: what is new wins.
      const old = playing.find((p) => p.heard.speaker === h.speaker);
      if (old && now - old.since < 0.12) return;
      if (old) finish(old, 0.015);
    }
    const stops = whoStops(playing, worth, now, MOST_SOUNDS - 1); // the wind is one of them
    if (stops === null) return;
    if (stops >= 0) finish(playing[stops]!, 0.015);

    const s = {
      heard: h, worth, since: now, over: {}, speed: 1,
      stages: h.speaker && toneOf(h.speaker).growls ? ['growl', h.sound] : [h.sound],
      shake: ctx!.createOscillator(), depth: ctx!.createGain(), bend: ctx!.createGain(), shaken: ctx!.createGain(),
      out: ctx!.createGain(), side: ctx!.createStereoPanner(),
    } as unknown as Sound;
    s.depth.gain.value = s.bend.gain.value = 0;
    s.shake.connect(s.depth).connect(s.shaken.gain);
    s.shake.connect(s.bend);
    s.shake.start();
    s.shaken.connect(s.out).connect(s.side).connect(bus);
    s.out.gain.value = worth;
    s.side.pan.value = side * 0.7;
    playing.push(s);
    next(s);
    bendVoice(s, 0.001);
  }

  /** Follows the powers of the speaker, also in the middle of a word. */
  function bendVoice(s: Sound, seconds = 0.06): void {
    const speed = speedOf(s);
    if (Math.abs(speed / s.speed - 1) > 0.004) { s.speed = speed; glide(s.source.playbackRate, speed, seconds); }
    const b = s.heard.speaker;
    if (!b) return;
    const tone = toneOf(b);
    glide(s.shake.frequency, (tone.shakes || 6) * time, seconds);
    glide(s.depth.gain, tone.shakes ? 0.4 : 0, seconds);
    glide(s.shaken.gain, tone.shakes ? 0.6 : 1, seconds);
    glide(s.bend.gain, tone.shakes ? speed * 0.09 : 0, seconds);
    for (const [name, wanted] of [['crackle', tone.crackles], ['bubbles', tone.bubbles], ['chatter', tone.chatters]] as const) {
      let o = s.over[name];
      if (!o && !wanted) continue;
      if (!o) {
        const source = loop(name), gain = ctx!.createGain();
        gain.gain.value = 0;
        source.connect(gain).connect(s.out);
        source.start(0, Math.random() * 1.5);
        o = s.over[name] = { source, gain };
      }
      o.source.playbackRate.value = time;
      glide(o.gain.gain, wanted ? 0.55 : 0, seconds);
    }
  }

  return {
    wake() {
      if (!on) return;
      if (!ctx) start();
      if (ctx!.state !== 'running') settle();
    },
    awake: () => ctx?.state === 'running',
    turn(now) { on = now; if (on && !ctx) start(); settle(); },
    slow(now) { time = now ? SLOW_PITCH : 1; },
    hear(world, heard, place) {
      if (!ctx || ctx.state !== 'running') return;
      const { x, z } = world.tilt;
      glide(breeze.gain.gain, 0.13 + 0.008 * Math.hypot(x, z), 0.4);
      glide(breeze.source.playbackRate, time, 0.08);
      for (const s of playing) {
        bendVoice(s);
        const b = s.heard.speaker;
        if (!b || b.gone) continue;
        const { side, near } = place(b.x, b.y, b.z);
        s.worth = worthOf(s.heard, near);
        glide(s.out.gain, s.worth);
        glide(s.side.pan, side * 0.7);
      }
      // The loudest first, so a crowd does not push out what matters.
      for (const h of heard.sort((a, b) => b.loud - a.loud)) play(h, place);
    },
    chime(sound, loud = 1) {
      if (ctx?.state === 'running') play({ sound, speaker: null, x: 0, y: 0, z: 0, loud, pitch: 1 / time }, () => ({ side: 0, near: 1 }));
    },
    prepare() {
      const t = todo.shift();
      if (t) numbersOf(...t);
      return todo.length > 0;
    },
    count: () => playing.length + (breeze ? 1 : 0),
  };
}
