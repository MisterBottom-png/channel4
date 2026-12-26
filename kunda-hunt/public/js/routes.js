// The walking network and the way finder. It all runs on the phone, so it works without signal.
import {dist, bearing, turn} from './geo.js';

/* kind: 0 main highway, 1 main road, 2 side road, 3 street, 4 other road or track, 5 path, 6 foot and bike path */
const COST = [9, 4, 1.35, 1.05, 1, 1, .9], CHEAPEST = .9, FORK = 6;   // FORK: metres added for each junction, so that walks have fewer turns
const CELL = 250;

export class Routes {
  /** land: the ground to keep out of. Paths through it carry a mark (10 added to the surface number). */
  constructor(data, land = null) {
    this.land = land;
    const nodes = []; let x = 0, y = 0;
    for (let i = 0; i < data.nodes.length; i += 2) { x += data.nodes[i]; y += data.nodes[i + 1]; nodes.push([x / 2, y / 2]); }
    this.nodes = nodes; this.at = nodes.map(() => []); this.cells = new Map();
    this.edges = data.edges.map((q, i) => {
      const a = q[0], b = q[0] + q[1], pts = [nodes[a]]; let u = Math.round(nodes[a][0] * 2), v = Math.round(nodes[a][1] * 2);
      for (let k = 7; k < q.length; k += 2) { u += q[k]; v += q[k + 1]; pts.push([u / 2, v / 2]); }
      pts.push(nodes[b]);
      const e = {i, a, b, kind: q[2], surf: q[3] % 10, shut: q[3] >= 10, name: data.names[q[4]], ref: q[5], len: Math.max(.5, q[6] / 2), pts};
      this.at[a].push(e); if (a !== b) this.at[b].push(e);
      for (let k = 1; k < pts.length; k++) this.#cover(pts[k - 1], pts[k], i);
      return e;
    });
  }
  #cover(p, q, i) {
    for (let cx = Math.floor(Math.min(p[0], q[0]) / CELL); cx <= Math.floor(Math.max(p[0], q[0]) / CELL); cx++)
      for (let cy = Math.floor(Math.min(p[1], q[1]) / CELL); cy <= Math.floor(Math.max(p[1], q[1]) / CELL); cy++) {
        const k = cx + '_' + cy; let s = this.cells.get(k); if (!s) this.cells.set(k, s = new Set()); s.add(i);
      }
  }
  /** Closest point of the network. Big roads count as farther away, so a walk does not start on one by accident.
   *  The same goes for a path in a yard, or one on the far side of a yard or fence. With open, closed paths do not count at all. */
  nearest(p, open = false) {
    const cx = Math.floor(p[0] / CELL), cy = Math.floor(p[1] / CELL); let best = null;
    for (let r = 0; r < 24; r++) {
      if (best && best.score < (r - 1) * CELL) break;
      for (let i = cx - r; i <= cx + r; i++) for (let j = cy - r; j <= cy + r; j++) {
        if (Math.max(Math.abs(i - cx), Math.abs(j - cy)) !== r) continue;
        for (const id of this.cells.get(i + '_' + j) || []) {
          const e = this.edges[id]; if (open && e.shut) continue; const s = onLine(e.pts, p); let score = s.d + (e.kind < 2 ? 60 : 0) + (e.shut ? 40 : 0);
          if (best && score >= best.score) continue; if (this.land?.cross(p, s.p)) score += 120;
          if (!best || score < best.score) best = {e, score, d: s.d, p: s.p, along: s.along, k: s.k};
        }
      }
    }
    return best;
  }
  /** Best walk between two points of the map. Returns the line, its pieces and the steps.
   *  With near, the walk ends where it first passes that close to the goal, instead of looping round to a path a few metres closer. */
  find(from, to, near = 0) {
    const S = this.nearest(from), T = this.nearest(to, true); if (!S || !T) return null;
    const cost = e => COST[e.kind] * (e.shut ? 1000 : 1),   // closed paths only if there is no other way out, as from your own yard
       scale = e => e.len / lineLen(e.pts);
    const g = new Map(), via = new Map(), heap = new Heap(), goal = T.p;
    const h = n => dist(this.nodes[n], goal) * CHEAPEST;
    const put = (n, c, e, prev) => { if (c < (g.get(n) ?? Infinity)) { g.set(n, c); via.set(n, [e, prev]); heap.push(c + h(n), n); } };
    const sl = S.along * scale(S.e), tl = T.along * scale(T.e);
    put(S.e.a, sl * cost(S.e), S.e, -1); put(S.e.b, (S.e.len - sl) * cost(S.e), S.e, -1);
    let end = Infinity, last = -2;
    if (S.e === T.e) { end = Math.abs(sl - tl) * cost(S.e); last = -1; }
    const done = new Set();
    while (heap.size) {
      const [f, n] = heap.pop(); if (f >= end) break; if (done.has(n)) continue; done.add(n); const c = g.get(n);
      if (n === T.e.a && c + tl * cost(T.e) < end) { end = c + tl * cost(T.e); last = n; }
      if (n === T.e.b && c + (T.e.len - tl) * cost(T.e) < end) { end = c + (T.e.len - tl) * cost(T.e); last = n; }
      for (const e of this.at[n]) { const m = e.a === n ? e.b : e.a; put(m, c + e.len * cost(e) + FORK, e, n); }
    }
    if (last === -2) return null;
    const legs = [];
    if (last === -1) legs.push({e: S.e, pts: cut(S.e.pts, S, T)});
    else {
      const chain = []; let n = last; while (n >= 0) { const [e, prev] = via.get(n); chain.push([e, prev, n]); n = prev; } chain.reverse();
      for (const [e, prev, n] of chain) legs.push({e, node: n, pts: prev < 0 ? cut(e.pts, S, n === e.a ? 0 : 1) : e.a === prev ? e.pts : [...e.pts].reverse()});
      legs.push({e: T.e, pts: cut(T.e.pts, T, last === T.e.a ? 0 : 1).reverse()});
    }
    const stop = near ? passes(legs.flatMap((l, i) => i ? l.pts.slice(1) : l.pts), to, near) : Infinity; let gone = 0;
    const pts = [], pieces = [];
    for (const l of legs) { const whole = lineLen(l.pts); if (gone >= stop) break; if (gone + whole > stop) l.pts = upTo(l.pts, stop - gone); gone += whole; const len = lineLen(l.pts); if (len < .1) continue; if (!pts.length) pts.push(l.pts[0]); pieces.push({e: l.e, node: l.node, pts: l.pts, len, from: pts.length - 1}); for (const p of l.pts.slice(1)) pts.push(p); }
    if (!pts.length) pts.push(S.p);
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
    const sum = f => pieces.reduce((s, q) => s + (f(q.e) ? q.len : 0), 0);
    return {pts, cum, len: cum.at(-1), pieces, from, to, before: S.d, after: dist(pts.at(-1), to), big: sum(e => e.kind < 2), yard: sum(e => e.shut), soft: sum(e => e.kind > 3), steps: this.#steps(pieces, pts, cum, to, dist(pts.at(-1), to))};
  }
  #steps(pieces, pts, cum, to, after) {
    const out = [];
    pieces.forEach((q, i) => {
      const name = label(q.e), at = cum[q.from];
      if (!i) { out.push({at, turn: 0, icon: 'start', road: name}); return; }
      const o = pieces[i - 1], node = o.node, forks = node == null ? 0 : this.at[node].length;
      const a = turn(bearing(ahead([...o.pts].reverse(), 14), o.pts.at(-1)), bearing(q.pts[0], ahead(q.pts, 14))), s = Math.abs(a), prev = out.at(-1);
      const renamed = name !== prev.road;
      if (forks < 3 || (s < 32 && !(renamed && (s > 16 || q.e.name)))) { if (renamed && s < 32 && q.len > 40) prev.road = name; return; }
      const side = a > 0 ? 'right' : 'left';
      out.push({at, turn: a, icon: s > 150 ? 'back' : s >= 32 ? side : s > 16 ? 'keep-' + side : 'on', road: name});
    });
    // two turns within a few metres are one move for a walker
    for (let i = out.length - 1; i > 1; i--) if (out[i].at - out[i - 1].at < 14 && out[i - 1].icon !== 'start') {
      const a = turn(0, out[i].turn + out[i - 1].turn), s = Math.abs(a), side = a > 0 ? 'right' : 'left';
      if (s > 150) continue;
      out[i - 1] = {...out[i], at: out[i - 1].at, turn: a, icon: s >= 32 ? side : 'on'}; out.splice(i, 1);
    }
    out.push({at: cum.at(-1), turn: 0, icon: 'end', road: '', last: true, off: after > 12 ? after : 0, dir: bearing(pts.at(-1), to)});
    out.forEach((s, i) => { s.len = (out[i + 1]?.at ?? s.at) - s.at; });
    return out;
  }
}

/** How far along a line it first comes within `near` of p: the closest point of that pass. Infinity if the line only does so at its end. */
function passes(pts, p, near) {
  let s = 0, best = Infinity, at = Infinity;
  for (let i = 1; i < pts.length; i++) { const L = dist(pts[i - 1], pts[i]), q = onLine([pts[i - 1], pts[i]], p); if (q.d < best) { best = q.d; at = s + q.along; } s += L; if (best <= near && dist(pts[i], p) > best + 15) return at > 30 && lineLen(pts) - at > 60 ? at : Infinity; }
  return Infinity;
}
const upTo = (pts, d) => { const out = [pts[0]]; for (let i = 1; i < pts.length; i++) { const L = dist(pts[i - 1], pts[i]); if (L >= d) { const k = L ? d / L : 0; out.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]); break; } out.push(pts[i]); d -= L; } return out; };
/** The road as a key: "=Jaama" is a name, "side|17170" a kind and a number. text.js turns it into words. */
export function label(e) {
  if (e.kind === 0) return e.ref ? 'hw|' + e.ref : 'slip';
  if (e.name) return '=' + e.name;
  return e.kind === 1 ? 'main|' + (e.ref || '') : e.kind === 2 ? 'side|' + (e.ref || '') : e.kind === 3 ? 'street' : e.kind === 4 ? ['small', 'gravel', 'dirt'][e.surf] : e.kind === 5 ? 'path' : 'bike';
}
const lineLen = p => { let s = 0; for (let i = 1; i < p.length; i++) s += dist(p[i - 1], p[i]); return s || .001; };
/** The point d metres along a line. */
export function ahead(p, d) { for (let i = 1; i < p.length; i++) { const l = dist(p[i - 1], p[i]); if (l >= d) { const t = d / l; return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]; } d -= l; } return p.at(-1); }
/** Closest point on a line: where it is, how far off and how far along. lo and hi limit the search to a part of it. */
export function onLine(pts, p, cum, lo = 0, hi = Infinity) {
  let b = {d: Infinity, p: pts[0], along: 0, k: 0}, s = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], dx = pts[i][0] - a[0], dy = pts[i][1] - a[1], L = Math.hypot(dx, dy);
    if (cum) { s = cum[i - 1]; if (s > hi || s + L < lo) continue; }
    const t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (L * L))) : 0, q = [a[0] + dx * t, a[1] + dy * t], d = dist(p, q);
    if (d < b.d) b = {d, p: q, along: s + L * t, k: i}; if (!cum) s += L;
  }
  if (pts.length < 2) b.d = dist(p, pts[0]);
  return b;
}
/** Part of an edge from a point on it to one end (0 or 1) or to another point. */
function cut(pts, s, to) {
  if (to === 0) return [s.p, ...pts.slice(0, s.k).reverse()];
  if (to === 1) return [s.p, ...pts.slice(s.k)];
  return s.along <= to.along ? [s.p, ...pts.slice(s.k, to.k), to.p] : [s.p, ...pts.slice(to.k, s.k).reverse(), to.p];
}
class Heap {
  a = []; get size() { return this.a.length; }
  push(k, v) { const a = this.a; let i = a.length; a.push([k, v]); while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() { const a = this.a, r = a[0], l = a.pop(); if (a.length) { a[0] = l; let i = 0; for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < a.length && a[c][0] < a[m][0]) m = c; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } } return r; }
}
