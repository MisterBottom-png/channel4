import test from 'node:test';
import assert from 'node:assert/strict';
import { pluck, knock, creak, hall } from '../src/tones.js';
import { toColours, canRead } from '../src/pixels.js';
import { SOUND } from '../src/settings.js';

const RATE = 24000;
// How much of `hz` there is in a piece of the sound.
function part(d, hz, from, lasts) {
  let a = 0, b = 0;
  const n = Math.round(lasts * RATE), s = Math.round(from * RATE);
  for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n), t = 2 * Math.PI * hz * i / RATE; a += w * d[s + i] * Math.cos(t); b += w * d[s + i] * Math.sin(t); }
  return Math.hypot(a, b) * 4 / n;
}
const pitch = (d, near, from) => { let best = 0, at = 0; for (let c = -60; c <= 60; c++) { const hz = near * 2 ** (c / 1200), p = part(d, hz, from, 0.5); if (p > best) { best = p; at = c; } } return at; };

test('a plucked string is in tune, and stays in tune while it rings', () => {
  for (const hz of [...SOUND.notes, ...SOUND.bass]) {
    const d = pluck(RATE, hz, { seconds: 3, rings: 6, soft: 0.34 });
    const early = pitch(d, hz, 0.05), late = pitch(d, hz, 2);
    assert.ok(Math.abs(early) <= 6 && Math.abs(late) <= 6, `${hz}: ${early}, ${late} cents`);
  }
});

test('its high tones go first, and it rings long', () => {
  const d = pluck(RATE, 220, { seconds: 5, rings: 6.5, soft: 0.34 });
  const share = (t) => (part(d, 220 * 5, t, 0.4) + part(d, 220 * 6, t, 0.4) + part(d, 220 * 7, t, 0.4)) / part(d, 220, t, 0.4);
  assert.ok(share(0) > share(2) * 2, `${share(0)} ${share(2)}`);
  assert.ok(part(d, 220, 2, 0.4) > part(d, 220, 0.05, 0.4) * 0.05);
  // Real overtones, in line with the first tone.
  assert.ok(part(d, 440, 0.05, 0.4) > part(d, 440 * 1.38, 0.05, 0.4) * 5);
});

test('every sound is finite, not too loud, and starts and ends without a click', () => {
  for (const d of [pluck(RATE, 330, { seconds: 1 }), pluck(48000, 1175, { seconds: 0.5, rings: 0.45, soft: 0.25, at: 0.07, nail: 1 }), knock(RATE, [[96, 0.16, 1]]), creak(RATE, 0.5, 4)]) {
    assert.ok(d.every(Number.isFinite) && Math.max(...d.map(Math.abs)) <= 0.901);
    assert.ok(Math.abs(d[0]) < 0.02 && Math.abs(d.at(-1)) < 0.02);
  }
  assert.ok(hall(RATE, 3, 5).every(Number.isFinite));
});

test('a raw camera picture gives the right colours', () => {
  // 2 by 2 points, all red, in the three common kinds.
  const red = [82, 82, 82, 82], out = new Uint8ClampedArray(16), near = () => [0, 4, 8, 12].forEach((i) => assert.ok(out[i] > 245 && out[i + 1] < 12 && out[i + 2] < 12 && out[i + 3] === 255, [...out].join()));
  assert.ok(toColours('I420', Uint8Array.from([...red, 90, 240]), [{ offset: 0, stride: 2 }, { offset: 4, stride: 1 }, { offset: 5, stride: 1 }], 2, 2, out)); near();
  out.fill(0);
  assert.ok(toColours('NV12', Uint8Array.from([...red, 90, 240]), [{ offset: 0, stride: 2 }, { offset: 4, stride: 2 }], 2, 2, out)); near();
  out.fill(0);
  assert.ok(toColours('BGRX', Uint8Array.from([0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255, 0]), [{ offset: 0, stride: 8 }], 2, 2, out)); near();
  assert.ok(canRead('NV12') && !canRead(null) && !canRead('I422'));
});
