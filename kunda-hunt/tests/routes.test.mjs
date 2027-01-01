// node --test kunda-hunt/tests/routes.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import {toGrid, dist, AREA, turn} from '../public/js/geo.js'; import {Routes, onLine} from '../public/js/routes.js'; import {PL, YEAR} from '../public/js/places.js'; import {STORY, sourceRu} from '../public/js/stories.js'; import {WORDS, setLang, stepText} from '../public/js/text.js';
import {Land} from '../public/js/land.js'; const J = f => JSON.parse(fs.readFileSync(new URL('../public/' + f, import.meta.url)));
const L = new Land(J('land.json')), R = new Routes(J('roads.json'), L), at = p => [p.e - AREA.e, AREA.n - p.n], town = [643500 - AREA.e, AREA.n - 6598900];
const routes = PL.map(p => [p, R.find(town, at(p))]);
test('GPS degrees land on the right spot of the map', () => { for (const p of PL) { const [a, b] = p.ll.split(',').map(Number), [e, n] = toGrid(a, b); assert.ok(Math.hypot(e - p.e, n - p.n) < 1.5, `${p.id} is off by ${Math.hypot(e - p.e, n - p.n)}`); } });
test('every pin can be reached from town', () => { for (const [p, r] of routes) { assert.ok(r, p.id); const air = dist(town, at(p)); assert.ok(r.len + r.before + r.after >= air - 2, p.id); if (p.id === 'river-power') {
    // The river separates the station from the centre. The route
    // uses Jaama and returns north along Jõe on the opposite bank.
    const roads = r.pieces.map(q => q.e.name);
    assert.ok(roads.includes('Jaama') && roads.indexOf('Jõe') > roads.indexOf('Jaama'));
    assert.ok(r.len < 1750 && r.after < 25 && r.yard === 0);
    continue;
  }
  assert.ok(r.len < air * 2.2 + 400, `${p.id} ${r.len} ${air}`); } });
test('the line has no jumps and its pieces add up', () => { for (const [p, r] of routes) { const sum = r.pieces.reduce((s, q) => s + q.len, 0); assert.ok(Math.abs(sum - r.len) < 1, p.id); for (let i = 1; i < r.pieces.length; i++) assert.ok(dist(r.pieces[i - 1].pts.at(-1), r.pieces[i].pts[0]) < 1, `${p.id} gap at ${i}`); } });
test('steps come in order and cover the whole walk', () => { for (const [p, r] of routes) { if (r.len < 1) { assert.equal(p.id, 'town-units'); continue; /* the walks start on this pin */ } let a = -1; for (const s of r.steps) { assert.ok(s.at >= a, p.id); a = s.at; } assert.equal(r.steps[0].icon, 'start'); assert.ok(r.steps.at(-1).last); assert.ok(Math.abs(r.steps.reduce((s, q) => s + q.len, 0) - r.len) < 1, p.id); } });
test('the walk keeps off big roads', () => { for (const [p, r] of routes) assert.ok(r.big < 700, `${p.id}: ${Math.round(r.big)} m on a big road`); });
test('there and back is about the same length', () => { for (const [p, r] of routes.slice(0, 12)) { const b = R.find(at(p), town); assert.ok(Math.abs(b.len - r.len) < 60, `${p.id} ${r.len} ${b.len}`); } });
test('the way finder matches a plain search on random pairs', () => { let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; const W = [9, 4, 1.35, 1.05, 1, 1, .9];
  for (let k = 0; k < 12; k++) { const open = () => { for (;;) { const n = Math.floor(rnd() * R.nodes.length); if (R.at[n].length && R.at[n].every(e => !e.shut)) return n; } }, a = open(), b = open(); const g = new Float64Array(R.nodes.length).fill(Infinity), H = [[0, a]]; g[a] = 0; const q = new Set([a]); while (q.size) { const n = q.values().next().value; q.delete(n); for (const e of R.at[n]) { const m = e.a === n ? e.b : e.a, c = g[n] + e.len * W[e.kind] * (e.shut ? 1000 : 1) + 6; if (c < g[m] - 1e-9) { g[m] = c; q.add(m); } } }
    const r = R.find(R.nodes[a], R.nodes[b]), c = r.pieces.reduce((s, p) => s + p.len * W[p.e.kind] * (p.e.shut ? 1000 : 1) + 6, 0); assert.ok(Math.abs(c - g[b]) < g[b] * .012 + 80, `${c} against ${g[b]}`); } });
test('start and end on the same road', () => { const e = R.edges.find(e => !e.shut && e.len > 300 && e.pts.length > 4 && e.kind === 4), a = e.pts[1], b = e.pts.at(-2), r = R.find(a, b); assert.ok(r.len <= e.len + 1); const z = R.find(a, a); assert.ok(z.len < 1); });
test('walks keep out of yards and fenced ground', () => { const pts = r => { const o = []; for (let i = 1; i < r.pts.length; i++) { const [a, b] = [r.pts[i - 1], r.pts[i]], n = Math.max(1, Math.round(dist(a, b) / 3)); for (let k = 0; k < n; k++) o.push([a[0] + (b[0] - a[0]) * (k + .5) / n, a[1] + (b[1] - a[1]) * (k + .5) / n]); } return o; };
  let s = 5; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, open = R.nodes.filter((_, i) => R.at[i].length && R.at[i].every(e => !e.shut)); let met = 0;
  for (const p of PL) for (const from of [town, ...[1, 2, 3, 4].map(() => open[Math.floor(rnd() * open.length)])]) { const r = R.find(from, at(p), p.sure === 'area' ? 45 : 0), bad = pts(r).filter(q => L.at(q)).length * 3; assert.equal(Math.round(r.yard), 0, p.id); assert.ok(bad < 12, `${p.id}: ${bad} m in a yard`); met += r.pts.filter(q => [[30, 0], [-30, 0], [0, 30], [0, -30]].some(d => L.at([q[0] + d[0], q[1] + d[1]]))).length; } assert.ok(met > 100, 'the walks do pass yards, so the check means something'); });
test('someone inside a yard still gets a way out', () => { const shut = R.edges.filter(e => e.shut && e.len > 80 && L.at(e.pts[Math.floor(e.pts.length / 2)])); assert.ok(shut.length > 20); for (const e of shut.slice(0, 20)) { const r = R.find(e.pts[Math.floor(e.pts.length / 2)], at(PL[0])); assert.ok(r && r.len > 0); assert.ok(!r.pieces.at(-1).e.shut); } });
test('fences and yards are seen from both sides', () => { const p = PL.find(p => p.id === 'toolse-post'), r = R.find(town, at(p)); assert.ok(L.at(at(p))); assert.ok(L.cross(r.pts.at(-1), at(p)) && L.cross(at(p), r.pts.at(-1))); assert.ok(!L.at(town)); });
test('every pin has a year', () => { for (const p of PL) assert.ok(YEAR[p.id]); });
test('every place is told in both languages', () => { const nums = x => (x.match(/\d+/g) || []).filter(n => n.length > 1).sort().join(); for (const p of PL) { const {en, ru} = STORY[p.id]; for (const s of [en, ru]) { assert.ok(s.hi, p.id); assert.equal(s.b.length, p.stays.length, p.id); assert.equal(!!s.now, !!p.now, p.id); } assert.equal(ru.w.length, p.stays.length); p.stays.forEach((x, i) => assert.equal(nums(ru.t[i]), nums(x.t), `numbers in ${p.id} ${i}`)); if (p.now) assert.equal(nums(ru.full), nums(p.now), p.id); assert.equal(!!ru.cap, !!p.pic, p.id); assert.equal(!!ru.tag, !!p.tag, p.id); for (const s of p.src) assert.match(sourceRu(s[0]), /[а-я]/, s[0]); } assert.deepEqual(Object.keys(WORDS.en).sort(), Object.keys(WORDS.ru).sort()); });
test('every step can be said in both languages', () => { for (const l of ['en', 'ru']) { setLang(l); for (const [, r] of routes) for (const s of r.steps) assert.ok(!/undefined|NaN/.test(stepText(s)) && stepText(s).length > 3, stepText(s)); } setLang('en'); });
if (process.env.SHOW) for (const [p, r] of routes) if (process.env.SHOW === 'all' || process.env.SHOW === p.id) console.log(`\n${p.name}: ${(r.len / 1000).toFixed(1)} km, big ${Math.round(r.big)}, soft ${(r.soft / 1000).toFixed(1)}, last bit ${Math.round(r.after)} m\n` + r.steps.map(s => `  ${String(Math.round(s.at)).padStart(6)}  ${stepText(s)}`).join('\n'));
test('the two undated woodland stops finish on paths and stay out of dated filters', () => {
  const woods = routes.filter(([p]) => p.woods);
  assert.deepEqual(woods.map(([p]) => p.id), ['ojakyla-camp', 'ojakyla-south']);
  for (const [p,r] of woods) {
    assert.equal(YEAR[p.id], '????');
    assert.ok(p.stays.every(x => x.p === 0 && x.s === 'u'));
    assert.ok(r.after < 3 && !L.at(at(p)) && !L.cross(r.pts.at(-1),at(p)));
    assert.ok(p.src.some(([,url]) => url.endsWith('/woodland/investigation')));
  }
});
