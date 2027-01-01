// Serves the walking map. ASSETS holds the page and LiDAR views. The pre-war tiles stay in KV.
import files from './files.js';
const SAFE = {'X-Content-Type-Options': 'nosniff', 'Permissions-Policy': 'geolocation=(self), accelerometer=(self), gyroscope=(self), magnetometer=(self), screen-wake-lock=(self)'};
const HOME = 'https://treasure.vitautas.eu';
/* The first address of this map. It sends people on, and clears the copy that phones saved there. */
const GONE = `addEventListener('install', () => skipWaiting()); addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) await caches.delete(k); await registration.unregister(); for (const c of await clients.matchAll({type: 'window'})) c.navigate(c.url); })()));`;
export default {
  async fetch(req, env) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Not allowed', {status: 405, headers: {Allow: 'GET, HEAD', ...SAFE}});
    const url = new URL(req.url); if (url.hostname.endsWith('.workers.dev')) return url.pathname === '/sw.js' ? new Response(GONE, {headers: {'Content-Type': 'text/javascript', 'Cache-Control': 'no-store', ...SAFE}}) : Response.redirect(HOME + url.pathname + url.search, 302);
    const path = url.pathname, f = Object.hasOwn(files, path) ? files[path] : null, body = b => req.method === 'HEAD' ? null : b;
    if (f) {
      const etag = `"${f[2]}"`, headers = {'Content-Type': f[1], 'Cache-Control': 'public, max-age=0, must-revalidate', ETag: etag, ...SAFE};
      if ((req.headers.get('If-None-Match') || '').split(',').some(t => t.trim().replace(/^W\//, '') === etag)) return new Response(null, {status: 304, headers});
      if (req.method === 'HEAD') return new Response(null, {headers});
      const file = await env.ASSETS.fetch(new URL(f[0], req.url).href);
      if (!file.ok) return new Response('Asset unavailable', {status: 503, headers: {...SAFE, 'Cache-Control': 'no-store'}});
      return new Response(file.body, {headers});
    }
    if (path === '/index.html') return Response.redirect(new URL('/', req.url), 301);
    if (/^\/old\/[abc]\/\d{1,2}_\d{1,2}\.webp$/.test(path)) {
      const t = await env.TILES.get(path.slice(1), {type: 'arrayBuffer', cacheTtl: 86400});
      if (t) return new Response(body(t), {headers: {'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable', ...SAFE}});
    }
    return new Response('Not found', {status: 404, headers: {'Content-Type': 'text/plain', ...SAFE}});
  }
};
