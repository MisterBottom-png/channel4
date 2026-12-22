import { add, Filter, knock, make, mix, RATE, slope, Wave } from './tools.ts';
import type { Recipe } from './voices.ts';

// Everything that is not a voice: hits, fire, water, glue, wind, and what powers add to a voice.

/** Air through a mouth that moves from tone to tone. */
const air = (long: number, tone: (part: number) => number, narrow: number, loud: (part: number, t: number) => number): Recipe => (luck) => {
  const f = new Filter(), f2 = new Filter(), own = luck.between(0.9, 1.12);
  return make(long, (t, part, i) => {
    if (i % 32 === 0) { const now = tone(part) * own; f.set(now, narrow); f2.set(now * 2.3, narrow); }
    const x = luck.noise();
    return (f.band(x) + 0.35 * f2.band(x)) * loud(part, t);
  });
};

/** A round drop: a little tone that jumps up. */
function drop(to: Float32Array, at: number, tone: number, loud: number, loop: boolean): void {
  const wave = new Wave();
  add(to, at, 0.05, loop, (_, part) => wave.sine(tone * (1 + 0.9 * part)) * Math.sin(part * Math.PI) * loud);
}

const thud: Recipe = (luck) => {
  const deep = new Wave(), soft = new Filter(520, 1.2);
  // Pushed hard, so a phone that cannot play deep tones still gives a good thump.
  return make(0.28, (t, part) => Math.tanh(4 * (deep.sine(85 + 260 * Math.exp(-t * 30)) * Math.exp(-t * 15)
    + soft.band(luck.noise()) * Math.exp(-t * 26) * 2.4)) * Math.min(1, t / 0.002) * (1 - part) ** 1.5);
};

/** A spring that somebody lets go of. */
const boing: Recipe = (luck) => {
  const wave = new Wave(), quick = luck.between(10, 12.5);
  return make(0.62, (t, part) => {
    const a = wave.go(190 * (1 + 0.7 * part) * (1 + 0.42 * Math.exp(-t * 3) * Math.sin(t * quick * 6.28))) * Math.PI * 2;
    return (Math.sin(a) + 0.45 * Math.sin(3 * a) + 0.22 * Math.sin(5 * a)) * Math.min(1, t / 0.006) * Math.exp(-t * 3.2) * (1 - part);
  });
};

const growl: Recipe = (luck) => {
  const wave = new Wave(), a = new Filter(430, 3), b = new Filter(1050, 4);
  return make(0.42, (t, part) => {
    const x = wave.buzz(mix(72, 98, part)) * (0.55 + 0.45 * Math.sin(t * 27 * 6.28)) + luck.noise() * 0.12;
    return (a.band(x) + 0.7 * b.band(x)) * slope(0, 0.15, part) * (1 - slope(0.8, 1, part));
  });
};

/** Loops for as long as a voice burns. */
const crackle: Recipe = (luck) => {
  const out = make(1.6, () => 0);
  for (let i = 0; i < 46; i++) {
    const f = new Filter(luck.between(1500, 4200), 2), loud = luck.next() ** 2, quick = luck.between(300, 900);
    add(out, luck.between(0, 1.6), 0.02, true, (t) => f.band(luck.noise()) * Math.exp(-t * quick) * (0.25 + loud) * 3);
  }
  return out;
};
const bubbles: Recipe = (luck) => {
  const out = make(1.6, () => 0);
  for (let i = 0; i < 24; i++) drop(out, luck.between(0, 1.6), luck.between(380, 1000), luck.between(0.4, 1), true);
  return out;
};

const WIND = 7;
const wind: Recipe = (luck) => {
  const deep = new Filter(300, 0.9), high = new Filter(700, 2.5), over = 0.7;
  // Slow waves that fit the loop a whole number of times, so nothing jumps.
  const turn = (t: number, times: number): number => Math.sin((t / WIND) * times * Math.PI * 2);
  const long = make(WIND + over, (t, _, i) => {
    if (i % 64 === 0) high.set(700 + 220 * turn(t, 1) + 90 * turn(t, 3), 2.5);
    const x = luck.noise();
    return deep.band(x) * 0.8 + high.band(x) * (0.55 + 0.4 * turn(t + 1, 2));
  });
  const out = long.slice(0, Math.round(WIND * RATE)), lap = Math.round(over * RATE);
  for (let i = 0; i < lap; i++) { // the end glides into the start
    const k = i / lap, rest = long[out.length + i] ?? 0;
    out[i] = out[i]! * Math.sqrt(k) + rest * Math.sqrt(1 - k);
  }
  return out;
};

const splash: Recipe = (luck) => {
  const out = air(0.75, (p) => mix(2600, 700, p), 0.9, (p, t) => Math.min(1, t / 0.008) * (1 - p) ** 2.4)(luck);
  for (let i = 0; i < 7; i++) drop(out, luck.between(0.12, 0.6), luck.between(420, 1000), luck.between(0.1, 0.25), false);
  return out;
};

const squelch: Recipe = (luck) => {
  const f = new Filter(), deep = new Wave();
  return make(0.36, (t, part, i) => {
    if (i % 32 === 0) f.set(mix(420, 1500, slope(0, 0.45, part)) * (1 - 0.65 * slope(0.5, 1, part)), 6);
    const wet = 0.5 + 0.5 * Math.sin(t * 34 * 6.28);
    return (f.band(luck.noise()) * 2.6 * wet + deep.sine(mix(170, 90, part)) * 0.4) * slope(0, 0.08, part) * (1 - slope(0.6, 1, part));
  });
};
/** Glue that stretches, and then lets go. */
const pull: Recipe = (luck) => {
  const f = new Filter(), wave = new Wave();
  const out = make(0.42, (t, part, i) => {
    if (i % 32 === 0) f.set(mix(350, 1900, part * part), 7);
    return part > 0.7 ? 0 : f.band(luck.noise()) * 2.4 * (0.55 + 0.45 * Math.sin(t * mix(24, 60, part) * 6.28)) * slope(0, 0.1, part) * (1 - slope(0.6, 0.7, part));
  });
  add(out, 0.29, 0.1, false, (_, p) => wave.sine(mix(260, 900, p)) * Math.sin(Math.min(1, p * 6) * 1.57) * (1 - p) * 0.9);
  return out;
};
const pop: Recipe = (luck) => {
  const wave = new Wave(), low = luck.between(260, 340);
  return make(0.13, (_, part) => wave.sine(mix(low, low * 3.2, part ** 0.7)) * Math.min(1, part * 14) * (1 - part) ** 1.3);
};
const splat: Recipe = (luck) => {
  const out = thud(luck), wet = squelch(luck);
  return make(0.36, (_, __, i) => (out[i] ?? 0) + wet[i]! * 0.7);
};
/** Two bites and a swallow. */
const gulp: Recipe = (luck) => {
  const out = make(0.62, () => 0), wave = new Wave();
  for (const at of [0, 0.15]) knock(out, at, luck, [[700, 3, 1], [1700, 3, 0.9]], 0.9);
  add(out, 0.32, 0.26, false, (_, p) => wave.sine(mix(430, 130, slope(0, 0.5, p)) + 190 * slope(0.6, 1, p)) * Math.sin(p * Math.PI) * 1.1);
  return out.map((v) => Math.tanh(v * 2.5));
};
/** Planks, and the windows go too. */
const crash: Recipe = (luck) => {
  const out = air(1.2, (p) => mix(900, 300, p), 0.8, (p, t) => Math.min(1, t / 0.004) * (1 - p) ** 5 * 1.4)(luck);
  for (let i = 0; i < 9; i++) {
    const at = luck.next() ** 1.5 * 0.6, own = luck.between(0.7, 1.4);
    knock(out, at, luck, [[290 * own, 10, 1], [640 * own, 10, 0.8], [1300 * own, 8, 0.5]], 0.9 * (1 - at));
  }
  for (let i = 0; i < 16; i++) {
    const wave = new Wave(), tone = luck.between(2300, 5600), loud = luck.between(0.1, 0.32), quick = luck.between(14, 40);
    add(out, 0.05 + luck.next() * 0.7, 0.25, false, (t, p) => wave.sine(tone) * Math.exp(-t * quick) * (1 - p) * loud);
  }
  return out;
};
const snap: Recipe = (luck) => {
  const out = make(0.8, () => 0);
  for (const [at, loud] of [[0, 1], [0.05, 0.7], [0.13, 0.8], [0.3, 0.4], [0.42, 0.3]] as const) {
    knock(out, at, luck, [[520, 7, 1], [1200, 7, 1], [2600, 5, 0.7]], loud);
  }
  const leaves = air(0.7, () => 3000, 0.8, (p) => Math.sin(p * Math.PI) * 0.35)(luck);
  return make(0.8, (_, __, i) => out[i]! + (leaves[i] ?? 0));
};

/** Teeth that knock together: bursts of very quick, dry clicks. Loops. */
const chatter: Recipe = (luck) => {
  const out = make(1.6, () => 0);
  for (let burst = 0; burst < 4; burst++) {
    for (let i = 0; i < 6; i++) {
      const f = new Filter(luck.between(2100, 2900), 5), g = new Filter(1150, 5), loud = luck.between(0.7, 1);
      add(out, burst * 0.4 + i * 0.052, 0.03, true, (t) => {
        const x = t < 0.002 ? luck.noise() * 8 : 0;
        return (f.band(x) + g.band(x) * 0.6) * Math.exp(-t * 120) * loud;
      });
    }
  }
  return out;
};
const bang: Recipe = (luck) => {
  const deep = new Wave(), body = new Filter(700, 0.7), tail = new Filter(260, 0.8);
  return make(1.3, (t, part) => Math.tanh(5 * (deep.sine(48 + 190 * Math.exp(-t * 16)) * Math.exp(-t * 5)
    + body.band(luck.noise()) * Math.exp(-t * 9) * 2.2 + tail.band(luck.noise()) * Math.exp(-t * 3) * 0.9)) * Math.min(1, t / 0.001) * (1 - part) ** 1.6);
};
/** Water that turns to ice: small cracks that run away. */
const freeze: Recipe = (luck) => {
  const out = make(0.55, () => 0);
  for (let i = 0; i < 11; i++) {
    const own = luck.between(0.8, 1.6), at = (i / 11) ** 1.6 * 0.4;
    knock(out, at, luck, [[2100 * own, 14, 1], [3900 * own, 14, 0.6]], 1 - i * 0.06);
  }
  return out;
};
/** A camera: two small clacks. */
const click: Recipe = (luck) => {
  const out = make(0.2, () => 0);
  knock(out, 0, luck, [[1900, 3, 1], [4200, 3, 0.8]], 0.8);
  knock(out, 0.075, luck, [[1300, 3, 1], [3300, 3, 0.8]], 1);
  return out;
};
/** Three bright bells that go up: a prize. */
const bells: Recipe = (luck) => {
  const out = make(1.1, () => 0), own = luck.between(0.99, 1.01);
  [660, 880, 1320].forEach((tone, i) => {
    const a = new Wave(), b = new Wave();
    add(out, i * 0.11, 0.8, false, (t, p) => (a.sine(tone * own) + 0.35 * b.sine(tone * own * 2.76) * Math.exp(-t * 14)) * Math.exp(-t * 6) * (1 - p) * Math.min(1, t / 0.003));
  });
  return out;
};

export const effects = {
  thud, boing, growl, crackle, bubbles, wind, splash, squelch, pull, pop, splat, gulp, crash, snap, chatter, bang, freeze, click, bells,
  fwoosh: air(0.75, (p) => mix(380, 1500, slope(0, 0.4, p)) * (1 - 0.6 * slope(0.45, 1, p)), 1.2, (p) => slope(0, 0.18, p) * (1 - p) ** 1.3),
  hiss: air(1, (p) => mix(3600, 2600, p), 0.8, (p, t) => Math.min(1, t / 0.01) * (1 - p) ** 1.8),
  swoosh: air(0.3, (p) => 600 + 1300 * Math.sin(p * Math.PI), 2, (p) => Math.sin(p * Math.PI)),
  puff: air(0.45, (p) => mix(900, 350, p), 0.9, (p, t) => Math.min(1, t / 0.02) * (1 - p) ** 2.2),
} satisfies Record<string, Recipe>;
