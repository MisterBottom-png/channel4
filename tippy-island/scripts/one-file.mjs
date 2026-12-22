// Puts the built page into one file, dist/tippy-island.html, that can be
// opened or sent anywhere without a web host.
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const read = (path) => readFileSync(new URL(`../dist/${path}`, import.meta.url), 'utf8');
let page = read('index.html');
let script = '';
page = page.replace(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>\s*/g, (_, path) => {
  script += read(path).replaceAll('</script', '<\\/script');
  return '';
});
page = page.replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/g, (_, path) => `<style>${read(path)}</style>`);
page = page.replace('</body>', () => `<script type="module">${script}</script>\n</body>`);
if (!script || /(src|href)="\.\//.test(page)) throw new Error('Something is still a separate file.');
writeFileSync(new URL('../dist/tippy-island.html', import.meta.url), page);

const kb = Math.round(gzipSync(page).length / 1024);
console.log(`dist/tippy-island.html: ${kb} KB to download (limit 1024 KB)`);
if (kb > 1024) process.exit(1);
