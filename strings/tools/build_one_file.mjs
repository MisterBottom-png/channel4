// Puts the whole piece into one page, dist/Strings.html, that opens with a
// double click: no server and no internet. Run it with `npm run build`.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { posix } from 'node:path';

const root = new URL('../', import.meta.url), read = (path) => readFileSync(new URL(path, root));
const page = read('index.html').toString();
const MAP = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(page)[1]).imports;

// Follow the imports from the first file. Inside one page files have no folders,
// so each import gets a plain name that the page's import map knows.
const code = new Map();
function place(name, from) {
  if (name.startsWith('.')) return posix.join(posix.dirname(from), name);
  const key = Object.keys(MAP).find((k) => (k.endsWith('/') ? name.startsWith(k) : name === k));
  if (!key) throw new Error(`${from} imports ${name}: where is that?`);
  return posix.normalize(MAP[key] + name.slice(key.length));
}
function add(path) {
  if (code.has(path)) return;
  code.set(path, '');
  const next = [];
  code.set(path, read(path).toString().replace(/^((?:import|export)\b[^;'"]*?\bfrom\s*|\}\s*from\s*|import\s*)(['"])([^'"\n]+)\2/gm, (_, start, quote, name) => {
    const to = place(name, path);
    next.push(to);
    return `${start}${quote}strings/${to}${quote}`;
  }));
  next.forEach(add);
}
add('src/main.js');

const files = [...[...code].map(([path, text]) => [path, Buffer.from(text), 'text/javascript']),
  ['src/tracker.js', read('src/tracker.js'), 'text/javascript'],
  ...['hand', 'figure', 'rig'].map((n) => [`models/${n}.json`, read(`models/${n}.json`), 'application/json']),
  ...['vision_bundle.mjs', 'vision_wasm_module_internal.js'].map((n) => [`vendor/${n}`, read(`vendor/${n}`), 'text/javascript']),
  ['vendor/vision_wasm_module_internal.wasm', read('vendor/vision_wasm_module_internal.wasm'), 'application/wasm'],
  ['vendor/hand_landmarker.task', read('vendor/hand_landmarker.task'), 'application/octet-stream']];

// Runs in the page: unpacks the files, gives each an address, and starts.
async function unpack() {
  const inside = window.STRINGS_INSIDE = {};
  try {
    await Promise.all([...document.querySelectorAll('script[data-path]')].map(async (tag) => {
      const text = atob(tag.textContent), bytes = new Uint8Array(text.length);
      for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
      const plain = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      inside[tag.dataset.path] = URL.createObjectURL(new Blob([plain], { type: tag.dataset.type }));
      tag.remove();
    }));
    const map = document.createElement('script');
    map.type = 'importmap';
    map.textContent = JSON.stringify({ imports: Object.fromEntries(Object.entries(inside).map(([path, at]) => [`strings/${path}`, at])) });
    document.head.append(map);
    await import('strings/src/main.js');
  } catch (e) {
    console.error(e);
    const note = document.getElementById('note');
    note.className = '';
    document.getElementById('wait').hidden = true;
    note.textContent = 'This did not start. Open the file in a new version of Chrome or Edge.';
  }
}

const packed = files.map(([path, bytes, type]) => `<script type="text/plain" data-path="${path}" data-type="${type}">${gzipSync(bytes, { level: 9 }).toString('base64')}</script>`);
const licences = ['vendor/three/LICENSE.txt', 'vendor/LICENSE.txt'].map((p) => read(p).toString().replaceAll('--', '- -')).join('\n\n');
const whole = page.replace(/<script type="importmap">[\s\S]*?<\/script>\n/, '')
  .replace(/<script type="module"[^>]*><\/script>/, () => `${packed.join('\n')}\n<script>(${unpack})();</script>\n<!--\nInside: three.js (MIT) and MediaPipe hand tracking by Google (Apache 2.0).\n\n${licences}\n-->`);
if (!whole.includes('(async function unpack')) throw new Error('index.html changed: the start was not found');
mkdirSync(new URL('dist/', root), { recursive: true });
writeFileSync(new URL('dist/Strings.html', root), whole);
console.log(`dist/Strings.html: ${files.length} files inside, ${(whole.length / 1e6).toFixed(1)} MB`);
