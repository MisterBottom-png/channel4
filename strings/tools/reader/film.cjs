// Films our own 3D hand in random poses, from all sides, and saves what the hand
// tracker sees in each picture together with the right answer.
//   node tools/reader/film.cjs t1 2600      -> tools/reader/films/t1.json
// Odd numbers show the palm, even ones the back. With a name that begins with c,
// like c1, fingers only close and do not go up and down at the knuckle. We used
// t1 to t16 and c1 to c16. Needs Playwright. 2600 pictures
// take about 4 minutes; four films can run at the same time.
const { chromium } = require('playwright');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '../..'), [name = 't1', count = '2600'] = process.argv.slice(2);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm' };

const server = http.createServer((q, r) => {
  const url = q.url.split('?')[0];
  let data;
  try { data = fs.readFileSync(path.join(root, url === '/' ? 'index.html' : url)); } catch { r.writeHead(404); return r.end(); }
  if (url === '/') data = data.toString().replace(/<script type="module"[^>]*><\/script>/, '');   // only its import map
  r.writeHead(200, { 'content-type': url === '/' ? 'text/html' : types[path.extname(url)] ?? 'application/octet-stream' });
  r.end(data);
}).listen(0, async () => {
  const browser = await chromium.launch(), page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto(`http://localhost:${server.address().port}/`);
  const rows = await page.evaluate(film, [Number(name.replace(/\D/g, '')), Number(count), !name.startsWith('c')]);
  fs.mkdirSync(path.join(__dirname, 'films'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, 'films', `${name}.json`), JSON.stringify(rows));
  console.log(name, rows.length, 'pictures, hand not found in', rows.filter((r) => !r.points).length);
  await browser.close();
  server.close();
});

// Runs in the page.
async function film([number, count, knuckles]) {
  const THREE = await import('three');
  const [{ loadModel }, { makeHand }, { makeHandModel }, { HAND }, { qmul, spin, rad }] = await Promise.all(
    ['models', 'handmath', 'hand', 'settings', 'math'].map((n) => import(`./src/${n}.js`)));
  let seed = number * 7919 + 13;
  const random = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; };
  for (let i = 0; i < 20; i++) random();

  // The scene: the hand lies along -x, the back of it is up (+y).
  const side = number % 2 ? -1 : 1, scene = new THREE.Scene(), held = new THREE.Group(), centred = new THREE.Group();
  const model = await loadModel('hand'), skin = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  model.traverse((o) => { if (o.isMesh) { o.material = skin; o.frustumCulled = false; } });
  centred.add(model);
  centred.position.set(1.6, 0, -0.2);
  held.add(centred);
  const sun = new THREE.DirectionalLight(0xffffff, 2), eye = new THREE.PerspectiveCamera(32, 4 / 3, 1, 80);
  scene.add(held, new THREE.HemisphereLight(0xffffff, 0x886655, 1.5), sun);
  eye.position.set(0, 24 * side, 0);
  eye.up.set(-1, 0, 0);
  eye.lookAt(0, 0, 0);
  const drawer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  drawer.setSize(640, 480);
  const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 480 }), c = canvas.getContext('2d', { willReadFrequently: true });

  // The tracker, the same way the piece uses it.
  const worker = new Worker('/src/tracker.js', { type: 'module' });
  let give = null;
  worker.onmessage = ({ data }) => { if (!('loaded' in data)) give(data); };
  const ask = (message, move = []) => new Promise((done) => { give = done; worker.postMessage(message, move); });
  const files = ['src/pixels.js', ...['vision_bundle.mjs', 'vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm', 'hand_landmarker.task'].map((n) => `vendor/${n}`)];
  await ask({ begin: Object.fromEntries(files.map((f) => [f.split('/').pop(), `${location.origin}/${f}`])) });

  // Values that wander, and fingers that open and close.
  const wander = (low, high, every, quick = 0.4) => {
    let v = random(low, high), to = v, left = 0, speed = 0;
    return (dt) => {
      left -= dt;
      if (left < 0) { to = random(low, high); left = random(0.3, 1) * every; }
      speed += ((to - v) / quick ** 2 - 2 * speed / quick) * dt;
      return v += speed * dt;
    };
  };
  const finger = () => {
    let v = 0, to = 0, left = random(), speed = 0, w = 12;
    return (dt) => {
      left -= dt;
      if (left < 0) { const r = random(); to = r < 0.42 ? 0 : r < 0.72 ? 1 : random(); left = random(0.25, 1.2); w = random(7, 22); }
      speed += (w * w * (to - v) - 2 * w * speed) * dt;
      v += speed * dt;
      return Math.max(0, Math.min(1.05, v));
    };
  };
  // A straight finger also goes up and down at its knuckle, in degrees (up is less).
  const knuckle = (up, down) => {
    let v = 0, to = 0, left = random(), speed = 0, w = 12;
    return (dt) => {
      left -= dt;
      if (left < 0) { const r = random(); to = r < 0.4 ? 0 : r < 0.68 ? random(up, 0) : random(0, down); left = random(0.25, 1.2); w = random(6, 20); }
      speed += (w * w * (to - v) - 2 * w * speed) * dt;
      return v += speed * dt;
    };
  };
  const five = [0, 1, 2, 3, 4], bends = five.map(finger), together = wander(-1.2, 1, 2.5);
  const lifts = five.map((f) => (f ? knuckle(-34, 72) : knuckle(-22, 30))), along = wander(-1.2, 1, 2.5);
  const yaw = wander(-105, 105, 2.2, 0.35), tip = wander(-80, 30, 2.2, 0.35), lean = wander(-40, 40, 2, 0.35), wrist = wander(-25, 25, 3, 0.5);
  const x = wander(-2.4, 2.4, 1.5, 0.3), y = wander(-1.2, 1.2, 1.5, 0.3), far = wander(13, 27, 4, 0.6);
  // Everybody bends fingers in another way: how much each joint takes part, how
  // straight they are at rest, how far they are spread.
  const style = five.map(() => [wander(0.25, 1.1, 3, 0.5), wander(0.55, 1.12, 3, 0.5), wander(0.3, 1.4, 3, 0.5)]);
  const rest = five.map(() => [wander(-8, 16, 3, 0.5), wander(0, 18, 3, 0.5), wander(0, 10, 3, 0.5)]);
  const spread = [[-12, 14], [-3, 9], [-4, 4], [-6, 3], [-13, 3]].map(([a, b]) => wander(a, b, 3));

  const none = () => five.map(() => [0, 0, 0]), shape = { ...HAND, wristBend: 0, fingerRest: none(), fingerCurl: none(), quick: { ...HAND.quick, follow: 1e3, fingerPull: 1e3, fingerRelease: 1e3, maxSpeed: 1e3 } };
  const hand = makeHand((await (await fetch('./models/rig.json')).json()).hand, shape), show = makeHandModel(model, hand), rows = [], dt = 1 / 30;
  for (let i = 0; i < count; i++) {
    if (i % 260 === 0) {                               // somebody else, somewhere else
      model.scale.set(random(0.88, 1.15), random(0.9, 1.1), random(0.88, 1.14));
      skin.color.setHSL(random(0.04, 0.08), random(0.3, 0.6), random(0.22, 0.72));
      scene.background = new THREE.Color().setHSL(random(), random(0, 0.4), random(0.08, 0.85));
      sun.position.set(random(-9, 9), 9 * side, random(-9, 9));
      sun.intensity = random(0.6, 2.6);
    }
    let bent = bends.map((f) => f(dt));
    const most = Math.max(...bent.slice(1)), share = Math.max(0, together(dt));
    bent = bent.map((v, f) => (f ? v + (most - v) * share : v));
    let lifted = lifts.map((f) => (knuckles ? f(dt) : 0));
    const mean = lifted.slice(1).reduce((s, v) => s + v, 0) / 4, shared = Math.max(0, along(dt));
    lifted = lifted.map((v, f) => (f ? v + (mean * 1.6 - v) * shared : v));
    five.forEach((f) => [0, 1, 2].forEach((n) => {
      shape.fingerRest[f][n] = rest[f][n](dt) * (f ? 1 : 0.5);
      shape.fingerCurl[f][n] = (f ? [82, 100, 55] : [25, 45, 60])[n] * style[f][n](dt) * bent[f];
      if (n === 0) shape.fingerRest[f][0] = Math.min(shape.fingerRest[f][0] + lifted[f], (f ? 98 : 45) - shape.fingerCurl[f][0]);
    }));
    for (let k = 0; k < 2; k++) hand.update({ x: 0, y: 0, tilt: 0, turn: 0, curls: [1, 1, 1, 1, 1], present: true, quick: true }, dt);
    const local = hand.local.map((q) => [...q]);
    five.forEach((f) => { local[2 + 3 * f] = qmul(spin([0, 1, 0], rad(spread[f](dt))), local[2 + 3 * f]); });
    local[1] = qmul(spin([0, 0, 1], rad(wrist(dt))), local[1]);
    show({ wrist: [0, 0, 0], local });
    held.quaternion.set(...qmul(qmul(spin([0, 1, 0], rad(lean(dt))), spin([0, 0, 1], rad(tip(dt) * side))), spin([1, 0, 0], rad(yaw(dt)))));
    held.position.set(-y(dt), 0, x(dt));
    eye.position.y = far(dt) * side;
    scene.updateMatrixWorld(true);
    drawer.render(scene, eye);
    c.drawImage(drawer.domElement, 0, 0);
    const picture = c.getImageData(0, 0, 640, 480), grain = random(4, 30);
    for (let k = 0; k < picture.data.length; k += 4) { const n = (random() - 0.5) * grain; for (let j = 0; j < 3; j++) picture.data[k + j] += n; }

    // The right answer: how far each finger is bent in all, and at its knuckle,
    // in degrees, and the directions of the palm as the camera sees them.
    const turned = model.getObjectByName(hand.joints[1].name).getWorldQuaternion(new THREE.Quaternion()), seen = eye.quaternion.clone().invert();
    const direction = (v) => new THREE.Vector3(...v).applyQuaternion(turned).applyQuaternion(seen).toArray().map((n) => +n.toFixed(3));
    const sent = await createImageBitmap(picture), { hand: found, failed } = await ask({ picture: sent, time: 1000 + i * 1000 / 30 }, [sent]);
    if (failed) throw new Error(failed);
    const list = (points) => points.map((p) => [p.x, p.y, p.z].map((n) => +n.toFixed(4)));
    rows.push({ deg: five.map((f) => +[0, 1, 2].reduce((s, n) => s + shape.fingerRest[f][n] + shape.fingerCurl[f][n], 0).toFixed(1)),
      knuckles: five.map((f) => +(shape.fingerRest[f][0] + shape.fingerCurl[f][0]).toFixed(1)),
      up: direction([-1, 0, 0]), back: direction([0, 1, 0]), points: found && list(found.points), world: found && list(found.world) });
  }
  return rows;
}
