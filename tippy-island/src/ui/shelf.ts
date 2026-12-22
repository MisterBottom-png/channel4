import { powerSpec, startPowers, type Power } from '../data/powers.ts';
import type { Prize } from '../data/stickers.ts';
import { startKinds, thing, type Kind } from '../data/things.ts';
import { moonIcon, powerIcon } from './icons.ts';

export type Take = (what: { kind: Kind } | { power: Power }, e: PointerEvent) => void;

export interface Shelf {
  /** A new item. `fall`: it drops from the sky and lands with a jump. */
  add(prize: Prize, fall: boolean): void;
  /** Where an item is on the page, for the ghost hand. */
  spot(power: Power): { x: number; y: number };
}

export const prizeName = (p: Prize): string => ('kind' in p ? thing(p.kind).label : 'power' in p ? powerSpec(p.power).label : 'Moon');
export const prizeDrawing = (p: Prize, picture: (kind: Kind) => string): string =>
  'kind' in p ? `<img src="${picture(p.kind)}" alt="" draggable="false">` : 'power' in p ? powerIcon(p.power) : moonIcon;

/** Two short rows: things on top, powers below. */
export function makeShelf(shelf: HTMLElement, picture: (kind: Kind) => string, take: Take, moon: (on: boolean) => void): Shelf {
  const row = (): HTMLElement => {
    const r = document.createElement('div');
    r.className = 'row';
    shelf.append(r);
    return r;
  };
  const top = row(), below = row();
  const items = new Map<string, HTMLElement>();

  function add(prize: Prize, fall: boolean): void {
    const name = prizeName(prize);
    if (items.has(name)) return;
    const item: HTMLElement = document.createElement('moon' in prize ? 'button' : 'div');
    item.className = 'item';
    item.innerHTML = `${prizeDrawing(prize, picture)}<b>${name}</b>`;
    if ('moon' in prize) {
      item.setAttribute('type', 'button');
      item.setAttribute('aria-pressed', 'false');
      item.addEventListener('click', () => {
        const on = item.getAttribute('aria-pressed') !== 'true';
        item.setAttribute('aria-pressed', String(on));
        moon(on);
      });
    } else {
      item.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        item.releasePointerCapture?.(e.pointerId);
        item.classList.remove('new');
        take(prize, e);
      });
    }
    items.set(name, item);
    const to = 'kind' in prize ? top : below;
    to.append(item);
    // The page needs to know how full the rows are, to keep every item wide enough for a finger.
    shelf.style.setProperty('--things', String(top.childElementCount + below.childElementCount));
    shelf.style.setProperty('--shares', `${top.childElementCount}fr ${below.childElementCount}fr`);
    below.classList.toggle('many', below.childElementCount > 8);
    if (!fall) return;
    item.classList.add('new');
    const high = -item.getBoundingClientRect().top - 90;
    item.animate([
      { transform: `translateY(${high}px) rotate(-25deg)`, easing: 'cubic-bezier(.55,0,1,.6)' },
      { transform: 'none', offset: 0.6, easing: 'cubic-bezier(0,.5,.5,1)' },
      { transform: 'translateY(-34px) rotate(6deg)', offset: 0.74, easing: 'cubic-bezier(.5,0,1,.5)' },
      { transform: 'none', offset: 0.88, easing: 'cubic-bezier(0,.5,.5,1)' },
      { transform: 'translateY(-9px)', offset: 0.94, easing: 'cubic-bezier(.5,0,1,.5)' },
      { transform: 'none' },
    ], { duration: 1300 });
  }
  for (const kind of startKinds) add({ kind }, false);
  for (const power of startPowers) add({ power }, false);
  return {
    add,
    spot(power) {
      const box = items.get(powerSpec(power).label)!.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height * 0.4 };
    },
  };
}
