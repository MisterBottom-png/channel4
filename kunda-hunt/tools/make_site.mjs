// Build the Worker and its versioned assets together. Existing old-map tiles remain in KV.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), pub = path.join(root, 'public'), out = path.join(root, 'dist');
const TYPE = {html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml', woff2: 'font/woff2', webmanifest: 'application/manifest+json'};
fs.rmSync(out, {recursive: true, force: true});
fs.mkdirSync(path.join(out, 'assets'), {recursive: true});
const files = fs.readdirSync(pub, {recursive: true}).map(f => f.split(path.sep).join('/')).filter(f => fs.statSync(path.join(pub, f)).isFile() && f !== '_headers').sort();
const isTile = f => /^old\/[abc]\/\d+_\d+\.webp$/.test(f), page = files.filter(f => !isTile(f)), tiles = files.filter(isTile);
const table = {};
for (const file of page) {
  const b = fs.readFileSync(path.join(pub, file)), type = TYPE[file.split('.').pop()];
  if (!type) throw new Error('no type for ' + file);
  const digest = crypto.createHash('sha256').update(b).digest('hex');
  // Internal names have no HTML extension, so asset routing never normalises the public URLs.
  const key = digest.slice(0, 32) + '.bin';
  fs.writeFileSync(path.join(out, 'assets', key), b);
  table['/' + (file === 'index.html' ? '' : file)] = ['/' + key, type, digest.slice(0, 20)];
}
fs.writeFileSync(path.join(out, 'files.js'), 'export default ' + JSON.stringify(table, null, 2) + ';\n');
fs.copyFileSync(path.join(root, 'worker.js'), path.join(out, 'worker.js'));
fs.writeFileSync(path.join(out, 'tiles.json'), JSON.stringify(tiles.map(f => ({key: f, value: fs.readFileSync(path.join(pub, f)).toString('base64'), base64: true}))));
console.log(page.length, 'versioned page files,', tiles.length, 'tiles for KV');
