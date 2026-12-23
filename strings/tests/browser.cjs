// Opens the piece in a real browser and uses it with real mouse and touch
// input. Needs Playwright and `npm install`. Pictures go to tests/pictures/.
const { chromium } = require('playwright');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { execFileSync, execSync } = require('node:child_process');

const root = path.join(__dirname, '..'), shots = path.join(__dirname, 'pictures');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json',
  '.mjs': 'text/javascript', '.wasm': 'application/wasm' };

async function open(browser, base, options = {}, before = null) {
  const page = await (await browser.newContext({ viewport: { width: 900, height: 700 }, ...options })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ReadPixels/.test(m.text())) errors.push(m.text()); });
  if (before) await page.addInitScript(before);
  await page.goto(`${base ?? `file://${path.join(root, 'dist/Strings.html')}`}${base ? '/' : ''}#test`);
  return { page, errors };
}
const loaded = (page) => page.waitForFunction(() => window.strings, null, { timeout: 30000 });
const ready = async (page) => { await loaded(page); await page.click('#use-touch'); };
const pose = (page) => page.evaluate(() => structuredClone(window.strings.pointer.pose));
// Stop the live loop and play an exact number of steps, so slow machines agree.
const play = (page, steps) => page.evaluate((n) => { strings.pause(); strings.run(n); strings.look.render(); }, steps);
const shot = (page, name) => page.screenshot({ path: path.join(shots, `${name}.png`) });

async function looks(browser, base, name, width, height) {
  const { page, errors } = await open(browser, base, { viewport: { width, height } });
  await ready(page);
  for (const [kind, wake] of [['dark', 0], ['glow', 1]]) {
    await page.evaluate((w) => strings.setWake(w), wake);
    await play(page, 1);
    const spots = await page.evaluate(() => {
      const { hand, puppet, look } = strings;
      return [...hand.tips(), hand.pos[0], ...puppet.bodies.map((b) => b.x), [hand.post.x, 0, 0]].map((p) => look.toScreen(p));
    });
    const floor = await page.evaluate(() => document.getElementById('controls').getBoundingClientRect().top);
    assert.ok(spots.every(([x, y]) => x > 0 && x < width && y > 0 && y < floor), 'something is out of view');
    await shot(page, `${name}-${kind}`);
  }
  assert.deepEqual(errors, []);
}

// Plays one ending without pictures and records its sound, faster than real time.
async function record(browser, base, stage, seconds, check) {
  const { page, errors } = await open(browser, base, { viewport: { width: 300, height: 300 } });
  await ready(page);
  check(await page.evaluate(async ([from, length]) => {
    strings.pause();
    const [{ makePlay, STEP }, { makeSound }, { restPose }] = await Promise.all(['play', 'sound', 'handmath'].map((n) => import(`./src/${n}.js`)));
    const play = makePlay(await (await fetch('./models/rig.json')).json());
    const rate = 22050, ctx = new OfflineAudioContext(2, length * rate, rate), sound = makeSound(ctx);
    play.story.jump(from);
    for (let i = 0; i < length / STEP; i++) {
      const t = i * STEP, pose = restPose();
      if (from === 'pulling') Object.assign(pose, { x: Math.sin(t * 5) > 0 ? 1 : -1, y: Math.sin(t * 3.7) > 0 ? 0.8 : -0.1, curls: pose.curls.map((_, f) => (Math.sin(t * 4 + f) > 0 ? 1 : 0)) });
      if (from === 'dancing') pose.curls = pose.curls.map((_, f) => (Math.floor(t * 1.5) % 5 === f && t % 0.66 < 0.4 ? 1 : 0));
      play.advance(pose);
      sound.update(play.heard, play.takeEvents(), t);
    }
    const data = (await ctx.startRendering()).getChannelData(0), loud = [];
    let peak = 0;
    for (let s = 0; s + rate / 2 <= data.length; s += rate / 2) {           // loudness of each half second
      let sum = 0;
      for (let i = s; i < s + rate / 2; i++) { sum += data[i] ** 2; peak = Math.max(peak, Math.abs(data[i])); }
      loud.push(Math.sqrt(sum / (rate / 2)));
    }
    return { peak, loud, played: sound.played };
  }, [stage, seconds]));
  assert.deepEqual(errors, []);
}

// Runs in the page: a camera that films our own hand model, held upright.
function pretendCamera() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 480 }), film = window.film = { x: 0.5, y: 0.5, curled: 0 };
  let tracks = [];
  film.live = () => tracks.some((t) => t.readyState === 'live');
  navigator.mediaDevices.getUserMedia = async () => { const s = canvas.captureStream(20); tracks = s.getTracks(); return s; };
  window.filmHand = async () => {
    const THREE = await import('three'), { loadModel } = await import('./src/models.js');
    const model = await loadModel('hand'), scene = new THREE.Scene();
    const skin = new THREE.MeshStandardMaterial({ color: 0xc98d6b, roughness: 0.8 });
    model.traverse((o) => { if (o.isMesh) { o.material = skin; o.frustumCulled = false; } });
    scene.add(model, new THREE.HemisphereLight(0xffffff, 0x886655, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.position.set(-4, 9, 5);
    scene.add(sun);
    // Seen from above the back of the hand, fingers up.
    const view = new THREE.OrthographicCamera(-4, 4, 4, -4, 0.1, 50);
    view.position.set(-1.6, 20, 0.2); view.up.set(-1, 0, 0); view.lookAt(-1.6, 0, 0.2);
    const drawer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    drawer.setSize(420, 420);
    const { makeHand } = await import('./src/handmath.js'), { makeHandModel } = await import('./src/hand.js'), { HAND } = await import('./src/settings.js');
    const rig = (await (await fetch('./models/rig.json')).json()).hand, straight = [4, 8, 4], bent = [70, 90, 45];
    const hand = makeHand(rig, { ...HAND, wristBend: 0, fingerRest: [[0, 0, 0], ...Array(4).fill(straight)], fingerCurl: [[25, 40, 50], ...Array(4).fill(bent)] });
    const pictures = [], show = makeHandModel(model, hand);
    for (const curl of [0, 1]) {
      for (let i = 0; i < 200; i++) hand.update({ x: 0, y: 0, tilt: 0, turn: 0, curls: [0, curl, 0, 0, 0], present: true }, 1 / 60);
      show({ wrist: [0, 0, 0], local: hand.local });
      drawer.render(scene, view);
      pictures.push(await createImageBitmap(drawer.domElement));
    }
    const c = canvas.getContext('2d');
    setInterval(() => { c.fillStyle = '#dcd9d2'; c.fillRect(0, 0, 640, 480); c.drawImage(pictures[film.curled], film.x * 640 - 210, film.y * 480 - 210); }, 50);
    film.still = () => canvas.toDataURL('image/png');
  };
}

const jobs = {
  'looks right in a wide window, dark and glowing': (browser, base) => looks(browser, base, 'wide', 1280, 800),
  'looks right in a tall window, dark and glowing': (browser, base) => looks(browser, base, 'tall', 390, 780),
  async 'mouse: dragging moves the hand, a finger drag lifts its strings, the wheel turns'(browser, base) {
    const { page, errors } = await open(browser, base);
    await ready(page);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));    // the view has made room for the buttons
    // Half way from the wrist to the first knuckle: well inside the palm.
    const palm = await page.evaluate(() => { const [a, b] = [1, 5].map((k) => strings.look.toScreen(strings.hand.pos[k])); return a.map((v, i) => (v + b[i]) / 2); });
    await page.mouse.move(...palm);
    await page.mouse.down();
    await page.mouse.move(palm[0] - 90, palm[1] + 40, { steps: 5 });
    await page.mouse.up();
    let now = await pose(page);
    assert.ok(now.x < -0.2 && now.y < -0.05, JSON.stringify(now));
    await page.mouse.wheel(0, 200);
    await page.waitForFunction(() => strings.pointer.pose.turn > 0.1);
    await play(page, 200);
    await shot(page, 'mouse-moved');
    const own = (f) => page.evaluate((f) => {
      const all = strings.strings.flatMap((s, k) => (s.hand.finger === f ? [strings.puppet.tie(k)[1]] : []));
      return all.reduce((a, b) => a + b, 0) / all.length;
    }, f);
    const low = await own(1), tip = await page.evaluate(() => strings.look.toScreen(strings.hand.tips()[1]));
    await page.mouse.move(...tip);
    const finger = await page.evaluate((t) => strings.pick(...t), tip);
    await page.mouse.down();
    await page.mouse.move(tip[0], tip[1] + 140, { steps: 5 });
    now = await pose(page);
    assert.ok(finger >= 1 && now.curls[finger] === 1, `finger ${finger}: ${now.curls}`);
    await play(page, 200);
    await shot(page, 'mouse-curl');
    if (finger === 1) assert.ok(await own(1) > low + 0.2);
    await page.mouse.up();
    assert.deepEqual((await pose(page)).curls, [0, 0, 0, 0, 0]);
    assert.ok(await page.evaluate(() => document.getElementById('note').className !== ''));
    assert.deepEqual(errors, []);
  },
  async 'touch: one finger moves, two fingers turn'(browser, base) {
    const { page, errors } = await open(browser, base, { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
    await ready(page);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    await touch('touchStart', [[200, 500]]);
    await touch('touchMove', [[260, 460]]);
    await page.waitForFunction(() => strings.pointer.pose.x > 0.2 && strings.pointer.pose.y > 0.1, null, { timeout: 8000 });
    await touch('touchStart', [[260, 460], [100, 460]]);
    await touch('touchMove', [[260, 540], [100, 460]]);
    await page.waitForFunction(() => Math.abs(strings.pointer.pose.turn) > 0.2, null, { timeout: 8000 });
    await touch('touchEnd', []);
    await page.waitForFunction(() => !strings.pointer.pose.present, null, { timeout: 8000 });
    await play(page, 60);
    await shot(page, 'touch');
    assert.deepEqual(errors, []);
  },
  async 'controls: All, sliding, keys, the turn slider and a wrist drag'(browser, base) {
    const { page, errors } = await open(browser, base);
    await ready(page);
    const middle = async (name) => { const b = await page.getByRole('button', { name }).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const curls = async () => (await pose(page)).curls;
    await page.mouse.move(...await middle('All'));
    await page.mouse.down();
    assert.deepEqual(await curls(), [1, 1, 1, 1, 1]);
    await play(page, 240);
    await shot(page, 'pull-all');
    await page.mouse.up();
    assert.deepEqual(await curls(), [0, 0, 0, 0, 0]);
    await page.mouse.move(...await middle('Little'));
    await page.mouse.down();
    await page.mouse.move(...await middle('Middle'), { steps: 8 });
    assert.deepEqual(await curls(), [0, 0, 1, 1, 1]);
    await page.mouse.up();
    assert.deepEqual(await curls(), [0, 0, 0, 0, 0]);
    await page.keyboard.down('1');
    await page.keyboard.down('3');
    assert.deepEqual(await curls(), [1, 0, 1, 0, 0]);
    await page.keyboard.up('1');
    await page.keyboard.up('3');
    assert.deepEqual(await curls(), [0, 0, 0, 0, 0]);
    for (const [name, value] of [['turn-left', -1], ['turn-right', 1]]) {
      await page.getByRole('slider').fill(String(value));
      assert.equal((await pose(page)).turn, value);
      await play(page, 300);
      await shot(page, name);
    }
    await page.getByRole('slider').fill('0');
    await play(page, 300);
    const wrist = await page.evaluate(() => {
      const [a, b] = [0, 1].map((k) => strings.look.toScreen(strings.hand.pos[k]));
      return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    });
    await page.mouse.move(...wrist);
    await page.mouse.down();
    await page.mouse.move(wrist[0] - 100, wrist[1], { steps: 4 });
    await page.mouse.up();
    const now = await pose(page);
    assert.ok(now.turn < -0.3 && now.x === 0, JSON.stringify(now));
    assert.deepEqual(errors, []);
  },
  async 'story: set down, it stands, walks off, and the controls come back'(browser, base) {
    const { page, errors } = await open(browser, base, { viewport: { width: 640, height: 480 } });
    await ready(page);
    await page.evaluate(() => { strings.pause(); strings.story.jump('waking'); strings.setWake(0.8); });
    await play(page, 200);
    await shot(page, 'story-waking');
    await page.evaluate(() => strings.story.jump('pulling'));
    await play(page, 30);
    await shot(page, 'story-pulling');
    await page.evaluate(() => strings.story.jump('setdown'));
    for (const [name, steps] of [['lowered', 140], ['rising', 130], ['standing', 160], ['walking', 210]]) {
      await play(page, steps);
      await shot(page, `story-${name}`);
    }
    assert.ok(await page.evaluate(() => document.getElementById('controls').classList.contains('away')));
    await play(page, 600);
    assert.deepEqual(await page.evaluate(() => [strings.story.state.stage, document.getElementById('controls').classList.contains('away')]), ['hanging', false]);
    assert.deepEqual(errors, []);
  },
  async 'story: forced, the strings snap and it falls'(browser, base) {
    const { page, errors } = await open(browser, base, { viewport: { width: 640, height: 480 } });
    await ready(page);
    const push = (seconds) => page.evaluate((n) => {
      strings.pause();
      for (let i = 0; i < n * 60 && strings.story.state.stage === 'pulling'; i++) {
        const t = window.t = (window.t ?? 0) + 1 / 60;
        strings.play.advance({ x: Math.sin(t * 5) > 0 ? 0.8 : -0.8, y: Math.sin(t * 3.7) > 0 ? 0.6 : 0, tilt: 0, turn: 0, curls: [0, 0, 0, 0, 0] });
      }
      strings.run(1);
      return strings.story.state.stage;
    }, seconds);
    await page.evaluate(() => strings.story.jump('pulling'));
    await push(9);
    await shot(page, 'story-snapping');
    assert.equal(await push(60), 'broken');
    await play(page, 100);
    await shot(page, 'story-broken');
    assert.deepEqual(errors, []);
  },
  async 'sound: starts with a press, can be switched off, and stops when the tab is hidden'(browser, base) {
    const { page, errors } = await open(browser, base);
    await loaded(page);
    const state = () => page.evaluate(() => strings.sound.context?.state ?? 'none');
    const until = (want) => page.waitForFunction((w) => (strings.sound.context?.state ?? 'none') === w, want);
    const button = page.locator('#sound');
    assert.equal(await state(), 'none');
    assert.equal(await button.getAttribute('aria-label'), 'Sound off');
    await page.click('#use-touch');
    await until('running');
    await page.waitForFunction(() => document.getElementById('sound').title === 'Sound on');
    await shot(page, 'sound-on');
    await button.click();
    await until('suspended');
    await page.mouse.click(300, 300);                       // switched off stays off
    await page.waitForTimeout(200);
    assert.equal(await state(), 'suspended');
    assert.equal(await button.getAttribute('aria-label'), 'Sound off');
    await button.focus();
    await page.keyboard.press('Space');                     // the button's own key, not "all fingers"
    await until('running');
    assert.ok((await pose(page)).curls.every((c) => c < 0.3));
    const hide = (hidden) => page.evaluate((h) => {
      Object.defineProperty(document, 'hidden', { value: h, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
    await hide(true);
    await until('suspended');
    await hide(false);
    await until('running');
    assert.deepEqual(errors, []);
  },
  'sound: a forced ending has one snap per string, does not clip, and ends in silence': (browser, base) => record(browser, base, 'pulling', 21.5, (r) => {
    assert.equal(r.played.snap, 40);
    assert.equal(r.played.fall, 1);
    assert.ok(r.peak < 0.98, `peak ${r.peak}`);
    assert.ok(r.loud[5] > 0.01, `too quiet: ${r.loud[5]}`);
    assert.ok(r.loud.at(-1) < 0.0005, `not silent at the end: ${r.loud.at(-1)}`);
  }),
  'sound: the dance has music, and every pulled finger plays': (browser, base) => record(browser, base, 'dancing', 16, (r) => {
    assert.ok(r.played.note > 15 && r.played.beat > 12 && r.played.bass >= 3, JSON.stringify(r.played));
    assert.ok(r.peak < 0.95 && r.loud[8] > 0.01, JSON.stringify(r));
  }),
  async 'sound: every sound goes away when it is over, and the quietest note does no harm'(browser, base) {
    const { page, errors } = await open(browser, base, { viewport: { width: 300, height: 260 } });
    await ready(page);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');
    await cdp.send('HeapProfiler.enable');
    const alive = async () => {
      for (let i = 0; i < 3; i++) { await cdp.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(200); }
      return (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'AudioHandlers').value;
    };
    await page.evaluate(async () => {
      strings.pause();
      const { makeSound } = await import('./src/sound.js');
      window.ctx = new AudioContext();
      window.quiet = { stage: 'hanging', wake: 0, strain: 0, warm: 0, light: 1, x: 0, breath: 0, air: 0, tight: [0, 0, 0, 0, 0] };
      window.made = makeSound(ctx);
      made.update(quiet, [], 0);
    });
    await page.waitForTimeout(2500);
    const before = await alive();
    await page.evaluate(() => { for (const kind of Object.keys(made.played)) for (let i = 0; i < 12; i++) made.update(quiet, [{ kind, x: 0, strength: i ? 0.6 : 0, finger: i % 4 }], ctx.currentTime); });
    await page.waitForTimeout(12000);
    const after = await alive();
    assert.ok(after <= before + 6, `${after - before} parts are still there`);
    assert.deepEqual(errors, []);
  },
  async 'camera: its pictures do not fill the memory, and a mistake does not freeze the piece'(_, base) {
    // A browser of its own, to see how much memory its page holds.
    const own = await chromium.launchServer({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
    const browser = await chromium.connect(own.wsEndpoint());
    const kids = (p) => execSync(`pgrep -P ${p} || true`).toString().split('\n').filter(Boolean).flatMap((k) => [k, ...kids(k)]);
    const held = () => Math.max(...kids(own.process().pid).map((k) => {
      try { return +/RssShmem:\s+(\d+)/.exec(fs.readFileSync(`/proc/${k}/status`, 'utf8'))[1] / 1024 * /--type=renderer/.test(fs.readFileSync(`/proc/${k}/cmdline`, 'utf8')); } catch { return 0; }
    }));
    const { page } = await open(browser, base, { viewport: { width: 320, height: 280 } });
    await loaded(page);
    await page.evaluate(() => { for (let i = 0; i < 8; i++) strings.look.easeLoad(); });
    await page.click('#use-puppet');
    await page.waitForFunction(() => strings.camera.state === 'on', null, { timeout: 60000 });
    await page.waitForTimeout(3000);
    const before = held();
    await page.waitForTimeout(12000);
    const more = held() - before;
    await page.evaluate(() => { const take = strings.play.takeEvents; window.drawn = 0; const render = strings.look.render; strings.look.render = (t) => { drawn++; render(t); }; strings.play.takeEvents = () => { strings.play.takeEvents = take; throw new Error('on purpose'); }; });
    await page.waitForFunction(() => drawn > 10, null, { timeout: 20000 });
    await browser.close();
    await own.close();
    assert.ok(more < 25, `${more} MB more in 12 seconds`);
  },
  async 'dance: it stands, a tune asks for a finger, and the answer makes it leap'(browser, base) {
    const { page, errors } = await open(browser, base, { viewport: { width: 390, height: 844 } });
    await loaded(page);
    await page.evaluate(() => { for (let i = 0; i < 6; i++) strings.look.easeLoad(); });
    await page.click('#use-touch');
    await page.evaluate(() => { strings.story.jump('dancing'); strings.play.advance(strings.pointer.pose); strings.play.duet.state.t = 19; });
    await page.waitForFunction(() => strings.play.duet.ask !== null && strings.guide.now.what === 'echo' && document.getElementById('ring').style.opacity > 0.4, null, { timeout: 60000 });
    await shot(page, 'dance-asks');
    // Wherever the view has moved, the button and the finger still work.
    const f = await page.evaluate(() => strings.play.duet.state.row[0]);
    const b = await page.locator(`button[data-finger="${f}"]`).boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.waitForFunction(() => strings.play.duet.state.answered === 1, null, { timeout: 30000 });
    await page.mouse.up();
    await page.waitForFunction(() => strings.play.dancer.last.up > 0.4, null, { timeout: 30000 });
    await shot(page, 'dance-joy');
    assert.deepEqual(errors, []);
  },
  'sound: a gentle ending has steps, no snaps, and ends in silence': (browser, base) => record(browser, base, 'setdown', 17.5, (r) => {
    assert.equal(r.played.snap, 0);
    assert.equal(r.played.let, 40);
    assert.ok(r.played.step >= 8, `${r.played.step} steps`);
    assert.ok(r.peak < 0.9 && r.loud[8] > 0.005, JSON.stringify(r));
    assert.ok(r.loud.at(-1) < 0.0005, `not silent at the end: ${r.loud.at(-1)}`);
  }),
  async 'camera: a hand in the picture moves the big hand, and nothing leaves the page'(browser, base) {
    const { page, errors } = await open(browser, base, {}, pretendCamera);
    const outside = [];
    page.context().on('request', (q) => { if (!q.url().startsWith(base)) outside.push(q.url()); });
    await loaded(page);
    // This is about the hand, not the look: draw simply, so a busy machine keeps up.
    await page.evaluate(() => { for (let i = 0; i < 6; i++) strings.look.easeLoad(); filmHand(); });
    await page.click('#use-camera');
    await page.waitForFunction(() => strings.camera.state === 'on', null, { timeout: 40000 });
    const seen = (what, test) => page.waitForFunction(test, null, { timeout: 45000 }).catch(async () => {
      throw new Error(`${what}: ${await page.evaluate(() => JSON.stringify([strings.camera.state, strings.camera.pose, strings.hand.now.x, document.getElementById('note').textContent]))}`);
    });
    await seen('a hand is found', () => strings.camera.pose?.present && strings.camera.points);
    assert.ok(await page.isHidden('#controls') && await page.isVisible('#seen'));
    // It first learns where the middle is, from a dozen pictures.
    await page.evaluate(() => { let last = null; film.read = 0; const look = () => { const p = strings.camera.points; if (p && p !== last) { last = p; film.read++; } requestAnimationFrame(look); }; look(); });
    await seen('it has learned the middle', () => film.read > 13);
    await page.evaluate(() => { film.x = 0.32; });               // its right, as in a mirror
    await seen('it moves right', () => strings.camera.pose.x > 0.35 && strings.hand.now.x > 0.3);
    await shot(page, 'camera-on');
    await page.evaluate(() => { film.curled = 1; });             // only the index finger
    await seen('its index finger pulls', () => { const c = strings.hand.now.curls; return c[1] > 0.7 && [0, 2, 3, 4].every((f) => c[f] < 0.3); });
    await page.waitForTimeout(1500);
    await shot(page, 'camera-finger');
    await page.evaluate(() => { film.curled = 0; });
    await seen('and lets go', () => strings.hand.now.curls[1] < 0.2);
    // In a hidden tab it does not watch the hand.
    const hide = (on) => page.evaluate((h) => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); }, on);
    await hide(true);
    await page.waitForTimeout(400);
    const before = await page.evaluate(() => { film.x = 0.6; return strings.camera.points[0].x; });
    await page.waitForTimeout(900);
    assert.equal(await page.evaluate(() => strings.camera.points[0].x), before);
    await hide(false);
    await seen('and watches again', () => strings.camera.pose.x < 0.1);
    await page.evaluate(() => { film.x = -9; });                 // out of view
    await seen('it rests when the hand is gone', () => /Hold one hand up/.test(document.getElementById('note').textContent) && Math.abs(strings.hand.now.x) < 0.1);
    await page.click('#camera');
    assert.deepEqual(await page.evaluate(() => [strings.camera.state, film.live()]), ['off', false]);
    assert.ok(await page.isVisible('#controls') && await page.isHidden('#seen'));
    assert.deepEqual(outside, []);
    // The hand finder writes notes for its makers as warnings.
    assert.deepEqual(errors.filter((e) => !/^(W\d{4}|INFO|WARNING|I\d{4})/.test(e)), []);
  },
  async 'camera refused: it says so, touch works, and after a reload it says what to press'(browser, base) {
    const { page } = await open(browser, base, {}, () => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError'));
    });
    await loaded(page);
    await shot(page, 'start');
    await page.click('#use-camera');
    await page.waitForFunction(() => /not allowed here/.test(document.getElementById('note').textContent));
    assert.equal(await page.evaluate(() => strings.camera.state), 'failed');
    await page.click('button[data-finger="2"]', { delay: 300 });
    assert.ok(await page.isVisible('#controls'));
    await page.reload();
    await loaded(page);
    assert.match(await page.textContent('#note'), /once more/);
    assert.ok(await page.isVisible('#use-camera'));
  },
  async 'camera: when its files are missing, touch works'(browser, base) {
    const { page } = await open(browser, base, { viewport: { width: 390, height: 844 } }, pretendCamera);
    await loaded(page);
    await shot(page, 'start-tall');
    await page.context().route('**/vendor/*.task', (r) => r.fulfill({ status: 404, body: '' }));
    await page.click('#use-camera');
    await page.waitForFunction(() => /did not start/.test(document.getElementById('note').textContent), null, { timeout: 20000 });
    assert.deepEqual(await page.evaluate(() => [strings.camera.state, film.live()]), ['failed', false]);
    assert.ok(await page.isVisible('#controls'));
    await shot(page, 'camera-failed-tall');
    // Gone from the start: the camera is not offered at all.
    await page.reload();
    await loaded(page);
    assert.ok(await page.isHidden('#use-camera') && await page.isVisible('#use-touch'));
    // A gallery with a touch screen and no camera.
    await page.click('#use-gallery');
    await page.waitForFunction(() => strings.guide.now.what === 'move', null, { timeout: 20000 });
    await page.mouse.move(200, 300);
    await page.mouse.down();
    await page.waitForFunction(() => strings.gallery.state.stage === 'visit', null, { timeout: 20000 });
    await page.mouse.up();
    const cross = await page.evaluate(() => { const b = document.getElementById('leave').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
    await page.mouse.move(cross[0] - 40, cross[1] + 40);
    await page.waitForFunction(() => !document.body.classList.contains('still'));
    await page.mouse.click(...cross);
    assert.ok(await page.evaluate(() => !strings.gallery) && await page.isVisible('#use-touch'));
  },
  async 'memory: broken once, it is still torn after a reload, and it mends'(browser, base) {
    const { page, errors } = await open(browser, base);
    await ready(page);
    assert.equal(await page.evaluate(() => strings.play.torn.length), 0);
    await page.evaluate(() => { strings.pause(); strings.story.jump('broken'); strings.run(3); });
    await page.reload();
    await ready(page);
    assert.equal(await page.evaluate(() => strings.play.torn.length), 6);
    await play(page, 1);
    await shot(page, 'torn');
    await page.evaluate(() => { strings.story.jump('setdown'); strings.run(3); });
    await page.reload();
    await loaded(page);
    assert.equal(await page.evaluate(() => strings.play.torn.length), 0);
    assert.ok(await page.evaluate(() => strings.play.trust > 0));
    assert.deepEqual(errors, []);
  },
  async 'few words: the ring shows what to do, then goes'(browser, base) {
    const { page, errors } = await open(browser, base);
    await loaded(page);
    await page.evaluate(() => { for (let i = 0; i < 6; i++) strings.look.easeLoad(); });
    await page.click('#use-touch');
    const words = await page.evaluate(() => { const n = document.getElementById('note').getBoundingClientRect(); return [document.body.innerText.trim(), n.width]; });
    assert.ok(words[1] <= 1, 'the hint is for screen readers only');
    await page.waitForFunction(() => strings.guide.now.what === 'move' && document.getElementById('ring').style.opacity > 0.5, null, { timeout: 20000 });
    await shot(page, 'guide-ring');
    await page.evaluate(() => { strings.pointer.pose.x = 0.4; strings.pointer.pose.present = true; });
    await page.waitForFunction(() => !strings.guide.now.what);
    await page.evaluate(() => { strings.pointer.pose.present = false; });
    await page.waitForFunction(() => strings.guide.now.what === 'pull', null, { timeout: 20000 });
    assert.deepEqual(errors, []);
  },
  async 'puppet mode: a hand in the camera moves him, as in a mirror, and it can be left'(browser, base) {
    const { page, errors } = await open(browser, base, {}, pretendCamera);
    await loaded(page);
    await page.evaluate(() => { for (let i = 0; i < 6; i++) strings.look.easeLoad(); filmHand(); });
    await page.click('#use-puppet');
    await page.waitForFunction(() => strings.camera.state === 'on' && strings.camera.points, null, { timeout: 60000 });
    assert.equal(await page.evaluate(() => strings.story.state.stage), 'puppet');
    // Its thumb is on the same side as the visitor's, on screen.
    await page.waitForFunction(() => strings.side.state.seen && strings.side.state.dim === 1, null, { timeout: 30000 });
    const thumbs = await page.evaluate(() => { const [t, l] = [0, 4].map((f) => strings.look.toScreen(strings.hand.tips()[f])[0]), p = strings.camera.points; return [t < l, 1 - p[5].x < 1 - p[17].x]; });
    assert.equal(thumbs[0], thumbs[1]);
    await page.evaluate(() => { let last = null; film.read = 0; const look = () => { const p = strings.camera.points; if (p && p !== last) { last = p; film.read++; } requestAnimationFrame(look); }; look(); });
    await page.waitForFunction(() => film.read > 13, null, { timeout: 45000 });
    const middle = await page.evaluate(() => strings.look.toScreen(strings.puppet.bodies[0].x)[0]);
    await page.evaluate(() => { film.x = 0.32; });               // to the visitor's right
    await page.waitForFunction((x) => strings.look.toScreen(strings.puppet.bodies[0].x)[0] > x + 40, middle, { timeout: 45000 });
    await page.evaluate(() => { film.curled = 1; });             // the index finger: one leg
    await page.waitForFunction(() => { const [l, r] = ['L', 'R'].map((k) => strings.puppet.jointAt(strings.puppet.parts.findIndex((p) => p.name === `foot.${k}`))[1]); return l > r + 0.6; }, null, { timeout: 45000 });
    await shot(page, 'puppet-camera');
    await page.click('#leave');
    assert.deepEqual(await page.evaluate(() => [strings.story.state.stage, strings.camera.state, strings.play.front, strings.puppet.lines.filter((l) => !l.cut).length]), ['hanging', 'off', false, 40]);
    assert.ok(await page.isVisible('#use-puppet') && await page.isHidden('#leave'));
    assert.deepEqual(errors.filter((e) => !/^(W\d{4}|INFO|WARNING|I\d{4})/.test(e)), []);
  },
  async 'puppet mode: refused the camera, the buttons work, and the row matches the hand'(browser, base) {
    const { page } = await open(browser, base, { viewport: { width: 390, height: 844 } }, () => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError'));
    });
    await loaded(page);
    await page.evaluate(() => { for (let i = 0; i < 6; i++) strings.look.easeLoad(); });
    await page.click('#use-puppet');
    await page.waitForFunction(() => strings.camera.state === 'failed');
    const x = await page.evaluate(() => [0, 1, 2, 3, 4].map((f) => [document.querySelector(`[data-finger="${f}"]`).getBoundingClientRect().x, strings.look.toScreen(strings.hand.tips()[f])[0]]));
    for (let f = 0; f < 4; f++) assert.equal(x[f][0] < x[f + 1][0], x[f][1] < x[f + 1][1], `button ${f}: ${JSON.stringify(x)}`);
    const b = await page.locator('button[data-finger="0"]').boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.waitForFunction(() => { const [l, r] = ['L', 'R'].map((k) => strings.puppet.bodies[strings.puppet.parts.findIndex((p) => p.name === `hand.${k}`)].x[1]); return l > r + 1.5; }, null, { timeout: 30000 });
    await page.mouse.up();
    await shot(page, 'puppet-touch');
    await page.keyboard.press('Escape');
    assert.ok(await page.isVisible('#use-puppet') && await page.isHidden('#controls'));
  },
  async 'one file: opened from disk without internet, it finds a hand and moves him'(browser, base) {
    execFileSync('node', [path.join(root, 'tools/build_one_file.mjs')]);
    // Pictures of a hand, open and with its index finger curled.
    const maker = await open(browser, base, {}, pretendCamera);
    await loaded(maker.page);
    const pictures = await maker.page.evaluate(async () => {
      strings.pause();
      await filmHand();
      const out = [];
      for (const curled of [0, 1]) { film.curled = curled; await new Promise((r) => setTimeout(r, 300)); out.push(film.still()); }
      return out;
    });
    await maker.page.close();
    const { page, errors } = await open(browser, null, { offline: true }, `(${(list) => {
      const c = Object.assign(document.createElement('canvas'), { width: 640, height: 480 }), film = window.film = { x: 0, curled: 0 };
      const pictures = list.map((src) => Object.assign(new Image(), { src }));
      navigator.mediaDevices.getUserMedia = async () => {
        setInterval(() => { const g = c.getContext('2d'); g.fillStyle = '#dcd9d2'; g.fillRect(0, 0, 640, 480); g.drawImage(pictures[film.curled], film.x, 0); }, 50);
        return c.captureStream(20);
      };
    }})(${JSON.stringify(pictures)})`);
    const asked = new Set();
    page.context().on('request', (q) => asked.add(q.url().split(':')[0]));
    await loaded(page);
    await page.evaluate(() => { for (let i = 0; i < 6; i++) strings.look.easeLoad(); });
    await page.click('#use-puppet');
    await page.waitForFunction(() => strings.camera.state === 'on' && strings.camera.points && strings.side.state.seen, null, { timeout: 60000 });
    await page.evaluate(() => { let last = null; film.read = 0; const look = () => { const p = strings.camera.points; if (p && p !== last) { last = p; film.read++; } requestAnimationFrame(look); }; look(); });
    await page.waitForFunction(() => film.read > 13, null, { timeout: 45000 });
    await page.evaluate(() => { film.x = -110; film.curled = 1; });
    await page.waitForFunction(() => strings.camera.pose.x > 0.3 && strings.hand.now.curls[1] > 0.6, null, { timeout: 45000 });
    await shot(page, 'one-file');
    assert.ok([...asked].every((kind) => ['file', 'blob', 'data'].includes(kind)), [...asked].join());
    assert.deepEqual(errors.filter((e) => !/^(W\d{4}|INFO|WARNING|I\d{4})/.test(e)), []);
  },
  async 'gallery: it waits, a raised hand begins it, and it can be left'(browser, base) {
    const { page, errors } = await open(browser, base, {}, pretendCamera);
    await loaded(page);
    await page.evaluate(() => { localStorage.setItem('strings-bond', '{"trust":-0.5,"times":1}'); for (let i = 0; i < 6; i++) strings.look.easeLoad(); film.x = -9; filmHand(); });
    await page.click('#use-gallery');
    await page.waitForFunction(() => strings.camera.state === 'on', null, { timeout: 60000 });
    await page.waitForFunction(() => strings.guide.now.what === 'raise' && strings.guide.now.shade === 1, null, { timeout: 30000 });
    for (const id of ['controls', 'camera', 'sound', 'seen', 'start']) assert.ok(await page.isHidden(`#${id}`), id);
    assert.deepEqual(await page.evaluate(() => [strings.gallery.state.stage, strings.story.state.wake, strings.play.torn.length]), ['waiting', 0, 0]);
    await shot(page, 'gallery-waiting');
    await page.evaluate(() => { film.x = 0.5; });
    await page.waitForFunction(() => strings.gallery.state.stage === 'visit', null, { timeout: 45000 });
    await page.waitForFunction(() => strings.guide.now.what === 'curl', null, { timeout: 30000 });
    await page.waitForFunction(() => strings.gallery.state.room === 1, null, { timeout: 30000 });
    await shot(page, 'gallery-visit');
    // The camera breaks: it tries again by itself, without a word.
    await page.evaluate(() => { strings.camera.stop('failed', 'gone'); });
    await page.waitForFunction(() => strings.camera.state === 'on', null, { timeout: 60000 });
    assert.ok(await page.evaluate(() => !!strings.gallery));
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !strings.gallery && strings.camera.state === 'off', null, { timeout: 15000 });
    assert.ok(await page.isVisible('#use-gallery') && await page.isHidden('#leave'));
    // What was kept before the gallery is untouched.
    assert.deepEqual(await page.evaluate(() => [localStorage.getItem('strings-bond'), strings.play.trust]), ['{"trust":-0.5,"times":1}', -0.5]);
    assert.deepEqual(errors.filter((e) => !/^(W\d{4}|INFO|WARNING|I\d{4})/.test(e)), []);
  },
  async 'slow devices: less detail step by step, and it still draws'(browser, base) {
    const { page, errors } = await open(browser, base, { deviceScaleFactor: 2 });
    await ready(page);
    const sizes = await page.evaluate(() => {
      strings.pause();
      return Array.from({ length: 7 }, () => { strings.look.easeLoad(); strings.look.render(); return document.getElementById('scene').width / innerWidth; });
    });
    // A slow test machine may have taken some steps by itself already.
    const steps = [1.75, 1.75, 1.75, 1.25, 1, ...Array(9).fill(0.75)];
    assert.ok(steps.some((_, i) => String(steps.slice(i, i + 7)) === String(sizes)), String(sizes));
    assert.equal(sizes.at(-1), 0.75);
    assert.deepEqual(errors, []);
  },
  async 'without 3D, a plain message shows'(browser, base) {
    const { page } = await open(browser, base, {}, () => { HTMLCanvasElement.prototype.getContext = () => null; });
    await page.waitForFunction(() => /cannot show 3D/.test(document.getElementById('note').textContent), null, { timeout: 15000 });
  },
  async 'when a model is missing, the page says so'(browser, base) {
    const { page } = await open(browser, base, {}, () => {
      const real = window.fetch;
      window.fetch = (u, ...a) => (String(u.url ?? u).includes('rig.json') ? Promise.resolve(new Response('', { status: 404 })) : real(u, ...a));
    });
    await page.waitForFunction(() => /did not load/.test(document.getElementById('note').textContent), null, { timeout: 15000 });
  },
};

(async () => {
  fs.mkdirSync(shots, { recursive: true });
  const server = http.createServer((q, r) => {
    const file = path.join(root, path.normalize(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
    fs.readFile(file, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(file)] || 'text/plain' }); r.end(b); });
  });
  await new Promise((done) => server.listen(0, done));
  const base = `http://localhost:${server.address().port}`, browser = await chromium.launch();
  const wanted = process.argv[2] ?? '';                 // part of a name, to run only some
  const queue = Object.entries(jobs).filter(([name]) => name.includes(wanted)), results = [];
  // A few at a time: each page draws 3D without a graphics card.
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const [name, job] = queue.shift(), from = Date.now(), open = [];
      const own = {};
      for (const kind of ['newPage', 'newContext']) own[kind] = async (o) => { const made = await browser[kind](o); open.push(made); return made; };
      const ok = await job(own, base).then(() => true, (e) => { console.log(`FAIL   ${name}\n    ${e.message}`); return false; });
      if (ok) console.log(`ok     ${name} (${Math.round((Date.now() - from) / 1000)} s)`);
      results.push([ok]);
      await Promise.all(open.map((o) => o.close().catch(() => {})));   // or it goes on drawing
    }
  }));
  await browser.close();
  server.close();
  process.exit(results.every(([ok]) => ok) ? 0 : 1);
})();
