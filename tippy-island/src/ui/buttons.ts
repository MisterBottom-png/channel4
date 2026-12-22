/** The sound button. `play` is the first tap, which phones need before any sound. */
export function makeSoundButtons(play: () => void, turn: (on: boolean) => void): void {
  const first = document.getElementById('play')!, sound = document.getElementById('sound')!;
  first.addEventListener('click', () => { first.hidden = true; play(); });
  sound.addEventListener('click', () => {
    const on = sound.getAttribute('aria-pressed') !== 'true';
    sound.setAttribute('aria-pressed', String(on));
    turn(on);
  });
}

/** The snail button, plus test tools: two buttons and the numbers you need to judge a step. */
export interface Meter {
  picture(now: number, physicsMs: number): void;
  forgetSlowest(): void;
}

export function makeButtons(slow: (on: boolean) => void, keep30: (on: boolean) => void, again: () => void): void {
  const snail = document.getElementById('slow')!;
  const turnSlow = (): void => {
    const on = snail.getAttribute('aria-pressed') !== 'true';
    snail.setAttribute('aria-pressed', String(on));
    slow(on);
  };
  snail.addEventListener('click', turnSlow);
  addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || e.repeat || document.querySelector('dialog[open]')) return;
    e.preventDefault(); // or the last button you clicked is pressed again
    turnSlow();
  });
  addEventListener('keyup', (e) => { if (e.code === 'Space' && !document.querySelector('dialog[open]')) e.preventDefault(); });

  const keep = document.getElementById('keep')!;
  keep.addEventListener('click', () => {
    const on = keep.getAttribute('aria-pressed') !== 'true';
    keep.setAttribute('aria-pressed', String(on));
    keep.textContent = on ? 'Stop at 30' : 'Keep 30';
    keep30(on);
  });
  document.getElementById('again')!.addEventListener('click', again);
  const speed = document.getElementById('speed')!, meter = document.getElementById('meter')!;
  speed.addEventListener('click', () => {
    meter.hidden = !meter.hidden;
    speed.setAttribute('aria-pressed', String(!meter.hidden));
  });
}

export function makeMeter(read: () => { things: number; tilt: number }): Meter {
  const out = document.getElementById('meter')!;
  let start = 0, last = 0, pictures = 0, physics = 0, slowest = Infinity, skip = 2;
  return {
    picture(now, physicsMs) {
      // After a pause (another app, a locked phone) start counting afresh.
      if (now - last > 500) { start = now; pictures = 0; physics = 0; skip = 1; }
      last = now;
      pictures++;
      physics += physicsMs;
      if (now - start < 1000) return;
      const rate = Math.round(((pictures - 1) * 1000) / (now - start));
      if (skip > 0) skip--; else slowest = Math.min(slowest, rate);
      const { things, tilt } = read();
      const worst = Number.isFinite(slowest) ? slowest : '–';
      out.textContent = `${rate} pictures/s · slowest ${worst} · physics ${(physics / pictures).toFixed(1)} ms\n`
        + `${things} things · tips ${Math.round(tilt)}°`;
      start = now; pictures = 1; physics = 0;
    },
    forgetSlowest() { slowest = Infinity; skip = 1; },
  };
}
