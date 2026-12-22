// The few tools every sound is made with: luck, noise, a buzz and a filter.

export const RATE = 24000; // numbers for each second of sound

/** Its own luck, so sounds never use up the luck of the game. */
export class Luck {
  private state: number;
  constructor(start: number) { this.state = (start * 7919 + 17) >>> 0; }
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  between(low: number, high: number): number { return low + this.next() * (high - low); }
  noise(): number { return this.next() * 2 - 1; }
}

/** Lets one height of tone through, like a mouth held in one shape. */
export class Filter {
  private g = 0; private k = 1; private a = 0;
  private one = 0; private two = 0;
  constructor(tone = 1000, narrow = 1) { this.set(tone, narrow); }
  set(tone: number, narrow: number): this {
    this.g = Math.tan((Math.PI * Math.min(tone, RATE * 0.45)) / RATE);
    this.k = 1 / narrow;
    this.a = 1 / (1 + this.g * (this.g + this.k));
    return this;
  }
  band(x: number): number { this.run(x); return this.mid * this.k; }
  low(x: number): number { this.run(x); return this.deep; }
  private mid = 0; private deep = 0;
  private run(x: number): void {
    const v = x - this.two;
    this.mid = this.a * this.one + this.g * this.a * v;
    this.deep = this.two + this.g * this.mid;
    this.one = 2 * this.mid - this.one;
    this.two = 2 * this.deep - this.two;
  }
}

/** Turns a changing pitch into a place in the wave, 0 to 1. */
export class Wave {
  at = 0;
  private step = 0;
  go(pitch: number): number {
    this.step = pitch / RATE;
    this.at = (this.at + this.step) % 1;
    return this.at;
  }
  sine(pitch: number): number { return Math.sin(this.go(pitch) * Math.PI * 2); }
  /** Rich like a voice. The jump in it is rounded off, or it would whistle. */
  buzz(pitch: number): number {
    const t = this.go(pitch), d = this.step;
    let round = 0;
    if (t < d) { const u = t / d; round = u + u - u * u - 1; }
    else if (t > 1 - d) { const u = (t - 1) / d; round = u * u + u + u + 1; }
    return 2 * t - 1 - round;
  }
}

export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** 0 before `from`, 1 after `to`, and a soft slope between. */
export function slope(from: number, to: number, t: number): number {
  const x = Math.min(Math.max((t - from) / (to - from), 0), 1);
  return x * x * (3 - 2 * x);
}

export function make(seconds: number, each: (t: number, part: number, i: number) => number): Float32Array {
  const many = Math.round(seconds * RATE), out = new Float32Array(many);
  for (let i = 0; i < many; i++) out[i] = each(i / RATE, i / many, i);
  return out;
}

/** Adds a short sound into a longer one. In a loop it runs on past the end to the start. */
export function add(to: Float32Array, at: number, seconds: number, loop: boolean, each: (t: number, part: number) => number): void {
  const start = Math.round(at * RATE), many = Math.round(seconds * RATE);
  for (let i = 0; i < many; i++) {
    let place = start + i;
    if (place >= to.length) { if (!loop) return; place %= to.length; }
    to[place]! += each(i / RATE, i / many);
  }
}

/** Something hard that is knocked: a tiny burst of noise through a few ringing filters. */
export function knock(to: Float32Array, at: number, luck: Luck, rings: readonly (readonly [tone: number, narrow: number, loud: number])[], loud: number): void {
  const filters = rings.map(([tone, narrow]) => new Filter(tone, narrow));
  add(to, at, 0.16, false, (t, part) => {
    const x = t < 0.004 ? luck.noise() * 6 : 0;
    let sum = 0;
    filters.forEach((f, i) => { sum += f.band(x) * rings[i]![2]; });
    return sum * loud * (1 - part);
  });
}
