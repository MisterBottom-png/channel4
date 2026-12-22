import { kinds, thing, type Kind } from '../data/things.ts';
import { greyFor } from '../looks/shapes.ts';

/** A small side view made from the same balls the physics uses. */
function picture(kind: Kind): string {
  const { balls, block, weight } = thing(kind);
  const grey = Math.round(greyFor(weight) * 225);
  let left = Infinity, right = -Infinity, top = 0;
  for (const [, y, z, r] of balls) {
    left = Math.min(left, z - r); right = Math.max(right, z + r); top = Math.max(top, y + r);
  }
  const shapes = balls.slice(block?.covers ?? 0)
    .map(([, y, z, r]) => `<circle cx="${z}" cy="${-y}" r="${r}"/>`);
  if (block) {
    const [, h, d] = block.half;
    shapes.push(`<rect x="${-d}" y="${-block.y - h}" width="${d * 2}" height="${h * 2}" rx="${block.round}"/>`);
  }
  // Small things are drawn small, but not so small that you cannot see them.
  const size = Math.max(right - left, top);
  const room = size * (1 + 0.9 / size);
  const middle = (left + right) / 2;
  return `<svg viewBox="${middle - room / 2} ${-room} ${room} ${room}" aria-hidden="true"
    fill="rgb(${grey} ${grey} ${grey})">${shapes.join('')}</svg>`;
}

export function makeShelf(shelf: HTMLElement, take: (kind: Kind, e: PointerEvent) => void): void {
  for (const kind of kinds) {
    const { label, weight } = thing(kind);
    const item = document.createElement('div');
    item.className = 'item';
    item.innerHTML = `${picture(kind)}<b>${label}</b><span>${weight}</span>`;
    item.title = `${label}, weight ${weight}`;
    item.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      item.releasePointerCapture?.(e.pointerId);
      take(kind, e);
    });
    shelf.append(item);
  }
}
