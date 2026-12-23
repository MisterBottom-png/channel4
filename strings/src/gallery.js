// Gallery mode: nobody presses anything. The piece waits in low light, begins
// when a visitor raises a hand, and starts over when they have left. It only
// counts, so a whole day can be played in a test.
import { GALLERY } from './settings.js';

export function makeGallery() {
  // `room`: how bright it is. `here`: seconds a hand has been seen without a
  // break. `gone`: seconds without one.
  const s = { stage: 'waiting', room: 0, here: 0, gone: 0, visitors: 0, time: 0 };
  const to = (goal, dt, seconds) => { const d = dt / seconds; s.room += Math.max(-d, Math.min(d, goal - s.room)); };
  return {
    state: s,
    // While it waits the big hand drifts a little, to be noticed.
    drift: () => ({ x: 0.16 * Math.sin(s.time * 0.33), y: 0.08 * Math.sin(s.time * 0.21), tilt: 0, turn: 0.1 * Math.sin(s.time * 0.17), curls: [0, 0, 0, 0, 0], present: false }),
    // Answers what must happen now: 'begin' (someone came), 'forget' (they
    // left at the end), 'restart' (they left half way, and it is dark), or null.
    step(dt, { present, stage }) {
      s.time += dt;
      s.here = present ? s.here + dt : 0;
      s.gone = present ? 0 : s.gone + dt;
      if (s.stage === 'waiting') {
        to(GALLERY.low, dt, 2.5);
        if (s.here < GALLERY.comes) return null;
        s.stage = 'visit'; s.visitors++;
        return 'begin';
      }
      if (s.stage === 'leaving') {
        to(0, dt, 1.6);
        if (present) { s.stage = 'visit'; return null; }
        if (s.room > 0) return null;
        s.stage = 'waiting';
        return 'restart';
      }
      to(1, dt, 1.8);
      // While it fights, a lowered hand means letting go: that ending plays out.
      if (stage === 'dark' && s.gone > GALLERY.ended) { s.stage = 'waiting'; s.room = 0; return 'forget'; }
      if (['hanging', 'waking', 'dancing', 'lifted'].includes(stage) && s.gone > GALLERY.leaves) s.stage = 'leaving';
      return null;
    },
  };
}

// Full screen, and a screen that does not go to sleep. Both may be refused.
export function makeScreen(closed, doc = document) {
  let lock = null, wanted = false, full = false;
  async function stayAwake() {
    try { if (wanted && !lock && !doc.hidden) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch { lock = null; }
  }
  doc.addEventListener('visibilitychange', stayAwake);
  doc.addEventListener('fullscreenchange', () => {
    if (doc.fullscreenElement) full = true;
    else if (full) { full = false; if (wanted) closed(); }
  });
  return {
    open() {
      wanted = true;
      try { doc.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch(() => {}); } catch { /* it fills the window instead */ }
      stayAwake();
    },
    close() {
      wanted = false;
      lock?.release().catch(() => {}); lock = null;
      if (doc.fullscreenElement) doc.exitFullscreen().catch(() => {});
    },
  };
}
