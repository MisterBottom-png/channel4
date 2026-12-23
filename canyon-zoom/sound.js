// Sound for the ride: looping nature recordings and one piece of soft guitar music. The mix follows the camera.
// Nothing is downloaded or played until the visitor turns sound on.
const LOOP = { river: 22, lake: 36.5, falls: 24.5, wind: 42.5, birds: 48.5, paper: 19.5, chimes: 46.5, music: 114.743 }, NAMES = Object.keys(LOOP);   // loop lengths in seconds
const PAD = .1;                                         // each file has this much spare audio at both ends, outside the loop
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
let song, ctx, out, muffle, pan, room, air, was = 0, lastBoom = -9, gain = {}, ready, on = false, pace = 0, musicAt = 0;

// how loud each sound is, s metres down the river, moving at a pace from 0 to 1
const RING = 222, END = 342, near = (s, at, w) => Math.exp(-(((s - at) / w) ** 2));   // RING: the stone ring, END: back at the carving
function day(s, pace) {
  const sheets = smooth(.6, 3, s) * (1 - smooth(34, 66, s)), open = smooth(96, 146, s);
  return {
    river: .58 * (1 - .72 * open),
    lake: .60 * smooth(104, 150, s),
    falls: .78 * smooth(70, 172, s) ** 2,
    wind: .34 + .20 * open + .55 * pace + 1.1 * near(s, 214, 15) * Math.min(1, pace * 3),
    birds: (.05 * smooth(48, 80, s) + .30 * smooth(108, 140, s)) * (1 - smooth(150, 200, s)),           // quiet after sunset
    paper: .80 * sheets * smooth(.05, .7, pace), chimes: .24 * smooth(150, 215, s),
    music: .85 + .35 * smooth(112, 176, s)
  };
}
function mix(s, pace, w) {
  const m = day(s, pace), hush = 1 - .9 * near(s, 211, 7);       // the music holds its breath just before the ring
  if (s >= RING) {
    const home = smooth(END - 26, END, s), a = day(0, pace), night = { river: 0, lake: .34, falls: 0, wind: .20 + .45 * pace + 1.1 * near(s, 214, 15) * Math.min(1, pace * 3), birds: 0, paper: 0, chimes: .34, music: 1.40 };
    for (const n in m) m[n] = night[n] + (a[n] - night[n]) * home;
  }
  // the other rounds: which of these sounds are left, and how loud
  const k = [0, { river: 0, lake: 0, falls: 0, birds: 0, wind: 1.7, chimes: 1.3, music: .9 }, { river: .25, falls: 0, birds: 0, wind: 0, lake: 1.3, chimes: .5, paper: .3 }, { river: .10, lake: 0, falls: .55, birds: 0, wind: .8, chimes: 0, music: .75 }, { river: 0, lake: 0, falls: 0, birds: 0, wind: .25, paper: 0, chimes: .4, music: 1.1 }][w];
  if (w) { const t = smooth(7, 20, s) * (1 - smooth(END - 16, END - 2, s)); for (const n in k) m[n] *= 1 + (k[n] - 1) * t; if (w === 1) { m.wind += .15 * t; m.chimes += .12 * t; } }
  m.music *= hush; return m;
}
// one deep boom with a rush of air, as you go through a ring
function boom(size) {
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(118, t); o.frequency.exponentialRampToValueAtTime(34, t + 1.6); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.62 * size, t + .05); g.gain.exponentialRampToValueAtTime(.0001, t + 2.6);
  o.connect(g).connect(muffle); o.start(t); o.stop(t + 2.7);
  const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), h = ctx.createGain(); n.buffer = air; f.type = 'bandpass'; f.Q.value = .8;
  f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(2600, t + .45); f.frequency.exponentialRampToValueAtTime(180, t + 2.2);
  h.gain.setValueAtTime(.0001, t); h.gain.exponentialRampToValueAtTime(.42 * size, t + .4); h.gain.exponentialRampToValueAtTime(.0001, t + 2.3); n.connect(f).connect(h); h.connect(muffle); h.connect(room); n.start(t);
}
function echo() {                                       // a soft canyon echo, for the birds, the paper and the whale
  const n = ctx.sampleRate * 2.2 | 0, b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
  const v = ctx.createConvolver(); v.buffer = b; return v;
}
async function start() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  out = ctx.createGain(); out.gain.value = 0;
  muffle = ctx.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 1100; muffle.Q.value = .4;
  const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -10; limit.ratio.value = 6;
  // last in line: anything close to too loud is rounded off instead of cut
  const half = ctx.createGain(), soft = ctx.createWaveShaper(), curve = new Float32Array(1025); half.gain.value = .5; for (let i = 0; i < 1025; i++) { const x = Math.abs(i / 512 - 1) * 2, y = x < .6 ? x : .6 + .34 * Math.tanh((x - .6) / .34); curve[i] = i < 512 ? -y : y; } soft.curve = curve;
  muffle.connect(out).connect(limit).connect(half).connect(soft).connect(ctx.destination);
  air = ctx.createBuffer(1, ctx.sampleRate * 2.5 | 0, ctx.sampleRate); { const d = air.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  room = echo(); const wet = ctx.createGain(); wet.gain.value = .5; room.connect(wet).connect(muffle);
  pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
  const load = async n => {
    const r = await fetch('data/' + n + '.mp3'); if (!r.ok) throw Error(n + ' ' + r.status);
    const buf = await ctx.decodeAudioData(await r.arrayBuffer()); if (n === 'whale') { song = buf; return; }
    const src = ctx.createBufferSource(), g = gain[n] = ctx.createGain();
    src.buffer = buf; src.loop = true; src.loopStart = PAD; src.loopEnd = PAD + LOOP[n]; g.gain.value = 0; src.connect(g);
    if (n === 'birds') { g.connect(pan); pan.connect(muffle); pan.connect(room); } else { g.connect(muffle); if (n === 'paper') g.connect(room); }
    src.start(0, PAD + (n === 'music' ? 0 : Math.random() * LOOP[n]));
  };
  await Promise.all([...NAMES.filter(n => n !== 'music'), 'whale'].map(load));
  load('music').then(() => { musicAt = ctx.currentTime; }).catch(e => console.error(e));   // the biggest file: it joins in when it is ready
}

// ---- one-off sounds ----
const live = () => on && ctx && room && air;
function tone(type, f0, f1, slide, level, attack, decay, side) {
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (p.pan) p.pan.value = side * .6;
  o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + slide);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(level, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + attack + decay); o.connect(g).connect(p); p.connect(muffle); p.connect(room); o.start(t); o.stop(t + attack + decay + .05);
}
function hiss(level, f0, f1, attack, decay, q = .7) {
  const t = ctx.currentTime, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = air; n.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + attack + decay);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(level, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + attack + decay); n.connect(f).connect(g); g.connect(muffle); g.connect(room); n.start(t, Math.random()); n.stop(t + attack + decay + .05);
}
export function note(kind, f, side = 0) {               // the answer to a touch
  if (!live()) return;
  if (kind === 'flower' || kind === 'star' || kind === 'carving') { const l = kind === 'star' ? .07 : .16; tone('sine', f, f, 0, l, .008, 2.4, side); tone('sine', f * 2, f * 2, 0, l * .35, .006, 1.5, side); tone('sine', f * 3.01, f * 3.01, 0, l * .13, .004, .7, side); if (kind === 'carving') tone('sine', f * 1.5, f * 1.5, 0, l * .7, .05, 3, -side); }
  if (kind === 'jelly') { tone('triangle', f * .5, f, .35, .15, .06, 1.9, side); tone('sine', f * 1.5, f * 1.5, 0, .05, .3, 1.6, side); }
  if (kind === 'water') { tone('sine', f, f * 2.1, .09, .15, .005, .28, side); tone('sine', f * 1.5, f * 2.6, .07, .05, .06, .22, side); }
  if (kind === 'paper') for (let i = 0; i < 5; i++) setTimeout(() => live() && hiss(.10, 2600 + 900 * Math.random(), 1800, .012, .07, 1.2), i * 75);
  if (kind === 'ice') { crack(.35); tone('sine', f * 4, f * 4, 0, .06, .002, .9, side); }
  if (kind === 'bubble') for (let i = 0; i < 4; i++) setTimeout(() => live() && tone('sine', f * (1 + i * .3), f * (2.2 + i * .5), .08, .10, .004, .12, side), i * 70 + Math.random() * 40);
  if (kind === 'ember') { hiss(.22, 900, 300, .02, .7, .6); for (let i = 0; i < 5; i++) setTimeout(() => live() && hiss(.22, 2600, 1500, .002, .03, 2), 60 + Math.random() * 500); }
  if (kind === 'whale') world === 3 ? roar(.9) : whale(.8);
}
let world = 0, deep, nextBit = 0;
export function crack(level) {                          // lake ice really sounds like this: a snap, and a tone that falls down very fast
  if (!live()) return; hiss(.5 * level, 4200, 900, .002, .10, .5); for (let i = 0; i < 3; i++) setTimeout(() => live() && tone('sine', 2600 - i * 500, 130, .30 + i * .12, .16 * level, .002, .45 + i * .2, Math.random() * 2 - 1), i * 60 + Math.random() * 90);
}
export function roar(level) {                           // the dragon
  if (!live()) return; const t = ctx.currentTime, f = ctx.createBiquadFilter(), g = ctx.createGain(), d = ctx.createWaveShaper(), c = new Float32Array(257); for (let i = 0; i < 257; i++) c[i] = Math.tanh((i / 128 - 1) * 3.2); d.curve = c;
  f.type = 'lowpass'; f.Q.value = 2.5; f.frequency.setValueAtTime(180, t); f.frequency.exponentialRampToValueAtTime(950, t + .55); f.frequency.exponentialRampToValueAtTime(140, t + 2.9); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.34 * level, t + .35); g.gain.setValueAtTime(.34 * level, t + 1.1); g.gain.exponentialRampToValueAtTime(.0001, t + 3.1); d.connect(f).connect(g); g.connect(muffle); g.connect(room);
  for (const [a, b] of [[74, 41], [79, 43], [111, 60]]) { const o = ctx.createOscillator(), v = ctx.createOscillator(), h = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(a * .8, t); o.frequency.linearRampToValueAtTime(a, t + .4); o.frequency.exponentialRampToValueAtTime(b, t + 3); v.frequency.value = 23 + a * .05; h.gain.value = a * .10; v.connect(h).connect(o.frequency); o.connect(d); o.start(t); v.start(t); o.stop(t + 3.2); v.stop(t + 3.2); }
  hiss(.45 * level, 500, 160, .4, 2.5, .5);
}
function rumble(level) {                                // the ground growling, under the fire
  if (!deep) { const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(); deep = ctx.createGain(); n.buffer = air; n.loop = true; f.type = 'lowpass'; f.frequency.value = 85; f.Q.value = .9; deep.gain.value = 0; n.connect(f).connect(deep).connect(muffle); n.start(); }
  deep.gain.setTargetAtTime(level, ctx.currentTime, .4);
}
function bits(s, now) {                                 // small sounds now and then: ice, bubbles, crackling
  if (!live() || now < nextBit || !world || s < 14 || s > END - 12) return; const r = Math.random();
  if (world === 1) { if (nextBit) crack(.10 + .30 * r * r); nextBit = now + 3 + 7 * Math.random(); }
  if (world === 2) { const f = 260 + 500 * r, n = 2 + r * 5 | 0; for (let i = 0; i < n; i++) setTimeout(() => live() && tone('sine', f * (1 + .2 * i), f * (1.9 + .3 * i), .07, .045, .004, .10, r * 2 - 1), i * 80); nextBit = now + 1 + 3.5 * Math.random(); }
  if (world === 3) { hiss(.05 + .16 * r * r, 1500 + 2500 * r, 1200, .002, .02 + .05 * r, 1.6); nextBit = now + .05 + .35 * Math.random() ** 2; }
  if (world === 4) nextBit = now + 9;
}
export function splash(level = 1, w = 0) { if (!live()) return; if (w === 1) { crack(1.2); setTimeout(crack, 180, .9); setTimeout(crack, 520, .8); hiss(.55, 5200, 700, .01, 1.6, .5); tone('sine', 80, 30, .9, .7, .01, 1.8, 0); return; } hiss(.75, 1500, 260, .10, 3.4, .45); hiss(.30, 5200, 2200, .30, 3.0, .6); tone('sine', 92, 34, 1.2, .6, .03, 2.2, 0); }
let singing = 0;
export function whale(level) {                          // one song at a time
  if (!live() || !song || ctx.currentTime < singing) return; singing = ctx.currentTime + 9;
  const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = song; g.gain.value = 1.15 * level; n.connect(g); g.connect(muffle); g.connect(room); n.start();
}

export async function toggle() {                        // call this from a click: browsers only allow sound after one
  on = !on;
  try {
    if (on) { ready = ready || start(); if (ctx.state !== 'running') ctx.resume(); await ready; }
    if (ctx) out.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, on ? .5 : .12);
    if (!on) setTimeout(() => { if (!on) ctx.suspend(); }, 900);
  } catch (e) { on = false; ready = null; ctx.close(); ctx = null; gain = {}; singing = 0; deep = knife = null; throw e; }
  return on;
}
let knife, grit;
export function carve(k) {                              // the knife in the wood, k: how hard it is working
  if (!live()) return; if (!knife) { if (k < .02) return;
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), h = ctx.createBiquadFilter(); knife = ctx.createGain(); grit = f; n.buffer = air; n.loop = true; n.playbackRate.value = .55; f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.value = 900; h.type = 'peaking'; h.frequency.value = 2600; h.Q.value = 1.4; h.gain.value = 9; knife.gain.value = 0; n.connect(f).connect(h).connect(knife); knife.connect(out); n.start(); }
  const t = ctx.currentTime; knife.gain.setTargetAtTime(k * (.42 + .40 * Math.random()), t, .018); grit.frequency.setTargetAtTime(650 + 900 * k + 500 * Math.random(), t, .02);      // it catches on the grain, so it is never quite even
}
export function snap(level) {                           // wood breaking
  if (!live()) return; hiss(.9 * level, 2600, 500, .001, .07, .6); tone('triangle', 210, 70, .07, .5 * level, .001, .16, 0); for (let i = 0; i < 4; i++) setTimeout(() => live() && hiss(.35 * level, 3200 - 500 * i, 900, .001, .03 + .02 * i, 1.2), 40 + i * 55 + Math.random() * 40);
}
export function swell(level = 1) {                       // something very big begins to rise under the water
  if (!live()) return; tone('sine', 55, 82.4, 4, .30 * level, 2.2, 3.6, 0); tone('sine', 110, 164.8, 4, .10 * level, 2.6, 3, 0); hiss(.10 * level, 260, 700, 2.4, 3, .5);
}
export function bloom(level = 1) {                       // the giant lotus opens: one chord that unfolds petal by petal
  if (!live()) return; [110, 164.81, 220, 277.18, 329.63, 440, 554.37, 659.26, 880].forEach((f, i) => setTimeout(() => live() && (tone('sine', f, f, 0, .13 * level / (1 + i * .12), .5, 5.2 - i * .25, (i % 2 ? 1 : -1) * .5), tone('triangle', f * 2, f * 2, 0, .022 * level, .3, 3, i % 2 ? -.6 : .6)), i * 330));
}
export function rise(level = 1) {                        // pillars shooting up, one row after the other
  if (!live()) return; [73.42, 82.41, 92.5, 110, 123.47, 138.59, 164.81, 185, 220, 246.94, 277.18, 329.63].forEach((f, i) => setTimeout(() => live() && (tone('sawtooth', f * .5, f, .16, .055 * level, .01, .9, Math.sin(i * 1.7)), tone('sine', f * 2, f * 2, 0, .10 * level, .01, 1.7, Math.sin(i * 1.7)), hiss(.16 * level, 300 + 90 * i, 120, .01, .30, .7)), i * 380));
}
export function update(s, moved, dt, time, w, open = 0, hush = 0) {      // hush: how quiet it should be just now
  world = w;            // called every frame
  if (!on || !ctx || !gain.paper) return;
  const v = Math.min(1, Math.abs(moved) / Math.max(dt, .001) / .11);   // share of the whole ride per second
  pace += (v - pace) * Math.min(1, dt * (v > pace ? 6 : 1.6));
  const now = ctx.currentTime, m = mix(s, pace, w), inside = Math.max(smooth(.3, 4.2, s) * (1 - smooth(END - 20, END - 1, s)), s < 5 ? .55 * open : 0);      // open: how much comes through the hole in the wood
  for (const [at, size] of [[4.4, .45], [214, 1]]) if (was < at && s >= at && s - was < 60 && now - lastBoom > 2) { boom(size); lastBoom = now; } was = s;
  if (hush) for (const n in m) m[n] *= 1 - (n === 'wind' ? .55 : .94) * hush;
  m.music *= musicAt ? smooth(0, 7, now - musicAt) : 0;   // and fades in slowly
  for (const n of NAMES) if (gain[n]) gain[n].gain.setTargetAtTime(m[n] * (.7 + .3 * inside), now, .12);
  const under = w === 2 ? smooth(7, 10, s) * (1 - smooth(END - 14, END - 2, s)) : 0; if (hush < .3) bits(s, now); if (w === 3 || deep) rumble(w === 3 ? 1.5 * smooth(6, 16, s) * (1 - smooth(END - 14, END - 2, s)) : 0);
  muffle.frequency.setTargetAtTime(1100 * (19000 / 1100) ** (inside * (1 - .62 * under)), now, .12);   // from outside the frame the canyon sounds far away
  if (pan.pan) pan.pan.setTargetAtTime(Math.sin(time * .23) * .7, now, .3);     // birds circle
}
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : on && ctx.resume(); });
