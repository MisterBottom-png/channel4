import { powerSpec, shelfPowers, type Power } from '../data/powers.ts';
import { kinds, thing, type Kind } from '../data/things.ts';
import { powerIcon } from './icons.ts';

export type Take = (what: { kind: Kind } | { power: Power }, e: PointerEvent) => void;

/** Two short rows: things on top, powers below. */
export function makeShelf(shelf: HTMLElement, picture: (kind: Kind) => string, take: Take): void {
  const row = (): HTMLElement => {
    const r = document.createElement('div');
    r.className = 'row';
    shelf.append(r);
    return r;
  };
  const add = (to: HTMLElement, label: string, drawing: string, what: Parameters<Take>[0]): void => {
    const item = document.createElement('div');
    item.className = 'item';
    item.innerHTML = `${drawing}<b>${label}</b>`;
    item.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      item.releasePointerCapture?.(e.pointerId);
      take(what, e);
    });
    to.append(item);
  };
  const top = row(), below = row();
  for (const kind of kinds) add(top, thing(kind).label, `<img src="${picture(kind)}" alt="" draggable="false">`, { kind });
  for (const power of shelfPowers) add(below, powerSpec(power).label, powerIcon(power), { power });
}
