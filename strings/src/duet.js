// While it stands: first the visitor plays with it freely, then it plays a few
// notes on the strings and waits for the same ones back. It only counts.
import { DUET } from './settings.js';

export function makeDuet() {
  let s;
  const own = [0, 0, 0, 0, 0];
  function reset() {
    s = { mode: 'free', t: 0, round: 0, row: [], tries: 0, answered: 0, joy: 0, plucked: 0 };
    s.found = new Set(); s.got = new Set();
    own.fill(0);
  }
  function go(mode) { s.mode = mode; s.t = 0; s.plucked = 0; if (mode === 'show') s.got.clear(); }
  function phrase(turn) {
    if (s.round >= DUET.phrases.length) return go('over');
    const list = DUET.phrases[s.round];
    s.row = list[turn % list.length];
    s.tries = 0;
    go('show');
  }
  reset();
  return {
    get state() { return s; }, own, reset,
    // How far they have come together, 0 to 1. The glow and the music follow it.
    get warm() { return Math.min(1, s.found.size * 0.12 + s.answered * 0.18); },
    // The next finger it waits for, or null.
    get ask() { return s.mode === 'answer' ? s.row.find((f) => !s.got.has(f)) ?? null : null; },
    // `notes`: fingers the visitor pulled just now. `moves`: what the figure is
    // being made to do. `turn`: which time this is, for other tunes.
    // Answers the finger it plucks itself now, or null.
    step(dt, { notes = [], moves = [], turn = 0 }) {
      s.t += dt;
      moves.forEach((m) => s.found.add(m));
      own.fill(0);
      s.joy = 0;
      let plucks = null;
      if (s.mode === 'free') {
        if (s.t > DUET.free[1] || (s.t > DUET.free[0] && s.found.size >= DUET.enough)) phrase(turn);
      } else if (s.mode === 'show') {
        const i = Math.floor((s.t - DUET.breath) / DUET.note), u = (s.t - DUET.breath) - i * DUET.note;
        if (i >= 0 && i < s.row.length) {
          if (u < DUET.held) own[s.row[i]] = 1;
          if (i >= s.plucked) { s.plucked = i + 1; plucks = s.row[i]; }
        }
        if (s.plucked === s.row.length && plucks === null) notes.forEach((f) => s.got.add(f));      // an eager answer counts
        if (i >= s.row.length) go('answer');
      } else if (s.mode === 'answer') {
        notes.forEach((f) => s.got.add(f));
        if (s.row.every((f) => s.got.has(f))) { s.answered++; go('joy'); }
        else if (s.t > DUET.waits) {
          if (++s.tries < DUET.tries) go('show');
          else if (!s.answered) go('over');            // nobody plays along: do not go on asking
          else { s.round++; phrase(turn); }
        }
      } else if (s.mode === 'joy') {
        s.joy = Math.min(1, s.t / DUET.joy);
        if (s.t >= DUET.joy) { s.joy = 0; s.round++; phrase(turn); }
      }
      return plucks;
    },
  };
}
