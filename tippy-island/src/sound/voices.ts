import { add, Filter, knock, Luck, make, mix, slope, Wave } from './tools.ts';

// One clear voice for each thing, and the cry it makes when it falls into the clouds.

export type Recipe = (luck: Luck) => Float32Array;

/** A buzz sent through three filters. They move like a mouth that opens and closes. */
function throat(
  luck: Luck, long: number,
  pitch: (part: number, t: number) => number, open: (part: number) => number, loud: (part: number, t: number) => number,
): Float32Array {
  const wave = new Wave(), first = new Filter(), second = new Filter(), third = new Filter();
  const own = luck.between(0.94, 1.07); // no two throats are the same
  let o = 0;
  return make(long, (t, part, i) => {
    if (i % 32 === 0) {
      o = open(part);
      first.set(own * mix(260, 660, o), 5);
      second.set(own * mix(760, 1150, o), 7);
      third.set(own * mix(2100, 2500, o), 7);
    }
    const x = wave.buzz(pitch(part, t)) + luck.noise() * 0.07;
    return (first.band(x) + second.band(x) * mix(0.25, 0.9, o) + third.band(x) * mix(0.06, 0.6, o)) * loud(part, t);
  });
}

const moo: Recipe = (luck) => {
  const high = luck.between(127, 134), shaky = luck.between(4.5, 6);
  return throat(
    luck, 0.9 * luck.between(0.92, 1.1),
    (part, t) => mix(high, high * 0.77, part) * (1 - 0.1 * Math.exp(-t * 30)) * (1 + 0.012 * Math.sin(t * shaky * 6.28)),
    (part) => slope(0.06, 0.6, part),
    (part, t) => Math.min(1, t / 0.04) * (0.5 + 0.5 * slope(0, 0.4, part)) * (1 - slope(0.78, 1, part)),
  );
};
const longMoo: Recipe = (luck) => throat(
  luck, 2.6,
  (part, t) => mix(mix(130, 205, slope(0, 0.14, part)), 82, slope(0.18, 1, part)) * (1 + 0.03 * Math.sin(t * 40)),
  (part) => slope(0, 0.12, part) * (1 - 0.7 * slope(0.4, 1, part)),
  (part, t) => Math.min(1, t / 0.04) * (1 - part) ** 1.4,
);

/** One very short, high click with a beak behind it. */
function click(to: Float32Array, at: number, long: number, from: number, end: number, loud: number): void {
  const wave = new Wave(), beak = new Filter(1300, 3), sharp = new Filter(2900, 4);
  add(to, at, long, false, (t, part) => {
    const x = wave.buzz(from * (end / from) ** part);
    return (beak.band(x) + 0.7 * sharp.band(x)) * Math.min(1, t / 0.003) * (1 - part) ** 1.6 * loud;
  });
}
const cluck: Recipe = (luck) => {
  const many = 2 + Math.floor(luck.next() * 3), out = make(many * 0.12 + 0.12, () => 0);
  let at = 0;
  for (let i = 0; i < many; i++) {
    const last = i === many - 1, from = luck.between(780, 940);
    click(out, at, last ? 0.12 : 0.06, last ? from * 1.35 : from, last ? 760 : 520, last ? 1 : 0.75);
    at += luck.between(0.09, 0.125);
  }
  return out;
};
const longCluck: Recipe = (luck) => {
  const out = make(2.1, () => 0);
  for (let i = 0, at = 0; i < 13; i++) {
    const left = 1 - i / 13, from = mix(620, 1500, left);
    click(out, at, 0.13, from * luck.between(0.95, 1.08), from * 0.62, left ** 1.3);
    at += luck.between(0.11, 0.15);
  }
  return out;
};

/** A smooth tone, as from round lips. */
function lips(long: number, pitch: (part: number, t: number) => number, loud: (part: number, t: number) => number): Float32Array {
  const wave = new Wave();
  return make(long, (t, part) => {
    const a = wave.go(pitch(part, t)) * Math.PI * 2;
    return (Math.sin(a) + 0.34 * Math.sin(2 * a) + 0.2 * Math.sin(3 * a) + 0.08 * Math.sin(4 * a)) * loud(part, t);
  });
}
const howl: Recipe = (luck) => {
  const low = luck.between(300, 330), high = luck.between(590, 650);
  return lips(
    1.2 * luck.between(0.95, 1.12),
    (part, t) => mix(mix(low, high, slope(0, 0.28, part)), low * 0.95, slope(0.66, 1, part))
      * (1 + 0.016 * slope(0.3, 0.5, part) * Math.sin(t * 35)),
    (part) => slope(0, 0.12, part) * (1 - slope(0.72, 1, part)),
  );
};
const longHowl: Recipe = (luck) => {
  const high = luck.between(740, 820);
  return lips(
    2.5,
    (part, t) => mix(mix(420, high, slope(0, 0.1, part)), 230, slope(0.15, 1, part)) * (1 + 0.025 * Math.sin(t * 38)),
    (part) => slope(0, 0.04, part) * (1 - part) ** 1.3,
  );
};

/** Slow, rough clicks with a woody ring. */
const creak: Recipe = (luck) => {
  const wave = new Wave(), rings = [new Filter(470, 9), new Filter(1080, 10), new Filter(2050, 8)] as const;
  let before = 0, hit = 0;
  return make(0.8 * luck.between(0.9, 1.15), (t, part) => {
    const now = wave.go(mix(15, 38, slope(0, 0.55, part)) * (1 - 0.45 * slope(0.6, 1, part)));
    if (now < before) hit = luck.between(0.5, 1);
    before = now;
    const x = hit * 5 + luck.noise() * hit * 2;
    hit *= 0.82;
    return (rings[0].band(x) + rings[1].band(x) * 0.9 + rings[2].band(x) * 0.5) * Math.min(1, t / 0.02) * (1 - slope(0.8, 1, part));
  });
};

/** A short, deep thud with a bit of gravel. */
const rumble: Recipe = (luck) => {
  const deep = new Wave(), body = new Filter(420, 1.4), stones = new Filter(1500, 1.6);
  let grain = 0;
  return make(0.42, (t, part) => {
    if (luck.next() < 0.006) grain = luck.between(0.3, 1);
    grain *= 0.985;
    return Math.tanh(3 * (deep.sine(66 + 150 * Math.exp(-t * 22)) * Math.exp(-t * 11)
      + body.band(luck.noise()) * Math.exp(-t * 14) * 1.8
      + stones.band(luck.noise()) * grain * 0.9 * slope(0.02, 0.1, t))) * Math.min(1, t / 0.002) * (1 - part) ** 1.4;
  });
};

/** Three knocks on a wooden wall. */
const wood = [[290, 10, 1], [620, 11, 0.8], [1260, 9, 0.5]] as const;
const knocks: Recipe = (luck) => {
  const out = make(0.62, () => 0);
  for (let i = 0; i < 3; i++) knock(out, i * 0.15 + luck.between(0, 0.02), luck, wood, luck.between(0.75, 1));
  return out;
};

/** Two snorts through a wet nose, and a bit of a squeal. */
const snort = (to: Float32Array, luck: Luck, at: number, long: number, pitch: number): void => {
  const wave = new Wave(), nose = new Filter(640, 4), high = new Filter(1750, 5);
  add(to, at, long, false, (t, part) => {
    const rattle = 0.55 + 0.45 * Math.sign(Math.sin(t * 34 * 6.28));
    const x = wave.buzz(pitch * (1 + 0.35 * part)) * rattle + luck.noise() * 0.5 * rattle;
    return (nose.band(x) * 1.2 + high.band(x) * 0.7) * Math.min(1, t / 0.012) * (1 - slope(0.65, 1, part));
  });
};
const oink: Recipe = (luck) => {
  const out = make(0.62, () => 0);
  snort(out, luck, 0, 0.2, luck.between(165, 195));
  snort(out, luck, 0.26, 0.3, luck.between(210, 250));
  return out;
};
const longOink: Recipe = (luck) => throat(
  luck, 2.2,
  (part, t) => mix(mix(420, 780, slope(0, 0.1, part)), 300, slope(0.2, 1, part)) * (1 + 0.05 * Math.sin(t * 70)),
  (part) => 1 - 0.6 * slope(0.4, 1, part),
  (part, t) => Math.min(1, t / 0.03) * (1 - part) ** 1.3,
);

/** A flat, shaky "baaa". */
const bleat = (luck: Luck, long: number, from: number, to: number): Float32Array => {
  const quick = luck.between(8, 9.5);
  return throat(
    luck, long,
    (part, t) => mix(from, to, part) * (1 + 0.05 * Math.sin(t * quick * 6.28)),
    (part) => slope(0.02, 0.12, part),
    (part, t) => Math.min(1, t / 0.02) * (0.6 + 0.4 * Math.sin(t * quick * 6.28)) * (1 - slope(0.7, 1, part)),
  );
};
const baa: Recipe = (luck) => bleat(luck, 0.8 * luck.between(0.9, 1.1), luck.between(265, 300), 245);
const longBaa: Recipe = (luck) => bleat(luck, 2.3, 400, 160);

/** A hollow barrel, knocked once. */
const bonk: Recipe = (luck) => {
  const out = make(0.4, () => 0);
  knock(out, 0, luck, [[210, 14, 1], [435, 12, 0.7], [980, 9, 0.35]], 1);
  return out;
};

/** What has no mouth whistles down like a dropped anvil in a cartoon. */
const whistle: Recipe = (luck) => {
  const wave = new Wave(), high = luck.between(1250, 1450);
  return make(1.9, (t, part) =>
    wave.sine(high * 0.26 ** part * (1 + 0.012 * Math.sin(t * 45))) * slope(0, 0.05, part) * (1 - part) ** 1.1);
};

export const voices = { moo, cluck, howl, creak, rumble, knocks, oink, baa, bonk, longMoo, longCluck, longHowl, longOink, longBaa, whistle };
export type Voice = 'moo' | 'cluck' | 'howl' | 'creak' | 'rumble' | 'knocks' | 'oink' | 'baa' | 'bonk';
/** The long, fading cry of a thing that falls into the clouds. */
export const cries: Record<Voice, keyof typeof voices> = {
  moo: 'longMoo', cluck: 'longCluck', howl: 'longHowl', creak: 'whistle', rumble: 'whistle', knocks: 'whistle',
  oink: 'longOink', baa: 'longBaa', bonk: 'whistle',
};
