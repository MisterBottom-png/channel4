/** Test tools for step 1: two buttons and the numbers you need to judge it. */
export interface Meter {
  picture(now: number, physicsMs: number): void;
  forgetSlowest(): void;
}

export function makeButtons(keep30: (on: boolean) => void, again: () => void): void {
  const keep = document.getElementById('keep')!;
  keep.addEventListener('click', () => {
    const on = keep.getAttribute('aria-pressed') !== 'true';
    keep.setAttribute('aria-pressed', String(on));
    keep.textContent = on ? 'Stop dropping' : 'Keep 30 things';
    keep30(on);
  });
  document.getElementById('again')!.addEventListener('click', again);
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
