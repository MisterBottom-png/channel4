// Sound for the ride: looping nature recordings and one piece of soft guitar music. The mix follows the camera.
// Nothing is downloaded or played until the visitor turns sound on.
const LOOP = { river: 22, lake: 36.5, falls: 24.5, wind: 42.5, birds: 48.5, paper: 19.5, chimes: 46.5, whale: 25, music: 114.743 }, NAMES = Object.keys(LOOP);   // loop lengths in seconds
const PAD = .1;                                         // each file has this much spare audio at both ends, outside the loop
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
let ctx, out, muffle, pan, room, air, was = 0, lastBoom = -9, gain = {}, ready, on = false, pace = 0, musicAt = 0;

// how loud each sound is, s metres down the river, moving at a pace from 0 to 1
const RING = 222, END = 342, near = (s, at, w) => Math.exp(-(((s - at) / w) ** 2));   // RING: the stone ring, END: back at the carving
function day(s, pace) {
  const sheets = smooth(.6, 3, s) * (1 - smooth(34, 66, s)), open = smooth(96, 146, s);
  return {
    river: .58 * (1 - .72 * open),
    lake: .60 * smooth(104, 150, s),
    falls: .78 * smooth(70, 172, s) ** 2,
    wind: .34 + .20 * open + .55 * pace + 1.1 * near(s, 214, 15) * Math.min(1, pace * 3),
    birds: .05 * smooth(48, 80, s) + .30 * smooth(108, 160, s),
    paper: .80 * sheets * smooth(.05, .7, pace), chimes: 0, whale: 0,
    music: .85 + .35 * smooth(112, 176, s)
  };
}
function mix(s, pace) {
  const m = day(s, pace), hush = 1 - .9 * near(s, 211, 7);       // the music holds its breath just before the ring
  if (s >= RING) {
    const home = smooth(END - 26, END, s), a = day(0, pace), night = { river: 0, lake: .34, falls: 0, wind: .20 + .45 * pace + 1.1 * near(s, 214, 15) * Math.min(1, pace * 3), birds: 0, paper: 0, chimes: .34, whale: .85 * smooth(230, 248, s) * (1 - smooth(300, 326, s)), music: 1.40 };
    for (const n in m) m[n] = night[n] + (a[n] - night[n]) * home;
  }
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
  muffle.connect(out).connect(limit).connect(ctx.destination);
  air = ctx.createBuffer(1, ctx.sampleRate * 2.5 | 0, ctx.sampleRate); { const d = air.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  room = echo(); const wet = ctx.createGain(); wet.gain.value = .5; room.connect(wet).connect(muffle);
  pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
  const load = async n => {
    const r = await fetch('data/' + n + '.mp3'); if (!r.ok) throw Error(n + ' ' + r.status);
    const buf = await ctx.decodeAudioData(await r.arrayBuffer()), src = ctx.createBufferSource(), g = gain[n] = ctx.createGain();
    src.buffer = buf; src.loop = true; src.loopStart = PAD; src.loopEnd = PAD + LOOP[n]; g.gain.value = 0; src.connect(g);
    if (n === 'birds') { g.connect(pan); pan.connect(muffle); pan.connect(room); } else { g.connect(muffle); if (n === 'paper' || n === 'whale') g.connect(room); }
    src.start(0, PAD + (n === 'music' ? 0 : Math.random() * LOOP[n]));
  };
  await Promise.all(NAMES.filter(n => n !== 'music').map(load));
  load('music').then(() => { musicAt = ctx.currentTime; }).catch(e => console.error(e));   // the biggest file: it joins in when it is ready
}

export async function toggle() {                        // call this from a click: browsers only allow sound after one
  on = !on;
  try {
    if (on) { ready = ready || start(); if (ctx.state !== 'running') ctx.resume(); await ready; }
    if (ctx) out.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, on ? .5 : .12);
    if (!on) setTimeout(() => { if (!on) ctx.suspend(); }, 900);
  } catch (e) { on = false; ready = null; ctx.close(); ctx = null; gain = {}; throw e; }
  return on;
}
export function update(s, moved, dt, time) {            // called every frame
  if (!on || !ctx || !gain.paper) return;
  const v = Math.min(1, Math.abs(moved) / Math.max(dt, .001) / .11);   // share of the whole ride per second
  pace += (v - pace) * Math.min(1, dt * (v > pace ? 6 : 1.6));
  const now = ctx.currentTime, m = mix(s, pace), inside = smooth(.3, 4.2, s) * (1 - smooth(END - 20, END - 1, s));
  for (const [at, size] of [[4.4, .45], [214, 1]]) if (was < at && s >= at && s - was < 60 && now - lastBoom > 2) { boom(size); lastBoom = now; } was = s;
  m.music *= musicAt ? smooth(0, 7, now - musicAt) : 0;   // and fades in slowly
  for (const n of NAMES) if (gain[n]) gain[n].gain.setTargetAtTime(m[n] * (.7 + .3 * inside), now, .12);
  muffle.frequency.setTargetAtTime(1100 * (19000 / 1100) ** inside, now, .12);   // from outside the frame the canyon sounds far away
  if (pan.pan) pan.pan.setTargetAtTime(Math.sin(time * .23) * .7, now, .3);     // birds circle
}
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : on && ctx.resume(); });
