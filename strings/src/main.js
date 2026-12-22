// Starts everything and runs the frame loop.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HAND } from './settings.js';
import { makePlay, STEP } from './play.js';
import { makePointer } from './pointer.js';
import { makeControls } from './controls.js';
import { makeHandModel } from './hand.js';
import { makeFigure } from './figure.js';
import { makeLook } from './look.js';
import { makeSoundSwitch } from './sound.js';
import { makeShown } from './shown.js';

const canvas = document.getElementById('scene'), note = document.getElementById('note');
const controls = document.getElementById('controls');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

async function start() {
  let look;
  try {
    look = makeLook(canvas, HAND);
  } catch (e) {
    console.error(e);
    note.textContent = 'This browser cannot show 3D, which this piece needs. Try another browser or device.';
    return;
  }
  const load = (name) => new GLTFLoader().loadAsync(`./models/${name}.glb`).then((g) => g.scene);
  const [handModel, figureModel, rig] = await Promise.all([
    load('hand'), load('figure'), fetch('./models/rig.json').then((r) => {
      if (!r.ok) throw new Error('rig.json did not load');
      return r.json();
    })]);

  const play = makePlay(rig), { hand, puppet, story } = play, shown = makeShown(play);
  shown.take();
  const showHand = makeHandModel(handModel, hand), showFigure = makeFigure(figureModel, puppet);
  look.addModel(handModel);
  look.addModel(figureModel);
  look.makeLines(puppet.lines.length * 2);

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
  const sound = makeSoundSwitch(document.getElementById('sound'));
  controls.hidden = false;
  const fit = () => look.resize(controls.offsetHeight + 14);
  fit();

  const advance = () => { play.advance(pointer.pose); shown.take(); };
  // `share`: how far the picture is between the last two steps.
  function draw(time, share = 1) {
    const now = shown.at(share);
    showControls();
    controls.classList.toggle('away', ['setdown', 'broken', 'dark'].includes(story.state.stage));
    showHand(now);
    showFigure(now);
    look.setPost(now.post);
    look.setWake(story.glow(), story.light());
    look.moveCamera(time, calm.matches);
    look.drawLines(now.lines);
    look.render();
  }

  note.textContent = 'Drag the palm to move. Drag the wrist to turn. Hold a button to pull a finger.';
  let last = 0, left = 0, slow = 0, running = true;
  function frame(now) {
    if (!running) return;
    const dt = last ? (now - last) / 1000 : 0;
    last = now;
    if (dt < 0.25) left += dt;                     // skip the gap after a hidden tab
    let n = 0;
    while (left >= STEP && n < 4) { advance(); left -= STEP; n++; }
    if (n === 4) left = 0;
    slow = dt > 1 / 32 && dt < 0.25 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 90) { look.easeLoad(); slow = 0; }
    if (pointer.touched) note.classList.add('gone');
    sound.update(play.heard, play.takeEvents());
    draw(now / 1000, left / STEP);
    requestAnimationFrame(frame);
  }
  addEventListener('resize', fit);
  document.addEventListener('visibilitychange', () => { last = 0; });
  requestAnimationFrame(frame);

  // For the browser tests only.
  if (location.hash === '#test') {
    window.strings = { play, story, hand, puppet, strings: play.strings, look, pointer, pick, sound,
      pause() { running = false; }, setWake(w) { story.state.wake = w; },
      run(steps) { for (let i = 0; i < steps; i++) advance(); draw(0); } };
  }
}
start().catch((e) => {
  console.error(e);
  note.textContent = 'Something did not load. Reload the page to try again.';
});
