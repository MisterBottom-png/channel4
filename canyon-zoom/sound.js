// Sound for the ride: nature recordings, one piece of soft guitar music, and single sounds that come from a place. The mix follows the camera.
// Nothing is downloaded or played until the visitor turns sound on.
const LOOP = { river: 22, lake: 36.5, falls: 24.5, wind: 42.5, paper: 19.5, chimes: 46.5, music: 114.743, pour: 16, singing: 25, deep: 38, lava: 38, hum: 12 };   // loop lengths in seconds
const BEDS = ['river', 'lake', 'falls', 'wind', 'paper', 'chimes'], ONCE = ['whale', 'birds', 'drips', 'pour'];      // BEDS always run, ONCE are played now and then or have a place
const OWN = [null, 'singing', 'deep', 'lava', 'hum'];   // what only this round sounds like. Loaded while the round before it runs, thrown away after it
const PAD = .1;                                         // each loop has this much spare audio at both ends, outside the loop
const SONGS = [[4.1, 10.7], [15.2, 9.9], [29.8, 4.6]];  // the whale's three songs: from which second in the file, how long
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let ctx, out, muffle, room, air, wave, ready, on = false, pace = 0, musicAt = 0, was = 0, lastBoom = -9, world = 0, gain = {}, buf = {};
const fresh = () => { gain = {}; buf = {}; own = {}; spots = new Set(); streams = null; echoes = {}; echo = null; deep = knife = null; singing = nextBit = nextBird = 0; musicAt = 0; lastBoom = -9; };
let own = {}, spots = new Set(), streams = null, echoes = {}, echo = null, deep, knife, grit, singing = 0, nextBit = 0, nextBird = 0;

/* ---------- how loud each sound is, s metres down the river, moving at a pace from 0 to 1 ---------- */
const RING = 222, END = 342, near = (s, at, w) => Math.exp(-(((s - at) / w) ** 2));   // RING: the stone ring, END: back at the carving
const inCave = s => smooth(38, 48, s) * (1 - smooth(86, 96, s));       // the ice cave of round 2
function day(s, pace) {
  const sheets = smooth(.6, 3, s) * (1 - smooth(34, 66, s)), open = smooth(96, 146, s);
  return {
    river: .56 * (1 - .80 * open),
    lake: .40 * smooth(104, 150, s),
    falls: .12 * smooth(70, 172, s) ** 2,               // only the far ones that run together. The ones you see have a place: see pouring
    wind: .34 + .20 * open + .55 * pace + 1.1 * near(s, 214, 15) * Math.min(1, pace * 3),
    birds: (.10 * smooth(48, 80, s) + .55 * smooth(108, 140, s)) * (1 - smooth(150, 200, s)),           // quiet after sunset
    paper: .80 * sheets * smooth(.05, .7, pace), chimes: .24 * smooth(150, 215, s),
    music: .85 + .35 * smooth(112, 176, s)
  };
}
function mix(s, pace, w) {
  const m = day(s, pace), hush = 1 - .9 * near(s, 211, 7);       // the music holds its breath just before the ring
  if (s >= RING) {
    const home = smooth(END - 26, END, s), a = day(0, pace), night = { river: 0, lake: .26, falls: .03, wind: .20 + .45 * pace + 1.1 * near(s, 214, 15) * Math.min(1, pace * 3), birds: 0, paper: 0, chimes: .34, music: 1.25 };
    for (const n in m) m[n] = night[n] + (a[n] - night[n]) * home;
  }
  // the other rounds: which of these sounds are left, and how loud
  const k = [0, { river: 0, lake: 0, falls: 0, birds: 0, wind: 1.7, chimes: 1.3, music: .85 }, { river: .25, falls: 0, birds: 0, wind: 0, lake: 1.8, chimes: .5, paper: .3, music: .72 }, { river: 0, lake: 0, falls: 0, birds: 0, wind: .9, chimes: 0, music: .70 }, { river: .55, lake: .6, falls: 0, birds: 0, wind: .6, paper: 0, chimes: .5, music: .80 }][w], t = smooth(7, 20, s) * (1 - smooth(END - 16, END - 2, s));
  if (w) { for (const n in k) m[n] *= 1 + (k[n] - 1) * t; if (w === 1) { m.wind = (m.wind + .15 * t) * (1 - .6 * inCave(s)); m.chimes += .12 * t; } }
  m.own = t * [0, .42 + .40 * smooth(205, 240, s) + .25 * inCave(s), 1.0, .76 - .20 * smooth(205, 240, s), .55 + .20 * near(s, 214, 20)][w];
  m.music *= hush; return m;
}

/* ---------- echo: every place answers in its own way ---------- */
// long: seconds until it is gone. bright: its highest pitch at first and at the end. walls: single echoes: after how long, how loud, from which side (-1 left, 1 right). haze: how much of it is a blur. wet: how loud
const ROOMS = {
  canyon: { long: 2.6, bright: [5200, 700], haze: .30, wet: .55, walls: [[.09, 1, -.7], [.16, .85, .8], [.31, .60, -.5], [.47, .45, .6], [.78, .28, -.3], [1.15, .16, .4]] },
  cave: { long: 2.0, bright: [9500, 1700], haze: 1, wet: .95, walls: [[.011, .9, -.5], [.019, .9, .6], [.031, .7, -.8], [.052, .6, .7]] },
  sea: { long: 3.2, bright: [1300, 260], haze: 1, wet: .65, walls: [[.06, .4, -.6], [.13, .35, .6]] },
  fire: { long: 1.8, bright: [2600, 420], haze: .55, wet: .45, walls: [[.05, .8, .7], [.12, .7, -.7], [.26, .4, .4]] },
  light: { long: 3.8, bright: [9000, 3200], haze: .45, wet: .60, walls: [[.17, .6, -.9], [.34, .5, .9], [.51, .40, -.9], [.68, .32, .9], [.85, .25, -.9], [1.02, .2, .9]] },
  open: { long: 2.8, bright: [3200, 520], haze: .30, wet: .40, walls: [[.62, .55, -.8], [.95, .42, .8], [1.5, .22, .1]] }
};
const roomAt = (w, s) => w === 2 ? 'sea' : s > RING ? 'open' : w === 1 && inCave(s) > .5 ? 'cave' : ['canyon', 'canyon', 0, 'fire', 'light'][w];
function answer(name) {                                 // the echo of one clap in that place
  if (echoes[name]) return echoes[name];
  const { long, bright: [b0, b1], haze, walls } = ROOMS[name], R = ctx.sampleRate, n = long * R | 0, b = ctx.createBuffer(2, n, R), soften = f => 1 - Math.exp(-2 * Math.PI * f / R);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let v = 0, k = 0, a = 0;
    for (let i = 0; i < n; i++) { if (!(i & 63)) { const t = i / n; k = soften(b0 * (b1 / b0) ** t); a = haze * Math.exp(-6.5 * t) * Math.min(1, i / R / .03) * (1 - t); } v += k * (Math.random() * 2 - 1 - v); d[i] = v * a; }      // it gets duller as it fades, as sound does in air
    for (const [at, loud, side] of walls) { const i0 = at * R | 0, len = (.012 + .05 * at) * R | 0, q = soften(b0 * (b1 / b0) ** (at / long)), g = loud * Math.sqrt((1 + (c ? side : -side)) / 2); let y = 0; for (let i = 0; i < len && i0 + i < n; i++) { y += q * (Math.random() * 2 - 1 - y); d[i0 + i] += y * g * 2.2 * (1 - i / len) ** 2; } }      // rough rock smears each echo a little
  }
  return echoes[name] = b;
}
function enterRoom(name) {
  if (echo && echo.name === name) return; const t = ctx.currentTime, v = ctx.createConvolver(), g = ctx.createGain(), old = echo; v.buffer = answer(name); g.gain.value = 0; g.gain.setTargetAtTime(ROOMS[name].wet, t, .4); room.connect(v).connect(g).connect(muffle); echo = { name, v, g };
  if (old) { old.g.gain.setTargetAtTime(0, t, .4); setTimeout(() => { try { room.disconnect(old.v); old.g.disconnect(); } catch { /* sound was reset meanwhile */ } }, 2600); }
}

/* ---------- a sound with a place ---------- */
// where() gives [right, up, back] in metres, as the camera sees it. The farther away, the quieter, the duller and the more echo.
const heard = ([x, y, z], close) => { const d = Math.hypot(x, y, z), flat = Math.hypot(x, z); return { d, loud: close / Math.max(close, d), side: x / (flat + 3) * .9, cut: 18000 / (1 + d / 38) * (z > 0 ? .65 : 1) }; };
const panner = () => ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
function aim(o, now) { const q = o.where(); if (!q) return; const h = heard(q, o.close), t = ctx.currentTime, put = (a, v) => now ? a.setValueAtTime(v, t) : a.setTargetAtTime(v, t, .06); put(o.g.gain, h.loud); put(o.f.frequency, h.cut); if (o.p.pan) put(o.p.pan, h.side); put(o.e.gain, Math.min(1.4, .45 / Math.sqrt(h.loud))); }
function spot(where, close = 12, long = 6) {            // close: from here on it does not get louder. long: seconds until it is over
  const o = { where, close, g: ctx.createGain(), f: ctx.createBiquadFilter(), p: panner(), e: ctx.createGain(), end: ctx.currentTime + long }; o.f.type = 'lowpass'; o.f.Q.value = .3;
  o.g.connect(o.f).connect(o.p); o.p.connect(muffle); o.p.connect(o.e).connect(room); aim(o, true); spots.add(o); return o.g;
}
const somewhere = (r0, r1, up = 0) => { const a = (Math.random() * 1.7 - .85) * Math.PI, r = r0 + (r1 - r0) * Math.random(), q = [Math.sin(a) * r, up, -Math.cos(a) * r]; return () => q; };
const land = (n, to) => { if (to) n.connect(to); else { n.connect(muffle); n.connect(room); } };
const later = (f, ms) => setTimeout(() => live() && f(), ms);
// Falling water (or lava) you can see. Two voices, one for what falls left of you and one for the right, so that any number of falls costs the same.
function pouring(list, w, now, level) {
  const kind = w === 3 ? 'lava' : 'pour'; if (!buf[kind]) return;
  if (!streams || streams.kind !== kind) { if (streams) for (const v of streams) { v.g.gain.setTargetAtTime(0, now, .2); v.n.stop(now + 1.5); }
    streams = [0, 1].map(i => { const n = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(), p = panner(), e = ctx.createGain(); n.buffer = buf[kind]; n.loop = true; n.loopStart = PAD; n.loopEnd = PAD + LOOP[kind]; n.playbackRate.value = (kind === 'lava' ? .78 : .94) + .1 * i; g.gain.value = 0; e.gain.value = .35; f.type = 'lowpass'; f.Q.value = .3; n.connect(g).connect(f).connect(p); p.connect(muffle); p.connect(e).connect(room); n.start(0, PAD + LOOP[kind] * (.1 + .45 * i)); return { n, g, f, p }; }); streams.kind = kind; }
  const sum = [[0, 0, 0], [0, 0, 0]];                   // far ones fade faster than in real life, so that the one you pass stands out
  for (const q of list) { const h = heard(q, 16), a = q[3] ** .6 * h.loud ** 3.4, r = smooth(-.4, .4, h.side); [1 - r, r].forEach((k, i) => { const e = a * k; sum[i][0] += e; sum[i][1] += e * h.side; sum[i][2] += e * h.cut; }); }
  const full = 1 / (1 + (sum[0][0] + sum[1][0]) / .8);    // many at once never drown the rest
  streams.forEach((v, i) => { const [e, side, cut] = sum[i]; v.g.gain.setTargetAtTime(level * (kind === 'lava' ? 1.3 : 1.25) * Math.sqrt(e * full), now, .12); if (e > 1e-7) { v.f.frequency.setTargetAtTime(cut / e, now, .12); if (v.p.pan) v.p.pan.setTargetAtTime(side / e, now, .12); } });
}

/* ---------- starting ---------- */
const fetched = async n => { const r = await fetch('data/' + n + '.mp3'); if (!r.ok) throw Error(n + ' ' + r.status); return ctx.decodeAudioData(await r.arrayBuffer()); };
const AROUND = new Set(['river', 'lake', 'wind', 'singing', 'deep', 'lava', 'hum']);      // these surround you: two different stretches of the same recording, one on each side
function run(n, b, from = Math.random() * LOOP[n]) {
  const g = ctx.createGain(), all = (AROUND.has(n) && ctx.createStereoPanner ? [-.8, .8] : [0]).map((side, i) => { const src = ctx.createBufferSource(); src.buffer = b; src.loop = true; src.loopStart = PAD; src.loopEnd = PAD + LOOP[n]; if (side) { const p = panner(), h = ctx.createGain(); p.pan.value = side; h.gain.value = .56; src.connect(p).connect(h).connect(g); } else src.connect(g); src.start(0, PAD + (from + i * LOOP[n] * .43) % LOOP[n]); return src; });
  g.gain.value = 0; g.connect(muffle); if (n === 'paper') g.connect(room); return { g, stop() { for (const q of all) q.stop(); g.disconnect(); } };
}
async function start() {
  fresh(); ctx = new (window.AudioContext || window.webkitAudioContext)();
  out = ctx.createGain(); out.gain.value = 0;
  muffle = ctx.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 1100; muffle.Q.value = .4;
  const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -10; limit.ratio.value = 6;
  // last in line: anything close to too loud is rounded off instead of cut
  const half = ctx.createGain(), soft = ctx.createWaveShaper(), curve = new Float32Array(1025); half.gain.value = .5; for (let i = 0; i < 1025; i++) { const x = Math.abs(i / 512 - 1) * 2, y = x < .55 ? x : .55 + .30 * Math.tanh((x - .55) / .30); curve[i] = i < 512 ? -y : y; } soft.curve = curve;
  muffle.connect(out).connect(limit).connect(half).connect(soft).connect(ctx.destination);
  air = ctx.createBuffer(1, ctx.sampleRate * 2.5 | 0, ctx.sampleRate); { const d = air.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  { const n = 26, a = new Float32Array(n), b = new Float32Array(n); for (let i = 1; i < n; i++) { const g = i < 2 ? 1 : .62 / i ** .55 * (1 - i / n), q = i * i * 2.4; a[i] = g * Math.cos(q); b[i] = g * Math.sin(q); } wave = ctx.createPeriodicWave(a, b); }      // a deep tone with overtones, see low
  room = ctx.createGain(); enterRoom('canyon');
  const load = async n => { const b = await fetched(n), { g } = run(n, b, n === 'music' ? 0 : undefined); gain[n] = g; };
  await Promise.all([...BEDS.map(load), ...ONCE.map(async n => { buf[n] = await fetched(n); })]);
  load('music').then(() => { musicAt = ctx.currentTime; }).catch(e => console.error(e));   // the biggest file: it joins in when it is ready
}
function bring(w) {                                     // the sound that belongs to round w alone
  const n = OWN[w]; if (!n || own[w]) return; const o = own[w] = {};
  fetched(n).then(b => { if (own[w] !== o) return; Object.assign(o, run(n, b)); if (n === 'lava') buf.lava = b; }).catch(e => { console.error(e); setTimeout(() => { if (own[w] === o) delete own[w]; }, 15000); });      // no luck: the ride goes on, and it tries again later
}
function drop(w) { const o = own[w]; delete own[w]; if (OWN[w] === 'lava') delete buf.lava; if (o && o.g) o.stop(); }

/* ---------- sounds that play once ---------- */
const live = () => on && ctx && room && air;
const buzz = p => { if (!calm && navigator.vibrate) try { navigator.vibrate(p); } catch { /* not allowed here */ } };      // the phone shakes a little with the biggest sounds
function tone(type, f0, f1, slide, level, attack, decay, side, to) {
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), p = panner(); if (p.pan) p.pan.value = side * .6;
  if (type === 'low') o.setPeriodicWave(wave); else o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + slide);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(level, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + attack + decay); o.connect(g).connect(p); land(p, to); o.start(t); o.stop(t + attack + decay + .05);
}
// A phone cannot play the lowest tones. With their overtones added the ear fills in what is missing, so they are felt there too.
const low = (f0, f1, slide, level, attack, decay, to) => tone('low', f0, f1, slide, level, attack, decay, 0, to);
function hiss(level, f0, f1, attack, decay, q = .7, to) {
  const t = ctx.currentTime, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = air; n.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + attack + decay);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(level, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + attack + decay); n.connect(f).connect(g); land(g, to); n.start(t, Math.random()); n.stop(t + attack + decay + .05);
}
function piece(b, from, long, level, rate, to, fade = .02) {      // a piece of a recording
  const t = ctx.currentTime, n = ctx.createBufferSource(), g = ctx.createGain(), l = long / rate; n.buffer = b; n.playbackRate.value = rate; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + fade); g.gain.setValueAtTime(level, t + Math.max(fade, l - fade * 2)); g.gain.linearRampToValueAtTime(0, t + l); n.connect(g); land(g, to); n.start(t, from, long);
}
function boom(size) {                                   // one deep boom with a rush of air, as you go through a ring
  low(118, 34, 1.6, .85 * size, .05, 2.6); hiss(.42 * size, 260, 2600, .4, .5, .8); hiss(.30 * size, 1400, 180, .5, 1.8, .8); if (size === 1) buzz([50, 40, 140]);
}
export function note(kind, f, side = 0) {               // the answer to a touch
  if (!live()) return;
  if (kind === 'flower' || kind === 'star' || kind === 'carving') { const l = kind === 'star' ? .07 : .16; tone('sine', f, f, 0, l, .008, 2.4, side); tone('sine', f * 2, f * 2, 0, l * .35, .006, 1.5, side); tone('sine', f * 3.01, f * 3.01, 0, l * .13, .004, .7, side); if (kind === 'carving') tone('sine', f * 1.5, f * 1.5, 0, l * .7, .05, 3, -side); }
  if (kind === 'jelly') { tone('triangle', f * .5, f, .35, .15, .06, 1.9, side); tone('sine', f * 1.5, f * 1.5, 0, .05, .3, 1.6, side); }
  if (kind === 'water') { tone('sine', f, f * 2.1, .09, .15, .005, .28, side); tone('sine', f * 1.5, f * 2.6, .07, .05, .06, .22, side); }
  if (kind === 'paper') for (let i = 0; i < 5; i++) later(() => hiss(.10, 2600 + 900 * Math.random(), 1800, .012, .07, 1.2), i * 75);
  if (kind === 'ice') { crack(.35); tone('sine', f * 4, f * 4, 0, .06, .002, .9, side); }
  if (kind === 'bubble') for (let i = 0; i < 4; i++) later(() => tone('sine', f * (1 + i * .3), f * (2.2 + i * .5), .08, .10, .004, .12, side), i * 70 + Math.random() * 40);
  if (kind === 'ember') { hiss(.22, 900, 300, .02, .7, .6); for (let i = 0; i < 5; i++) later(() => hiss(.22, 2600, 1500, .002, .03, 2), 60 + Math.random() * 500); }
  if (kind === 'whale') world === 3 ? roar(.9) : whale(.8);
}
// The sounds below can come from a place: at is a where() as above. Without it they are all around you.
export function crack(level, w, at) {                   // lake ice really sounds like this: a snap, and a tone that falls down very fast
  if (!live()) return; const to = at && spot(at, 14, 2); hiss(.5 * level, 4200, 900, .002, .10, .5, to); for (let i = 0; i < 3; i++) later(() => tone('sine', 2600 - i * 500, 130, .30 + i * .12, .16 * level, .002, .45 + i * .2, at ? 0 : Math.random() * 2 - 1, to), i * 60 + Math.random() * 90);
}
export function roar(level, w, at) {                    // the dragon
  if (!live()) return; const to = at && spot(at, 34, 4), t = ctx.currentTime, f = ctx.createBiquadFilter(), g = ctx.createGain(), d = ctx.createWaveShaper(), c = new Float32Array(257); for (let i = 0; i < 257; i++) c[i] = Math.tanh((i / 128 - 1) * 3.2); d.curve = c;
  f.type = 'lowpass'; f.Q.value = 2.5; f.frequency.setValueAtTime(180, t); f.frequency.exponentialRampToValueAtTime(1150, t + .55); f.frequency.exponentialRampToValueAtTime(160, t + 2.9); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.30 * level, t + .35); g.gain.setValueAtTime(.30 * level, t + 1.1); g.gain.exponentialRampToValueAtTime(.0001, t + 3.1); d.connect(f).connect(g); land(g, to);
  for (const [q0, q1, q2, l] of [[420, 760, 330, .9], [900, 1650, 700, .5]]) { const b = ctx.createBiquadFilter(), v = ctx.createGain(); b.type = 'bandpass'; b.Q.value = 4; b.frequency.setValueAtTime(q0, t); b.frequency.exponentialRampToValueAtTime(q1, t + .6); b.frequency.exponentialRampToValueAtTime(q2, t + 2.8); v.gain.value = l; d.connect(b).connect(v).connect(g); }      // a throat: two pitches ring louder than the rest, and move as the mouth opens and closes
  for (const [a, b] of [[74, 41], [79, 43], [111, 60]]) { const o = ctx.createOscillator(), v = ctx.createOscillator(), h = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(a * .8, t); o.frequency.linearRampToValueAtTime(a, t + .4); o.frequency.exponentialRampToValueAtTime(b, t + 3); v.frequency.value = 23 + a * .05; h.gain.value = a * .10; v.connect(h).connect(o.frequency); o.connect(d); o.start(t); v.start(t); o.stop(t + 3.2); v.stop(t + 3.2); }
  hiss(.45 * level, 500, 160, .4, 2.5, .5, to); if (level >= 1) buzz([90, 30, 160]);
}
export function flame(level, w, at) {                   // its breath
  if (!live()) return; const to = at && spot(at, 30, 4); hiss(.60 * level, 260, 520, .25, 2.7, .5, to); hiss(.34 * level, 900, 1700, .35, 2.4, .6, to); for (let i = 0; i < 16; i++) later(() => hiss(.20 * level, 700 + 1800 * Math.random(), 400, .01, .06 + .1 * Math.random(), 1.4, to), 150 + 2300 * Math.random());
}
function rumble(level) {                                // the ground growling, under the fire
  if (!deep) { const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(); deep = ctx.createGain(); n.buffer = air; n.loop = true; f.type = 'lowpass'; f.frequency.value = 85; f.Q.value = .9; deep.gain.value = 0; n.connect(f).connect(deep).connect(muffle); n.start(); }
  deep.gain.setTargetAtTime(level, ctx.currentTime, .4);
}
function bits(s, now) {                                 // small sounds now and then, each from somewhere else: ice, drips, bubbles, crackling
  if (now < nextBit || !world || s < 14 || s > END - 12) return; const r = Math.random();
  if (world === 1) { if (inCave(s) > .5) { drip(.35 + .5 * r); nextBit = now + .25 + 1.3 * Math.random(); if (Math.random() < .06) crack(.5, 1, somewhere(8, 20, 3)); } else { if (nextBit) crack(.3 + .7 * r * r, 1, somewhere(15, 70, -2)); nextBit = now + 3 + 7 * Math.random(); } }
  if (world === 2) { const f = 260 + 500 * r, n = 2 + r * 5 | 0, to = spot(somewhere(3, 14, -1), 5, 2); for (let i = 0; i < n; i++) later(() => tone('sine', f * (1 + .2 * i), f * (1.9 + .3 * i), .07, .08, .004, .10, 0, to), i * 80); nextBit = now + 1 + 3.5 * Math.random(); }
  if (world === 3) { hiss(.08 + .28 * r * r, 1500 + 2500 * r, 1200, .002, .02 + .05 * r, 1.6, spot(somewhere(4, 16), 5, .4)); nextBit = now + .10 + .5 * Math.random() ** 2; }
  if (world === 4) { const to = spot(somewhere(6, 24, 2), 7, 1), n = 2 + r * 4 | 0; for (let i = 0; i < n; i++) later(() => hiss(.16, 3400 + 2200 * r, 2600, .001, .018, 2.5, to), i * (30 + 60 * Math.random())); nextBit = now + 2 + 6 * Math.random(); }      // a neon tube that flickers
}
const drip = level => { const i = Math.random() * 7 | 0; piece(buf.drips, .02 + i * .35, .28, level, .75 + .5 * Math.random(), spot(somewhere(3, 14, 2), 5, 1), .003); };
function birds(level, now) {                            // swifts that fly past, never the same way twice
  if (level < .02 || now < nextBird) return; const b = buf.birds, d = b.getChannelData(0), long = 2.5 + 2.5 * Math.random(), power = at => { let e = 0; for (let i = at * b.sampleRate | 0, n = i + long * b.sampleRate; i < n; i += 97) e += d[i] * d[i]; return e; };
  const at = [0, 1, 2, 3].map(() => .1 + Math.random() * (b.duration - long - .3)).reduce((a, c) => power(c) > power(a) ? c : a), t0 = now, side = Math.random() < .5 ? -1 : 1, up = 9 + 16 * Math.random(), deepIn = 8 + 34 * Math.random(), v = (14 + 10 * Math.random()) * side;      // of a few places in the recording the one with most calls in it
  piece(b, at, long, 1.5 * level, .92 + .16 * Math.random(), spot(() => { const t = ctx.currentTime - t0 - long / 2; return [v * t, up, -deepIn + 3 * t]; }, 14, long + 2), .5); nextBird = now + .8 + 3.4 * Math.random();
}
export function splash(level = 1, w = 0, at) {
  if (!live()) return; const to = at && spot(at, 22, 5); buzz(60);
  if (w === 1) { crack(1.2, 1, at); later(() => crack(.9, 1, at), 180); later(() => crack(.7, 1, at), 520); hiss(.55, 5200, 700, .01, 1.6, .5, to); low(80, 30, .9, .85, .01, 1.8, to); return; }
  hiss(.75 * level, 1500, 260, .10, 3.4, .45, to); hiss(.30 * level, 5200, 2200, .30, 3.0, .6, to); low(92, 34, 1.2, .75 * level, .03, 2.2, to); for (let i = 0; i < 9; i++) later(() => tone('sine', 300 + 500 * Math.random(), 1100 + 700 * Math.random(), .06, .05 * level, .004, .12, Math.random() * 1.6 - .8, to), 700 + 1900 * Math.random());      // and the drops that fall back
}
let last = -1;
export function whale(level, w, at) {                   // one song at a time, and never the same one twice in a row
  if (!live() || !buf.whale || ctx.currentTime < singing) return; let i = Math.random() * 3 | 0; if (i === last) i = (i + 1) % 3; last = i; const [from, long] = SONGS[i]; singing = ctx.currentTime + long;
  const to = at && spot(at, 32, long + 3); piece(buf.whale, from, long, 1.05 * level, 1, to, .12); piece(buf.whale, from, long / 2, .40 * level, .5, to, .3);      // the same song an octave lower under it makes the animal big
}

export async function toggle() {                        // call this from a click: browsers only allow sound after one
  on = !on;
  try {
    if (on) { ready = ready || start(); if (ctx.state !== 'running') ctx.resume(); await ready; }
    if (ctx) out.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, on ? .5 : .12);
    if (!on) setTimeout(() => { if (!on) ctx.suspend(); }, 900);
  } catch (e) { on = false; ready = null; ctx.close(); ctx = null; fresh(); throw e; }
  return on;
}
export function carve(k) {                              // the knife in the wood, k: how hard it is working
  if (!live()) return; if (!knife) { if (k < .02) return;
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), h = ctx.createBiquadFilter(); knife = ctx.createGain(); grit = f; n.buffer = air; n.loop = true; n.playbackRate.value = .55; f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.value = 900; h.type = 'peaking'; h.frequency.value = 2600; h.Q.value = 1.4; h.gain.value = 9; knife.gain.value = 0; n.connect(f).connect(h).connect(knife); knife.connect(out); n.start(); }
  const t = ctx.currentTime; knife.gain.setTargetAtTime(k * (.42 + .40 * Math.random()), t, .018); grit.frequency.setTargetAtTime(650 + 900 * k + 500 * Math.random(), t, .02);      // it catches on the grain, so it is never quite even
}
export function snap(level, w, at) {                    // wood or rock breaking
  if (!live()) return; const to = at && spot(at, 14, 2); buzz(35); hiss(.9 * level, 2600, 500, .001, .07, .6, to); tone('triangle', 210, 70, .07, .5 * level, .001, .16, 0, to); for (let i = 0; i < 4; i++) later(() => hiss(.35 * level, 3200 - 500 * i, 900, .001, .03 + .02 * i, 1.2, to), 40 + i * 55 + Math.random() * 40);
}
export function swell(level = 1, w, at) {               // something very big begins to rise under the water
  if (!live()) return; const to = at && spot(at, 40, 8); low(55, 82.4, 4, .42 * level, 2.2, 3.6, to); low(110, 164.8, 4, .20 * level, 2.6, 3, to); hiss(.14 * level, 260, 900, 2.4, 3, .5, to);
}
export function bloom(level = 1, w, at) {               // the giant lotus opens: one chord that unfolds petal by petal
  if (!live()) return; const to = at && spot(at, 40, 10); [110, 164.81, 220, 277.18, 329.63, 440, 554.37, 659.26, 880].forEach((f, i) => later(() => { tone('sine', f, f, 0, .17 * level / (1 + i * .12), .5, 5.2 - i * .25, (i % 2 ? 1 : -1) * .5); tone('triangle', f * 2, f * 2, 0, .05 * level, .3, 3, i % 2 ? -.6 : .6, to); }, i * 330));
}
export function rise(level = 1) {                       // pillars shooting up, one row after the other
  if (!live()) return; [73.42, 82.41, 92.5, 110, 123.47, 138.59, 164.81, 185, 220, 246.94, 277.18, 329.63].forEach((f, i) => later(() => { const x = Math.sin(i * 1.7) * 22, to = spot(() => [x, 4, -14 - i * 3], 16, 3); tone('sawtooth', f * .5, f, .16, .09 * level, .01, .9, 0, to); tone('sine', f * 2, f * 2, 0, .20 * level, .01, 1.7, 0, to); hiss(.34 * level, 300 + 90 * i, 120, .01, .30, .7, to); low(f * .5, f * .35, .3, .30 * level, .005, .5, to); }, i * 380));
}

/* ---------- every frame ---------- */
// open: how much comes through the hole in the wood. hush: how quiet it should be just now. falls: the falling water you can see, each [right, up, back, how wide]
export function update(s, moved, dt, time, w, open = 0, hush = 0, falls = []) {
  if (w !== world && ctx) for (const k in own) if (+k !== w && +k !== (w + 1) % 5) drop(k);
  world = w; if (!on || !ctx || !gain.paper || !buf.pour) return;
  const v = Math.min(1, Math.abs(moved) / Math.max(dt, .001) / .11);   // share of the whole ride per second
  pace += (v - pace) * Math.min(1, dt * (v > pace ? 6 : 1.6));
  const now = ctx.currentTime, m = mix(s, pace, w), inside = Math.max(smooth(.3, 4.2, s) * (1 - smooth(END - 20, END - 1, s)), s < 5 ? .55 * open : 0);
  bring(w); if (s > 110) bring((w + 1) % 5);
  for (const [at, size] of [[4.4, .45], [214, 1]]) if (was < at && s >= at && s - was < 60 && now - lastBoom > 2) { boom(size); lastBoom = now; } was = s;
  if (hush) for (const n in m) m[n] *= 1 - (n === 'wind' ? .55 : .94) * hush;
  m.music *= musicAt ? smooth(0, 7, now - musicAt) : 0;   // and fades in slowly
  const far = .7 + .3 * inside; for (const n in gain) gain[n].gain.setTargetAtTime(m[n] * far, now, .12);
  for (const k in own) if (own[k].g) own[k].g.gain.setTargetAtTime(+k === w ? m.own * far : 0, now, .25);
  enterRoom(roomAt(w, s)); pouring(falls, w, now, inside * (1 - .85 * hush) * (s > RING ? .8 : 1));
  for (const o of spots) if (now > o.end) { o.p.disconnect(); o.e.disconnect(); spots.delete(o); } else aim(o);
  const under = w === 2 ? smooth(7, 10, s) * (1 - smooth(END - 14, END - 2, s)) : 0; if (hush < .3) { bits(s, now); if (!w) birds(m.birds, now); } if (w === 3 || deep) rumble(w === 3 ? 1.5 * smooth(6, 16, s) * (1 - smooth(END - 14, END - 2, s)) : 0);
  muffle.frequency.setTargetAtTime(1100 * (19000 / 1100) ** (inside * (1 - .5 * under)), now, .12);   // from outside the frame the canyon sounds far away
}
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : on && ctx.resume(); });
