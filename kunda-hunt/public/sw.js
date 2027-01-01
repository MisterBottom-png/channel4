// Keeps the archive, photographs and maps on the phone. Raise V when any file but the map pictures changes.
const V = 'page-8', TILES = 'tiles-1';
const CORE = [
  './', 'css/app.css', 'js/app.js',
  'js/plates.js', 'js/woodland.js', 'js/map.js',
  'js/routes.js', 'js/geo.js', 'js/places.js',
  'js/stories.js', 'js/text.js', 'js/tokens.js',
  'js/land.js', 'now.json', 'roads.json',
  'land.json', 'old/tiles.json', 'font/head-latin.woff2',
  'font/head-latin-ext.woff2', 'font/head-cyrillic.woff2', 'font/body-latin.woff2',
  'font/body-latin-ext.woff2', 'font/body-cyrillic.woff2', 'manifest.webmanifest',
  'img/icon.svg', 'img/icon-180.png', 'img/icon-192.png',
  'img/woods-north-2014.webp', 'img/woods-north-2019.webp', 'img/woods-north-2021.webp',
  'img/woods-north-2025.webp', 'img/woods-south-2014.webp', 'img/woods-south-2019.webp',
  'img/woods-south-2021.webp', 'img/woods-south-2025.webp', 'img/scan-malla.webp',
  'img/scan-toolse.webp', 'css/archive.css', 'js/archive.js',
  'js/chronicle.js', 'js/edition.js', 'js/exhibits.js',
  'js/museum.js', 'js/sheets.js', 'js/war-sources.js',
  'js/war-stops.js', 'img/archive/beacon.webp', 'img/archive/comparison.webp',
  'img/archive/cooperage.webp', 'img/archive/dam.webp', 'img/archive/diary.webp',
  'img/archive/directions.webp', 'img/archive/flight.webp', 'img/archive/harbour.webp',
  'img/archive/hollows.webp', 'img/archive/house.webp', 'img/archive/manor.webp',
  'img/archive/orders.webp', 'img/archive/patch.webp', 'img/archive/profiles.webp',
  'img/archive/rail.webp', 'img/archive/railway.webp', 'img/archive/school.webp',
  'img/archive/sight.webp', 'img/archive/town.webp', 'img/archive/union.webp',
  'img/archive/wire.webp', 'img/archive/works.webp', 'img/sheet-karepa.webp',
  'img/sheet-kunda.webp', 'img/sheet-ostland.webp', 'img/sheet-wesenberg.webp',
  'img/icon-512.png'
];
const isTile = u => /\/old\/[abc]\/\d+_\d+\.webp$/.test(u);
addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(CORE.map(u => new Request(u, {cache: 'reload'})))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== V && n !== TILES).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const hit = await caches.match(q.mode === 'navigate' ? './' : q, {ignoreSearch: true}); if (hit) return hit;
    const r = await fetch(q); if (r.ok && isTile(u.pathname)) { const c = await caches.open(TILES); c.put(q, r.clone()); } return r;
  })());
});
let busy = false;
addEventListener('message', e => { if (e.data === 'save') e.waitUntil(save()); });
async function save() {
  if (busy) return; busy = true; const say = async m => { for (const c of await clients.matchAll({includeUncontrolled: true})) c.postMessage(m); };
  try {
    const c = await caches.open(TILES), meta = await (await caches.match('old/tiles.json')).json(), all = []; for (const z of ['a', 'c', 'b']) for (const t of meta[z].have) all.push(`old/${z}/${t}.webp`);
    const have = new Set((await c.keys()).map(r => r.url)), miss = all.filter(u => !have.has(new URL(u, location).href)); let done = all.length - miss.length, fail = 0; await say({done, all: all.length});
    await Promise.all([0, 1, 2, 3].map(async () => { while (miss.length && fail < 6) { const u = miss.shift(); try { const r = await fetch(u); if (!r.ok) throw 0; await c.put(u, r); if (++done % 8 === 0) say({done, all: all.length}); } catch { fail++; } } }));
    await say({done, all: all.length, fail});
  } finally { busy = false; }
}
