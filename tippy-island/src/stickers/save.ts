import { stickerIds, type StickerId } from '../data/stickers.ts';

// The sticker book, kept in this browser on this device. Nothing is sent anywhere.

export interface Page { at: number; photo: string } // when, and a JPEG as text ('' while it is being made)
export type Pages = Map<StickerId, Page>;

const known = new Set<string>(stickerIds);
const isPhoto = (s: unknown): s is string => typeof s === 'string' && s.length < 1_500_000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(s);

/** Trusts nothing: a file may come from anywhere. Gives null if this is no sticker. */
function readPage(id: string, page: unknown): [StickerId, Page] | null {
  if (!known.has(id) || typeof page !== 'object' || page === null) return null;
  const { at, photo } = page as Record<string, unknown>;
  return [id as StickerId, { at: typeof at === 'number' && Number.isFinite(at) ? at : 0, photo: isPhoto(photo) ? photo : '' }];
}

/** The whole book as one file. */
export const pack = (pages: Pages): string =>
  JSON.stringify({ game: 'tippy-island', version: 1, stickers: Object.fromEntries(pages) });

/** Gives null if this is not a book. */
export function unpack(text: string): Pages | null {
  let file: unknown;
  try { file = JSON.parse(text); } catch { return null; }
  if (typeof file !== 'object' || file === null) return null;
  const { game, stickers } = file as Record<string, unknown>;
  if (game !== 'tippy-island' || typeof stickers !== 'object' || stickers === null) return null;
  const pages: Pages = new Map();
  for (const [id, page] of Object.entries(stickers)) {
    const read = readPage(id, page);
    if (read) pages.set(...read);
  }
  return pages;
}

/** Puts a loaded book into yours. Nothing you have gets lost. Gives what is new. */
export function merge(mine: Pages, loaded: Pages): StickerId[] {
  const fresh: StickerId[] = [];
  for (const [id, page] of loaded) {
    const old = mine.get(id);
    if (old?.photo) continue;
    if (!old || page.photo) { mine.set(id, page); fresh.push(id); }
  }
  return fresh;
}

/** Where the book is kept. Some browsers and pages allow no saving: then it lasts until you close the page. */
export interface Store {
  read(): Promise<Pages>;
  write(id: StickerId, page: Page): void;
  /** False if this browser does not keep the book. */
  works(): boolean;
}

export function openStore(): Store {
  let works = true;
  const opened = new Promise<IDBDatabase | null>((done) => {
    try {
      const ask = indexedDB.open('tippy-island', 1);
      ask.onupgradeneeded = () => ask.result.createObjectStore('stickers');
      ask.onsuccess = () => done(ask.result);
      ask.onerror = ask.onblocked = () => done(null);
      setTimeout(() => done(null), 4000); // some browsers never answer
    } catch { done(null); }
  });
  void opened.then((db) => { works = db !== null; });
  return {
    works: () => works,
    async read() {
      const pages: Pages = new Map(), db = await opened;
      if (!db) return pages;
      return new Promise((done) => {
        try {
          const ask = db.transaction('stickers').objectStore('stickers').openCursor();
          ask.onsuccess = () => {
            const row = ask.result;
            if (!row) { done(pages); return; }
            const read = readPage(String(row.key), row.value);
            if (read) pages.set(...read);
            row.continue();
          };
          ask.onerror = () => { works = false; done(pages); };
        } catch { works = false; done(pages); }
      });
    },
    write(id, page) {
      void opened.then((db) => {
        try {
          const job = db?.transaction('stickers', 'readwrite');
          if (!job) return;
          job.objectStore('stickers').put(page, id);
          job.onerror = job.onabort = () => { works = false; }; // full, most likely
        } catch { works = false; }
      });
    },
  };
}

/** Pages on claude.ai may only hand out files through this. Everywhere else it does not exist. */
interface Host { use(name: 'downloads'): Promise<{ save(file: { filename: string; data: Blob }): Promise<unknown> } | null> }
const host = (globalThis as { claude?: Host }).claude;
const hostSaves = host?.use('downloads').catch(() => null);

/** Gives a file to the person: 'done', 'no' if they changed their mind, or 'cannot' if this page may not. */
export async function handOver(name: string, file: Blob): Promise<'done' | 'no' | 'cannot'> {
  if (hostSaves) {
    const saves = await Promise.race([hostSaves, new Promise<null>((done) => setTimeout(done, 5000, null))]);
    if (!saves) return 'cannot';
    try { await saves.save({ filename: name, data: file }); return 'done'; } catch (e) {
      return ['declined', 'rate_limited'].includes((e as { code?: string })?.code ?? '') ? 'no' : 'cannot';
    }
  }
  // A phone opens its own sheet, where you can keep the file or send it on.
  const share = { files: [new File([file], name, { type: file.type })] };
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.(share)) {
    try { await navigator.share(share); return 'done'; } catch (e) {
      if ((e as Error).name === 'AbortError') return 'no';
    }
  }
  const link = document.createElement('a'), url = URL.createObjectURL(file);
  link.href = url; link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'done';
}

export function photoFile(photo: string): Blob {
  const bytes = atob(photo.slice(photo.indexOf(',') + 1));
  return new Blob([Uint8Array.from(bytes, (c) => c.charCodeAt(0))], { type: 'image/jpeg' });
}
