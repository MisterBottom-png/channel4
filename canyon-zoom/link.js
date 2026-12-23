// A link that holds a whole journey: the five holes you cut, what you set free on the way, and the lines you drew in the air.
// Everything is squeezed into letters and digits after the # of the address. Nothing is sent anywhere or kept on a server.
// The squeezing: every hole is a map of G x G yes-or-no dots. Each dot is guessed from its neighbours, and only how wrong the guess was is written down.
export const G = 96;                                     // dots across the picture
const AZ = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', STEP = .02, MANY = 160;      // STEP: how fine the drawn lines are kept, MANY: how many corners they may have

function writer() {
  let low = 0, range = 0xffffffff, cache = 0, size = 1; const out = [], P = {};
  const shift = () => { if (low < 0xff000000 || low > 0xffffffff) { const c = low > 0xffffffff ? 1 : 0; do { out.push(cache + c & 255); cache = 255; } while (--size); cache = Math.floor(low / 0x1000000) & 255; } size++; low = low % 0x1000000 * 256; };
  return { bit(c, b) { const p = P[c] ?? 2048, r = Math.floor(range / 4096) * p; if (b) { range = r; P[c] = p + (4096 - p >> 4); } else { low += r; range -= r; P[c] = p - (p >> 4); } while (range < 0x1000000) { range = range * 256; shift(); } }, end() { for (let i = 0; i < 5; i++) shift(); let n = out.length; while (n > 1 && !out[n - 1]) n--; return out.slice(1, n); } };
}
function reader(d) {
  let at = 0, code = 0, range = 0xffffffff; const P = {}, next = () => at < d.length ? d[at++] : (at++, 0); for (let i = 0; i < 4; i++) code = code * 256 + next();
  return { bit(c) { const p = P[c] ?? 2048, r = Math.floor(range / 4096) * p; let b; if (code < r) { b = 1; range = r; P[c] = p + (4096 - p >> 4); } else { b = 0; code -= r; range -= r; P[c] = p - (p >> 4); } while (range < 0x1000000) { range *= 256; code = code * 256 + next(); } return b; }, get over() { return at > d.length + 8; } };
}
// whole numbers, small ones short. io(c, b) writes b, or reads and gives it back
const count = (io, c, n) => { let k = 0; if (n !== undefined) while (n + 1 >> k + 1) k++; let i = 0; while (io(c + 'n' + i, n === undefined ? undefined : +(i < k)) && i < 20) i++; let v = 1; for (let j = i - 1; j >= 0; j--) v = v * 2 + io(c + 'b' + i + '_' + j, n === undefined ? undefined : n + 1 >> j & 1); return v - 1; };
const signed = (io, c, n) => { const v = count(io, c, n === undefined ? undefined : n < 0 ? -n * 2 - 1 : n * 2); return v & 1 ? -(v + 1) / 2 : v / 2; };
function mask(io, m) {                                    // m: G x G, filled in while reading
  const at = (x, y) => x < 0 || y < 0 || x >= G ? 0 : m[y * G + x];
  for (let y = 0; y < G; y++) { let empty = true; if (y) for (let x = 0; x < G; x++) if (m[(y - 1) * G + x]) { empty = false; break; }
    for (let x = 0; x < G; x++) { const c = 'm' + (empty && !at(x - 1, y) ? 'e' + (y > G / 2 ? 1 : 0) : at(x - 1, y) | at(x - 2, y) << 1 | at(x, y - 1) << 2 | at(x + 1, y - 1) << 3 | at(x - 1, y - 1) << 4 | at(x + 2, y - 1) << 5 | at(x, y - 2) << 6 | at(x + 1, y - 2) << 7 | at(x - 1, y - 2) << 8); m[y * G + x] = io(c, m[y * G + x]); } }
}
function thin(L, e) {                                     // leave out points that lie on a straight line
  if (L.length < 3) return L; const [a, b] = [L[0], L[L.length - 1]], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); let far = 0, k = 0;
  for (let i = 1; i < L.length - 1; i++) { const d = l > 1e-6 ? Math.abs((L[i][0] - a[0]) * dy - (L[i][1] - a[1]) * dx) / l : Math.hypot(L[i][0] - a[0], L[i][1] - a[1]); if (d > far) { far = d; k = i; } }
  return far > e ? thin(L.slice(0, k + 1), e).slice(0, -1).concat(thin(L.slice(k), e)) : [a, b];
}
const sum = d => d.reduce((a, b) => (a * 31 + b + 7) % 251, 1);

// j: { holes: five maps, free: five yes or no, lines: lists of points as they were on the screen }
export function pack(j) {
  let lines = [], e = .012; do { lines = j.lines.slice(0, 40).map(L => thin(L, e)); e *= 1.5; } while (lines.reduce((n, L) => n + L.length, 0) > MANY);
  const w = writer(), io = (c, b) => (w.bit(c, b), b); j.holes.forEach(m => mask(io, m)); j.free.forEach((f, i) => io('f' + i, f ? 1 : 0)); count(io, 'l', lines.length);
  for (const L of lines) { count(io, 'p', L.length); let x = 0, y = 0; for (const q of L) { const X = Math.round(q[0] / STEP), Y = Math.round(q[1] / STEP); signed(io, 'x', X - x); signed(io, 'y', Y - y); x = X; y = Y; } }
  const d = w.end(); d.unshift(sum(d)); let s = ''; for (let i = 0; i < d.length; i += 8) { const part = d.slice(i, i + 8); let v = 0n, t = ''; for (const b of part) v = v * 256n + BigInt(b); for (let k = CHARS[part.length]; k--; v /= 62n) t = AZ[Number(v % 62n)] + t; s += t; }
  return s;
}
const CHARS = [0, 2, 3, 5, 6, 7, 9, 10, 11];               // how many letters so many bytes need
export function unpack(s) {                               // null if the link is broken
  try {
    if (!/^[0-9A-Za-z]{8,6000}$/.test(s)) return null; const d = []; for (let i = 0; i < s.length; i += 11) { const t = s.slice(i, i + 11), n = CHARS.indexOf(t.length); if (n < 1) return null; let v = 0n; for (const c of t) v = v * 62n + BigInt(AZ.indexOf(c)); if (v >> BigInt(8 * n)) return null; const b = []; for (let k = n; k--; v >>= 8n) b.unshift(Number(v & 255n)); d.push(...b); }
    if (d.shift() !== sum(d)) return null; const r = reader(d), io = c => r.bit(c), holes = []; for (let i = 0; i < 5; i++) { const m = new Uint8Array(G * G); mask(io, m); if (r.over || m.reduce((a, b) => a + b, 0) < 40) return null; holes.push(m); }
    const free = holes.map((_, i) => !!io('f' + i)), lines = []; for (let n = count(io, 'l'); n-- > 0;) { const L = [], m = count(io, 'p'); if (m > MANY || lines.length > 40) return null; let x = 0, y = 0; for (let i = 0; i < m; i++) { x += signed(io, 'x'); y += signed(io, 'y'); L.push([x * STEP, y * STEP]); } lines.push(L); }
    return r.over ? null : { holes, free, lines };
  } catch { return null; }
}
