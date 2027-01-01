// node tools/make_site.mjs && node --test tests/worker.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import worker from '../dist/worker.js';
import files from '../dist/files.js';
const base = 'https://treasure.vitautas.eu';
const file = path => fs.readFileSync(fileURLToPath(new URL('../' + path, import.meta.url)));
const env = {
  ASSETS: {fetch: async u => new Response(file('dist/assets' + new URL(u).pathname))},
  TILES: {get: async key => file('public/' + key)}
};
const get = (url, opts) => worker.fetch(new Request(base + url, opts), env);
test('all public page files survive the build and are revalidated at their public URL', async () => {
  for (const [url,[,mime,tag]] of Object.entries(files)) {
    const res = await get(url + '?lang=ru');
    assert.equal(res.status, 200);
    assert.deepEqual(Buffer.from(await res.arrayBuffer()), file(url === '/' ? 'public/index.html' : 'public' + url),url);
    assert.equal(res.headers.get('Content-Type'),mime);
    assert.equal(res.headers.get('ETag'), '"'+tag+'"');
    assert.equal((await get(url,{headers:{'If-None-Match':'W/"'+tag+'"'}})).status,304);
    assert.equal((await get(url,{method:'HEAD'})).body,null);
  }
});
test('all 104 tiles remain in KV and have a long cache lifetime', async () => {
  const tiles = JSON.parse(file('dist/tiles.json'));
  assert.equal(tiles.length,104);
  for (const {key, value} of tiles) {
    const res = await get('/'+key);
    assert.equal(res.status,200);
    assert.match(res.headers.get('Cache-Control'),/immutable/);
    assert.equal(Buffer.from(await res.arrayBuffer()).toString('base64'),value);
  }
});
test('redirects, service worker, permissions and asset errors', async () => {
  assert.equal((await get('/index.html')).headers.get('Location'),base+'/');
  assert.equal((await get('/unlisted')).status,404);
  assert.equal((await get(files['/'][0])).status,404);
  assert.equal((await get('/sw.js',{method:'POST'})).status,405);
  assert.match((await get('/')).headers.get('Permissions-Policy'),/geolocation=\(self\)/);
  assert.equal((await worker.fetch(new Request('https://old.workers.dev/test?lang=ru'),env)).headers.get('Location'),base+'/test?lang=ru');
  assert.match(await (await worker.fetch(new Request('https://old.workers.dev/sw.js'),env)).text(),/unregister/);
  const res = await worker.fetch(new Request(base), {ASSETS:{fetch:async()=>new Response(null,{status:404})}});
  assert.equal(res.status,503);
  assert.equal(res.headers.get('Cache-Control'),'no-store');
});
test('the offline cache carries every woodland and wartime layer, code and metadata file', () => {
  const sw = file('public/sw.js').toString();
  for (const url of Object.keys(files)) {
    if (/^\/(js|css)\/|^\/img\/(?:woods-|sheet-|archive\/)/.test(url)) assert.ok(sw.includes("'" + url.slice(1) + "'"),url);
  }
  for (const group of ['north','south']) for (const y of [2021,2019,2014,2025]) {
    assert.ok(files[`/img/woods-${group}-${y}.webp`]);
  }
});
