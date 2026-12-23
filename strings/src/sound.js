// All sound, made in code. No sound files. `makeSound` works with any audio
// context, so tests can record it faster than real time.
import { SOUND, DANCE } from './settings.js';
import { clamp } from './math.js';

const mix = (a, b, t) => a + (b - a) * t;
const PAUSE = 1 / 30;       // how often the running sounds are adjusted, seconds

export function makeSound(ctx, out = ctx.destination) {
  let seed = 7;
  const random = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
  const buffer = (seconds, fill, channels = 1) => {
    const b = ctx.createBuffer(channels, Math.round(seconds * ctx.sampleRate), ctx.sampleRate);
    for (let c = 0; c < channels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = fill(i / d.length); }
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
  echo.buffer = buffer(2.4, (t) => random(-1, 1) * (1 - t) ** 3.2, 2);
  const wet = gain(SOUND.echo, room);
  echo.connect(wet);
  const place = (x) => {                               // left or right, as seen
    const p = ctx.createStereoPanner();
    p.pan.value = clamp(x / 9, -0.7, 0.7);
    p.connect(room); p.connect(echo);
    return p;
  };
  const noise = buffer(3, () => random(-1, 1));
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

  // One quiet hum for the strings of each finger, higher when they are tight.
  const hums = SOUND.notes.map((hz) => {
    const level = gain(0, room), o = tone('sine', hz, level), over = tone('sine', hz * 2.76, gain(0.16, level));
    level.connect(echo);
    running.push(o, over);
    return { hz, level, o, over };
  });

  // Breath: soft noise through a mouth-like shape.
  const breath = gain(0, room), lips = filter('lowpass', 4200, 0.2, breath);
  breath.connect(echo);
  const throat = filter('bandpass', 1100, 0.9, gain(1, lips)), mouth = filter('bandpass', 2300, 1.3, gain(0.5, lips));
  const lungs = gain(1, throat);
  lungs.connect(mouth);
  running.push(hiss(lungs));
  for (const s of running) s.start(0);

  // Short sounds. Each one builds itself and is thrown away when done.
  function burst(at, lasts, level, shape, to) {        // noise that dies out
    const g = gain(0, to), s = ctx.createBufferSource();
    s.buffer = noise;
    s.connect(shape(g));
    g.gain.setValueAtTime(level, at);
    g.gain.exponentialRampToValueAtTime(level * 0.001, at + lasts);
    s.start(at, random(0, 2.5), lasts + 0.02);
  }
  function drop(at, lasts, level, type, from, down, to) {  // a note that falls
    const g = gain(0, to), o = tone(type, from, g);
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(down, at + lasts * 0.6);
    g.gain.setValueAtTime(level, at);
    g.gain.exponentialRampToValueAtTime(level * 0.001, at + lasts);
    o.start(at); o.stop(at + lasts + 0.02);
  }
  const kinds = {
    snap(at, to) {
      const bend = random(0.85, 1.2);
      burst(at, 0.045, 0.50, (g) => filter('highpass', 1700 * bend, 0.6, g), to);
      drop(at, 0.17, 0.19, 'triangle', 1350 * bend, 240 * bend, to);
      drop(at, 0.13, 0.20, 'sine', 170, 62, to);
    },
    let(at, to) {                                      // a string that slips off
      burst(at, 0.05, 0.07, (g) => filter('bandpass', 2600, 1.2, g), to);
      drop(at, 0.3, 0.035, 'sine', random(480, 760), 300, to);
    },
    step(at, to) {
      burst(at, 0.09, 0.30, (g) => filter('lowpass', 260, 0.7, g), to);
      burst(at + 0.09, 0.07, 0.10, (g) => filter('lowpass', 520, 0.7, g), to);
    },
    fall(at, to) {
      drop(at, 0.42, 0.38, 'sine', 84, 36, to);
      burst(at, 0.22, 0.42, (g) => filter('lowpass', 300, 0.7, g), to);
      burst(at + 0.11, 0.16, 0.16, (g) => filter('lowpass', 480, 0.7, g), to);
    },
    // Fibres that stick and slip: a very low buzz through two hollow tones.
    creak(at, to, strength) {
      const lasts = random(0.16, 0.42), g = gain(0, to), from = random(26, 48), o = tone('sawtooth', from, g);
      o.disconnect();
      o.connect(filter('bandpass', random(420, 760), 9, g));
      o.connect(filter('bandpass', random(1150, 1900), 12, gain(0.6, g)));
      o.frequency.setValueAtTime(from, at);
      for (let i = 1; i <= 5; i++) o.frequency.linearRampToValueAtTime(from * random(0.75, 1.9), at + lasts * i / 5);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(SOUND.creak * strength, at + lasts * 0.3);
      g.gain.linearRampToValueAtTime(0, at + lasts);
      o.start(at); o.stop(at + lasts + 0.02);
    },
  };
  // A plucked string: harder is louder and brighter, and rings longer.
  kinds.note = (at, to, strength, finger) => {
    const hz = SOUND.notes[finger], open = filter('lowpass', mix(900, 3600, strength), 0.4, to), loud = SOUND.note * mix(0.45, 1, strength);
    for (const [times, level, lasts] of [[0.5, 0.30, 2.6], [1, 0.62, 2.2], [2.003, 0.26, 1.3], [3.01, 0.13, 0.7], [4.03, 0.07, 0.4]]) {
      const g = gain(0, open), o = tone('sine', hz * times, g);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(level * loud, at + 0.006);
      g.gain.exponentialRampToValueAtTime(level * loud * 0.001, at + lasts * mix(0.7, 1.15, strength));
      o.start(at); o.stop(at + lasts * 1.2);
    }
    burst(at, 0.03, loud * 0.35 * strength, (g) => filter('bandpass', hz * 5, 1.5, g), to);
  };
  // Both feet land.
  kinds.land = (at, to) => { drop(at, 0.2, 0.16, 'sine', 95, 48, to); burst(at, 0.12, 0.26, (g) => filter('lowpass', 300, 0.7, g), to); };
  // The slow music under the dance: a deep beat, then a walking bass.
  kinds.beat = (at, to, strength) => drop(at, 0.34, 0.20 * strength, 'sine', 74, 44, to);
  kinds.bass = (at, to, strength, k) => {
    const g = gain(0, filter('lowpass', 420, 0.5, to)), hz = SOUND.bass[k];
    tone('triangle', hz * 2, g).start(at); const o = tone('sine', hz, gain(0.8, g)); o.start(at);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(0.13 * strength, at + 0.25);
    g.gain.linearRampToValueAtTime(0, at + DANCE.beat * 2.1);
  };
  const played = { snap: 0, let: 0, step: 0, fall: 0, creak: 0, note: 0, land: 0, beat: 0, bass: 0 };
  function play(kind, at, x = 0, strength = 1, finger = 0) {
    played[kind]++;
    kinds[kind](at, place(x), strength, finger);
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
      to(h.o.frequency, h.hz * (1 + 0.06 * tight[f]), 0.08);
      to(h.over.frequency, h.hz * 2.76 * (1 + 0.06 * tight[f]), 0.08);
    });
    // Strings creak when the pull on them changes.
    if (before && !over && stage !== 'setdown') {
      rub += tight.reduce((s, x, f) => s + Math.max(0, Math.abs(x - before[f]) - 0.004), 0);
      rested += dt;
      if (rub > SOUND.creakEvery && rested > SOUND.creakRest) {
        play('creak', at + random(0, 0.05), now.x + random(-2, 2), clamp(0.35 + rub * 0.5 + strain * 0.4, 0, 1));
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
