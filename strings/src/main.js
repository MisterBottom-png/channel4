// Starts everything and runs the frame loop.
import { loadModel } from './models.js';
import { HAND } from './settings.js';
import { storedBond } from './bond.js';
import { makePlay, STEP } from './play.js';
import { makePointer } from './pointer.js';
import { makeControls } from './controls.js';
import { makeHandModel } from './hand.js';
import { makeFigure } from './figure.js';
import { makeLook } from './look.js';
import { restPose } from './handmath.js';
import { makeCamera, cameraWorks, drawSeen } from './camera.js';
import { makeLeader } from './handpose.js';
import { makeSoundSwitch } from './sound.js';
import { makeShown } from './shown.js';

const canvas = document.getElementById('scene'), note = document.getElementById('note');
const controls = document.getElementById('controls'), begin = document.getElementById('start');
const cameraButton = document.getElementById('camera'), seen = document.getElementById('seen');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const TOUCH_HINT = 'Drag the palm to move. Drag the wrist to turn. Hold a button to pull a finger.';
const CAMERA_HINT = 'Hold your hand up, fingers to the ceiling. Curl one down to pull its strings.';
const NO_HAND = 'Hold one hand up to the camera, fingers to the ceiling.';

// Allowing the camera can reload the page. Then the start screen says what to do.
const ASKED = 'strings-camera-asked';
function remember(now) { try { if (now) sessionStorage.setItem(ASKED, Date.now()); else sessionStorage.removeItem(ASKED); } catch { /* not allowed: no matter */ } }
function asked() { try { const at = Number(sessionStorage.getItem(ASKED)); remember(false); return Date.now() - at < 120000; } catch { return false; } }

async function start() {
  let look;
  try {
    look = makeLook(canvas, HAND);
  } catch (e) {
    console.error(e);
    note.textContent = 'This browser cannot show 3D, which this piece needs. Try another browser or device.';
    return;
  }
  const [handModel, figureModel, canCamera, rig] = await Promise.all([
    loadModel('hand'), loadModel('figure'), cameraWorks(), fetch('./models/rig.json').then((r) => {
      if (!r.ok) throw new Error('rig.json did not load');
      return r.json();
    })]);

  const play = makePlay(rig, storedBond()), { hand, puppet, story } = play, shown = makeShown(play);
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

  // Leave room at the bottom for whatever is shown there.
  const low = [controls, seen, begin.firstElementChild];
  const fit = () => look.resize(Math.max(...low.map((el) => (el.offsetHeight ? innerHeight - el.getBoundingClientRect().top : 0))));

  // The line at the top. A hint goes away once it is understood.
  let hint = false;
  const say = (text, isHint = false) => { note.textContent = text; hint = isHint; note.classList.toggle('gone', !text); };

  let playing = false, unseen = 0, followed = 0;
  const camera = makeCamera((state, text) => {
    const on = state === 'on', wanted = on || state === 'asking' || state === 'loading';
    cameraButton.textContent = on ? 'Camera on' : wanted ? 'Cancel' : 'Camera off';
    cameraButton.setAttribute('aria-pressed', String(on));
    controls.hidden = wanted;
    seen.hidden = !on;
    unseen = followed = 0;
    if (on) say(CAMERA_HINT, true); else say(text || TOUCH_HINT, !text || state === 'failed');
    if (!on && !wanted) pointer.forget();
    // Kept when it is refused: right after "allow", the first try fails, and the page reloads.
    if (state === 'asking' || on) remember(!on);
    fit();
  });
  const lead = makeLeader(pointer, restPose());
  function enter(withCamera) {
    playing = true;
    begin.hidden = true;
    document.querySelector('nav').hidden = false;
    cameraButton.hidden = !canCamera;
    if (withCamera) camera.start(); else { controls.hidden = false; say(TOUCH_HINT, true); }
    fit();
  }
  document.getElementById('use-camera').hidden = begin.querySelector('small').hidden = !canCamera;
  document.getElementById('use-camera').addEventListener('click', () => enter(true));
  document.getElementById('use-touch').addEventListener('click', () => enter(false));
  cameraButton.addEventListener('click', () => (['off', 'failed'].includes(camera.state) ? camera.start() : camera.stop()));
  begin.hidden = false;
  fit();

  const advance = () => { play.advance(lead(camera.pose, STEP)); shown.take(); };
  // What the camera sees, and a word when it sees no hand.
  function watch(dt) {
    camera.look();
    if (hint && pointer.touched) say('');
    if (camera.state !== 'on') return;
    drawSeen(seen, camera.points);
    if (camera.points) { unseen = 0; followed += dt; } else unseen += dt;
    if (unseen > 1.5 && note.textContent !== NO_HAND) say(NO_HAND);
    if (!unseen && note.textContent === NO_HAND) say(followed < 8 ? CAMERA_HINT : '', true);
    if (hint && followed > 8) say('');
  }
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
    look.setMood(play.trust);
    look.render(calm.matches ? 0 : time);
    const { x, y, z } = look.eyes;                 // it looks at you: a little to the side your hand is on
    play.setYou([x + hand.now.x * 3, y, z]);
  }

  say(asked() ? 'If you allowed the camera, press "Use my camera" once more.' : '');
  let last = 0, left = 0, slow = 0, running = true;
  function frame(now) {
    if (!running) return;
    const dt = last ? (now - last) / 1000 : 0;
    last = now;
    left += Math.min(dt, 4 * STEP);                // a very slow device plays slower, but never stops
    let n = 0;
    while (left >= STEP - 1e-9 && n < 4) { advance(); left -= STEP; n++; }
    if (n === 4) left = 0;
    left = Math.max(left, 0);
    // Under 27 pictures a second for a while: draw with less detail.
    slow = dt > 1 / 27 && dt < 5 ? slow + dt : Math.max(0, slow - dt);
    if (slow > 2.5) { look.easeLoad(); slow = 0; }
    if (playing) watch(Math.min(dt, 1));
    sound.update(play.heard, play.takeEvents());
    draw(now / 1000, left / STEP);
    requestAnimationFrame(frame);
  }
  addEventListener('resize', fit);
  document.addEventListener('visibilitychange', () => { last = 0; });
  requestAnimationFrame(frame);

  // For the browser tests only.
  if (location.hash === '#test') {
    window.strings = { play, story, hand, puppet, strings: play.strings, look, pointer, pick, sound, camera,
      pause() { running = false; }, setWake(w) { story.state.wake = w; },
      run(steps) { for (let i = 0; i < steps; i++) advance(); draw(0); } };
  }
}
start().catch((e) => {
  console.error(e);
  note.textContent = 'Something did not load. Reload the page to try again.';
});
