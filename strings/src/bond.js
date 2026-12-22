// What is left between this visitor and the figure from one time to the next:
// `trust`, from -1 (you broke it, more than once) to 1 (you let it go, always).
// It is kept in the visitor's own browser and goes nowhere else.
import { BOND } from './settings.js';
import { clamp } from './math.js';

export function makeBond(saved = null, keep = () => {}) {
  const ok = Number.isFinite(saved?.trust);
  let trust = ok ? clamp(saved.trust, -1, 1) : 0, times = ok ? Math.max(0, Math.floor(saved.times) || 0) : 0;
  return {
    get trust() { return trust; },
    get times() { return times; },
    // It is hurt at once, and forgives more slowly.
    after(ending) {
      trust = ending === 'broken' ? Math.max(-1, Math.min(trust, 0) - BOND.hurt) : Math.min(1, trust + BOND.heal);
      times++;
      keep({ trust, times });
    },
    forget() { trust = times = 0; keep(null); },
  };
}

const NAME = 'strings-bond';
export function storedBond(store = () => globalThis.localStorage) {
  let saved = null;
  try { saved = JSON.parse(store().getItem(NAME)); } catch { /* not allowed or not readable: start fresh */ }
  return makeBond(saved, (now) => { try { if (now) store().setItem(NAME, JSON.stringify(now)); else store().removeItem(NAME); } catch { /* it lasts until the page closes */ } });
}
