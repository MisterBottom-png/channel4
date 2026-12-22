// Starts everything and runs the frame loop.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HAND, PUPPET } from './settings.js';
import { makeHand } from './handmath.js';
import { makePuppet } from './puppet.js';
import { tieStrings, START } from './strings.js';
import { makePointer } from './pointer.js';
import { makeControls } from './controls.js';
import { makeHandModel } from './hand.js';
import { makeFigure } from './figure.js';
import { makeLook } from './look.js';
import { length, sub } from './math.js';

const canvas = document.getElementById('scene'), note = document.getElementById('note');
const controls = document.getElementById('controls');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

async function start() {
  let look;
  try {
    look = makeLook(canvas, HAND);
  } catch {
    note.textContent = 'This browser cannot show 3D, which this piece needs. Try another browser or device.';
    return;
  }
  const load = (name) => new GLTFLoader().loadAsync(`./models/${name}.glb`).then((g) => g.scene);
  const [handModel, figureModel, rig] = await Promise.all([
    load('hand'), load('figure'), fetch('./models/rig.json').then((r) => {
      if (!r.ok) throw new Error('rig.json did not load');
      return r.json();
    })]);

  const hand = makeHand(rig.hand);
  const strings = tieStrings(rig, hand);
  hand.setTies(strings.map((s) => s.hand));
  const puppet = makePuppet(rig.figure, strings, START);
  const showHand = makeHandModel(handModel, hand), showFigure = makeFigure(figureModel, puppet);
  look.addModel(handModel);
  look.addModel(figureModel);
  look.makeLines(strings.length);

  // What is under a point on screen: a finger 0-4, 'wrist', or 'palm' for the
  // rest of the hand and empty space.
  function pick(x, y) {
    let best = 'palm', near = Infinity;
    for (let f = 0; f < 5; f++) {
      const pts = [3 + f * 3, 4 + f * 3].map((k) => look.toScreen(hand.pos[k])).concat([look.toScreen(hand.tips()[f])]);
      for (let i = 0; i < 2; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1], dx = bx - ax, dy = by - ay;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
        const d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
        if (d < near) { near = d; best = f; }
      }
    }
    if (near < Math.max(20, canvas.clientHeight * 0.026)) return best;
    const [ax, ay] = look.toScreen(hand.pos[0]), [bx, by] = look.toScreen(hand.pos[1]);
    const dx = bx - ax, dy = by - ay, size = Math.hypot(dx, dy) || 1;
    const t = ((x - ax) * dx + (y - ay) * dy) / size, off = Math.abs((x - ax) * dy - (y - ay) * dx) / size;
    const room = Math.max(26, canvas.clientHeight * 0.075);
    return t > -room && t < size && off < room ? 'wrist' : 'palm';
  }
  const pointer = makePointer(canvas, pick), showControls = makeControls(controls, pointer);
  controls.hidden = false;
  const fit = () => look.resize(controls.offsetHeight + 14);
  fit();

  const step = 1 / PUPPET.rate;
  let state = hand.update(pointer.pose, step), wake = 0;
  function advance() {
    state = hand.update(pointer.pose, step);
    puppet.step(state.anchors, state.pulls, hand.post);
  }
  function draw(time) {
    showControls();
    showHand();
    showFigure();
    look.setPost(hand.post);
    look.setWake(wake);
    look.moveCamera(time, calm.matches);
    look.drawLines(puppet.lines.map((l, k) => {
      if (l.cut) return null;
      const from = state.anchors[k], to = puppet.tie(k);
      return { from, to, slack: l.length - state.pulls[k] - length(sub(from, to)) };
    }));
    look.render();
  }
  for (let i = 0; i < 240; i++) advance();        // let it settle before it is seen
  puppet.tighten(state.anchors);

  note.textContent = 'Drag the palm to move. Drag the wrist to turn. Hold a button to pull a finger.';
  let last = 0, left = 0, slow = 0, running = true;
  function frame(now) {
    if (!running) return;
    const dt = last ? (now - last) / 1000 : 0;
    last = now;
    if (dt < 0.25) left += dt;                     // skip the gap after a hidden tab
    let n = 0;
    while (left >= step && n < 4) { advance(); left -= step; n++; }
    if (n === 4) left = 0;
    slow = dt > 1 / 32 && dt < 0.25 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 90) { look.easeLoad(); slow = 0; }
    if (pointer.touched) note.classList.add('gone');
    draw(now / 1000);
    requestAnimationFrame(frame);
  }
  addEventListener('resize', fit);
  document.addEventListener('visibilitychange', () => { last = 0; });
  requestAnimationFrame(frame);

  // For the browser tests only.
  if (location.hash === '#test') {
    window.strings = { hand, puppet, strings, look, pointer, pick,
      pause() { running = false; }, setWake(w) { wake = w; },
      run(steps) { for (let i = 0; i < steps; i++) advance(); draw(0); } };
  }
}
start().catch((e) => {
  console.error(e);
  note.textContent = 'Something did not load. Reload the page to try again.';
});
