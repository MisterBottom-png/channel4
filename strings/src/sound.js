// All sound, made in code. No sound files. `makeSound` works with any audio
// context, so tests can record it faster than real time.
import { SOUND, DANCE } from './settings.js';
import { clamp } from './math.js';
import { pluck, knock, creak, hall, dice } from './tones.js';

const mix = (a, b, t) => a + (b - a) * t;
const MADE = 24000;         // points a second in the sounds we make: the same everywhere, so they sound the same
const PAUSE = 1 / 30;       // how often the running sounds are adjusted, seconds

export function makeSound(ctx, out = ctx.destination) {
  const random = dice(7), rate = ctx.sampleRate;
  const store = (hz, ...sides) => {
    const b = ctx.createBuffer(sides.length, sides[0].length, hz);
    sides.forEach((d, c) => b.getChannelData(c).set(d));
    return b;
  };
  const gain = (value, to) => { const g = ctx.createGain(); g.gain.value = value; g.connect(to); return g; };
  const filter = (type, hz, q, to) => {
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = hz; f.Q.value = q;
    f.connect(to);
    return f;
  };
  const tone = (type, hz, to) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = hz; o.connect(to); return o; };

  // Everything goes to `room`, which adds a little echo, then to the limiter.
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -10; limit.ratio.value = 12; limit.attack.value = 0.002; limit.release.value = 0.2; limit.knee.value = 6;
  limit.connect(out);
  const room = gain(0, limit), echo = ctx.createConvolver();
  echo.buffer = store(rate, hall(rate, 3.4, 11), hall(rate, 3.4, 29));
  const wet = gain(SOUND.echo, room);
  echo.connect(wet);
  const place = (x) => {                               // left or right, as seen
    const p = ctx.createStereoPanner();
    p.pan.value = clamp(x / 9, -0.7, 0.7);
    p.connect(room); p.connect(echo);
    return p;
  };
  const noise = store(rate, Float32Array.from({ length: 3 * rate }, () => random(-1, 1)));
  const hiss = (to) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.connect(to); return s; };

  // The low tone. It opens up and gets warmer as the figure wakes.
  const low = gain(0, room), lowOpen = filter('lowpass', 160, 0.4, low);
  low.connect(echo);
  const layers = { root: gain(0.5, lowOpen), body: gain(0.22, lowOpen), fifth: gain(0, lowOpen), third: gain(0, lowOpen), rub: gain(0, lowOpen) };
  const running = [tone('sine', 55, layers.root), tone('sine', 55.19, gain(0.4, layers.root)), tone('triangle', 110.2, layers.body),
    tone('sine', 82.5, layers.fifth), tone('sine', 165.3, layers.fifth), tone('sine', 130.8, layers.third), tone('sine', 262, layers.third),
    tone('sine', 116.8, layers.rub), tone('sine', 58.6, layers.rub)];
  const air = filter('lowpass', 420, 0.3, low);
  running.push(hiss(gain(0.06, air)));

  // One quiet singing tone for the strings of each finger, as if stroked with a
  // bow. Tighter is louder and clearer, never higher: a pitch that slides
  // sounds like rubber.
  const bow = ctx.createPeriodicWave(new Float32Array(9), Float32Array.from([0, 1, 0.42, 0.3, 0.14, 0.12, 0.06, 0.05, 0.03]));
  const bowed = (hz, to) => { const o = tone('sine', hz, to); o.setPeriodicWave(bow); return o; };
  const hums = SOUND.notes.map((hz) => {
    const level = gain(0, room), open = filter('lowpass', 500, 0.3, level);
    level.connect(echo);
    running.push(bowed(hz * 0.9985, open), bowed(hz * 1.0015, open));
    return { level, open };
  });

  // Breath: soft noise through a mouth-like shape.
  const breath = gain(0, room), lips = filter('lowpass', 4200, 0.2, breath);
  breath.connect(echo);
  const throat = filter('bandpass', 1100, 0.9, gain(1, lips)), mouth = filter('bandpass', 2300, 1.3, gain(0.5, lips));
  const lungs = gain(1, throat);
  lungs.connect(mouth);
  running.push(hiss(lungs));
  for (const s of running) s.start(0);

  // The strings and the wood, each made once and then only played. Making them
  // all at once would hold up the picture, so they are made one by one, or at
  // the moment one is needed.
  const todo = [];
  const later = (make) => { let it = null; const get = () => (it ??= store(MADE, make())); todo.push(get); return get; };
  if (!('startRendering' in ctx)) {
    const timer = setInterval(() => { const get = todo.shift(); if (get) get(); else clearInterval(timer); }, 60);
  }
  const made = {
    notes: SOUND.notes.map((hz, i) => later(() => pluck(MADE, hz, { seconds: 5.5, rings: 6.5 - i * 0.5, soft: 0.34, seed: 40 + i }))),
    bass: SOUND.bass.map((hz, i) => later(() => pluck(MADE, hz, { seconds: 4.2, rings: 6, soft: 0.8, at: 0.3, nail: 0.12, seed: 60 + i }))),
    // A thread that breaks: short, dry and tight.
    snaps: [660, 740, 880, 990, 1175].map((hz, i) => later(() => pluck(MADE, hz, { seconds: 0.5, rings: 0.45, soft: 0.25, at: 0.07, nail: 1, seed: 80 + i }))),
    lets: [440, 523.3, 587.3, 659.3].map((hz, i) => later(() => pluck(MADE, hz, { seconds: 1.1, rings: 1.1, soft: 0.8, at: 0.4, nail: 0.1, seed: 90 + i }))),
    creaks: [0.5, 0.62, 0.42, 0.55].map((lasts, i) => later(() => creak(MADE, lasts, 100 + i))),
    step: later(() => knock(MADE, [[96, 0.16, 1], [173, 0.12, 0.5], [318, 0.07, 0.25]], { seconds: 0.3, noise: 0.35 })),
    fall: later(() => knock(MADE, [[52, 0.7, 1], [87, 0.45, 0.7], [149, 0.28, 0.4], [263, 0.16, 0.25]], { seconds: 1, noise: 0.6 })),
    drum: later(() => knock(MADE, [[58, 0.75, 1], [92.5, 0.35, 0.35], [124, 0.24, 0.18]], { seconds: 0.9, noise: 0.08, dull: 0.05 })),
  };
  const any = (list) => list[Math.floor(random(0, list.length - 1e-6))];
  // Plays one. Everything it was made of goes away by itself at its end.
  function strike(sound, at, level, to, speed = 1) {
    const g = gain(level, to), s = ctx.createBufferSource();
    s.buffer = sound(); s.playbackRate.value = speed;
    s.connect(g); s.start(at);
    return { g, s };
  }
  const ringing = [null, null, null, null, null];
  const kinds = {
    snap(at, to) {
      strike(any(made.snaps), at, 0.40, to, random(0.94, 1.06));
      strike(made.step, at, 0.16, to, random(1.6, 2.2));
    },
    let(at, to) { strike(any(made.lets), at, 0.10, to); },   // a string that slips off
    step(at, to, strength = 1) { const g = mix(0.12, 1, strength); strike(made.step, at, 0.30 * g, to, random(0.92, 1.08)); strike(made.step, at + 0.09, 0.08 * g, to, 1.5); },
    fall(at, to) { strike(made.fall, at, 0.60, to); strike(made.fall, at + 0.13, 0.22, to, 1.35); },
    creak(at, to, strength) { strike(any(made.creaks), at, SOUND.creak * strength, to, random(0.85, 1.15)); },
    // A plucked string: harder is louder and clearer. Plucked again, the same
    // string stops and starts anew.
    note(at, to, strength, finger) {
      const old = ringing[finger], open = filter('lowpass', mix(1000, 6000, strength ** 1.5), 0.2, to);
      if (old) { old.g.gain.setTargetAtTime(0, at, 0.025); old.s.stop(at + 0.25); }
      const mine = ringing[finger] = strike(made.notes[finger], at, SOUND.note * mix(0.4, 1, strength), open);
      mine.s.onended = () => { if (ringing[finger] === mine) ringing[finger] = null; };
    },
    // Both feet land.
    land(at, to) { strike(made.step, at, 0.30, to, 0.8); strike(made.step, at + 0.03, 0.18, to, 0.95); },
    // The slow music under the dance: a deep drum, a bass string, and long soft
    // tones above it.
    beat(at, to, strength) { strike(made.drum, at, 0.24 * strength, to); },
    bass(at, to, strength, k) {
      strike(made.bass[k], at, 0.30 * strength, to);
      const lasts = DANCE.beat * 2, g = gain(0, filter('lowpass', mix(420, 1300, strength), 0.3, to));
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(SOUND.pad * strength, at + lasts * 0.35);
      g.gain.setValueAtTime(SOUND.pad * strength, at + lasts * 0.6);
      g.gain.linearRampToValueAtTime(0, at + lasts * 1.35);
      for (const hz of SOUND.chords[k]) for (const off of [0.998, 1.002]) { const o = bowed(hz * off, g); o.start(at); o.stop(at + lasts * 1.36); }
    },
  };
  const played = { snap: 0, let: 0, step: 0, fall: 0, creak: 0, note: 0, land: 0, beat: 0, bass: 0 };
  function play(kind, at, x = 0, strength = 1, finger = 0) {
    played[kind]++;
    kinds[kind](at, place(x), clamp(strength, 0.02, 1), finger);
  }

  let next = 0, before = null, rub = 0, rested = 0, beatAt = 0, beats = 0;
  // `now` is what the piece is doing (play.heard), `events` what just happened.
  function update(now, events, at) {
    // Many strings at once rattle one after another.
    events.forEach((e, i) => play(e.kind, at + i * 0.035 + (i ? random(0, 0.02) : 0), e.x, e.strength, e.finger));
    if (at < next) return;
    const dt = next ? Math.min(at - next + PAUSE, 0.2) : PAUSE;
    next = at + PAUSE;
    const to = (param, value, slow = 0.05) => param.setTargetAtTime(value, at, slow);
    const { stage, wake, strain } = now, over = stage === 'broken' || stage === 'dark';
    to(room.gain, now.light * SOUND.loud, 0.08);
    to(low.gain, over ? 0 : mix(SOUND.low[0], SOUND.low[1], wake) * (stage === 'setdown' ? 0.55 : 1), over ? 0.35 : 0.8);
    to(lowOpen.frequency, mix(170, 620, wake * wake), 0.5);
    to(layers.fifth.gain, 0.30 * wake, 0.5);
    to(layers.third.gain, 0.13 * wake * wake * (1 - strain), 0.5);
    to(layers.rub.gain, 0.24 * strain, 0.15);

    if (stage !== 'dancing' && stage !== 'puppet') { beatAt = at + 1.5; beats = 0; }
    else if (at >= beatAt - PAUSE) {
      const when = Math.max(at, beatAt), warm = now.warm;
      play('beat', when, 0, 0.55 + 0.45 * warm);
      if (warm > 0.3) play('beat', when + 0.24, 0, 0.35);
      if (beats % 4 === 0) play('bass', when, 0, 0.45 + 0.55 * warm, (beats / 4) % SOUND.bass.length);
      beats++;
      beatAt = when + DANCE.beat / 2;
    }
    const tight = now.tight;
    hums.forEach((h, f) => {
      to(h.level.gain, over ? 0 : SOUND.hum * tight[f] ** 1.5, 0.12);
      to(h.open.frequency, mix(350, 1500, tight[f]), 0.15);
    });
    // Strings creak when the pull on them changes.
    if (before && !over && stage !== 'setdown') {
      rub += tight.reduce((s, x, f) => s + Math.max(0, Math.abs(x - before[f]) - 0.004), 0);
      rested += dt;
      const rare = stage === 'puppet' ? SOUND.swinging : 1;
      if (rub > SOUND.creakEvery * rare && rested > SOUND.creakRest * rare) {
        play('creak', at + random(0, 0.05), now.x + random(-2, 2), clamp(0.35 + rub * 0.5 + strain * 0.4, 0, 1) / Math.sqrt(rare));
        rub = 0;
        rested = random(-0.25, 0.1);
      }
    }
    rub *= Math.exp(-dt * 0.8);
    before = [...tight];

    // In while the chest rises, out while it sinks. Out is longer and darker.
    const flow = Math.cos(now.breath), out = flow < 0;
    to(breath.gain, now.air * SOUND.breath * Math.abs(flow) ** 1.6 * (out ? 1 : 0.7) * mix(0.7, 1.35, strain), 0.05);
    to(throat.frequency, out ? 760 : 1350, 0.12);
    to(mouth.frequency, out ? 1750 : 2700, 0.12);
  }
  return { update, played, room };
}

// The sound button. Browsers allow sound only after a press, so it starts with
// the first press anywhere, unless sound was switched off.
export function makeSoundSwitch(button, Context = globalThis.AudioContext) {
  let ctx = null, sound = null, on = true;
  button.hidden = !Context;
  const show = () => {
    const live = on && ctx?.state === 'running';
    button.title = live ? 'Sound on' : 'Sound off';
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-pressed', String(live));
  };
  function wake() {
    if (!on || !Context || document.hidden || ctx?.state === 'running') return;
    try {
      if (!ctx) { ctx = new Context(); ctx.onstatechange = show; sound = makeSound(ctx); }
      ctx.resume().then(show, () => {});
    } catch (e) { console.error(e); button.hidden = true; on = false; }      // no sound, but the piece still runs
  }
  for (const name of ['pointerdown', 'pointerup', 'click', 'keydown']) {
    addEventListener(name, (e) => { if (!button.contains(e.target)) wake(); }, true);
  }
  button.addEventListener('click', () => {
    if (on && ctx?.state === 'running') { on = false; ctx.suspend().then(show, () => {}); } else { on = true; wake(); }
    show();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) ctx?.suspend(); else wake(); });
  show();
  return { update(now, events) { if (ctx?.state === 'running') sound.update(now, events, ctx.currentTime); },
    get context() { return ctx; }, get sound() { return sound; } };
}
