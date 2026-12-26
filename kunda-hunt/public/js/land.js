// Ground to keep out of: house yards, small house plots, work yards, and land that a fence closes in.
import {dist} from './geo.js';
const CELL = 200;

export class Land {
  constructor(d) {
    const dec = q => { const p = []; let x = 0, y = 0; for (let i = 0; i < q.length; i += 2) p.push([x += q[i], y += q[i + 1]]); return p; };
    this.areas = [...d.home, ...d.work].map(rs => rs.map(dec)); this.fences = d.fence.map(dec);
    this.inA = grid(this.areas.map(rs => rs[0])); this.inF = grid(this.fences);
  }
  /** Is this point on such ground? */
  at(p) { return [...(this.inA.get(key(p[0], p[1])) || [])].some(i => inside(p, this.areas[i][0]) && !this.areas[i].slice(1).some(h => inside(p, h))); }
  /** Does the straight line from a to b go into such ground, or over a fence? */
  cross(a, b) {
    const n = Math.max(1, Math.ceil(dist(a, b) / 2)); let hit = 0; const near = new Set();
    for (let k = 0; k <= n; k++) { const p = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]; if (this.at(p) && ++hit > 2) return true; for (const i of this.inF.get(key(p[0], p[1])) || []) near.add(i); }
    for (const i of near) { const f = this.fences[i]; for (let k = 1; k < f.length; k++) if (meet(a, b, f[k - 1], f[k])) return true; } return false;
  }
}
const key = (x, y) => Math.floor(x / CELL) + '_' + Math.floor(y / CELL);
function grid(lines) {
  const g = new Map(); lines.forEach((l, i) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, y] of l) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
    for (let x = Math.floor(a / CELL); x <= Math.floor(c / CELL); x++) for (let y = Math.floor(b / CELL); y <= Math.floor(d / CELL); y++) { const k = x + '_' + y; (g.get(k) || g.set(k, []).get(k)).push(i); } }); return g;
}
function inside(p, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; }
const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const meet = (a, b, c, d) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
