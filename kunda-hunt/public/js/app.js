import {AREA, toMap, inArea, dist, bearing, turn, compass, metres, minutes} from './geo.js';
import {Routes, onLine, ahead} from './routes.js';
import {MapView} from './map.js';
import {PL, SRC, WHO, SURE, PER, YEAR, QUIET} from './places.js';

const $ = i => document.getElementById(i), RED = '#c62f1c', DARK = '#15282a', GREY = '#5d6b66', BLUE = '#1557b0';
const THIS_YEAR = new Date().getFullYear(), TOWN = [643560 - AREA.e, AREA.n - 6598980];
for (const p of PL) p.at = [p.e - AREA.e, AREA.n - p.n];
const byId = id => PL.find(p => p.id === id) || null;

/* ---------- what the phone remembers ---------- */
const KEY = 'kunda-hunt'; let mem = {found: {}, walk: null};
try { mem = {...mem, ...JSON.parse(localStorage.getItem(KEY) || '{}')}; } catch {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch {} };

/* mode: browse, place, start, plan, walk, found */
let mode = 'browse', per = 0, base = 'now', pin = null, plan = null, walk = null, me = null, roads = null, broken = '';
const map = new MapView($('map'), () => { if (walk) { walk.follow = false; ctl(); } });

/* ---------- small drawings ---------- */
const col = s => s === 's' ? RED : s === 'u' ? GREY : DARK;
function icon(sure, sides) {
  const a = col(sides[0]), b = col(sides[1] || sides[0]);
  if (sure === 'likely') return `<svg viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="10.5" fill="#fff" stroke="${a}" stroke-width="2.6"/><text x="13" y="18.2" text-anchor="middle" font-size="15" font-weight="600" font-family="Jost,sans-serif" fill="${a}">?</text></svg>`;
  if (sure === 'area') return `<svg viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="12" fill="#fff"/><g fill="none" stroke-width="3" stroke-dasharray="4 2.7"><path d="M13 3.5a9.5 9.5 0 0 0 0 19" stroke="${a}"/><path d="M13 3.5a9.5 9.5 0 0 1 0 19" stroke="${b}"/></g><circle cx="13" cy="13" r="3" fill="${a}"/></svg>`;
  return `<svg viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="12" fill="#fff"/><circle cx="13" cy="13" r="9.8" fill="${a}"/>${a === b ? '' : `<path d="M13 3.2a9.8 9.8 0 0 1 0 19.6" fill="${b}"/>`}</svg>`;
}
const ARROW = {start: 'M12 21V4M5 11l7-7 7 7', on: 'M12 21V4M5 11l7-7 7 7', left: 'M18 21v-8a3 3 0 0 0-3-3H4M9 4 3.5 10 9 16', right: 'M6 21v-8a3 3 0 0 1 3-3h11M15 4l5.5 6L15 16', 'keep-left': 'M15 21v-7L7 5M7 12V5h7', 'keep-right': 'M9 21v-7l8-9M17 12V5h-7', back: 'M17 21V9a5 5 0 0 0-10 0v8M3 13l4 4.5L11 13', end: 'M5 5l14 14M19 5 5 19'};
const arrow = (k, deg) => `<svg viewBox="0 0 24 24" aria-hidden="true"${deg == null ? '' : ` style="transform:rotate(${Math.round(deg)}deg)"`}><path d="${ARROW[k] || ARROW.on}"/></svg>`;
const STAMP = '<svg class="stamp" viewBox="0 0 100 100" aria-hidden="true"><path d="M14 9c9 6 20 18 34 33C60 27 72 14 86 8l6 7C80 27 70 38 59 52c13 14 23 25 33 35l-9 7C73 85 61 73 49 62 38 74 27 85 16 93l-8-8c12-10 22-21 31-33C27 40 17 28 7 17z"/></svg>';

/* ---------- panel ---------- */
const sidesOf = p => [...new Set(p.stays.filter(x => !per || x.p === per).map(x => x.s))];
const shown = () => PL.filter(p => !per || p.stays.some(x => x.p === per));
const row = p => `<button class="row" data-go="${p.id}">${icon(p.sure, sidesOf(p))}<span><b>${p.name}</b><small>${p.sub}</small></span>${mem.found[p.id] ? `<i>${QUIET.has(p.id) ? 'Visited' : 'Found'}</i>` : ''}</button>`;
const part = p => p.far ? 2 : p.town || p.id === 'harbour' ? 0 : 1, PART = ['In Kunda town', 'Around the town', 'Farther out, 10 to 17 km'];
const show = html => { $('panel').innerHTML = html; $('panel').scrollTop = 0; };
const DB = 'https://db.esap.ee/object/';

function listPage() {
  const v = shown(), k = per === 2 ? 'g' : 's', old = mem.walk && byId(mem.walk.id);
  show(`${old ? `<button class="big" data-act="resume">Carry on to ${old.name}</button><button class="text" data-act="forget">End that walk</button>` : ''}
  <p>Pick a place and walk there. The closer you get, the more the map turns into the one from before the war.</p>
  <div id="time" class="${per ? 'on' : ''}" role="group" aria-label="Choose a period">${[['All', ''], ['Soviet', '1940–41'], ['German', '1941–44'], ['Soviet', '1944–45']].map((t, i) => `<button data-p="${i}" aria-pressed="${i === per}">${i ? `<b>${t[0]}</b>${t[1]}` : 'All'}</button>`).join('')}</div>
  ${per ? `<p style="margin-top:12px">${PER[per]}</p>` : ''}
  <div class="key"><span>${icon('spot', [k])}Spot known</span><span>${icon('area', [k])}Area only</span><span>${icon('likely', [k])}Likely</span></div>
  ${PART.map((t, i) => { const q = v.filter(p => part(p) === i); return q.length ? `<h2>${t}</h2>${q.map(row).join('')}` : ''; }).join('')}
  <h2>Before you go</h2>
  <ul><li>Look, don’t dig. Do not touch old shells or grenades. <a href="https://www.rescue.ee/et/demineerimine">Call 112</a>.</li><li>Outside built-up areas a metal detector needs <a href="https://www.muinsuskaitseamet.ee/teatised-taotlused-load-ja-toetused/teatised-taotlused-ja-load/otsinguvahendi-luba">a permit from the Heritage Board</a> and the landowner’s consent.</li><li>Keep this page open and the screen on while you walk.</li></ul>
  <p id="saved" class="small" style="margin-top:12px"></p>
  <details><summary>What is still not known</summary><ul><li>Which other houses in town soldiers lived in. The town commandant had an office, but no source gives the address.</li><li>Who dug the camp at Ojaküla, and when.</li><li>Where the second Soviet gun battery stood. A navy paper only says it was west of Kunda.</li><li>Where Soviet troops lived in Kunda after September 1944.</li></ul>
  <p><b>Easy to mistake for wartime sites.</b> The four U-shaped banks at Kutsala were <a href="${DB}lv-1210">a spare site of a Cold War missile base</a>. The flat field in Malla was <a href="${DB}lv-1310">a Soviet reserve airfield</a> after the war.</p></details>
  <details><summary>Maps and sources</summary><p class="src">Today’s map and paths: Estonian Topographic Database, Estonian Land and Spatial Development Board (Maa- ja Ruumiamet), December 2026. Pre-war map: Estonian topographic maps 1:25 000 (1923–35) and 1:50 000 (1935–39), same source. Every place lists its own sources. Dates of the changeovers: <a href="${SRC.war[1]}">Estonian War Museum</a> and <a href="${SRC.y44[1]}">War History Guide</a>. Typeface: Jost, SIL Open Font License.</p></details>`);
  saved();
}
function story(p, inWalk) {
  const pic = p.pic, ring = (a, c, w) => (a || []).map(r => `<circle cx="${r[0]}" cy="${r[1]}" r="${r[2]}" fill="none" stroke="${c}" stroke-width="${w}"/>`).join('');
  return `${p.stays.map(x => `<h3><em class="${x.s}">${x.p === 3 && x.s === 'g' ? 'German prisoners' : WHO[x.s]}</em>${x.w}</h3><p>${x.t}</p>`).join('')}
  ${p.now ? `<h3>Today</h3><p>${p.now}</p>` : ''}
  ${pic ? `<figure><svg viewBox="0 0 ${pic.w} ${pic.h}" role="img" aria-label="${pic.alt}"><image href="${pic.f}" width="${pic.w}" height="${pic.h}"/>${ring(pic.o, '#fff', 4)}${ring(pic.r, RED, 6)}</svg><figcaption>${pic.cap}</figcaption></figure>` : ''}
  ${inWalk ? '' : `<p style="margin-top:16px"><a href="https://www.google.com/maps/search/?api=1&amp;query=${p.ll}">${p.r ? 'Open the area' : 'Open the spot'} in Google Maps</a></p>`}
  <h3>Sources</h3><ul class="src">${p.src.map(s => `<li><a href="${s[1]}">${s[0]}</a></li>`).join('')}</ul>`;
}
const tag = p => `<p class="tag">${icon(p.sure, [...new Set(p.stays.map(x => x.s))])}${p.tag || SURE[p.sure]}</p>`;
function placePage(p) {
  const f = mem.found[p.id];
  show(`<button class="back" data-act="list">‹ All places</button><h2 class="name" tabindex="-1">${p.name}</h2>${tag(p)}
  <button class="big" data-act="start">Walk here</button>${f ? `<p class="small" style="margin-top:8px">You were here on ${new Date(f).toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'})}.</p>` : ''}${story(p)}`);
}
function startPage(note = '') {
  show(`<button class="back" data-act="place">‹ ${pin.name}</button><h2 style="margin-top:4px">Where do you start?</h2>
  ${note ? `<p class="warn" role="alert">${note}</p>` : ''}<button class="big" data-act="gps">Use my location</button><button class="big alt" data-act="town">Start in the middle of Kunda</button>
  <p class="small" style="margin-top:10px">Or tap your starting point on the map.</p>`);
}
function planPage() {
  const r = plan, p = pin, area = p.r && !r.inside, slow = r.len + (p.r ? 0 : r.after);
  show(`<button class="back" data-act="start">‹ Change the start</button><h2 class="name" tabindex="-1">${p.name}</h2>
  <div class="facts"><p><b>${(r.len / 1000).toFixed(1)} km</b>${area ? 'to the search circle' : 'one way'}</p><p><b>${minutes(slow)}</b>on foot</p></div>
  ${r.big > 60 ? `<p class="warn">About ${metres(r.big)} is along or across a main road. Take care with the traffic.</p>` : ''}
  ${p.id === 'harbour' ? '<p class="warn">This is a working port. Stay outside the gates. The mapped path ends just short of the circle.</p>' : ''}
  ${p.r ? `<p>${r.inside ? 'You start inside the search circle, so the walk leads to its middle.' : p.sure === 'likely' ? 'The walk ends when you reach the dashed circle.' : 'Only the area is known, so the walk ends when you reach the dashed circle. You look around from there.'}</p>` : r.after > 12 ? `<p>The path stops ${metres(r.after)} from the spot. An arrow shows you the last bit.</p>` : ''}
  <button class="big" data-act="go">Start walking</button><button class="big alt" data-act="sim">Watch a preview</button>
  <p class="small" style="margin-top:12px">Tracks can cross private land. Turn back at gates and “no entry” signs (<span lang="et">eramaa</span> means private land).</p>
  <details><summary>All ${r.steps.length} steps</summary>${stepList(r.steps, -1)}</details>`);
}
const stepList = (steps, now) => `<ol class="steps">${steps.map((s, i) => `<li class="${i < now ? 'was' : i === now ? 'is' : ''}">${arrow(s.icon)}<b style="font-weight:inherit">${s.text}</b><span>${s.last ? '' : metres(s.len)}</span></li>`).join('')}</ol>`;
function walkPage() {
  show(`<div id="now"><div id="year" aria-label="Year"></div><p id="left"></p><div id="bar"><i></i></div></div><div id="fact" hidden></div>
  ${walk.sim ? `<div id="sim"><button data-act="play" aria-label="Pause"></button><input type="range" id="scrub" min="0" max="1000" value="0" aria-label="How far along the walk"></div>` : ''}
  <div class="acts"><button data-act="steps">All steps</button>${walk.sim ? '' : '<button data-act="here">I’m there</button>'}<button data-act="end">${walk.sim ? 'Close preview' : 'End walk'}</button></div>`);
  if (walk.sim) $('scrub').oninput = e => { walk.play = false; playIcon(); simTo(+e.target.value / 1000); };
  playIcon();
}
function playIcon() { const b = document.querySelector('[data-act=play]'); if (!b || !walk) return; b.innerHTML = walk.play ? '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>'; b.setAttribute('aria-label', walk.play ? 'Pause' : 'Play'); }
function foundPage(p, sim) {
  const n = Object.keys(mem.found).length, quiet = QUIET.has(p.id), y = String(YEAR[p.id]);
  show(`${quiet ? '' : STAMP}<p style="font-size:19px;font-weight:600">${quiet ? 'You are here.' : p.r && p.sure !== 'likely' ? 'You found the area.' : 'You found it.'} ${/\?/.test(y) ? 'The year is not known.' : `The year is ${y}.`}</p>
  <h2 class="name" tabindex="-1" style="margin-top:6px">${p.name}</h2>${tag(p)}
  ${p.r && p.sure === 'area' ? '<p style="margin-top:10px">The exact spot is not known. It is somewhere in the dashed circle, so take a look around.</p>' : ''}
  ${story(p, true)}<p class="warn" style="margin-top:16px!important">Look, don’t dig. Do not touch old shells or grenades. Call 112.</p>
  <button class="big" data-act="list">${sim ? 'Close preview' : `Back to the map (${n} of ${PL.length} found)`}</button>`);
}

/* ---------- moving between the screens ---------- */
function to(m) { mode = m; document.body.dataset.mode = m; $('step').hidden = m !== 'walk'; const t = m === 'start'; $('tip').hidden = !t; if (t) $('tip').textContent = 'Tap the map where you start'; count(); map.size(); map.draw(); }
function age(a) { document.documentElement.style.setProperty('--age', a.toFixed(1)); }
function count() { const n = Object.keys(mem.found).filter(byId).length; $('count').textContent = n ? `${n} of ${PL.length} found` : ''; }
function ctl() { $('me').classList.toggle('on', !!walk?.follow); }
const HOME = [[637100, 6596000], [648300, 6604800]].map(([e, n]) => [e - AREA.e, AREA.n - n]);
const home = () => map.fly(map.fit(HOME, [14, 14, 14, 14], .16));
const world = (ms = 0) => base === 'old' ? map.spread(map.v.x, map.v.y, 60000, ms) : map.spread(map.world.x, map.world.y, 0, ms);
const focus = p => p.r ? map.fit([[p.at[0] - p.r, p.at[1] - p.r], [p.at[0] + p.r, p.at[1] + p.r]], [50, 50, 60, 50], .16) : {x: p.at[0], y: p.at[1], s: Math.max(map.v.s, p.far ? .06 : .15)};
function hash(id) { if (location.hash.slice(1) === id) openHash(); else location.hash = id; }
function openHash() {
  if (walk || mode === 'start' || mode === 'plan') return; const p = byId(location.hash.slice(1));
  if (p) goPlace(p); else goList();
}
function leave() { setPeek(false); plan = null; walk = null; stopGps(); lock(false); age(0); }
function goList() { const was = mode; leave(); pin = null; to('browse'); listPage(); world(); if (was !== 'browse') { if (was !== 'place') home(); } }
function goPlace(p) { const deep = mode !== 'browse' && mode !== 'place'; leave(); pin = p; if (per && !p.stays.some(x => x.p === per)) per = 0; to('place'); placePage(p); if (deep) world(); map.fly(focus(p)); document.querySelector('.name')?.focus({preventScroll: true}); }
function goStart(note) { leave(); to('start'); startPage(note); world(); map.fly(map.fit([pin.at, TOWN], [100, 70, 90, 50], .16)); }
function goPlan(from) {
  if (!roads) { goStart(broken || 'The paths are still loading. Try again in a moment.'); return; }
  const r = makeRoute(from, pin); if (!r) { goStart('No path was found from there. Try another starting point.'); return; }
  plan = r; to('plan'); planPage(); old(0); map.fly(map.fit([...r.pts, pin.at], [44, 74, 34, 40], .6), 600);
}
/** The way to a pin. For an area it stops at the edge of the circle. */
function makeRoute(from, p) {
  const r = roads.find(from, p.at); if (!r) return null; r.inside = !!p.r && dist(from, p.at) < p.r; r.dir = p.at;
  if (p.r && !r.inside) {
    let k = -1; for (let i = 1; i < r.pts.length; i++) if (dist(r.pts[i], p.at) < p.r * .95) { k = i; break; }
    if (k > 0) {
      const a = r.pts[k - 1], b = r.pts[k]; let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const t = (lo + hi) / 2; if (dist([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], p.at) < p.r * .95) hi = t; else lo = t; }
      const cut = r.cum[k - 1] + (r.cum[k] - r.cum[k - 1]) * hi; r.pts = [...r.pts.slice(0, k), [a[0] + (b[0] - a[0]) * hi, a[1] + (b[1] - a[1]) * hi]]; r.cum = [...r.cum.slice(0, k), cut]; r.len = cut; r.after = 0;
      const last = r.steps.at(-1); r.steps = r.steps.filter(s => !s.last && (s.at < cut || s.at === 0)); last.at = cut; last.text = 'You reach the search circle'; r.steps.push(last); r.steps.forEach((s, i) => { s.len = (r.steps[i + 1]?.at ?? s.at) - s.at; });
      let big = 0; for (const q of r.pieces) if (q.e.kind < 2) big += Math.max(0, Math.min(q.len, cut - r.cum[Math.min(q.from, r.cum.length - 1)])); r.big = big;
    } else r.steps.at(-1).text = 'The circle starts just ahead';
  }
  r.dots = []; let s = 0; const step = Math.max(7, r.len / 2600); for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], L = r.cum[i] - r.cum[i - 1]; while (s <= r.cum[i]) { const t = L ? (s - r.cum[i - 1]) / L : 0; r.dots.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, s]); s += step; } } r.dots.push([...r.pts.at(-1), r.len]);
  r.span = Math.max(250, dist(from, p.at), ...r.pts.map(q => dist(q, p.at))); return r;
}
/** Size of the old world for a walk that is q done (0 to 1). */
const reach = (q, span) => q >= 1 ? 60000 : span * (.13 + 1.02 * q ** 1.15) + 2600 * q ** 5;
let peek = false;
function old(q, ms = 0) { if (peek) { map.spread(...pin.at, 0, ms); age(0); return; } const span = walk?.span || plan?.span || 1000; map.spread(...pin.at, reach(q, span), ms); const t = Math.max(0, Math.min(1, (q - .3) / .6)); age(100 * t * t * (3 - 2 * t)); }

/** Today's map in the middle of a walk, for when you need to find your way. */
function setPeek(on) { peek = on; $('peek').setAttribute('aria-pressed', String(on)); if (walk) old(walk.q, 500); }

/* ---------- walking ---------- */
/* what happened here, latest first, as the year counts back */
const PAST = [[.36, '21 September 1944', 'The German occupation of Kunda ended. That evening Soviet marines landed in the harbour.', SRC.y44], [.55, '7 August 1941, 15:30', 'German infantry took Kunda.', SRC.war], [.7, 'July 1941', 'Kunda became a small Soviet naval base.', SRC.navy], [.84, 'July 1940', 'Soviet border guards took over this coast.', SRC.posts]];
function begin(sim, saved) {
  const r = plan; walk = {id: pin.id, sim, r, span: r.span, before: saved?.before || 0, along: 0, joined: false, off: 0, follow: true, play: true, q: 0, facts: new Set(saved?.facts || []), pos: null, lastFact: -999, t: 0};
  to('walk'); walkPage(); ctl(); old(0); if (!sim) { mem.walk = {id: pin.id, t: Date.now(), before: walk.before, facts: []}; keep(); lock(true); compassOn(); startGps(); stepCard(null); if (me) moved(me.at, me.acc, null, false); else map.fly({x: r.pts[0][0], y: r.pts[0][1], s: .6}); }
  else { simTo(0, true); let last = performance.now(); const w = walk, secs = Math.max(20, Math.min(48, r.len / 85)); const go = now => { if (walk !== w) return; if (w.play && !document.hidden) { w.t = Math.min(1, w.t + Math.min(.1, (now - last) / 1000) / secs); $('scrub').value = w.t * 1000; simTo(w.t); if (w.t >= 1) { w.play = false; playIcon(); setTimeout(() => walk === w && w.t >= 1 && arrive(), 700); } } last = now; requestAnimationFrame(go); }; requestAnimationFrame(go); }
}
function simTo(t, jump) {
  walk.t = t; const r = walk.r, tail = !pin.r || r.inside ? r.after : 0, d = t * (r.len + tail), end = r.pts.at(-1);
  const p = d <= r.len ? ahead(r.pts, Math.max(.01, d)) : ahead([end, pin.at], d - r.len), n = d <= r.len ? ahead(r.pts, d + 12) : pin.at;
  moved(p, 5, dist(p, n) > 1 ? bearing(p, n) : null, !jump);
}
/** A new position, from GPS or from the preview. */
function moved(p, acc, dir) {
  const w = walk, r = w.r; w.pos = p; w.acc = acc; if (dir != null) w.dir = dir; const toPin = dist(p, pin.at);
  let on = onLine(r.pts, p, r.cum, w.along - 80, w.along + 350); if (w.sim || on.d > 60) { const all = onLine(r.pts, p, r.cum, w.sim ? Math.max(0, w.t * (r.len + (!pin.r || r.inside ? r.after : 0)) - 30) : 0); if (w.sim || all.d < on.d - 15) on = all; }
  if (on.d < 30) w.joined = true;
  const near = Math.max(45, acc * 1.3), last = r.len - on.along < 40; w.away = on.d;
  if (!w.sim && w.joined && on.d > near && !(last && toPin < r.after + 80)) { if (++w.off >= 3 && acc < 80) return again(p, acc); } else w.off = 0;
  w.along = on.along; w.leaving = (last && r.after > 12 && (!pin.r || r.inside)) && on.along > r.len - 18;
  const full = w.before + r.len || 1; w.q = Math.min(.985, (w.before + w.along) / full);
  const here = pin.r && !r.inside ? toPin <= pin.r || (r.len - w.along < 25 && on.d < 40) : toPin <= Math.max(25, Math.min(40, acc)) || (r.inside && toPin < Math.min(pin.r, r.after + 30) && r.len - w.along < 20);
  if (!peek) old(w.q); hud(toPin); facts(p);
  if (w.follow) { cancelAnimationFrame(map.fl); map.v.s = w.scale || .62; map.v.x = p[0]; map.v.y = p[1] - map.h * .06 / map.v.s; map.clamp(); } map.draw();
  if (!w.sim) { if (Date.now() - (w.kept || 0) > 5000) { w.kept = Date.now(); mem.walk = {id: w.id, t: Date.now(), before: w.before + w.along, facts: [...w.facts]}; keep(); } if (here && acc < 120) arrive(); }
}
function again(p, acc) { const w = walk, r = makeRoute(p, pin); w.off = 0; if (!r) return; w.before += w.along; w.along = 0; w.r = r; w.joined = false; plan = r; w.note = 'New way found'; setTimeout(() => { if (walk === w) w.note = ''; }, 5000); moved(p, acc, null); }
function hud(toPin) {
  const w = walk, r = w.r, target = typeof YEAR[pin.id] === 'number' ? YEAR[pin.id] : 1941, left = Math.max(0, r.len - w.along) + (pin.r && !r.inside ? 0 : r.after);
  $('year').textContent = Math.round(THIS_YEAR - (THIS_YEAR - target) * w.q); $('left').innerHTML = `<b>${metres(left)} left</b>${minutes(left)} to go`; $('bar').firstChild.style.width = w.q * 100 + '%';
  let i = r.steps.findIndex(s => s.at > w.along + 4); if (i < 0) i = r.steps.length - 1; w.step = i; stepCard(i, toPin);
}
function stepCard(i, toPin) {
  const w = walk, r = w.r; let html;
  if (i == null) html = `${arrow('on', 0)}<p>${w.wait || 'Looking for your position…'}</p>`;
  else if (!w.joined) { const b = bearing(w.pos, onLine(r.pts, w.pos, r.cum).p), d = w.away; html = `${arrow('on', turn(facing(), b))}<div><b>${metres(d)}</b><p>Walk ${compass(b)} to the start of the path</p></div>`; }
  else if (w.leaving) { const b = bearing(w.pos, pin.at); html = `${arrow('on', turn(facing(), b))}<div><b>${metres(toPin)}</b><p>Leave the path and go ${compass(b)}</p></div>`; }
  else { const s = r.steps[i], d = s.at - w.along; html = `${arrow(s.icon)}<div><b>${metres(d)}</b><p>${w.note ? w.note + '. ' : ''}${s.text}</p></div>`; }
  if (html !== w.card) { $('step').innerHTML = w.card = html; }
}
/** Which way the phone points. Without a compass the arrow is drawn with north up, as on the map. */
const facing = () => walk?.sim ? 0 : heading ?? 0;
function facts(p) {
  const w = walk, gone = w.before + w.along, gap = Math.min(350, w.r.len / 9); if (gone - w.lastFact < gap && gone >= w.lastFact) return; let f = null;
  const by = PL.filter(q => q !== pin && !w.facts.has(q.id) && dist(q.at, p) < (q.r ? Math.min(q.r, 260) : 220)).sort((a, b) => dist(a.at, p) - dist(b.at, p))[0];
  if (by) f = {id: by.id, h: by.name, t: `${by.r ? 'You are near this area.' : `${metres(dist(by.at, p))} ${compass(bearing(p, by.at))} of you.`} ${by.sub}.`, more: by.id};
  else if (w.before + w.r.len > 900) { const q = PAST.find(q => w.q >= q[0] && w.q < q[0] + .14 && !w.facts.has(q[1])); if (q) f = {id: q[1], h: q[1], t: q[2], src: q[3]}; }
  if (!f) return; w.facts.add(f.id); w.lastFact = gone; $('fact').hidden = false;
  $('fact').innerHTML = `<b>${f.h}</b>${f.t}<div>${f.more ? `<button data-more="${f.more}">Read more</button>` : `<a href="${f.src[1]}" class="small">Source</a>`}</div>`;
}
function arrive() {
  const p = pin, sim = walk.sim; if (!sim) { mem.found[p.id] ||= new Date().toISOString(); mem.walk = null; keep(); navigator.vibrate?.([80, 60, 160]); }
  walk = null; setPeek(false); stopGps(); lock(false); to('found'); foundPage(p, sim); map.spread(...p.at, 60000, 900); age(100); map.fly(p.r ? focus(p) : {x: p.at[0], y: p.at[1], s: .5}, 900); document.querySelector('.name')?.focus({preventScroll: true});
}

/* ---------- position, compass, screen ---------- */
let watch = null, heading = null, wake = null;
const GEO = {enableHighAccuracy: true, maximumAge: 3000, timeout: 20000};
const FRAMED = self !== top, NOT_HERE = 'This preview page is not allowed to see your location. The real website is.';
const why = e => e?.code === 1 ? FRAMED ? NOT_HERE + ' For now, tap the map to pick a start.' : 'This page may not see your location. Allow location for this site in your phone’s settings, or tap the map to pick a start.' : 'Your position could not be found. Go outside and try again, or tap the map to pick a start.';
const isFar = p => { const d = dist(p, TOWN) / 1000; return `You are about ${Math.round(d)} km from Kunda, off this map. Pick a start on the map, then watch a preview.`; };
function locate(ok, bad) { if (!navigator.geolocation) return bad('This device cannot share its location. Tap the map to pick a start.'); navigator.geolocation.getCurrentPosition(g => { const at = toMap(g.coords.latitude, g.coords.longitude); if (!inArea(...at)) return bad(isFar(at)); me = {at, acc: g.coords.accuracy, t: Date.now()}; map.draw(); ok(me); }, e => bad(why(e)), GEO); }
function startGps() {
  if (!navigator.geolocation) { walk.wait = 'This device cannot share its location.'; stepCard(null); return; }
  watch = navigator.geolocation.watchPosition(g => { if (!walk) return; const c = g.coords, at = toMap(c.latitude, c.longitude); me = {at, acc: c.accuracy, t: Date.now()}; if (!inArea(...at)) { walk.wait = isFar(at); stepCard(null); return; } moved(at, c.accuracy, c.speed > .5 && c.heading >= 0 ? c.heading : heading); }, e => { if (walk && !walk.pos) { walk.wait = e.code === 1 ? FRAMED ? NOT_HERE : 'This page may not see your location. Allow location for this site in your phone’s settings.' : 'No position yet. Go where you can see the sky.'; stepCard(null); } }, GEO);
}
function stopGps() { if (watch != null) navigator.geolocation.clearWatch(watch); watch = null; }
function turned(e) { const h = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null); if (h == null) return; const so = screen.orientation?.angle || 0; heading = (h + so) % 360; if (walk && !walk.sim && walk.pos && performance.now() - (turned.t || 0) > 150) { turned.t = performance.now(); walk.dir = heading; stepCard(walk.step ?? null, dist(walk.pos, pin.at)); map.draw(); } }
function compassOn() { const D = window.DeviceOrientationEvent; if (!D) return; const on = () => { addEventListener('deviceorientationabsolute', turned); addEventListener('deviceorientation', turned); }; if (D.requestPermission) D.requestPermission().then(s => s === 'granted' && on()).catch(() => {}); else on(); }
async function lock(on) { try { if (on) { wake = await navigator.wakeLock?.request('screen'); } else { await wake?.release(); wake = null; } } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && walk && !walk.sim) lock(true); });

/* ---------- on top of the map: circles, the route, the X, you ---------- */
map.over = cx => {
  const X = x => map.X(x), Y = y => map.Y(y), s = map.v.s; cx.lineCap = 'butt'; cx.lineJoin = 'round';
  const list = mode === 'browse' ? shown() : pin ? [pin] : [];
  for (const p of list) if (p.r && (p === pin || p.r * s > 17)) { const c = mode === 'browse' || mode === 'place' ? col(sidesOf(p)[0] || p.stays[0].s) : QUIET.has(p.id) ? DARK : '#b3261a'; cx.beginPath(); cx.arc(X(p.at[0]), Y(p.at[1]), p.r * s, 0, 7); cx.fillStyle = c + '1c'; cx.fill(); cx.setLineDash([8, 6]); cx.lineWidth = p === pin ? 2.8 : 2; cx.strokeStyle = c; cx.stroke(); cx.setLineDash([]); }
  const r = walk?.r || (mode === 'plan' || mode === 'found' ? plan : null); if (r) route(cx, r, walk?.along ?? -1);
  if (pin && ['start', 'plan', 'walk', 'found'].includes(mode)) mark(cx, X(pin.at[0]), Y(pin.at[1]));
  const at = walk ? walk.pos : mode !== 'found' && me && Date.now() - me.t < 9e5 ? me.at : null; if (at) dot(cx, X(at[0]), Y(at[1]), walk ? walk.acc : me.acc, walk ? walk.dir : null);
};
function route(cx, r, done) {
  const s = map.v.s, runs = []; let cur = null, lx = -99, ly = -99, n = r.dots.length;
  r.dots.forEach((d, i) => { const o = map.isOld(d[0], d[1]), was = d[2] < done, key = (o ? 2 : 0) + (was ? 1 : 0); let x = map.X(d[0]), y = map.Y(d[1]);
    if (o) { const a = r.dots[Math.max(0, i - 1)], b = r.dots[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, k = 1.5 * Math.sin(d[2] * s / 23) + .9 * Math.sin(d[2] * s / 9.7 + 1); x += -dy / L * k; y += dx / L * k; }
    if (!cur || cur.key !== key) { const q = {key, p: cur ? [cur.p.at(-1)] : [], from: d[2]}; runs.push(q); cur = q; } else if (i < n - 1 && Math.hypot(x - lx, y - ly) < 2.5) return; cur.p.push([x, y]); lx = x; ly = y; });
  const line = p => { cx.beginPath(); p.forEach((q, i) => i ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1])); };
  for (const q of runs) if (q.key < 2) { cx.lineCap = 'round'; line(q.p); cx.globalAlpha = q.key & 1 ? .45 : 1; cx.strokeStyle = '#fff'; cx.lineWidth = 9.5; cx.stroke(); cx.strokeStyle = q.key & 1 ? '#7d94ad' : BLUE; cx.lineWidth = 5.8; cx.stroke(); cx.globalAlpha = 1; }
  for (const q of runs) if (q.key > 1) { cx.lineCap = 'butt'; line(q.p); cx.strokeStyle = 'rgba(247,236,208,.72)'; cx.lineWidth = 8.5; cx.stroke(); cx.globalAlpha = q.key & 1 ? .34 : 1; cx.setLineDash([13, 8]); cx.lineDashOffset = q.from * s; cx.strokeStyle = '#b3261a'; cx.lineWidth = 4.8; cx.stroke(); cx.setLineDash([]); cx.globalAlpha = 1; }
  const e = r.pts.at(-1), a = r.pts[0]; if (!pin.r && r.after > 8) { cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(map.X(e[0]), map.Y(e[1])); cx.lineTo(map.X(pin.at[0]), map.Y(pin.at[1])); cx.setLineDash([.1, 9]); cx.strokeStyle = '#b3261a'; cx.lineWidth = 4.8; cx.stroke(); cx.setLineDash([]); }
  if (!walk || walk.before === 0) { cx.beginPath(); cx.arc(map.X(a[0]), map.Y(a[1]), 7, 0, 7); cx.fillStyle = '#fff'; cx.fill(); cx.lineWidth = 4; cx.strokeStyle = DARK; cx.stroke(); }
}
const XP = new Path2D('M-23 -26C-14 -20 -7 -12 -1 -5C7 -14 14 -21 23 -27L28 -21C20 -13 13 -6 6 3C13 11 20 18 28 24L22 30C14 24 6 16 -1 9C-9 17 -16 24 -23 29L-29 23C-20 16 -13 9 -7 1C-14 -7 -21 -13 -28 -20Z');
function mark(cx, x, y) {
  if (QUIET.has(pin.id)) { cx.beginPath(); cx.arc(x, y, 7, 0, 7); cx.fillStyle = DARK; cx.fill(); cx.lineWidth = 3; cx.strokeStyle = '#fff'; cx.stroke(); return; }
  cx.save(); cx.translate(x, y); const k = pin.r ? .5 : .74; cx.scale(k, k); cx.lineWidth = 7; cx.strokeStyle = 'rgba(247,236,208,.85)'; cx.stroke(XP); cx.fillStyle = '#b3261a'; cx.globalAlpha = pin.r ? .75 : 1; cx.fill(XP); cx.restore();
}
function dot(cx, x, y, acc, dir) {
  const R = Math.min(400, (acc || 0) * map.v.s); if (R > 16) { cx.beginPath(); cx.arc(x, y, R, 0, 7); cx.fillStyle = 'rgba(21,87,176,.13)'; cx.fill(); }
  if (dir != null) { cx.save(); cx.translate(x, y); cx.rotate(dir * Math.PI / 180); const g = cx.createLinearGradient(0, -8, 0, -46); g.addColorStop(0, 'rgba(21,87,176,.6)'); g.addColorStop(1, 'rgba(21,87,176,0)'); cx.fillStyle = g; cx.beginPath(); cx.moveTo(-6, -6); cx.lineTo(-21, -46); cx.lineTo(21, -46); cx.lineTo(6, -6); cx.fill(); cx.restore(); }
  cx.beginPath(); cx.arc(x, y, 11, 0, 7); cx.fillStyle = '#fff'; cx.shadowColor = 'rgba(0,0,0,.4)'; cx.shadowBlur = 6; cx.fill(); cx.shadowBlur = 0; cx.beginPath(); cx.arc(x, y, 7.6, 0, 7); cx.fillStyle = BLUE; cx.fill();
}

/* ---------- pins ---------- */
const btn = {}, grp = [], lw = {};
for (const p of PL) { const b = document.createElement('button'); b.dataset.go = p.id; b.setAttribute('aria-label', p.name); b.innerHTML = '<div></div><span></span>'; b.lastChild.textContent = p.lab; $('pins').append(b); btn[p.id] = b; }
function measure() { const c = map.cx; c.save(); c.font = '600 14px Jost,sans-serif'; for (const t of [...PL.map(p => p.lab), 'Kunda town']) lw[t] = c.measureText(t).width + 13; c.restore(); }
function label(el, x, y, W, must, own) {
  const sp = el.querySelector('span'), w = map.w, h = map.h;
  for (const [dx, dy] of [[17, -10], [-17 - W, -10], [-W / 2, 15], [-W / 2, -35]]) { const r = [x + dx, y + dy, x + dx + W, y + dy + 20]; if (r[0] < 2 || r[2] > w - 2 || r[1] < 2 || r[3] > h - 2 || rects.some(q => q !== own && r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) continue; rects.push(r); sp.style.display = ''; sp.style.transform = `translate(${22 + dx}px,${22 + dy}px)`; return; }
  if (must) { sp.style.display = ''; sp.style.transform = `translate(${22 - W / 2}px,40px)`; } else sp.style.display = 'none';
}
let rects = []; map.avoid = () => { layPins(); return rects; };
map.onPaint = () => { if (map.used && !map.laid) layPins(); map.laid = false; };
function layPins() {
  map.laid = true; const v = map.v, w = map.w, h = map.h, box = (e, m = 4) => e.offsetWidth ? [[e.offsetLeft - m, e.offsetTop - m, e.offsetLeft + e.offsetWidth + m, e.offsetTop + e.offsetHeight + m]] : [];
  rects = [...box($('base')), ...box($('ctl')), ...box($('credit')), ...box($('step')), ...box($('tip'))]; for (const p of PL) btn[p.id].style.display = 'none'; for (const g of grp) g.style.display = 'none';
  if (mode !== 'browse' && mode !== 'place') { if (pin) { const x = map.X(pin.at[0]), y = map.Y(pin.at[1]); rects.push([x - 24, y - 24, x + 24, y + 24]); } if (walk?.pos) { const x = map.X(walk.pos[0]), y = map.Y(walk.pos[1]); rects.push([x - 14, y - 14, x + 14, y + 14]); } if (walk) for (const p of PL) if (p !== pin && walk.facts.has(p.id)) { const x = map.X(p.at[0]), y = map.Y(p.at[1]); if (x < -30 || y < -30 || x > w + 30 || y > h + 30) continue; const b = btn[p.id]; b.style.display = ''; b.className = ''; b.style.transform = `translate(${x}px,${y}px)`; label(b, x, y, lw[p.lab]); } return; }
  const vis = shown(), G = [];
  for (const p of pin && vis.includes(pin) ? [pin, ...vis.filter(q => q !== pin)] : vis) { const T = p.town && p !== pin && v.s < .05, x = map.X(T ? TOWN[0] : p.at[0]), y = map.Y(T ? TOWN[1] : p.at[1]), g = p !== pin && G.find(q => q.m[0] !== pin && (T ? q.T : !q.T && Math.hypot(q.x - x, q.y - y) < 25)); g ? g.m.push(p) : G.push({x, y, T, m: [p]}); }
  const own = new Map(); for (const g of G) { const r = [g.x - 14, g.y - 14, g.x + 14, g.y + 14]; own.set(g, r); rects.push(r); } let gi = 0;
  for (const g of G) {
    if (g.x < -30 || g.y < -30 || g.x > w + 30 || g.y > h + 30) continue;
    if (g.m.length === 1) { const p = g.m[0], b = btn[p.id]; b.style.display = ''; b.className = (p === pin ? 'sel ' : '') + (mem.found[p.id] && !QUIET.has(p.id) ? 'got' : ''); b.style.transform = `translate(${g.x}px,${g.y}px)`; label(b, g.x, g.y, lw[p.lab] + (mem.found[p.id] ? 14 : 0), p === pin, own.get(g)); }
    else { let b = grp[gi]; if (!b) { b = document.createElement('button'); b.className = 'grp'; b.innerHTML = '<i></i><span></span>'; $('pins').append(b); grp.push(b); } gi++; b.style.display = ''; b.m = g.m; b.firstChild.textContent = g.m.length; b.setAttribute('aria-label', `${g.m.length} places close together: ${g.m.map(p => p.name).join(', ')}. Zoom in.`); b.style.transform = `translate(${g.x}px,${g.y}px)`; if (g.m.every(p => p.town)) { b.lastChild.textContent = 'Kunda town'; label(b, g.x, g.y, lw['Kunda town'], false, own.get(g)); } else b.lastChild.style.display = 'none'; }
  }
}
function paintPins() { for (const p of PL) { const s = sidesOf(p); if (s.length) btn[p.id].firstChild.innerHTML = icon(p.sure, s); } }

/* ---------- buttons ---------- */
const ACT = {
  list: () => { if (mode === 'found') { mode = 'plan'; goList(); history.replaceState(null, '', '#all'); } else hash('all'); }, place: () => goPlace(pin), start: () => goStart(), town: () => goPlan(TOWN),
  gps: b => { b.textContent = 'Looking for you…'; locate(m => mode === 'start' && goPlan(m.at), n => mode === 'start' && startPage(n)); }, go: () => begin(false), sim: () => begin(true),
  end: () => { const p = pin; mem.walk = null; keep(); goPlace(p); }, here: () => arrive(), close: () => $('more').close(),
  play: () => { if (walk.t >= 1) walk.t = 0; walk.play = !walk.play; walk.follow = true; ctl(); playIcon(); },
  steps: () => { $('more').firstElementChild.innerHTML = `<h2 style="margin-top:0">All steps to ${pin.name}</h2>${stepList(walk.r.steps, walk.step ?? 0)}`; $('more').showModal(); },
  forget: () => { mem.walk = null; keep(); listPage(); },
  resume: b => { const s = mem.walk; pin = byId(s.id); b.textContent = 'Looking for you…'; locate(m => { const r = roads && makeRoute(m.at, pin); if (!r) return; plan = r; begin(false, s); }, n => { pin = byId(s.id); goStart(n); }); }
};
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (a) return ACT[a.dataset.act]?.(a);
  const m = e.target.closest('[data-more]') || (walk && e.target.closest('#pins [data-go]')); if (m) { const p = byId(m.dataset.more || m.dataset.go); $('more').firstElementChild.innerHTML = `<h2 class="name" style="margin-top:0">${p.name}</h2>${tag(p)}${story(p, true)}`; $('more').showModal(); $('more').scrollTop = 0; return; }
  const t = e.target.closest('#time button'); if (t) { per = +t.dataset.p === per ? 0 : +t.dataset.p; paintPins(); listPage(); map.draw(); return; }
  const g = e.target.closest('[data-go]'); if (g) return hash(g.dataset.go);
  const c = e.target.closest('.grp'); if (c) return map.fly(map.fit(c.m.map(p => p.at), [60, 70, 70, 70], .3));
});
$('base').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.dataset.b === base) return; base = b.dataset.b; for (const q of $('base').children) q.setAttribute('aria-pressed', String(q === b)); world(900); });
$('zin').onclick = () => zoom(1.7); $('zout').onclick = () => zoom(1 / 1.7);
const zoom = k => { map.zoom(k); if (walk) walk.scale = map.v.s; };
$('zfit').onclick = () => mode === 'plan' ? map.fly(map.fit([...plan.pts, pin.at], [44, 74, 34, 40], .6)) : home();
$('peek').onclick = () => setPeek(!peek);
$('me').onclick = () => { if (walk) { walk.follow = true; ctl(); if (walk.pos) map.fly({x: walk.pos[0], y: walk.pos[1], s: walk.scale || .62}); return; } locate(m => map.fly({x: m.at[0], y: m.at[1], s: Math.max(map.v.s, .2)}), n => { $('tip').hidden = false; $('tip').textContent = n.replace(/, or tap the map to pick a start| Tap the map to pick a start\.| Pick a start on the map, then watch a preview\./, ''); setTimeout(() => { if (mode !== 'start') $('tip').hidden = true; }, 5000); }); };
map.onTap = (x, y) => { if (mode === 'start') goPlan([x, y]); };
addEventListener('hashchange', openHash);
addEventListener('keydown', e => { if (e.key === 'Escape' && mode === 'place') hash('all'); });

/* ---------- save for walking without signal ---------- */
let savedText = ''; const saved = t => { if (t != null) savedText = t; if ($('saved')) $('saved').textContent = savedText; };
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(r => { navigator.serviceWorker.addEventListener('message', e => { const {done, all, fail} = e.data || {}; if (!all) return; saved(done >= all ? 'The whole map is saved on this phone. It also works without signal.' : fail ? 'The map is only partly saved. Open this page with signal once more before you go.' : `Saving the map for places without signal: ${Math.round(done / all * 100)}%`); }); r.active?.postMessage('save'); }).catch(() => {});

/* ---------- start ---------- */
paintPins(); measure(); map.onSize = () => { Object.assign(map.v, map.fit(HOME, [14, 14, 14, 14], .16)); map.clamp(); };
if (map.w) map.onSize(); count(); const first = byId(location.hash.slice(1)); first ? goPlace(first) : goList();
document.fonts?.load('600 14px Jost').then(() => { measure(); map.draw(); });
const get = f => fetch(f).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); });
get('now.json').then(d => map.setNow(d)).catch(() => { $('tip').hidden = false; $('tip').textContent = 'Today’s map did not load. Check your signal and open the page again.'; });
get('roads.json').then(d => { roads = new Routes(d); map.setRoads(roads); }).catch(() => { broken = 'The paths did not load. Check your signal and open the page again.'; });
get('old/tiles.json').then(m => map.setOld(m)).catch(() => {});
if (location.hostname === 'localhost') window.T = {map, get walk() { return walk; }, get mode() { return mode; }, get plan() { return plan; }, get roads() { return roads; }, simTo, mem};
