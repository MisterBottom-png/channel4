// The map. Today's map is drawn from shapes, so it stays sharp at every zoom.
// The pre-war map lies on top of it and shows only inside a ragged circle, the "old world".
import {AREA, dist} from './geo.js';

export const FACE = '"Sofia Sans Extra Condensed","Arial Narrow",sans-serif';
const T = 512, DEEP = 1, TOP = -5;                  // tiles of today's map are drawn at 2^TOP to 2^DEEP pixels a metre
const C = {land: '#f1e8c9', sea: '#4fa7b5', field: '#f3e3a6', open: '#dbe3a4', sand: '#f0d694', yard: '#e9dcbc', park: '#c0d98d', wood: '#97c178', bush: '#b9d48c', bog: '#c3dcc0', water: '#4fa7b5', house: '#8a6a50', shed: '#b89c7c', ruin: '#d9c9a8'};
const FILLS = ['field', 'open', 'sand', 'yard', 'park', 'bog', 'bush', 'wood', 'sea', 'water', 'ruin', 'shed', 'house'];
/* width in metres, least width in pixels, colour, edge colour */
const ROAD = [[13, 2.6, '#f0962e', '#9c5a12'], [9, 2.2, '#f7b84a', '#a8701c'], [7, 1.8, '#fffdf2', '#8f8468'], [6, .9, '#fffdf2', '#a89a78'], [3.6, .8, '#fffaf0', '#a8946a'], [1.6, 1, '#8a4b22', ''], [2.6, 1, '#5f8f4c', '']];

/* small drawings that repeat over the woods and the sea */
function stamp(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); return c; }
const TREES = stamp(60, 52, g => { for (const [x, y, k] of [[14, 18, 1], [44, 12, .8], [32, 40, 1.05], [2, 44, .8], [62, 44, .8]]) { g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = 'rgba(58,104,48,.5)'; g.beginPath(); g.moveTo(0, -11); g.lineTo(6.5, 3); g.lineTo(-6.5, 3); g.fill(); g.fillStyle = 'rgba(58,80,40,.5)'; g.fillRect(-1, 3, 2, 4); g.restore(); } });
const WAVES = stamp(120, 84, g => { g.strokeStyle = 'rgba(235,250,246,.42)'; g.lineWidth = 2.4; g.lineCap = 'round'; for (const [x, y] of [[14, 20], [74, 62]]) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 7, y - 9, x + 14, y); g.quadraticCurveTo(x + 21, y - 9, x + 28, y); g.stroke(); } });

/* red stripes over yards and fenced ground */
const BAR = 11, STRIPE = d => stamp(BAR * d, BAR * d, g => { g.scale(d, d); g.strokeStyle = 'rgba(196,40,27,.62)'; g.lineWidth = 2.1; for (const o of [-BAR, 0, BAR]) { g.beginPath(); g.moveTo(o - 2, BAR + 2); g.lineTo(o + BAR + 2, -2); g.stroke(); } });

export class MapView {
  constructor(el, onMove) {
    this.el = el; this.cv = el.querySelector('canvas'); this.cx = this.cv.getContext('2d'); this.onMove = onMove;
    this.v = {x: 17500, y: 8000, s: .03}; this.w = this.h = 0; this.dpr = 1;
    this.world = {x: 17500, y: 8000, r: 0}; this.over = null; this.tiles = new Map(); this.queue = new Map(); this.old = {}; this.imgs = new Map(); this.avoid = () => [];
    this.raf = 0; this.fl = 0;
    this.#hands();
    new ResizeObserver(() => this.size()).observe(el); this.size();
  }
  setNow(d) {
    this.lay = {}; const dec = q => { const p = []; let x = 0, y = 0; for (let i = 0; i < q.length; i += 2) p.push(x += q[i], y += q[i + 1]); return p; };
    for (const k of FILLS) this.lay[k] = new Layer((d.fill[k] || []).map(rs => rs.map(dec)), true);
    for (const k in d.line) this.lay[k] = new Layer(d.line[k].map(l => [dec(l)]), false);
    this.names = d.names.map(n => ({t: n[0], big: n[1], x: n[2], y: n[3]})).sort((a, b) => b.big - a.big); this.draw();
  }
  setRoads(R) {
    this.road = ROAD.map((_, k) => new Layer(R.edges.filter(e => e.kind === k).map(e => [e.pts.flat()]), false));
    const seen = []; this.streets = R.edges.filter(e => e.name && e.len > 45).sort((a, b) => b.len - a.len).map(e => {
      let b = 0, m = null; for (let i = 1; i < e.pts.length; i++) { const l = dist(e.pts[i - 1], e.pts[i]); if (l > b) { b = l; m = [e.pts[i - 1], e.pts[i]]; } }
      const x = (m[0][0] + m[1][0]) / 2, y = (m[0][1] + m[1][1]) / 2; let a = Math.atan2(m[1][1] - m[0][1], m[1][0] - m[0][0]); if (Math.abs(a) > Math.PI / 2) a += Math.PI;
      if (b < 30 || seen.some(q => q.t === e.name && Math.hypot(q.x - x, q.y - y) < 350)) return null; const o = {t: e.name, x, y, a, l: b}; seen.push(o); return o; }).filter(Boolean);
    this.tiles.clear(); this.draw();
  }
  setLand(L) { this.keep = new Layer(L.areas.map(rs => rs.map(r => r.flat())), true); this.fence = new Layer(L.fences.map(f => [f.flat()]), false); this.draw(); }
  setOld(meta) { this.old = meta; for (const z in meta) meta[z].set = new Set(meta[z].have); this.draw(); }

  /* ---------- view ---------- */
  size() { const r = this.el.getBoundingClientRect(); if (!r.width || !r.height) return; const first = !this.w; this.w = r.width; this.h = r.height; this.dpr = Math.min(3, devicePixelRatio || 1); this.cv.width = Math.round(r.width * this.dpr); this.cv.height = Math.round(r.height * this.dpr); this.clamp(); if (first) this.onSize?.(); this.paint(); }
  X(x) { return (x - this.v.x) * this.v.s + this.w / 2; } Y(y) { return (y - this.v.y) * this.v.s + this.h / 2; }
  at(px, py) { return [(px - this.w / 2) / this.v.s + this.v.x, (py - this.h / 2) / this.v.s + this.v.y]; }
  clamp(v = this.v) { v.s = Math.min(2.4, Math.max(v.s, this.w / AREA.w, this.h / AREA.h)); const a = this.w / 2 / v.s, b = this.h / 2 / v.s; v.x = Math.min(AREA.w - a, Math.max(a, v.x)); v.y = Math.min(AREA.h - b, Math.max(b, v.y)); return v; }
  /** View that shows a list of points, leaving room at the edges (top, right, bottom, left). */
  fit(pts, pad = [40, 40, 40, 40], max = .5) {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, y] of pts) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
    const s = Math.min(max, Math.max(40, this.w - pad[1] - pad[3]) / Math.max(c - a, 1), Math.max(40, this.h - pad[0] - pad[2]) / Math.max(d - b, 1));
    return {x: (a + c) / 2 + (pad[1] - pad[3]) / 2 / s, y: (b + d) / 2 + (pad[2] - pad[0]) / 2 / s, s};
  }
  fly(t, ms = 420) {
    cancelAnimationFrame(this.fl); if (!this.w) { Object.assign(this.v, t); return; }
    t = this.clamp({...this.v, ...t}); if (ms < 20 || calm()) { Object.assign(this.v, t); this.draw(); return; }
    const a = {...this.v}, t0 = performance.now(); const step = now => { const k = Math.min(1, (now - t0) / ms), q = 1 - (1 - k) ** 3, s = a.s * (t.s / a.s) ** q, f = Math.abs(t.s - a.s) < 1e-9 ? q : (1 / a.s - 1 / s) / (1 / a.s - 1 / t.s); this.v.s = s; this.v.x = a.x + (t.x - a.x) * f; this.v.y = a.y + (t.y - a.y) * f; this.clamp(); this.paint(); if (k < 1) this.fl = requestAnimationFrame(step); }; this.fl = requestAnimationFrame(step);
  }
  zoom(k, px = this.w / 2, py = this.h / 2) { const [x, y] = this.at(px, py); this.v.s *= k; this.clamp(); this.v.x = x - (px - this.w / 2) / this.v.s; this.v.y = y - (py - this.h / 2) / this.v.s; this.clamp(); this.draw(); }
  /** Let the old world grow or shrink to radius r around a point. */
  spread(x, y, r, ms = 0, done) {
    cancelAnimationFrame(this.sp); const a = this.world.r, t0 = performance.now(); this.world.x = x; this.world.y = y;
    if (!ms || calm()) { this.world.r = r; this.draw(); done?.(); return; }
    const step = now => { const k = Math.min(1, (now - t0) / ms), q = k * k * (3 - 2 * k); this.world.r = a + (r - a) * q; this.paint(); if (k < 1) this.sp = requestAnimationFrame(step); else done?.(); }; this.sp = requestAnimationFrame(step);
  }
  /** Is this point of the map in the old world? */
  isOld(x, y) { const w = this.world, d = Math.hypot(x - w.x, y - w.y); return d < w.r * EDGE || (d < w.r && d < w.r * edge(Math.atan2(y - w.y, x - w.x), 5)); }

  #hands() {
    const el = this.el, pt = new Map(); let moved = 0; const free = e => e.target.closest('[data-ui]');
    el.addEventListener('pointerdown', e => { if (free(e)) return; if (!pt.size) moved = 0; cancelAnimationFrame(this.fl); pt.set(e.pointerId, [e.clientX, e.clientY]); });
    addEventListener('pointermove', e => { const o = pt.get(e.pointerId); if (!o) return; const n = [e.clientX, e.clientY], r = el.getBoundingClientRect();
      if (pt.size === 1) { moved += Math.abs(n[0] - o[0]) + Math.abs(n[1] - o[1]); if (moved > 5) { this.v.x -= (n[0] - o[0]) / this.v.s; this.v.y -= (n[1] - o[1]) / this.v.s; this.clamp(); this.onMove?.(); this.draw(); } }
      else { const q = [...pt].find(q => q[0] !== e.pointerId)[1], d0 = dist(o, q), d1 = dist(n, q), m0 = [(o[0] + q[0]) / 2, (o[1] + q[1]) / 2], m1 = [(n[0] + q[0]) / 2, (n[1] + q[1]) / 2]; this.v.x -= (m1[0] - m0[0]) / this.v.s; this.v.y -= (m1[1] - m0[1]) / this.v.s; if (d0 > 8) this.zoom(d1 / d0, m1[0] - r.left, m1[1] - r.top); moved = 99; this.onMove?.(); }
      pt.set(e.pointerId, n); });
    const up = e => pt.delete(e.pointerId); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    el.addEventListener('click', e => { if (moved > 9) { e.stopPropagation(); e.preventDefault(); moved = 0; return; } if (free(e) || e.target.closest('button')) return; const r = el.getBoundingClientRect(); this.onTap?.(...this.at(e.clientX - r.left, e.clientY - r.top)); }, true);
    el.addEventListener('wheel', e => { e.preventDefault(); cancelAnimationFrame(this.fl); const r = el.getBoundingClientRect(); this.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), e.clientX - r.left, e.clientY - r.top); this.onMove?.(); }, {passive: false});
  }

  /* ---------- drawing ---------- */
  draw() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.paint(); }); }
  paint() {
    if (!this.w) return; const {cx, w, h, dpr, v} = this, o = this.world;
    const dx = Math.max(Math.abs(this.X(o.x)), Math.abs(this.X(o.x) - w)), dy = Math.max(Math.abs(this.Y(o.y)), Math.abs(this.Y(o.y) - h)), R = o.r * v.s;
    const far = Math.hypot(dx, dy), nx = Math.max(0, -this.X(o.x), this.X(o.x) - w), ny = Math.max(0, -this.Y(o.y), this.Y(o.y) - h);
    const near = Math.hypot(nx, ny), full = far < R * EDGE, none = R < 4 || near > R;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.imageSmoothingQuality = 'high'; this.used = [];
    if (!full) { this.#today(cx); const sheet = this.wartime?.(cx); this.#keepOut(cx); if (!sheet) this.#labels(cx); }
    if (full) { this.#before(cx); this.#keepOut(cx); }
    else if (!none) {
      const p = this.#torn(R, near, far); cx.save(); cx.shadowColor = 'rgba(50,28,8,.55)'; cx.shadowBlur = 10 * dpr; cx.fillStyle = '#efe6d0'; cx.fill(p); cx.restore();
      cx.save(); cx.clip(p); this.#before(cx); this.#keepOut(cx); cx.lineJoin = 'round'; for (const [w, a] of [[46, .07], [28, .1], [14, .17], [6, .32], [2.4, .75]]) { cx.lineWidth = w; cx.strokeStyle = `rgba(84,48,16,${a})`; cx.stroke(p); } cx.restore();
    }
    this.over?.(cx); this.onPaint?.();
    if (this.queue.size) this.#work();
  }
  /** Outline of the old world. Only the part in view gets fine detail. */
  #torn(R, near, far) {
    const X = this.X(this.world.x), Y = this.Y(this.world.y), p = new Path2D(), inside = near === 0, mid = Math.atan2(this.h / 2 - Y, this.w / 2 - X);
    const half = inside ? Math.PI : Math.min(Math.PI, Math.asin(Math.min(1, Math.hypot(this.w, this.h) / 2 / Math.max(1, Math.hypot(this.w / 2 - X, this.h / 2 - Y)))) + .05), oct = Math.max(3, Math.min(12, Math.ceil(Math.log2(R * 6.28 / 7 / 7)))), fine = Math.max(4 / R, .0006);
    let first = true; const add = (a, o) => { const q = R * edge(a, o), x = X + Math.cos(a) * q, y = Y + Math.sin(a) * q; first ? p.moveTo(x, y) : p.lineTo(x, y); first = false; };
    for (let a = mid - half; a < mid + half; a += fine) add(a, oct); for (let a = mid + half; a < mid - half + Math.PI * 2; a += .05) add(a, 3); p.closePath(); return p;
  }
  #today(cx) {
    const {v, w, h, dpr} = this; cx.fillStyle = C.land; cx.fillRect(0, 0, w, h); if (!this.lay || !this.road) return;
    const k = Math.max(TOP, Math.min(DEEP, Math.ceil(Math.log2(v.s * dpr) - .3))), sc = 2 ** k, m = T / sc, [x0, y0] = this.at(0, 0), [x1, y1] = this.at(w, h); this.queue.clear(); this.tick = (this.tick || 0) + 1;
    for (let j = Math.floor(y0 / m); j * m < y1; j++) for (let i = Math.floor(x0 / m); i * m < x1; i++) {
      const id = `${k}/${i}/${j}`, t = this.tiles.get(id), X = this.X(i * m), Y = this.Y(j * m), S = m * v.s;
      if (t) { t.tick = this.tick; cx.drawImage(t.c, X, Y, S + .4, S + .4); continue; }
      this.queue.set(id, [k, i, j, Math.hypot(X + S / 2 - w / 2, Y + S / 2 - h / 2)]);
      for (let q = 1; k - q >= TOP; q++) { const f = 2 ** q, a = Math.floor(i / f), b = Math.floor(j / f), p = this.tiles.get(`${k - q}/${a}/${b}`); if (p) { p.tick = this.tick; cx.drawImage(p.c, (i / f - a) * T, (j / f - b) * T, T / f, T / f, X, Y, S + .4, S + .4); break; } }
    }
  }
  #work() {
    if (this.busy) return; this.busy = true; setTimeout(() => { this.busy = false; const t0 = performance.now(), q = [...this.queue].sort((a, b) => a[1][3] - b[1][3]); let n = 0;
      for (const [id, [k, i, j]] of q) { if (n && performance.now() - t0 > 14) break; this.tiles.set(id, {c: this.#tile(k, i, j), tick: this.tick}); this.queue.delete(id); n++; }
      if (this.tiles.size > 72) for (const [id, t] of [...this.tiles].sort((a, b) => a[1].tick - b[1].tick)) { if (this.tiles.size <= 60 || t.tick === this.tick) break; if (id.startsWith(TOP + '/')) continue; t.c.width = 0; this.tiles.delete(id); }
      this.paint(); }, 0);
  }
  #tile(k, i, j) {
    const c = document.createElement('canvas'); c.width = c.height = T; const g = c.getContext('2d', {alpha: false}), s = 2 ** k, m = T / s, x = i * m, y = j * m, px = 1 / s; g.fillStyle = C.land; g.fillRect(0, 0, T, T); g.setTransform(s, 0, 0, s, -x * s, -y * s); g.lineJoin = g.lineCap = 'round';
    const box = [x - 12 * px, y - 12 * px, x + m + 12 * px, y + m + 12 * px], L = this.lay;
    for (const f of FILLS) { if ((f === 'shed' || f === 'ruin') && k < -2) continue; if (f === 'house' && k < -4) continue;
      if (f === 'sea' || f === 'ruin') { g.lineWidth = Math.max(2, 1.2 * px); if (f === 'ruin') { this.#ways(g, box, k); } if (f === 'sea') { this.#water(g, box, k, px); } }
      g.fillStyle = g.strokeStyle = C[f]; g.lineWidth = 1.5 * px; for (const p of L[f].hit(box, 1.2 * px)) { g.fill(p, 'evenodd'); if (f === 'sea' || f === 'water') g.stroke(p); }
      const art = f === 'wood' ? TREES : f === 'sea' ? WAVES : null; if (art) { const q = px * Math.max(1, this.dpr * .62), pat = g.createPattern(art, 'repeat'); pat.setTransform(new DOMMatrix([q, 0, 0, q, 0, 0])); g.fillStyle = pat; for (const p of L[f].hit(box, 14 * px)) g.fill(p, 'evenodd'); } }
    return c;
  }
  #water(g, box, k, px) { const L = this.lay, line = (l, c, mw, mp, min) => { g.strokeStyle = c; g.lineWidth = Math.max(mw, mp * px); for (const p of L[l].hit(box, min)) g.stroke(p); }; if (k >= -2) line('ditch', '#8cc4c4', 1, .8, 0); if (k >= -4) line('stream', C.water, 2.5, .9, 2 * px); if (k >= -1) line('ride', '#b9d6a0', 3, 1, 0); }
  #ways(g, box, k) {
    const px = 2 ** -k, L = this.lay, wide = q => Math.max(ROAD[q][0], ROAD[q][1] * px * 1.4), on = q => !(k < -4 && q > 2) && !(k < -3 && q > 3) && !(k < -2 && q > 4);
    if (k >= -4) { g.strokeStyle = '#4b4438'; g.lineWidth = Math.max(2, 1.6 * px); for (const p of L.rail.hit(box, 0)) g.stroke(p); }
    for (const q of [5, 6]) if (on(q)) { g.strokeStyle = ROAD[q][2]; g.lineWidth = wide(q); if (q === 5) { g.lineCap = 'butt'; g.setLineDash([Math.max(5, 5 * px), Math.max(3, 3 * px)]); } for (const p of this.road[q].hit(box, 0)) g.stroke(p); g.setLineDash([]); g.lineCap = 'round'; }
    for (const pass of [0, 1]) for (const q of [4, 3, 2, 1, 0]) { if (!on(q)) continue; if (!pass) { g.strokeStyle = ROAD[q][3]; g.lineWidth = wide(q) + 2 * px; } else { g.strokeStyle = ROAD[q][2]; g.lineWidth = wide(q); } for (const p of this.road[q].hit(box, 0)) g.stroke(p); }
  }
  /** Yards and fenced ground, on both maps. */
  #keepOut(cx) {
    const {v, w, h, dpr} = this; if (!this.keep || v.s < .11) return; const [x0, y0] = this.at(0, 0), [x1, y1] = this.at(w, h), box = [x0, y0, x1, y1], px = 1 / v.s, ox = this.X(0), oy = this.Y(0);
    if (this.barAt !== dpr) { this.barAt = dpr; this.bar = STRIPE(dpr); } const pat = cx.createPattern(this.bar, 'repeat'), z = 1 / (v.s * dpr);
    cx.save(); cx.globalAlpha = Math.min(1, (v.s - .09) / .1); cx.translate(ox, oy); cx.scale(v.s, v.s); pat.setTransform(new DOMMatrix([z, 0, 0, z, 0, 0])); cx.fillStyle = pat; cx.strokeStyle = 'rgba(176,32,20,.75)'; cx.lineWidth = 1.3 * px; cx.lineJoin = 'round';
    for (const p of this.keep.hit(box, 3 * px)) { cx.fill(p, 'evenodd'); if (v.s > .2) cx.stroke(p); }
    if (v.s > .3) { cx.strokeStyle = 'rgba(120,20,12,.9)'; cx.lineWidth = 2.2 * px; for (const p of this.fence.hit(box, 3 * px)) cx.stroke(p); } cx.restore();
  }
  #labels(cx) {
    if (!this.names) return; const {v, w, h} = this, R = [...this.avoid()]; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineJoin = 'round';
    const put = (t, x, y, font, col, a = 0, hw, hh = 9) => { const W = hw ?? cx.measureText(t).width / 2 + 5, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), bx = W * c + hh * s, by = W * s + hh * c; if (x < -bx || y < -by || x > w + bx || y > h + by) return; const r = [x - bx, y - by, x + bx, y + by]; if (R.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) return; R.push(r); cx.save(); cx.translate(x, y); cx.rotate(a); cx.strokeStyle = 'rgba(253,247,224,.92)'; cx.lineWidth = 4; cx.strokeText(t, 0, 0); cx.fillStyle = col; cx.fillText(t, 0, 0); cx.restore(); };
    for (const n of this.names) { if (v.s < [.05, .022, 0][n.big] || (v.s > .9)) continue; cx.font = `${n.big ? 800 : 600} ${n.big === 2 ? 24 : n.big ? 19 : 17}px ${FACE}`; put(n.t, this.X(n.x), this.Y(n.y), 0, n.big ? '#1f2a18' : '#3d4a30'); }
    if (v.s >= .4) { cx.font = `600 16px ${FACE}`; for (const q of this.streets) { const X = this.X(q.x), Y = this.Y(q.y); if (X < -80 || Y < -80 || X > w + 80 || Y > h + 80) continue; if (cx.measureText(q.t).width > q.l * v.s * 1.5 + 30) continue; put(q.t, X, Y, 0, '#4a3d28', q.a, undefined, 7); } }
  }
  #before(cx) {
    const {v, w, h, dpr} = this; cx.fillStyle = '#efe6d0'; cx.fillRect(0, 0, w, h); const need = 1 / (v.s * dpr), [x0, y0] = this.at(0, 0), [x1, y1] = this.at(w, h);
    for (const z of ['a', 'b', 'c']) { const L = this.old[z]; if (!L) continue; const next = {a: 'b', b: 'c'}[z]; if (z === 'b' && need > 11) break; if (z === 'c' && need > 4.4) break;
      const m = L.t * L.res, ox = L.e - AREA.e, oy = AREA.n - L.n;
      for (let j = Math.max(0, Math.floor((y0 - oy) / m)); oy + j * m < y1; j++) for (let i = Math.max(0, Math.floor((x0 - ox) / m)); ox + i * m < x1; i++) { if (!L.set.has(i + '_' + j)) continue; const im = this.#img(`old/${z}/${i}_${j}.webp`); if (im.ok) cx.drawImage(im, this.X(ox + i * m), this.Y(oy + j * m), m * v.s + .4, m * v.s + .4); } }
  }
  #img(src) { let i = this.imgs.get(src); if (i) { this.imgs.delete(src); this.imgs.set(src, i); return i; } i = new Image(); i.onload = () => { i.ok = true; this.draw(); }; i.onerror = () => { setTimeout(() => this.imgs.delete(src), 8000); }; i.src = src; this.imgs.set(src, i); if (this.imgs.size > 40) this.imgs.delete(this.imgs.keys().next().value); return i; }
}

/** Shapes of one kind, with a grid for finding the ones in view. */
class Layer {
  constructor(shapes, close) { this.close = close; this.f = shapes.map(rs => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; const r = rs[0]; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); c = Math.max(c, r[i]); b = Math.min(b, r[i + 1]); d = Math.max(d, r[i + 1]); } return {rs, a, b, c, d, big: Math.max(c - a, d - b), p: null, s: 0}; });
    this.g = new Map(); this.n = 0; this.f.forEach((f, i) => { for (let x = Math.floor(f.a / 1000); x <= Math.floor(f.c / 1000); x++) for (let y = Math.floor(f.b / 1000); y <= Math.floor(f.d / 1000); y++) { const k = x * 1000 + y; (this.g.get(k) || this.g.set(k, []).get(k)).push(i); } }); }
  *hit([x0, y0, x1, y1], min) { this.n++; for (let x = Math.floor(x0 / 1000); x <= Math.floor(x1 / 1000); x++) for (let y = Math.floor(y0 / 1000); y <= Math.floor(y1 / 1000); y++) for (const i of this.g.get(x * 1000 + y) || []) { const f = this.f[i]; if (f.s === this.n) continue; f.s = this.n; if (f.big < min || f.a > x1 || f.c < x0 || f.b > y1 || f.d < y0) continue; yield f.p || (f.p = this.#path(f.rs)); } }
  #path(rs) { const p = new Path2D(); for (const r of rs) { p.moveTo(r[0], r[1]); for (let i = 2; i < r.length; i += 2) p.lineTo(r[i], r[i + 1]); if (this.close) p.closePath(); } return p; }
}
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
/* The torn edge: a rough ring between EDGE and 1 times the radius. Each octave is twice as fine and about half as deep. */
const EDGE = .76, hash = (i, o) => { const s = Math.sin(i * 127.1 + o * 311.7) * 43758.5453; return s - Math.floor(s); };
function edge(a, octaves) {
  let v = 0, amp = .5, n = 7; const t = (a / (Math.PI * 2) % 1 + 1) % 1;
  for (let o = 0; o < octaves; o++) { const x = t * n, i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); v += amp * (hash(i % n, o) * (1 - u) + hash((i + 1) % n, o) * u); amp *= .52; n *= 2; }
  return EDGE + (1 - EDGE) * Math.min(1, v);
}
