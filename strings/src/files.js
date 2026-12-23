// Where the piece's own files are: next to the page, or, in the version that is
// one single file, inside it (see tools/build_one_file.mjs).
const inside = globalThis.STRINGS_INSIDE;

export const fileAt = (path) => inside?.[path] ?? new URL(`../${path}`, import.meta.url).href;

// The same for a worker. A page opened from disk may only start the simple kind
// of worker, and that one cannot open the page's addresses: it gets the files.
export const startWorker = (path) => new Worker(fileAt(path), { type: inside ? 'classic' : 'module' });
export const filesFor = async (paths) => Promise.all(paths.map(async (path) => (inside ? (await fetch(fileAt(path))).blob() : fileAt(path))));
