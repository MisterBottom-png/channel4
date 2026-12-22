import { STICKER_SHOWS } from '../data/numbers.ts';
import type { Power } from '../data/powers.ts';
import { prizes, sticker, stickerIds, type StickerId } from '../data/stickers.ts';
import { startKinds, type Kind } from '../data/things.ts';
import { handOver, merge, pack, photoFile, unpack, type Pages, type Store } from '../stickers/save.ts';
import { powerIcon } from './icons.ts';
import { prizeName } from './shelf.ts';

const byId = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

export interface Book {
  /** Shows a new sticker in the corner for 2 seconds. The game goes on. */
  show(id: StickerId, photo: string, again: boolean): void;
  /** Something in the book is new or different. */
  changed(): void;
  isOpen(): boolean;
}

interface Ask {
  pages: Pages;
  store: Store;
  picture: (kind: Kind) => string;
  /** Another photo, the next time it happens. */
  wanted: Set<StickerId>;
  loaded: (fresh: StickerId[]) => void;
}

export function makeBook({ pages, store, picture, wanted, loaded }: Ask): Book {
  const book = byId<HTMLDialogElement>('book'), list = byId('stickers'), count = byId('count'), next = byId('next'), note = byId('note');
  const open = byId('open'), badge = byId('badge'), one = byId<HTMLDialogElement>('one'), corner = byId('corner');
  const pictures = new Map<Kind, string>();
  const shapeOf = (shape: Kind | Power): string => {
    if (!isKind(shape)) return powerIcon(shape);
    if (!pictures.has(shape)) pictures.set(shape, picture(shape));
    return `<img src="${pictures.get(shape)}" alt="">`;
  };

  let stale = true;
  function draw(): void {
    stale = false;
    count.textContent = `${pages.size} of ${stickerIds.length}`;
    const prize = prizes.find((p) => p.at > pages.size);
    next.textContent = prize ? `${prize.at - pages.size} more for ${prizeName(prize.prize) === 'Moon' ? 'the moon' : `a prize: ${prizeName(prize.prize)}`}` : 'You have them all!';
    list.replaceChildren(...stickerIds.map((id) => {
      const s = sticker(id), page = pages.get(id), item = document.createElement(page ? 'button' : 'div');
      if (page) {
        item.className = 'sticker';
        item.append(photoOf(page.photo, s.name), text('b', s.name));
        item.addEventListener('click', () => openOne(id));
      } else {
        item.className = 'empty';
        const dark = document.createElement('div');
        dark.className = 'dark';
        dark.innerHTML = shapeOf(s.shape);
        item.append(dark, text('span', s.hint));
      }
      return item;
    }));
  }
  function text(tag: 'b' | 'span', words: string): HTMLElement {
    const e = document.createElement(tag);
    e.textContent = words;
    return e;
  }
  function photoOf(photo: string, name: string): HTMLElement {
    if (!photo) { const none = document.createElement('div'); none.className = 'nophoto'; return none; }
    const img = document.createElement('img');
    img.src = photo; img.alt = `Photo: ${name}`; img.draggable = false;
    return img;
  }
  const say = (words: string): void => { note.textContent = words; };

  function openOne(id: StickerId): void {
    const s = sticker(id), page = pages.get(id)!;
    byId('onePhoto').replaceChildren(photoOf(page.photo, s.name));
    byId('oneName').textContent = s.name;
    const again = byId<HTMLButtonElement>('again1'), keep = byId<HTMLButtonElement>('keep1'), words = byId('oneNote');
    words.textContent = wanted.has(id) ? 'The next time it happens, you get a new photo.' : '';
    again.hidden = wanted.has(id);
    again.onclick = () => { wanted.add(id); again.hidden = true; words.textContent = 'Now make it happen again. The new photo takes the place of this one.'; };
    keep.hidden = !page.photo;
    keep.onclick = async () => {
      const how = await handOver(`tippy-island-${id}.jpg`, photoFile(page.photo));
      words.textContent = how === 'cannot' ? 'This page may not save files here. Hold a finger on the photo, or take a screenshot.' : '';
    };
    one.showModal();
  }

  open.addEventListener('click', () => {
    if (stale) draw();
    badge.hidden = true;
    open.classList.remove('fresh');
    say(store.works() ? '' : 'This browser does not keep your book. Use “Save my book” before you close the page.');
    book.showModal();
  });
  for (const d of [book, one]) {
    d.querySelector('.close')!.addEventListener('click', () => d.close());
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); // next to it
  }

  byId('save').addEventListener('click', async () => {
    if (!pages.size) { say('Your book is still empty.'); return; }
    const how = await handOver('tippy-island-book.json', new Blob([pack(pages)], { type: 'application/json' }));
    say(how === 'done' ? 'Your book is one file now. “Load my book” brings it back.' : how === 'no' ? '' : 'This page may not save files here.');
  });
  const file = byId<HTMLInputElement>('file');
  byId('load').addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const chosen = file.files?.[0];
    file.value = '';
    if (!chosen) return;
    const read = chosen.size < 60_000_000 ? unpack(await chosen.text().catch(() => '')) : null;
    if (!read) { say('This file is not a sticker book.'); return; }
    const fresh = merge(pages, read);
    for (const id of fresh) store.write(id, pages.get(id)!);
    draw();
    say(fresh.length ? `Loaded ${fresh.length} ${fresh.length === 1 ? 'sticker' : 'stickers'}.` : 'You already had all of these.');
    loaded(fresh);
  });

  const waiting: { id: StickerId; photo: string; again: boolean }[] = [];
  let showing = false;
  function showNext(): void {
    const s = waiting.shift();
    showing = s !== undefined;
    corner.hidden = !s;
    if (!s) return;
    corner.replaceChildren(photoOf(s.photo, sticker(s.id).name), text('b', sticker(s.id).name), text('span', s.again ? 'New photo' : `${pages.size} of ${stickerIds.length}`));
    corner.getAnimations().forEach((a) => a.cancel());
    corner.animate([
      { transform: 'translate(30px, -20px) scale(.3) rotate(18deg)', opacity: 0 }, { transform: 'scale(1.08) rotate(-5deg)', opacity: 1, offset: 0.09 },
      { transform: 'rotate(-3deg)', offset: 0.14 }, { transform: 'rotate(-3deg)', opacity: 1, offset: 0.93 }, { transform: 'translate(20px, -40px) scale(.4)', opacity: 0 },
    ], { duration: STICKER_SHOWS * 1000 + 350, easing: 'ease-out' });
    setTimeout(showNext, STICKER_SHOWS * 1000 + 350);
  }

  return {
    show(id, photo, again) {
      waiting.push({ id, photo, again });
      badge.textContent = String(pages.size);
      badge.hidden = false;
      open.classList.add('fresh');
      if (!showing) showNext();
    },
    changed() { stale = true; if (book.open) draw(); },
    isOpen: () => book.open,
  };
}

const isKind = (shape: string): shape is Kind =>
  (startKinds as string[]).includes(shape) || prizes.some(({ prize }) => 'kind' in prize && prize.kind === shape);
