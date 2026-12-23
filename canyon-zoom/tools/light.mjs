// Makes data/light.json: light versions of the scanned rocks and bushes (data/real.json) and of the islands (data/night.json), for the mirror in the water and for far away.
// They use the points of the full shapes, so only the triangles are kept here. Run it again if those two files change:
//   npm install meshoptimizer@0.22 && node tools/light.mjs
import fs from 'node:fs';
import { MeshoptDecoder as D, MeshoptEncoder as E, MeshoptSimplifier as S } from 'meshoptimizer';
await Promise.all([D.ready, E.ready, S.ready]); S.useExperimentalFeatures = true;
const DATA = new URL('../data/', import.meta.url), out = [], at = { real: [], isles: [] }; let off = 0;
const load = n => { const { b64, ...rest } = JSON.parse(fs.readFileSync(new URL(n, DATA), 'utf8')); return [rest, new Uint8Array(Buffer.from(b64, 'base64'))]; };
const put = (k, ix) => { const e = E.encodeGltfBuffer(new Uint8Array(ix.buffer, ix.byteOffset, ix.byteLength), ix.length, 4, 'TRIANGLES'); out.push(e); at[k].push([off, e.length, ix.length]); off += e.length; };
// c: a shape, 16 bytes a point: x, y, z, u as 16 bits, three of the direction as 8 bits. share: how many triangles to keep, uv: how much the skin counts
function light(b, c, base, Int, skin, share, error, uv) {
  const v = new Uint8Array(c.nv * 16), i = new Uint8Array(c.ni * 4); D.decodeGltfBuffer(v, c.nv, 16, b.subarray(base + c.v[0], base + c.v[0] + c.v[1]), 'ATTRIBUTES'); D.decodeGltfBuffer(i, c.ni, 4, b.subarray(base + c.i[0], base + c.i[0] + c.i[1]), 'TRIANGLES');
  const p = new Int(v.buffer), n = new Int8Array(v.buffer), P = new Float32Array(c.nv * 3), A = new Float32Array(c.nv * 5);
  for (let q = 0; q < c.nv; q++) { for (let k = 0; k < 3; k++) { P[q * 3 + k] = p[q * 8 + k] * c.st; A[q * 5 + k] = n[q * 16 + 8 + k] / 127; } if (skin) { A[q * 5 + 3] = p[q * 8 + 6] / 65535; A[q * 5 + 4] = p[q * 8 + 7] / 65535; } }
  const [ix, off] = S.simplifyWithAttributes(new Uint32Array(i.buffer), P, 3, A, 5, [.3, .3, .3, uv, uv], null, Math.floor(c.ni / 3 * share) * 3, error, []); console.log(c.n || 'island', c.ni / 3, '->', ix.length / 3, 'triangles, off by', (off * 100).toFixed(1) + '%'); return ix;
}
{ const [, b] = load('real.json'), n = new DataView(b.buffer, b.byteOffset).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n)));
  for (const q of list) if (q.ni < 600) at.real.push(null); else put('real', q.kind === 'leaf' ? light(b, q, 4 + n, Uint16Array, true, .28, .5, .2) : light(b, q, 4 + n, Uint16Array, true, .22, .3, 1)); }      // the small stones have few enough
{ const [j, b] = load('night.json'); for (const c of j.parts) put('isles', light(b, c, 0, Int16Array, false, .25, .3, 0)); }
fs.writeFileSync(new URL('light.json', DATA), JSON.stringify({ b64: Buffer.concat(out).toString('base64'), ...at }));
