import type { Power } from '../data/powers.ts';
import { powerIcon } from './icons.ts';

const hand = '<svg class="hand" viewBox="0 0 48 56" aria-hidden="true" fill="#fff" stroke="#1f3340" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"><path d="M17 30V8a4.5 4.5 0 0 1 9 0v15l12 3c4 1 6 4 5 8l-3 13c-1 4-4 6-8 6H22c-3 0-5-1-7-3L5 37c-2-3 1-7 5-5z"/><path fill="none" d="M26 23v7M32 25v6M38 27v5"/></svg>';

export interface Guide { start(): void; stop(): void; update(now: number): void }

/** The whole tutorial: a ghost hand drags one power from the shelf onto a thing, once. */
export function makeGuide(power: Power, from: () => { x: number; y: number }, to: () => { x: number; y: number } | null): Guide {
  const box = document.getElementById('guide')!;
  box.innerHTML = powerIcon(power) + hand;
  let began = 0, on = false, done = false;
  const WAIT = 900, PRESS = 450, MOVE = 1700, REST = 700;
  const stop = (): void => { on = false; done = true; box.hidden = true; };
  return {
    stop,
    start() { if (!done && !on) { on = true; began = performance.now(); } },
    update(now) {
      if (!on) return;
      const t = now - began - WAIT, end = to();
      if (t < 0) return;
      if (t > PRESS + MOVE + REST || !end) { stop(); return; }
      const start = from(), k = Math.min(Math.max((t - PRESS) / MOVE, 0), 1), s = k * k * (3 - 2 * k);
      box.hidden = false;
      box.style.opacity = String(Math.min(1, t / 200, (PRESS + MOVE + REST - t) / 300));
      const x = start.x + (end.x - start.x) * s, y = start.y + (end.y - start.y) * s - Math.sin(s * Math.PI) * 30;
      box.style.transform = `translate(${x}px, ${y}px) scale(${t < PRESS || k === 1 ? 1.08 : 1})`;
    },
  };
}
