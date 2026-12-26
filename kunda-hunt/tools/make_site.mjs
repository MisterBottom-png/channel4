// Get the site ready for Cloudflare. Usage: node tools/make_site.mjs
// The page itself goes inside the Worker, so a new version goes live in one piece. The pre-war map tiles go to KV storage.
// (Plain static assets would be simpler, but their upload needs its own Authorization header, which a cloud session with a saved network secret overwrites.)
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), pub = path.join(root, 'public'), out = path.join(root, 'dist');
const TYPE = {html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml', woff2: 'font/woff2', webmanifest: 'application/manifest+json'};
fs.rmSync(out, {recursive: true, force: true}); fs.mkdirSync(out);
const files = fs.readdirSync(pub, {recursive: true}).map(f => f.split(path.sep).join('/')).filter(f => fs.statSync(path.join(pub, f)).isFile() && f !== '_headers').sort();
const isTile = f => /^old\/[abc]\/\d+_\d+\.webp$/.test(f), page = files.filter(f => !isTile(f)), tiles = files.filter(isTile);
let imports = '', table = '';
page.forEach((f, i) => { const b = fs.readFileSync(path.join(pub, f)), type = TYPE[f.split('.').pop()]; if (!type) throw new Error('no type for ' + f); fs.writeFileSync(path.join(out, `f${i}.bin`), b); imports += `import f${i} from './f${i}.bin';\n`; table += `  ${JSON.stringify('/' + (f === 'index.html' ? '' : f))}: [f${i}, ${JSON.stringify(type)}, ${JSON.stringify(crypto.createHash('sha256').update(b).digest('hex').slice(0, 20))}],\n`; });
fs.writeFileSync(path.join(out, 'files.js'), `${imports}export default {\n${table}};\n`);
fs.copyFileSync(path.join(root, 'worker.js'), path.join(out, 'worker.js'));
fs.writeFileSync(path.join(out, 'tiles.json'), JSON.stringify(tiles.map(f => ({key: f, value: fs.readFileSync(path.join(pub, f)).toString('base64'), base64: true}))));
console.log(page.length, 'page files in the Worker,', tiles.length, 'tiles for KV');
