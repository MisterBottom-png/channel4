// The sounds themselves, worked out as plain lists of numbers: strings, wood and
// the room. sound.js plays them. No browser needed, so tests can look at them.
const TURN = 2 * Math.PI;

export function dice(seed) {
  let s = seed;
  return (a = 0, b = 1) => { s = (s * 16807) % 2147483647; return a + (b - a) * s / 2147483647; };
}
function level(out, peak) {
  let top = 0;
  for (const v of out) top = Math.max(top, Math.abs(v));
  if (top > 0) for (let i = 0; i < out.length; i++) out[i] *= peak / top;
  return out;
}
// Lets through what is near `hz`: how a piece of wood answers.
function ring(input, hz, q, rate) {
  const w = TURN * hz / rate, a = Math.sin(w) / (2 * q), n = 1 + a, b1 = 2 * Math.cos(w) / n, b2 = (a - 1) / n, g = a / n, out = new Float32Array(input.length);
  for (let i = 0; i < out.length; i++) out[i] = g * (input[i] - (input[i - 2] ?? 0)) + b1 * (out[i - 1] ?? 0) + b2 * (out[i - 2] ?? 0);
  return out;
}

// A plucked string. The pluck runs up and down the string, and at each turn
// loses a little, the high part first. So it starts clear and ends round, and
// its pitch never bends.
// `rings`: seconds until it is silent. `soft`: 0 to 1, how fast the high part goes.
// `at`: where it is plucked, as a share of its length.
export function pluck(rate, hz, { seconds, rings = seconds, soft = 0.3, at = 0.18, nail = 0.5, seed = 1 }) {
  const random = dice(seed), out = new Float32Array(Math.round(seconds * rate)), lose = soft * 0.5;
  // Two strings almost in tune, as on many old instruments: the tone lives.
  for (const [off, share] of [[1, 0.62], [1.0011, 0.38]]) {
    const period = rate / (hz * off), whole = Math.floor(period - lose - 0.5), part = period - lose - whole;
    const turn = (1 - part) / (1 + part), keep = 10 ** (-3 * period / (rings * rate));
    const line = new Float32Array(whole), start = new Float32Array(whole);
    // The pluck: a fingertip (round) with some nail (sharp).
    let round = 0;
    for (let i = 0; i < whole; i++) { round += (random(-1, 1) - round) * 0.22; start[i] = round * 1.6 * (1 - nail) + random(-1, 1) * 0.5 * nail; }
    const mean = start.reduce((s, v) => s + v, 0) / whole, gap = Math.max(1, Math.round(whole * at));
    for (let i = 0; i < whole; i++) line[i] = (start[i] - mean) - (start[(i - gap + whole) % whole] - mean);
    let k = 0, last = 0, inWas = 0, outWas = 0;
    for (let i = 0; i < out.length; i++) {
      const now = line[k];
      out[i] += now * share;
      const dull = keep * ((1 - lose) * now + lose * last);
      last = now;
      outWas = turn * (dull - outWas) + inWas;       // the part of a step that is left over, for the exact pitch
      inWas = dull;
      line[k] = outWas;
      k = (k + 1) % whole;
    }
  }
  // The wooden body it sits on.
  const body = [[108, 5, 0.55], [212, 7, 0.5], [405, 9, 0.35], [690, 9, 0.2]].map(([f, q, g]) => [ring(out, f, q, rate), g]);
  const rise = 0.0015 * rate, fade = Math.min(0.25, seconds * 0.3) * rate;
  for (let i = 0; i < out.length; i++) {
    for (const [b, g] of body) out[i] += b[i] * g;
    out[i] *= Math.min(1, i / rise) * Math.min(1, (out.length - i) / fade);
  }
  return level(out, 0.9);
}

// Something hits wood: a few short tones that do not fit together, and a little
// noise. `parts`: [hertz, seconds, share].
export function knock(rate, parts, { seconds = 0.5, noise = 0.3, dull = 0.12, seed = 3 } = {}) {
  const random = dice(seed), out = new Float32Array(Math.round(seconds * rate));
  let soft = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    soft += (random(-1, 1) - soft) * dull;
    let v = soft * noise * 3 * Math.exp(-t * 55);
    for (const [hz, lasts, share] of parts) v += share * Math.sin(TURN * hz * t) * Math.exp(-6.9 * t / lasts);
    out[i] = v * Math.min(1, t / 0.002) * Math.min(1, (seconds - t) / 0.03);
  }
  return level(out, 0.9);
}

// Dry wood that gives way: small ticks, uneven, quicker and then slower.
export function creak(rate, seconds, seed) {
  const random = dice(seed), ticks = new Float32Array(Math.round(seconds * rate)), pitch = random(0.85, 1.2);
  for (let t = 0.01; t < seconds * 0.8;) {
    const along = t / (seconds * 0.8);
    ticks[Math.floor(t * rate)] = random(0.3, 1) * Math.sin(Math.PI * along) * (random() < 0.5 ? -1 : 1);
    t += random(0.6, 1.5) * (0.034 - 0.022 * Math.sin(Math.PI * along));
  }
  const out = new Float32Array(ticks.length);
  for (const [hz, q, share] of [[310, 9, 1], [540, 11, 0.8], [930, 12, 0.5], [1620, 12, 0.25]]) ring(ticks, hz * pitch, q, rate).forEach((v, i) => { out[i] += v * share; });
  return level(out, 0.9);
}

// How a large quiet room answers: a few clear reflections, then a long tail that
// gets darker. One list for each ear.
export function hall(rate, seconds, seed) {
  const random = dice(seed), out = new Float32Array(Math.round(seconds * rate)), first = 0.019 * rate;
  let dark = 0, darker = 0;
  for (let i = Math.floor(first); i < out.length; i++) {
    const along = (i - first) / (out.length - first), open = 0.5 * (1 - along) ** 2 + 0.04;
    dark += (random(-1, 1) - dark) * open;
    darker += (dark - darker) * open;
    out[i] = darker * Math.exp(-6.2 * along) * (1 - along) / Math.sqrt(open) * Math.min(1, (i - first) / (0.03 * rate));
  }
  for (let k = 0; k < 7; k++) out[Math.floor(random(0.012, 0.075) * rate)] += random(0.05, 0.13) * (k % 2 ? -1 : 1);
  return out;
}
