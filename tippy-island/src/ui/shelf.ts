import { powerSpec, shelfPowers, type Power } from '../data/powers.ts';
import { kinds, thing, type Kind } from '../data/things.ts';
import { powerIcon } from './icons.ts';

/** A small side view made from the same balls the physics uses. */
function picture(kind: Kind): string {
  const { balls, block, colors } = thing(kind);
  let left = Infinity, right = -Infinity, top = 0;
  for (const [, y, z, r] of balls) {
    left = Math.min(left, z - r); right = Math.max(right, z + r); top = Math.max(top, y + r);
  }
  const shapes = balls.map(([, y, z, r], i) => (i < (block?.covers ?? 0) ? ''
    : `<circle cx="${z}" cy="${-y}" r="${r}" fill="${colors[i]}"/>`));
  if (block) {
    const [, h, d] = block.half;
    shapes.push(`<rect x="${-d}" y="${-block.y - h}" width="${d * 2}" height="${h * 2}" rx="${block.round}" fill="${block.color}"/>`);
  }
  // Small things are drawn small, but not so small that you cannot see them.
  const room = Math.max(right - left, top) + 0.9;
  return `<svg viewBox="${(left + right) / 2 - room / 2} ${-room} ${room} ${room}" aria-hidden="true">${shapes.join('')}</svg>`;
}

export type Take = (what: { kind: Kind } | { power: Power }, e: PointerEvent) => void;

/** Two short rows: things on top, powers below. */
export function makeShelf(shelf: HTMLElement, take: Take): void {
  const add = (label: string, drawing: string, what: Parameters<Take>[0]): void => {
    const item = document.createElement('div');
    item.className = 'item';
    item.innerHTML = `${drawing}<b>${label}</b>`;
    item.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      item.releasePointerCapture?.(e.pointerId);
      take(what, e);
    });
    shelf.append(item);
  };
  for (const kind of kinds) add(thing(kind).label, picture(kind), { kind });
  for (const power of shelfPowers) add(powerSpec(power).label, powerIcon(power), { power });
}
