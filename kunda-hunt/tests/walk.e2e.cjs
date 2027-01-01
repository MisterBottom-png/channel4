// Drives the page like a person would. Usage: node tests/walk.e2e.cjs PART   (needs the page at localhost:8123)
const {chromium} = require('playwright'), assert = require('assert'), URL0 = 'http://localhost:8123/';
const PART = process.argv[2], SHOT = process.env.SHOTS;
const ready = p => p.waitForFunction(() => window.T && T.map.lay && T.map.road && T.map.old.a && T.roads, null, {timeout: 20000});
const mode = p => p.evaluate(() => T.mode), txt = (p, s) => p.locator(s).innerText();
async function open(b, o = {}, hash = '') { const c = await b.newContext({viewport: {width: 390, height: 780}, deviceScaleFactor: 1, serviceWorkers: 'block', locale: 'en', ...o}); const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(String(e.stack))); await p.goto(URL0 + hash); await ready(p); return p; }
// map metres to degrees, by search with the page's own maths
const deg = (p, at) => p.evaluate(async at => { const {toMap} = await import('./js/geo.js'); let a = 59.5, o = 26.5; for (let i = 0; i < 12; i++) { const q = toMap(a, o); a += (q[1] - at[1]) / 111400; o += (at[0] - q[0]) / 56600; } return {latitude: a, longitude: o}; }, at);
const put = async (p, at, acc = 8) => { await p.context().setGeolocation({...await deg(p, at), accuracy: acc}); await p.waitForTimeout(25); };
const on = (p, d) => p.evaluate(d => { const r = T.walk.r; let i = r.cum.findIndex(c => c >= d); if (i < 1) i = i < 0 ? r.cum.length - 1 : 1; const a = r.pts[i - 1], b = r.pts[i], t = (d - r.cum[i - 1]) / ((r.cum[i] - r.cum[i - 1]) || 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }, d);
async function pins(b, locale, half) { // every pin: plan it, run the preview to the end, read its story
  const p = await open(b, {locale}); const ids = await p.evaluate(async () => (await import('./js/places.js')).PL.map(p => p.id)); assert.equal(ids.length, 38); const bad = /NaN|undefined|Infinity|null|\[object/;
  for (const [i, id] of ids.entries()) { if (i % 2 !== half) continue; await p.evaluate(i => location.hash = i, id); await p.waitForFunction(() => T.mode === 'place'); await p.click('[data-act=story]'); const s = await txt(p, '#page'); assert(!bad.test(s), id + s); if (locale === 'ru') assert(!/\b(the|was|German|Soviet|and)\b/.test(s), 'English left in ' + id + ': ' + s.match(/.{0,30}\b(the|was|German|Soviet|and)\b.{0,30}/)); await p.click('#sheet .shut');
    await p.click('[data-act=walk]'); await p.waitForFunction(() => T.plan); await p.click('[data-act=town]'); const n = await p.evaluate(() => ({len: T.plan.len, gap: T.plan.after, text: document.getElementById('card').innerText})); assert(!bad.test(n.text), id + n.text);
    await p.click('[data-act=sim]'); const h = await p.evaluate(() => { T.walk.play = false; let s = ''; for (let t = 0; t <= 1; t += .02) { T.simTo(t); s += document.getElementById('step').innerText + document.getElementById('note').innerText; } return s + document.getElementById('card').innerText; }); assert(!bad.test(h), id + h); await p.evaluate(() => { T.walk.t = .995; T.walk.play = true; }); await p.waitForFunction(() => T.mode === 'found', null, {timeout: 6000}); const f = await txt(p, '#card'); assert.match(f, ['cement-plant-camp', 'vanamoisa-camp', 'kunda-post', 'manor-mill', 'memorial'].includes(id) ? /^(You are here|Вы на месте)/ : /^(Found it!|Area found!|Нашли!|Нашли район!)/); assert.equal(await p.evaluate(() => Object.keys(T.mem.found).length), 0, 'a preview is not a find'); console.log(id, Math.round(n.len), 'm, stops', Math.round(n.gap), 'm from the pin'); await p.click('#card [data-act=list]'); await p.waitForFunction(() => T.mode === 'browse'); }
  return p;
}
const TESTS = {
  async gps(b) {
    const p = await open(b, {geolocation: {latitude: 59.50336, longitude: 26.53431, accuracy: 10}, permissions: ['geolocation']}, '#ojakyla-camp');
    await p.click('[data-act=walk]'); await p.waitForFunction(() => T.mode === 'plan' && T.from === 'me'); await p.click('[data-act=go]'); await p.waitForFunction(() => T.walk?.pos);
    let len = await p.evaluate(() => T.walk.r.len), s = 5; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647 - .5;
    for (let d = 0; d < len * .4; d += 45) { const a = await on(p, d); await put(p, [a[0] + rnd() * 18, a[1] + rnd() * 18]); assert.equal(await txt(p, '#year'), 'Undated'); }
    assert.equal(await p.evaluate(() => T.walk.before), 0, 'jitter must not start a new route');
    const before = await p.evaluate(() => ({q: T.walk.q, r: T.walk.r.len})); const a = await on(p, len * .4); for (let i = 1; i < 14; i++) await put(p, [a[0] + 12 * i, a[1] - 14 * i]);
    await p.waitForFunction(() => T.walk.before > 0, null, {timeout: 4000}); const re = await p.evaluate(() => ({q: T.walk.q, len: T.walk.r.len})); assert(Math.abs(re.q - before.q) < .15, `progress jumped ${before.q} ${re.q}`); if (SHOT) await p.screenshot({path: SHOT + 'reroute.png'});
    await p.click('#old'); await p.waitForTimeout(700); assert.equal(await p.evaluate(() => T.map.world.r), 0); await put(p, await on(p, 20)); assert.equal(await p.evaluate(() => T.map.world.r), 0, 'today’s map stays while it is on'); if (SHOT) await p.screenshot({path: SHOT + 'peek.png'}); await p.click('#old'); await p.waitForTimeout(700); assert(await p.evaluate(() => T.map.world.r > 100));
    // the phone reloads the page in the middle of the walk
    await p.waitForTimeout(100); for (let d = 0; d < 500; d += 60) await put(p, await on(p, d)); await p.evaluate(() => { T.walk.kept = 0; }); await put(p, await on(p, 520)); await p.goto(URL0 + '#all'); await p.reload(); await ready(p); await p.click('[data-act=resume]'); await p.waitForFunction(() => T.mode === 'walk' && T.walk.pos); assert(await p.evaluate(() => T.walk.q > .3), 'progress is kept');
    len = await p.evaluate(() => T.walk.r.len); for (let d = 0; d < len + 60 && await mode(p) === 'walk'; d += 50) await put(p, await on(p, Math.min(d, len)));
    await p.waitForFunction(() => T.mode === 'found', null, {timeout: 4000}); assert.match(await txt(p, '#card'), /Found it!\s+The year is not known/); assert(await p.evaluate(() => T.mem.found['ojakyla-camp'])); if (SHOT) await p.screenshot({path: SHOT + 'found.png'});
    await p.locator('#card [data-act=list]').click(); assert.equal(await txt(p, '#count'), '1/38'); assert.equal(await p.locator('.stop.got').count(), 1); assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--age').trim()), '0'); return p;
  },
  async spot(b) { // a pin off the path: the last bit is an arrow
    const p = await open(b, {geolocation: {latitude: 59.5290, longitude: 26.4390, accuracy: 6}, permissions: ['geolocation']}, '#toolse-battery'); await p.click('[data-act=walk]'); await p.waitForFunction(() => T.mode === 'plan' && T.from === 'me'); await p.click('[data-act=go]'); await p.waitForFunction(() => T.walk?.pos);
    const len = await p.evaluate(() => T.walk.r.len); let y = 9999;
    for (let d = 0; d <= len; d += 30) {
      await put(p, await on(p, d));
      const n = +await txt(p, '#year');
      assert(n >= 1941 && n <= y + 1, `year changed incorrectly ${y} ${n}`);
      y = Math.min(y, n);
    } await put(p, await on(p, len)); assert.equal(await mode(p), 'walk'); assert.match(await txt(p, '#step'), /To the spot, /); if (SHOT) await p.screenshot({path: SHOT + 'leave.png'});
    const e = await on(p, len), t = [637921 - 626000, 6607000 - 6601691]; for (const k of [.3, .6, .95]) await put(p, [e[0] + (t[0] - e[0]) * k, e[1] + (t[1] - e[1]) * k]); await p.waitForFunction(() => T.mode === 'found', null, {timeout: 3000}); return p;
  },
  async area(b) { // a place known only roughly: the walk goes on past the old circle, right up to the X
    const p = await open(b, {geolocation: {latitude: 59.5075, longitude: 26.5160, accuracy: 6}, permissions: ['geolocation']}, '#town-units'); await p.click('[data-act=walk]'); await p.waitForFunction(() => T.mode === 'plan' && T.from === 'me'); await p.click('[data-act=go]'); await p.waitForFunction(() => T.walk?.pos);
    const t = [643500 - 626000, 6607000 - 6598900], len = await p.evaluate(() => T.walk.r.len); let d = 0, at, seen = 0; for (; d < len && await mode(p) === 'walk'; d += 25) { at = await on(p, d); await put(p, at); const gap = await p.evaluate(() => { const w = T.walk; if (!w) return null; const x = T.map.X(w.pos[0]), y = T.map.Y(w.pos[1]); return Math.min(...[...document.querySelectorAll('#pins button')].filter(b => b.offsetWidth).map(b => { const r = b.getBoundingClientRect(); return Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y); })); }); if (gap != null && gap < 1e6) { seen++; assert(gap > 34, 'a token covers you: ' + gap); } } await p.waitForFunction(() => T.mode === 'found', null, {timeout: 3000}); assert(seen > 3, 'tokens were compared'); assert(Math.hypot(at[0] - t[0], at[1] - t[1]) < 60, 'found too early: ' + Math.hypot(at[0] - t[0], at[1] - t[1])); assert.match(await txt(p, '#card'), /German commandant/); return p;
  },
  async yards(b) { // yards and fences: said before, on the way, and at the end
    const p = await open(b, {geolocation: {latitude: 59.5075, longitude: 26.5349, accuracy: 6}, permissions: ['geolocation']}, '#toolse-post'); await p.click('[data-act=walk]'); await p.waitForFunction(() => T.mode === 'plan' && T.from === 'me'); assert(await p.evaluate(() => T.plan.fenced)); assert.match(await txt(p, '#card'), /The X is in a yard/); assert.match(await txt(p, '#card'), /Stripes, gates/);
    await p.click('[data-act=go]'); await p.waitForFunction(() => T.walk?.pos); const y = await p.evaluate(async () => { const {onLine} = await import('./js/routes.js'), w = T.walk; for (const a of T.land.areas) { const r = a[0], q = [r.reduce((s, c) => s + c[0], 0) / r.length, r.reduce((s, c) => s + c[1], 0) / r.length]; const d = onLine(w.r.pts, q).d; if (T.land.at(q) && d > 12 && d < 40) return q; } });
    assert(y, 'a yard next to the walk'); await put(p, y); await put(p, [y[0] + 1, y[1]]); await p.waitForFunction(() => /You are in a yard/.test(document.getElementById('note').innerText), null, {timeout: 3000});
    const end = await p.evaluate(() => { const r = T.walk.r; return r.len; }); for (const d of [end - 60, end - 30, end - 5]) await put(p, await on(p, d)); await p.waitForFunction(() => T.mode === 'found', null, {timeout: 3000}); assert.match(await txt(p, '#card'), /don’t go in/);
    await p.click('#card [data-act=list]'); await p.evaluate(() => location.hash = 'school'); await p.waitForFunction(() => T.mode === 'place'); await p.click('[data-act=walk]'); await p.waitForFunction(() => T.plan); const home = await p.evaluate(() => { const e = T.roads.edges.filter(e => e.shut && e.len > 120 && T.land.at(e.pts[Math.floor(e.pts.length / 2)]))[3]; T.map.onTap(...e.pts[Math.floor(e.pts.length / 2)]); return T.plan.yard; }); assert(home > 15); assert.match(await txt(p, '#card'), /Starts in a yard/); return p;
  },
  async denied(b) { const p = await open(b, {}, '#kalvi-manor'); await p.click('[data-act=walk]'); await p.waitForSelector('.warn.loud'); assert.match(await txt(p, '#card'), /can’t see your location/); assert(await p.evaluate(() => T.plan.len > 1e4), 'a walk from the centre is ready'); await p.waitForTimeout(800); assert(await p.evaluate(() => T.map.Y(Math.max(...T.plan.pts.map(q => q[1]))) < document.getElementById('card').getBoundingClientRect().top), 'the whole walk is above the card'); await p.mouse.click(200, 200); await p.waitForFunction(() => T.from === 'tap'); await p.click('[data-act=go]'); await p.waitForFunction(() => /can’t see/.test(document.getElementById('step').innerText)); await p.click('[data-act=end]'); assert.equal(await mode(p), 'place'); return p; },
  async away(b) { const p = await open(b, {geolocation: {latitude: 59.437, longitude: 24.7536}, permissions: ['geolocation']}, '#school'); await p.click('[data-act=walk]'); await p.waitForSelector('.warn.loud'); assert.match(await txt(p, '#card'), /You are 10\d km from Kunda/); await p.click('[data-act=place]'); await p.click('#me'); await p.waitForFunction(() => /from Kunda/.test(document.getElementById('note').innerText)); return p; },
  async pins1(b) { return pins(b, 'en', 0); }, async pins2(b) { return pins(b, 'ru', 1); },
  async pins3(b) { return pins(b, 'ru', 0); }, async pins4(b) { return pins(b, 'en', 1); },
  async taps(b) { // random starting points, sea and corners too
    const p = await open(b, {}, '#harbour'); let s = 11; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; await p.click('[data-act=walk]'); for (let i = 0; i < 25; i++) { await p.evaluate(([x, y]) => T.map.onTap(x, y), [rnd() * 35000, rnd() * 25000]); assert.equal(await p.evaluate(() => T.from), 'tap'); assert(await p.evaluate(() => T.plan.len > 100)); } return p; },
  async offline(b) { const c = await b.newContext({viewport: {width: 390, height: 780}, locale: 'en'}), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(String(e.stack))); await p.goto(URL0); await ready(p); await p.click('#info'); await p.waitForFunction(() => /whole map is saved/.test(document.getElementById('saved')?.innerText || ''), null, {timeout: 50000}); await c.setOffline(true); await p.goto(URL0 + '#malla-barracks'); await p.reload(); await ready(p); assert(await p.evaluate(() => document.fonts.check('750 18px "Sofia Sans Extra Condensed"', 'Ж')), 'Russian letters are saved'); await p.click('[data-act=walk]'); await p.waitForFunction(() => T.plan); await p.click('[data-act=sim]'); await p.evaluate(() => { T.walk.play = false; T.simTo(.8); }); await p.waitForTimeout(900); const ok = await p.evaluate(() => [...T.map.imgs.values()].every(i => i.ok) && T.map.imgs.size > 1); assert(ok, 'old map tiles load without signal'); return p; },
  async language(b) { const p = await open(b, {locale: 'ru-RU'}, '#toolse-battery'); assert.equal(await txt(p, 'h1'), 'Военная Кунда'); assert.equal(await p.evaluate(() => document.documentElement.lang), 'ru'); assert.match(await txt(p, '#card'), /Батарея Тоолсе/); await p.click('#lang'); assert.match(await txt(p, '#card'), /Toolse gun battery/); await p.reload(); await ready(p); assert.equal(await txt(p, 'h1'), 'Wartime Kunda', 'the choice is remembered'); await p.goto(URL0 + '?lang=ru'); await ready(p); assert.equal(await txt(p, 'h1'), 'Военная Кунда'); return p; },
  async wide(b) { const p = await open(b, {viewport: {width: 1280, height: 800}}, '#malla-barracks'); await p.click('[data-act=walk]'); await p.waitForFunction(() => T.plan); await p.click('[data-act=sim]'); await p.evaluate(() => { T.walk.play = false; T.simTo(.5); }); const x = await p.evaluate(() => [T.map.X(T.walk.pos[0]), document.getElementById('card').getBoundingClientRect().right]); assert(x[0] > x[1] + 100, 'you are not under the card'); return p; },
  async small(b) { for (const locale of ['en', 'ru']) { const p = await open(b, {viewport: {width: 340, height: 600}, locale}); const over = async w => { assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('#card *,#top *,#step *,#note *,#page *')].filter(e => e.offsetWidth && !e.closest('#strip,svg') && (e.getBoundingClientRect().right > innerWidth + 1 || (e.matches('button,h1,h2') && e.scrollWidth > e.clientWidth + 1))).map(e => e.outerHTML.slice(0, 90))), [], w); };
      await over('list'); await p.click('#info'); await over('info'); await p.click('#sheet .shut'); for (const id of ['cement-plant-camp', 'harbour', 'sami-trenches']) { await p.evaluate(i => location.hash = i, id); await p.waitForFunction(() => T.mode === 'place'); await over(id); await p.click('[data-act=story]'); await over('story ' + id); await p.click('#sheet .shut'); await p.click('[data-act=walk]'); await p.waitForFunction(() => T.plan); await p.waitForSelector('.warn.loud'); await over('plan ' + id); const go = await p.locator('[data-act=go]').boundingBox(); assert(go.y + go.height <= 600, 'Go is in view'); await p.click('[data-act=sim]'); await p.evaluate(() => { T.walk.play = false; T.simTo(.5); }); await over('walk ' + id); const y = await p.evaluate(() => [T.map.Y(T.walk.pos[1]), document.getElementById('step').getBoundingClientRect().bottom, document.getElementById('card').getBoundingClientRect().top]); assert(y[0] > y[1] && y[0] < y[2], 'you are in view ' + y); await p.click('[data-act=end]'); await p.click('#card [data-act=list]'); }
      if (locale === 'ru') return p; assert.deepEqual(p.errs, []); } }
};
(async () => {
  const b = await chromium.launch({executablePath: process.env.CHROMIUM_PATH});
  let bad = 0;
  for (const n of PART ? PART.split(',') : Object.keys(TESTS)) {
    try {
      const p = await TESTS[n](b);
      assert.deepEqual(p.errs, []);
      console.log('ok', n);
    } catch (e) {
      bad++;
      console.log('FAILED', n, String(e.stack).split('\n').slice(0, 6).join('\n'));
    } finally {
      await Promise.all(b.contexts().map(c => c.close()));
    }
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})();
