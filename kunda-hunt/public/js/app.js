import {createArchive,entrance,archiveLink,storyPicture,mapLinks} from './archive.js';
import {editions,sheetYears} from './edition.js';
import {AREA, toMap, inArea, dist, bearing, turn} from './geo.js';
import {Routes, onLine, ahead} from './routes.js';
import {MapView, FACE} from './map.js';
import {Land} from './land.js';
import {woodland, selectPlate} from './woodland.js';
import {PL, SRC, YEAR, QUIET} from './places.js';
import {STORY, sourceRu} from './stories.js';
import {t, lang, setLang, compass, metres, minutes, stepText, INFO} from './text.js';
import {token, sign, cross, colour, CROSS, DARK, BLUE} from './tokens.js';

const $ = i => document.getElementById(i), RED = '#c9281a';
const THIS_YEAR = new Date().getFullYear(), TOWN = [643560 - AREA.e, AREA.n - 6598980];
for (const p of PL) p.at = [p.e - AREA.e, AREA.n - p.n];
const byId = id => PL.find(p => p.id === id) || null;

/* ---------- what the phone remembers ---------- */
const KEY = 'kunda-hunt'; let mem = {found: {}, walk: null, lang: ''};
try { mem = {...mem, ...JSON.parse(localStorage.getItem(KEY) || '{}')}; } catch {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch {} };
setLang(new URLSearchParams(location.search).get('lang') || mem.lang || ((navigator.languages || [navigator.language]).find(l => /^(ru|en)/i.test(l)) || 'en').slice(0, 2).toLowerCase());

/* ---------- a place in the chosen language ---------- */
const ru = p => lang() === 'ru' ? STORY[p.id].ru : null;
const name = p => ru(p)?.name || p.name, lab = p => ru(p)?.lab || p.lab, hi = p => STORY[p.id][lang()].hi, short = p => STORY[p.id][lang()].b;
const when = (p, i) => ru(p)?.w[i] || p.stays[i].w, full = (p, i) => ru(p)?.t[i] || p.stays[i].t;
const matches = (p, x) => per === 4 ? !!p.woods : !per || x.p === per;
const visible = p => p.stays.some(x => matches(p,x));
const sidesOf = p => [...new Set(p.stays.filter(x => matches(p,x)).map(x => x.s))];
const tok = p => token(STORY[p.id].icon, sidesOf(p).length ? sidesOf(p) : p.stays.map(x => x.s), p.sure);

/* mode: browse, place, plan, walk, found */
let mode = 'browse', per = 0, base = 'now', pin = null, plan = null, walk = null, me = null, roads = null, land = null, broken = false, from = 'town';
const map = new MapView($('map'), () => { if (walk) { walk.follow = false; ctl(); } });

/* ---------- the card at the bottom ---------- */
const shown = () => PL.filter(visible);
const card = html => { $('card').innerHTML = html; $('card').scrollTop = 0; };
const shut = act => `<button class="shut" data-act="${act}" aria-label="${t('close')}">${sign('close')}</button>`;
const warn = (s, loud) => `<p class="warn${loud ? ' loud' : ''}">${sign('warn')}<span>${s}</span></p>`;

/* How far each place is on foot, from you or from the middle of town. Worked out bit by bit, so the page stays quick. */
const far = {from: null, m: {}};
const metresTo = p => far.m[p.id] ?? dist(far.from || TOWN, p.at) * 1.25;
function measureWalks() {
  const s = me && Date.now() - me.t < 9e5 ? me.at : TOWN; if (!roads || (far.from && dist(far.from, s) < 150)) return; far.from = s; far.m = {}; const q = [...PL];
  const next = () => { if (far.from !== s) return; const p = q.shift(); if (!p) { if (mode === 'browse') strip(); return; } const r = roads.find(s, p.at, p.sure === 'area' ? 45 : 0); if (r) far.m[p.id] = r.len; setTimeout(next, 0); }; setTimeout(next, 300);
}
function strip() {
  const el = $('strip'); if (!el) return; const x = el.scrollLeft;
  el.classList.toggle('two-stops', per === 4);
  el.innerHTML = shown().sort((a, b) => metresTo(a) - metresTo(b)).map(p => `<button class="stop${mem.found[p.id] && !QUIET.has(p.id) ? ' got' : ''}" data-go="${p.id}"><b>${lab(p)}</b>${tok(p)}<span>${metres(metresTo(p))}</span></button>`).join(''); el.scrollLeft = x;
}
function browseCard() {
  const old = mem.walk && byId(mem.walk.id);
  card(`${old ? `<div id="carry"><button class="big" data-act="resume">${t('carry', lab(old))}</button><button class="alt" data-act="forget" aria-label="${t('endOld')}">${sign('close')}</button></div>` : ''}
  ${entrance()}<div id="per" role="group" aria-label="${t('period')}">${[t('all'), '1940–41', '1941–44', '1944–45', t('woods')].map((s, i) => `<button data-p="${i}" aria-pressed="${i === per}"${i > 0 && i < 4 ? ` aria-label="${i === 2 ? t('g') : t('s')}, ${s}" style="--c:${i === 2 ? DARK : colour('s')}"` : ''}>${s}</button>`).join('')}</div><div id="strip"></div>`);
  strip();
}
const chips = p => p.woods ? `<div class="chips"><span class="u">${t("undated")}</span><span>${t("useUnknown")}</span></div>` : `<div class="chips">${[...new Set(p.stays.map(x => x.s))].map(s => `<span class="${s}">${t(s)}</span>`).join('')}<span>${t(p.sure)}</span></div>`;
function placeCard(p) {
  const f = mem.found[p.id];
  card(`<div class="head${f && !QUIET.has(p.id) ? ' got' : ''}">${tok(p)}<div><h2 tabindex="-1">${name(p)}</h2><p class="hi">${hi(p)}</p></div>${shut('list')}</div>${chips(p)}${archiveLink(p)}
  ${f ? `<p class="warn"><span></span><span>${t('visited', new Date(f).toLocaleDateString(t('date'), {day: 'numeric', month: 'long', year: 'numeric'}))}</span></p>` : ''}
  <div class="side" style="grid-template-columns:minmax(0,1fr) auto"><button class="big" data-act="walk">${QUIET.has(p.id) ? '' : cross()}${t('walk')}</button><button class="alt" data-act="story">${sign('book')}${p.woods ? t('scans') : t('story')}</button></div>`);
}
function planCard(note = '') {
  const r = plan, p = pin;
  card(`<div class="head flat"><h2 tabindex="-1">${name(p)}</h2>${shut('place')}</div>
  ${r ? `<div class="nums"><span>${metres(r.len)}</span><span>${minutes(r.len + r.tail)}</span></div>` : ''}
  <div class="from"><button data-act="gps" aria-pressed="${from === 'me'}">${sign('me')}${from === 'busy' ? t('looking') : t('me')}</button><button data-act="town" aria-pressed="${from === 'town' || from === 'busy'}">${sign('town')}${t('town')}</button><em>${t('tapMap')}</em></div>
  ${note ? warn(note, true) : ''}
  ${r ? `<div class="side"><button class="big" data-act="go">${QUIET.has(p.id) ? '' : cross()}${t('go')}</button><button class="alt" data-act="sim" aria-label="${t('preview')}" title="${t('preview')}">${sign('play')}</button><button class="alt" data-act="steps" aria-label="${t('steps')}" title="${t('steps')}">${sign('steps')}</button></div>
  ${p.id === 'river-power' && r.pieces.some(q => q.e.name === 'Jaama') ? warn(t('viaRiver')) : ''}${p.woods ? warn(t('paths'), true) : ''}${['harbour','lighthouse','port-railway'].includes(p.id) ? warn(t('port'), true) : ''}${r.big > 60 ? warn(t('cars', metres(r.big)), true) : ''}${r.yard > 15 ? warn(t('startYard', metres(r.yard)), true) : ''}${r.fenced ? warn(t('fenced', metres(r.after)), true) : p.viewpoint ? warn(t('viewpoint')) : r.loose ? warn(t('near', metres(r.after))) : r.after > 25 && p.sure !== 'area' ? warn(t('offPath', metres(r.after))) : ''}<p class="warn"><i class="bars"></i><span>${t('stripes')}</span></p>` : ''}`);
}
function walkCard() {
  const s = walk.sim;
  card(`<div id="now"><div id="year" aria-label="${t('years')}"></div><p id="left"></p></div>
  <div id="trail" style="--q:0">${s ? `<input type="range" id="scrub" min="0" max="1000" value="0" aria-label="${t('slide')}">` : ''}<i></i>${QUIET.has(pin.id) ? '' : cross()}<u></u></div>
  <div class="acts">${s ? '<button class="alt" data-act="play"></button>' : `<button class="alt" data-act="here">${sign('check')}${t('here')}</button>`}<button class="alt" data-act="steps">${sign('steps')}${t('steps')}</button><button class="alt" data-act="end">${sign('close')}${t('end')}</button></div>`);
  if (s) $('scrub').oninput = e => { walk.play = false; playSign(); simTo(+e.target.value / 1000); };
  playSign();
}
function playSign() { const b = document.querySelector('[data-act=play]'); if (b && walk) b.innerHTML = walk.play ? sign('pause') + t('pause') : sign('play') + t('play'); }
function foundCard(p, sim, fenced) {
  const quiet = QUIET.has(p.id), y = YEAR[p.id], i = STORY[p.id].main ?? Math.max(0, p.stays.findIndex(x => x.w.includes(y))), n = Object.keys(mem.found).filter(byId).length;
  const next = sim ? null : PL.filter(q => q !== p && !mem.found[q.id]).sort((a, b) => dist(a.at, p.at) - dist(b.at, p.at))[0];
  card(`<div class="hit">${quiet ? tok(p) : cross('boom')}<div><h2 tabindex="-1">${quiet ? t('quiet') : p.sure === 'area' ? t('hitArea') : t('hit')}</h2><p>${typeof y === 'number' ? t('year', y) : t('noYear')}</p></div>${shut('list')}</div>
  <p style="margin-top:10px;font-size:20px;line-height:1.25"><b>${name(p)}.</b> ${short(p)[i]}</p>
  <div class="side" style="grid-template-columns:minmax(0,1fr)${sim ? ' auto' : ''}"><button class="big" data-act="story">${sign('book')}${p.woods ? t('scans') : t('story')}</button>${sim ? `<button class="alt" data-act="place">${t('close')}</button>` : ''}</div>
  ${next ? `<button class="alt" style="width:100%;margin-top:9px" data-go="${next.id}">${t('next')}: ${lab(next)}</button>` : ''}${fenced ? warn(t('lookOnly'), true) : ''}${warn(sim ? `${t('wasPreview')}. ${t('dig')}` : `${t('found', n, PL.length)}. ${t('dig')}`)}`);
}

/* ---------- the paper sheet: a story, the steps, good to know ---------- */
function sheet(html) { $('page').innerHTML = html; const d = $('sheet'); if (!d.open) d.showModal(); d.scrollTop = 0; saved(); }
function story(p) {
  const pic = p.pic, r = ru(p), S = STORY[p.id][lang()], ring = (a, c, w) => (a || []).map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="${q[2]}" fill="none" stroke="${c}" stroke-width="${w}"/>`).join('');
  const more = (a, b) => a === b ? '' : `<details><summary>${t('more')}</summary><p>${b}</p></details>`;
  sheet(`${p.woods ? '' : tok(p)}<h2${p.woods ? ' class="wood-title"' : ''}>${name(p)}</h2>
  ${!walk ? archiveLink(p) : ''}
  ${p.woods ? woodland(p) : !pic ? storyPicture(p) : ''}
  ${pic ? `<figure><svg viewBox="0 0 ${pic.w} ${pic.h}" role="img" aria-label="${r?.alt || pic.alt}"><image href="${pic.f}" width="${pic.w}" height="${pic.h}"/>${ring(pic.o, '#fff', 4)}${ring(pic.r, '#ff4a33', 6)}</svg><figcaption>${r?.cap || pic.cap}</figcaption></figure>` : ''}
  ${p.stays.map((x, i) => `<div class="stay"><h3><em class="${x.s}">${x.p === 3 && x.s === 'g' ? t('pow') : t(x.s)}</em>${when(p, i)}</h3><p>${short(p)[i]}</p>${more(short(p)[i], full(p, i))}</div>`).join('')}
  ${p.now ? `<div class="stay"><h3><em class="t">${t('today')}</em></h3><p>${S.now}</p>${more(S.now, r?.full || p.now)}</div>` : ''}
  ${!walk ? mapLinks(p) : ''}
  <a class="map" href="https://www.google.com/maps/search/?api=1&amp;query=${p.ll}">${t('gmaps')}</a>
  <details><summary>${t('sources')}</summary><ul>${p.src.map(s => `<li><a href="${s[1]}">${r ? sourceRu(s[0]) : s[0]}</a></li>`).join('')}</ul></details>`);
}
const stepSheet = (r, now) => sheet(`<h2>${t('stepsTo', name(pin))}</h2><ol class="steps">${r.steps.map((s, i) => `<li class="${i < now ? 'was' : i === now ? 'is' : ''}">${sign(s.icon)}<b>${stepText(s)}</b><span>${s.last ? '' : metres(s.len)}</span></li>`).join('')}</ol>`);
let noteOff = 0;
function note(html, ms = 9000) { clearTimeout(noteOff); $('note').innerHTML = html; $('note').hidden = !html; map.draw(); if (html && ms) noteOff = setTimeout(() => { $('note').hidden = true; map.draw(); }, ms); }

/* ---------- moving between the screens ---------- */
/** Room that the cards take from the map: top, right, bottom, left. */
function pad(extra = 34) {
  const wide = innerWidth >= 820, c = $(edition.year ? 'edition' : 'card').getBoundingClientRect(), top = [$('top'), $('step')].map(e => e.offsetWidth ? e.getBoundingClientRect().bottom : 0);
  return [Math.max(...top) + extra, extra + (wide ? 60 : 0), wide ? extra : Math.min(map.h * .62, map.h - c.top) + extra, wide ? c.right + extra : extra];
}
const look = (at, s, ms) => map.fly(map.fit([at], pad(0), s), ms);
function to(m) { mode = m; document.body.dataset.mode = m; $('step').hidden = m !== 'walk'; note(''); count(); map.draw(); }
const age = a => document.documentElement.style.setProperty('--age', a.toFixed(1));
function count() { $('count').textContent = `${Object.keys(mem.found).filter(byId).length}/${PL.length}`; $('count').setAttribute('aria-label', t('found', Object.keys(mem.found).filter(byId).length, PL.length)); }
function ctl() { $('me').classList.toggle('on', !!walk?.follow); const o = walk ? peek : base === 'old', b = $('old'); b.setAttribute('aria-pressed', String(o)); b.setAttribute('aria-label', walk || o ? t('now') : t('old')); b.title = b.getAttribute('aria-label'); }
const HOME = [[637300, 6596300], [648000, 6604600]].map(([e, n]) => [e - AREA.e, AREA.n - n]);
function overview() {
  if (per !== 4) return map.fit(HOME, pad(26), .16);
  const space = pad(60);
  if (innerWidth < 820) space[1] += 42; // clear the zoom and location controls
  return map.fit(shown().map(p => p.at), space, .6);
}
const home = ms => map.fly(overview(), ms);
const world = (ms = 0) => base === 'old' ? map.spread(map.v.x, map.v.y, 60000, ms) : map.spread(map.world.x, map.world.y, 0, ms);
const zoomFor = p => Math.max(Math.min(map.v.s, .5), p.far ? .07 : p.town && p.sure !== 'area' ? .4 : .17);
function hash(id) { if (location.hash.slice(1) === id) openHash(); else location.hash = id; }
// The book is a view over the map, so closing it preserves zoom and filters.
// A numbered sheet has its own URL. Choosing a walking stop restores today's map.
const archive = createArchive(()=>ACT.lang(),()=>{
  const back = edition.year ? editionPath(edition.year) : pin?.id || 'all';
  history.replaceState(null,'','#'+back);
  archive.open(back);
});
function editionPath(y) {
  const at = edition.target;
  return 'map-'+y+(at && sheetYears(at.at).includes(Number(y)) ? '/'+at.id : '');
}
const edition = editions(map, action=>{
  if (action==='exit') hash(edition.target?.id || 'all');
  else if (action==='maps') hash('maps');
  else hash(editionPath(action));
}, ()=>frameEdition(edition.target));
function frameEdition(target) {
  const centre = target?.at || (edition.year===1942 ? [17550,8220] : [17280,7510]);
  look(centre, target ? (edition.year===1942 ? .14 : .22) : innerWidth<820 ? .105 : .18, 300);
}
function openHash() {
  if (walk || mode === 'plan') return;
  const path = location.hash.slice(1);
  if ($('sheet').open) $('sheet').close();
  if (archive.open(path)) return;
  const layer = /^map-(1942|1944)(?:\/([a-z0-9-]+))?$/.exec(path);
  if (layer) {
    const requested = byId(layer[2]), initial = !edition.year;
    const target = requested && sheetYears(requested.at).includes(+layer[1]) ? requested : null;
    const leavingTarget = !!edition.target && !target;
    base = 'now';
    if (initial) { per = 0; paintPins(); goList(); }
    edition.show(Number(layer[1]),target);
    if (target || initial || leavingTarget) frameEdition(target);
    return;
  }
  if (edition.year) edition.show(0);
  const p = byId(path); p ? goPlace(p) : goList();
}
function leave() { peek = false; plan = null; walk = null; stopGps(); lock(false); age(0); }
const focus = () => document.querySelector('#card h2')?.focus({preventScroll: true});
function goList() { const was = mode; leave(); pin = null; to('browse'); browseCard(); ctl(); world(); if (was !== 'browse') home(); }
function goPlace(p) { leave(); pin = p; if (!visible(p)) { per = 0; paintPins(); } to('place'); placeCard(p); ctl(); world(); look(p.at, zoomFor(p)); focus(); }
/** Plan a walk to the chosen pin. It starts where you are if the phone knows that, else in the middle of town. */
let asked = 0;
function goPlan() { to('plan'); if (me && Date.now() - me.t < 18e4) return start(me.at, 'me'); start(TOWN, 'busy'); find(); focus(); }
function find() { const id = ++asked; from = 'busy'; locate(m => { if (id === asked && mode === 'plan') start(m.at, 'me'); }, why => { if (id === asked && mode === 'plan') { from = plan?.from === TOWN || !plan ? 'town' : 'tap'; planCard(why); show(); } }); }
function start(at, how) {
  from = how; if (how !== 'busy') asked++;
  if (!roads) { plan = null; planCard(broken ? t('broken') : t('loading')); start.wait = [at, how]; return; }
  const r = makeRoute(at, pin); if (!r) { planCard(t('noWay')); return; }
  plan = r; planCard(); old(0); show();
}
/** The whole walk in view, above the card. */
const show = () => { if (plan) map.fly(map.fit([...plan.pts, pin.at], pad(), .7), 600); };
/** The way to a pin, as close to it as the paths go. */
function makeRoute(at, p) {
  const r = roads.find(at, p.at, p.sure === 'area' ? 45 : 0); if (!r) return null;
  // a place known only roughly: the X marks its middle, so nobody has to leave the path for it
  // a place inside a yard or a fence: the walk ends on the path outside it
  r.fenced = p.sure !== 'area' && !!land?.cross(r.pts.at(-1), p.at); r.loose = !!p.viewpoint || r.fenced || (p.sure === 'area' && r.after > 45); if (r.loose || p.sure === 'area') r.steps.at(-1).off = 0; r.tail = r.loose ? 0 : r.after;
  r.dots = []; let s = 0; const step = Math.max(7, r.len / 2600); for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], L = r.cum[i] - r.cum[i - 1]; while (s <= r.cum[i]) { const k = L ? (s - r.cum[i - 1]) / L : 0; r.dots.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, s]); s += step; } } r.dots.push([...r.pts.at(-1), r.len]);
  r.span = Math.max(250, dist(at, p.at), ...r.pts.map(q => dist(q, p.at))); return r;
}
/** Size of the old world for a walk that is q done (0 to 1). */
const reach = (q, span) => q >= 1 ? 60000 : span * (.13 + 1.02 * q ** 1.15) + 2600 * q ** 5;
let peek = false;
function old(q, ms = 0) { if (peek) { map.spread(...pin.at, 0, ms); age(0); return; } const span = walk?.span || plan?.span || 1000; map.spread(...pin.at, reach(q, span), ms); const k = Math.max(0, Math.min(1, (q - .3) / .6)); age(100 * k * k * (3 - 2 * k)); }

/* ---------- walking ---------- */
/* what happened here, latest first, as the year counts back */
const PAST = [[.36, SRC.y44], [.55, SRC.war], [.7, SRC.navy], [.84, SRC.posts]];
function begin(sim, before) {
  const r = plan; walk = {id: pin.id, sim, r, span: r.span, before: before?.before || 0, along: 0, joined: false, off: 0, follow: true, play: true, q: 0, facts: new Set(before?.facts || []), pos: null, lastFact: -999, t: 0};
  peek = false; to('walk'); walkCard(); ctl(); old(0);
  if (!sim) { mem.walk = {id: pin.id, t: Date.now(), before: walk.before, facts: []}; keep(); lock(true); compassOn(); startGps(); stepCard(null); if (me) moved(me.at, me.acc, null); else look(r.pts[0], .6); return; }
  simTo(0); let last = performance.now(); const w = walk, secs = Math.max(20, Math.min(48, r.len / 85));
  const go = now => { if (walk !== w) return; if (w.play && !document.hidden && !$('sheet').open) { w.t = Math.min(1, w.t + Math.min(.1, (now - last) / 1000) / secs); $('scrub').value = w.t * 1000; simTo(w.t); if (w.t >= 1) { w.play = false; playSign(); setTimeout(() => walk === w && w.t >= 1 && arrive(), 600); } } last = now; requestAnimationFrame(go); }; requestAnimationFrame(go);
}
function simTo(k) {
  walk.t = k; const r = walk.r, d = k * (r.len + r.tail), end = r.pts.at(-1);
  const p = d <= r.len ? ahead(r.pts, Math.max(.01, d)) : ahead([end, pin.at], d - r.len), n = d <= r.len ? ahead(r.pts, d + 12) : pin.at;
  moved(p, 5, dist(p, n) > 1 ? bearing(p, n) : null);
}
/** A new position, from GPS or from the preview. */
function moved(p, acc, dir) {
  const w = walk, r = w.r; w.pos = p; w.acc = acc; if (dir != null) w.dir = dir; const toPin = dist(p, pin.at);
  let on = onLine(r.pts, p, r.cum, w.along - 80, w.along + 350); if (w.sim || on.d > 60) { const all = onLine(r.pts, p, r.cum, w.sim ? Math.max(0, w.t * (r.len + r.tail) - 30) : 0); if (w.sim || all.d < on.d - 15) on = all; }
  if (on.d < 30) w.joined = true;
  const near = Math.max(45, acc * 1.3), last = r.len - on.along < 40; w.away = on.d;
  if (!w.sim && w.joined && on.d > near && !(last && toPin < r.after + 80)) { if (++w.off >= 3 && acc < 80) return again(p, acc); } else w.off = 0;
  w.along = on.along; w.leaving = last && r.tail > 25 && pin.sure !== 'area' && on.along > r.len - 18;
  w.q = Math.min(.985, (w.before + w.along) / (w.before + r.len || 1));
  const here = r.loose || pin.sure === 'area' ? toPin <= 45 || (r.len - w.along < 20 && on.d < 40) : toPin <= Math.max(25, Math.min(40, acc));
  if (!peek) old(w.q); hud(toPin); facts(p);
  if (w.follow) { cancelAnimationFrame(map.fl); Object.assign(map.v, map.fit([p], pad(0), w.scale || .62)); map.clamp(); } map.draw();
  if (!w.sim) { trespass(p, acc); if (Date.now() - (w.kept || 0) > 5000) { w.kept = Date.now(); mem.walk = {id: w.id, t: Date.now(), before: w.before + w.along, facts: [...w.facts]}; keep(); } if (here && acc < 120) arrive(); }
}
/** Two positions in a row inside a yard or a fence, though the walk does not go there: say so. */
function trespass(p, acc) { const w = walk, e = onLine(w.r.pts, p, w.r.cum); w.inside = land && acc <= 25 && e.d > 8 && land.at(p) ? (w.inside || 0) + 1 : 0; if (w.inside === 2 && Date.now() - (w.told || 0) > 45e3) { w.told = Date.now(); navigator.vibrate?.([200, 100, 200]); note(`<b>${t('inYard')}</b>${t('goBack')}`, 12000); } }
function again(p, acc) { const w = walk, r = makeRoute(p, pin); w.off = 0; if (!r) return; w.before += w.along; w.along = 0; w.r = r; w.joined = false; plan = r; w.fresh = true; setTimeout(() => { if (walk === w) w.fresh = false; }, 5000); moved(p, acc, null); }
function hud(toPin) {
  const w = walk, r = w.r, target = YEAR[pin.id], left = Math.max(0, r.len - w.along) + r.tail;
  $('year').classList.toggle('undated', !!pin.woods);
  $('year').textContent = typeof target === 'number' ? Math.round(THIS_YEAR - (THIS_YEAR - target) * w.q) : pin.woods ? t('undated') : target; $('left').innerHTML = `<b>${metres(left)}</b>${minutes(left)}`; $('trail').style.setProperty('--q', w.sim ? w.t : w.q);
  let i = r.steps.findIndex(s => s.at > w.along + 4); if (i < 0) i = r.steps.length - 1; w.step = i; stepCard(i, toPin);
}
function stepCard(i, toPin) {
  const w = walk, r = w.r; let html; const line = (k, deg, d, s) => `${sign(k, deg)}<div><b>${metres(d)}</b><p>${s}</p></div>`;
  if (i == null) html = `${sign('me')}<p>${w.wait || t('seek')}</p>`;
  else if (!w.joined) { const b = bearing(w.pos, onLine(r.pts, w.pos, r.cum).p); html = line('on', turn(facing(), b), w.away, t('toPath', compass(b))); }
  else if (w.leaving) { const b = bearing(w.pos, pin.at); html = line('on', turn(facing(), b), toPin, t('toSpot', compass(b))); }
  else { const s = r.steps[i]; html = line(s.icon, null, s.at - w.along, (w.fresh ? t('newWay') + ': ' : '') + stepText(s)); }
  if (html !== w.card) $('step').innerHTML = w.card = html;
}
/** Which way the phone points. Without a compass the arrow is drawn with north up, as on the map. */
const facing = () => walk?.sim ? 0 : heading ?? 0;
function facts(p) {
  const w = walk, gone = w.before + w.along, gap = Math.min(350, w.r.len / 9); if (gone - w.lastFact < gap && gone >= w.lastFact) return;
  const by = PL.filter(q => q !== pin && !w.facts.has(q.id) && dist(q.at, p) < 220).sort((a, b) => dist(a.at, p) - dist(b.at, p))[0], show = (id, html) => { w.facts.add(id); w.lastFact = gone; note(html, w.sim ? 5000 : 14000); };
  if (by) return show(by.id, `<button data-more="${by.id}">${tok(by)}<span><b>${name(by)}</b>${hi(by)}</span></button>`);
  if (pin.woods || w.before + w.r.len < 900) return; const i = PAST.findIndex((q, i) => w.q >= q[0] && w.q < q[0] + .14 && !w.facts.has('y' + i));
  if (i >= 0) show('y' + i, `<b>${t('past')[i][0]}</b>${t('past')[i][1]}`);
}
function arrive() {
  const p = pin, sim = walk.sim, fenced = walk.r.fenced; if (!sim) { mem.found[p.id] ||= new Date().toISOString(); mem.walk = null; keep(); navigator.vibrate?.([80, 60, 160]); }
  walk = null; peek = false; stopGps(); lock(false); to('found'); foundCard(p, sim, fenced); ctl(); map.spread(...p.at, 60000, 900); age(100); look(p.at, .5, 900); focus();
}

/* ---------- position, compass, screen ---------- */
let watch = null, heading = null, wake = null;
const GEO = {enableHighAccuracy: true, maximumAge: 3000, timeout: 20000}, FRAMED = self !== top, kmTo = at => Math.round(dist(at, TOWN) / 1000);
function locate(ok, bad) { if (!navigator.geolocation) return bad(t('noGps')); navigator.geolocation.getCurrentPosition(g => { const at = toMap(g.coords.latitude, g.coords.longitude); if (!inArea(...at)) return bad(t('far', kmTo(at))); me = {at, acc: g.coords.accuracy, t: Date.now()}; map.draw(); measureWalks(); ok(me); }, e => bad(e?.code === 1 ? FRAMED ? t('framed') : t('denied') : t('noFix')), GEO); }
function startGps() {
  if (!navigator.geolocation) { walk.wait = t('noGps'); stepCard(null); return; }
  watch = navigator.geolocation.watchPosition(g => { if (!walk) return; const c = g.coords, at = toMap(c.latitude, c.longitude); if (!inArea(...at)) { walk.wait = t('farWalk', kmTo(at)); stepCard(null); return; } me = {at, acc: c.accuracy, t: Date.now()}; moved(at, c.accuracy, c.speed > .5 && c.heading >= 0 ? c.heading : heading); }, e => { if (walk && !walk.pos) { walk.wait = e.code === 1 ? FRAMED ? t('framed') : t('deniedWalk') : t('noSky'); stepCard(null); } }, GEO);
}
function stopGps() { if (watch != null) navigator.geolocation.clearWatch(watch); watch = null; }
function turned(e) { const h = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null); if (h == null) return; heading = (h + (screen.orientation?.angle || 0)) % 360; if (walk && !walk.sim && walk.pos && performance.now() - (turned.t || 0) > 150) { turned.t = performance.now(); walk.dir = heading; stepCard(walk.step ?? null, dist(walk.pos, pin.at)); map.draw(); } }
function compassOn() { const D = window.DeviceOrientationEvent; if (!D) return; const on = () => { addEventListener('deviceorientationabsolute', turned); addEventListener('deviceorientation', turned); }; if (D.requestPermission) D.requestPermission().then(s => s === 'granted' && on()).catch(() => {}); else on(); }
async function lock(on) { try { if (on) { wake = await navigator.wakeLock?.request('screen'); } else { await wake?.release(); wake = null; } } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && walk && !walk.sim) lock(true); });

/* ---------- on top of the map: the route, the X, you ---------- */
map.over = cx => {
  const X = x => map.X(x), Y = y => map.Y(y), s = map.v.s; cx.lineCap = 'butt'; cx.lineJoin = 'round';
  if (pin && pin.sure === 'area' && mode === 'place') { const x = X(pin.at[0]), y = Y(pin.at[1]), R = Math.max(46, Math.min(pin.r, 600) * s), g = cx.createRadialGradient(x, y, 0, x, y, R), c = colour(pin.stays[0].s); g.addColorStop(0, c + '73'); g.addColorStop(.6, c + '38'); g.addColorStop(1, c + '00'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, R, 0, 7); cx.fill(); }
  const r = walk?.r || (mode === 'plan' || mode === 'found' ? plan : null); if (r) route(cx, r, walk?.along ?? -1);
  if (pin && ['plan', 'walk', 'found'].includes(mode)) mark(cx, X(pin.at[0]), Y(pin.at[1]));
  const at = walk ? walk.pos : mode !== 'found' && me && Date.now() - me.t < 9e5 ? me.at : null; if (at) dot(cx, X(at[0]), Y(at[1]), walk ? walk.acc : me.acc, walk ? walk.dir : null);
};
function route(cx, r, done) {
  const s = map.v.s, runs = []; let cur = null, lx = -99, ly = -99, n = r.dots.length;
  r.dots.forEach((d, i) => { const o = map.isOld(d[0], d[1]), was = d[2] < done, key = (o ? 2 : 0) + (was ? 1 : 0); let x = map.X(d[0]), y = map.Y(d[1]);
    if (o) { const a = r.dots[Math.max(0, i - 1)], b = r.dots[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, k = 1.5 * Math.sin(d[2] * s / 23) + .9 * Math.sin(d[2] * s / 9.7 + 1); x += -dy / L * k; y += dx / L * k; }
    if (!cur || cur.key !== key) { const q = {key, p: cur ? [cur.p.at(-1)] : [], from: d[2]}; runs.push(q); cur = q; } else if (i < n - 1 && Math.hypot(x - lx, y - ly) < 2.5) return; cur.p.push([x, y]); lx = x; ly = y; });
  const line = p => { cx.beginPath(); p.forEach((q, i) => i ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1])); };
  for (const q of runs) if (q.key < 2) { cx.lineCap = 'round'; line(q.p); cx.globalAlpha = q.key & 1 ? .5 : 1; cx.strokeStyle = '#fff'; cx.lineWidth = 11; cx.stroke(); cx.strokeStyle = q.key & 1 ? '#7d94ad' : BLUE; cx.lineWidth = 6.8; cx.stroke(); cx.globalAlpha = 1; }
  for (const q of runs) if (q.key > 1) { cx.lineCap = 'butt'; line(q.p); cx.strokeStyle = 'rgba(247,236,208,.78)'; cx.lineWidth = 10; cx.stroke(); cx.globalAlpha = q.key & 1 ? .34 : 1; cx.setLineDash([14, 8]); cx.lineDashOffset = q.from * s; cx.strokeStyle = RED; cx.lineWidth = 6; cx.stroke(); cx.setLineDash([]); cx.globalAlpha = 1; }
  const e = r.pts.at(-1), a = r.pts[0]; if (r.after > 8 && !r.fenced && !pin.viewpoint) { const go = () => { cx.beginPath(); cx.moveTo(map.X(e[0]), map.Y(e[1])); cx.lineTo(map.X(pin.at[0]), map.Y(pin.at[1])); cx.setLineDash([.1, 11]); cx.stroke(); }; cx.lineCap = 'round'; cx.strokeStyle = 'rgba(247,236,208,.85)'; cx.lineWidth = 9; go(); cx.strokeStyle = RED; cx.lineWidth = 5.6; go(); cx.setLineDash([]); }
  if (!walk || walk.before === 0) { cx.beginPath(); cx.arc(map.X(a[0]), map.Y(a[1]), 8, 0, 7); cx.fillStyle = '#fff'; cx.fill(); cx.lineWidth = 5; cx.strokeStyle = DARK; cx.stroke(); }
}
const XP = new Path2D(CROSS);
function mark(cx, x, y) {
  if (QUIET.has(pin.id)) { cx.beginPath(); cx.arc(x, y, 8, 0, 7); cx.fillStyle = DARK; cx.fill(); cx.lineWidth = 3.5; cx.strokeStyle = '#fff'; cx.stroke(); return; }
  cx.save(); cx.translate(x, y); cx.scale(.86, .86); cx.lineWidth = 8; cx.strokeStyle = 'rgba(255,244,210,.95)'; cx.stroke(XP); cx.fillStyle = RED; cx.fill(XP); cx.restore();
}
function dot(cx, x, y, acc, dir) {
  const R = Math.min(400, (acc || 0) * map.v.s); if (R > 16) { cx.beginPath(); cx.arc(x, y, R, 0, 7); cx.fillStyle = 'rgba(31,98,196,.15)'; cx.fill(); }
  if (dir != null) { cx.save(); cx.translate(x, y); cx.rotate(dir * Math.PI / 180); const g = cx.createLinearGradient(0, -8, 0, -50); g.addColorStop(0, 'rgba(31,98,196,.65)'); g.addColorStop(1, 'rgba(31,98,196,0)'); cx.fillStyle = g; cx.beginPath(); cx.moveTo(-6, -6); cx.lineTo(-23, -50); cx.lineTo(23, -50); cx.lineTo(6, -6); cx.fill(); cx.restore(); }
  cx.beginPath(); cx.arc(x, y, 13, 0, 7); cx.fillStyle = '#fff'; cx.shadowColor = 'rgba(0,0,0,.45)'; cx.shadowBlur = 7; cx.fill(); cx.shadowBlur = 0; cx.beginPath(); cx.arc(x, y, 9, 0, 7); cx.fillStyle = BLUE; cx.fill();
}

/* ---------- pins ---------- */
const btn = {}, grp = [], lw = {};
for (const p of PL) { const b = document.createElement('button'); b.dataset.go = p.id; b.innerHTML = '<div></div><span></span>'; $('pins').append(b); btn[p.id] = b; }
function measure() { const c = map.cx; c.save(); c.font = `750 18px ${FACE}`; for (const p of PL) lw[p.id] = c.measureText(lab(p)).width + 6; lw.town = c.measureText(t('kundaTown')).width + 6; c.restore(); }
let rects = [];
function label(el, x, y, W, must, own, big = 0) {
  const sp = el.querySelector('span'), w = map.w, h = map.h, d = 20 + big;
  for (const [dx, dy] of [[-W / 2, d - 1], [d + 1, -10], [-d - 1 - W, -10], [-W / 2, -d - 19]]) { const r = [x + dx, y + dy, x + dx + W, y + dy + 20]; if (r[0] < 2 || r[2] > w - 2 || r[1] < 2 || r[3] > h - 2 || rects.some(q => q !== own && r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) continue; rects.push(r); sp.style.display = ''; sp.style.transform = `translate(${24 + dx + 3}px,${24 + dy}px)`; return; }
  if (must) { sp.style.display = ''; sp.style.transform = `translate(${24 - W / 2 + 3}px,${24 + d - 1}px)`; } else sp.style.display = 'none';
}
map.avoid = () => { layPins(); return rects; };
map.onPaint = () => { if (map.used && !map.laid) layPins(); map.laid = false; };
const box = (id, m = 4) => { const e = $(id); if (!e?.offsetWidth) return []; const r = e.getBoundingClientRect(); return [[r.left - m, r.top - m, r.right + m, r.bottom + m]]; };
function layPins() {
  map.laid = true; const v = map.v, w = map.w, h = map.h; rects = ['name', 'lang', 'info', 'step', 'ctl', 'credit', 'note', 'card', 'edition'].flatMap(i => box(i));
  for (const p of PL) btn[p.id].style.display = 'none'; for (const g of grp) g.style.display = 'none';
  const at = p => [map.X(p[0]), map.Y(p[1])], off = (x, y) => x < -30 || y < -30 || x > w + 30 || y > h + 30, spot = (x, y, r) => { const q = [x - r, y - r, x + r, y + r]; rects.push(q); return q; };
  const put = (p, x, y, own, sel) => { const b = btn[p.id]; b.style.display = ''; b.className = (sel ? 'sel ' : '') + (mem.found[p.id] && !QUIET.has(p.id) ? 'got' : ''); b.style.transform = `translate(${x}px,${y}px)`; label(b, x, y, lw[p.id], sel, own, sel ? 9 : 0); };
  if (mode !== 'browse' && mode !== 'place') {
    if (pin) spot(...at(pin.at), 26); if (walk?.pos) spot(...at(walk.pos), 15);
    if (walk) { const seen = PL.filter(p => p !== pin && walk.facts.has(p.id)).map(p => [p, ...at(p.at)]).filter(q => !off(q[1], q[2]) && !(walk.pos && Math.hypot(q[1] - map.X(walk.pos[0]), q[2] - map.Y(walk.pos[1])) < 36)).map(q => [...q, spot(q[1], q[2], 19)]); for (const [p, x, y, own] of seen) put(p, x, y, own); } return;
  }
  if (edition.hidePins) return;
  const vis = shown(), G = [], selected = pin || edition.target;
  for (const p of selected && vis.includes(selected) ? [selected, ...vis.filter(q => q !== selected)] : vis) { const T = p.town && p !== selected && v.s < .05, [x, y] = at(T ? TOWN : p.at), g = p !== selected && G.find(q => q.m[0] !== selected && (T ? q.T : !q.T && Math.hypot(q.x - x, q.y - y) < 33)); g ? g.m.push(p) : G.push({x, y, T, m: [p]}); }
  const own = new Map(); for (const g of G) own.set(g, spot(g.x, g.y, g.m[0] === selected ? 28 : 19)); let gi = 0;
  for (const g of G) {
    if (off(g.x, g.y)) continue; if (g.m.length === 1) { put(g.m[0], g.x, g.y, own.get(g), g.m[0] === selected); continue; }
    let b = grp[gi]; if (!b) { b = document.createElement('button'); b.className = 'grp'; b.innerHTML = '<i></i><span></span>'; $('pins').append(b); grp.push(b); } gi++;
    b.style.display = ''; b.m = g.m; b.firstChild.textContent = g.m.length; b.setAttribute('aria-label', t('group', g.m.length, g.m.map(name).join(', '))); b.style.transform = `translate(${g.x}px,${g.y}px)`;
    if (g.T && g.m.every(p => p.town)) { b.lastChild.textContent = t('kundaTown'); label(b, g.x, g.y, lw.town, false, own.get(g), 2); } else b.lastChild.style.display = 'none';
  }
}
function paintPins() { for (const p of PL) { btn[p.id].firstChild.innerHTML = tok(p); btn[p.id].lastChild.textContent = lab(p); btn[p.id].setAttribute('aria-label', name(p)); } }

/* ---------- language ---------- */
function speak() {
  document.documentElement.lang = lang(); document.title = t('title'); document.querySelector('h1').textContent = t('title'); $('credit').textContent = t('credit'); $('map').setAttribute('aria-label', t('mapLabel'));
  $('lang').textContent = lang() === 'ru' ? 'EN' : 'RU'; $('lang').setAttribute('aria-label', t('lang')); $('lang').lang = lang() === 'ru' ? 'en' : 'ru'; for (const [i, k] of [['zin', 'zin'], ['zout', 'zout'], ['me', 'locate'], ['info', 'info']]) $(i).setAttribute('aria-label', t(k)); document.querySelector('#sheet .shut').setAttribute('aria-label', t('close'));
  ctl(); count(); paintPins(); measure(); edition.draw(); map.draw();
}

/* ---------- buttons ---------- */
const ACT = {
  list: () => { if (mode === 'found') { mode = 'place'; history.replaceState(null, '', '#all'); goList(); } else hash('all'); }, place: () => goPlace(pin), walk: () => goPlan(), story: () => story(pin),
  town: () => start(TOWN, 'town'), gps: () => { if (from === 'busy') return; find(); planCard(); }, go: () => begin(false), sim: () => begin(true), end: () => { const p = pin; if (!walk?.sim) { mem.walk = null; keep(); } goPlace(p); }, here: () => arrive(), close: () => $('sheet').close(),
  play: () => { if (walk.t >= 1) walk.t = 0; walk.play = !walk.play; walk.follow = true; ctl(); playSign(); }, steps: () => stepSheet(walk?.r || plan, walk ? walk.step ?? 0 : -1),
  info: () => sheet(entrance()+INFO[lang()](SRC, PL.length)),
  lang: () => {
    setLang(lang() === 'ru' ? 'en' : 'ru');
    const url = new URL(location.href);
    if (url.searchParams.has('lang')) {
      url.searchParams.set('lang',lang());
      history.replaceState(null,'',url);
    }
    mem.lang = lang(); keep(); speak();
    if (mode === 'found') goPlace(pin); else pin ? placeCard(pin) : browseCard();
  },
  forget: () => { mem.walk = null; keep(); browseCard(); },
  resume: b => { const s = mem.walk; b.textContent = t('looking'); locate(m => { pin = byId(s.id); const r = roads && makeRoute(m.at, pin); if (!r) { pin = null; browseCard(); return; } plan = r; begin(false, s); }, n => { pin = byId(s.id); to('plan'); start(TOWN, 'town'); planCard(n); }); }
};
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (a) return ACT[a.dataset.act]?.(a);
  const m = e.target.closest('[data-more]') || (walk && e.target.closest('#pins [data-go]')); if (m) return story(byId(m.dataset.more || m.dataset.go));
  const item = e.target.closest('.plate button'); if (item) return selectPlate(item);
  const q = e.target.closest('#per button');
  if (q) {
    const prev = per;
    per = +q.dataset.p === per ? 0 : +q.dataset.p;
    paintPins(); browseCard();
    if (per === 4 || prev === 4) home();
    map.draw(); return;
  }
  const g = e.target.closest('[data-go]'); if (g) { if (mode === 'found') mode = 'place'; return hash(g.dataset.go); }
  const c = e.target.closest('.grp'); if (c) return map.fly(map.fit(c.m.map(p => p.at), pad(40), .3));
  if (e.target === $('sheet')) $('sheet').close();
});
$('old').onclick = () => { if (walk) { peek = !peek; old(walk.q, 500); } else { base = base === 'old' ? 'now' : 'old'; world(900); } ctl(); };
const zoom = k => { const [a, r, b, l] = pad(0); map.zoom(k, walk?.follow ? (l + map.w - r) / 2 : undefined, walk?.follow ? (a + map.h - b) / 2 : undefined); if (walk) walk.scale = map.v.s; };
$('zin').onclick = () => zoom(1.7); $('zout').onclick = () => zoom(1 / 1.7);
$('me').onclick = () => { if (walk) { walk.follow = true; ctl(); if (walk.pos) look(walk.pos, walk.scale || .62); return; } locate(m => look(m.at, Math.max(map.v.s, .2)), n => note(n, 6000)); };
map.onTap = (x, y) => { if (mode === 'plan') start([x, y], 'tap'); };
addEventListener('hashchange', openHash);
addEventListener('keydown', e => { if (e.key === 'Escape' && (mode === 'place' || edition.year) && !document.querySelector('dialog[open]')) hash(edition.target?.id || 'all'); });

/* ---------- save for walking without signal ---------- */
let state = null; const saved = s => { if (s) state = s; if (state && $('saved')) $('saved').textContent = state.done >= state.all ? t('saved') : state.fail ? t('part') : t('saving', Math.round(state.done / state.all * 100)); };
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !walk && !document.querySelector('dialog[open]')) location.reload(); });
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(r => { navigator.serviceWorker.addEventListener('message', e => { if (e.data?.all) saved(e.data); }); r.active?.postMessage('save'); }).catch(() => {});
}

/* ---------- start ---------- */
speak(); browseCard(); map.onSize = () => { Object.assign(map.v, overview()); map.clamp(); };
if (map.w) map.onSize(); goList(); if (location.hash) openHash();
Promise.all(['750 18px ', '850 30px '].map(f => document.fonts?.load(f + FACE, 'Aõ Жя'))).then(() => { measure(); if (mode === 'browse' && !edition.year) home(1); map.draw(); });
const get = f => fetch(f).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); });
get('now.json').then(d => map.setNow(d)).catch(() => note(t('broken'), 0));
Promise.all([get('roads.json'), get('land.json')]).then(([d, l]) => { land = new Land(l); map.setLand(land); roads = new Routes(d, land); map.setRoads(roads); measureWalks(); if (mode === 'plan' && start.wait) start(...start.wait); }).catch(() => { broken = true; if (mode === 'plan') planCard(t('broken')); });
get('old/tiles.json').then(m => map.setOld(m)).catch(() => {});
if (location.hostname === 'localhost') window.T = {map, get walk() { return walk; }, get mode() { return mode; }, get plan() { return plan; }, get roads() { return roads; }, get land() { return land; }, get from() { return from; }, simTo, mem};
