// Starts everything and runs the frame loop.
import { loadModel } from './models.js';
import { fileAt } from './files.js';
import { HAND, GALLERY } from './settings.js';
import { makeBond, storedBond } from './bond.js';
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
import { makeGuide, showGuide } from './guide.js';
import { makeSide } from './front.js';
import { shotFor } from './view.js';
import { makeGallery, makeScreen } from './gallery.js';

const canvas = document.getElementById('scene'), note = document.getElementById('note');
const controls = document.getElementById('controls'), begin = document.getElementById('start');
const cameraButton = document.getElementById('camera'), seen = document.getElementById('seen');
const nav = document.querySelector('nav'), leave = document.getElementById('leave'), wait = document.getElementById('wait');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Read out by screen readers. On screen, a drawn hand or a ring shows it.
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
    note.className = ''; wait.hidden = true;
    note.textContent = 'This browser cannot show 3D, which this piece needs. Try another browser or device.';
    return;
  }
  const [handModel, figureModel, canCamera, rig] = await Promise.all([
    loadModel('hand'), loadModel('figure'), cameraWorks(), fetch(fileAt('models/rig.json')).then((r) => {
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
    const front = play.front;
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
    if (front) return 'palm';                       // the wrist is behind the hand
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

  // Words only when something is wrong or needs an answer. Hints are quiet.
  const say = (text, kind = '') => { note.textContent = text; note.className = text ? kind : 'gone'; };

  let playing = false, side = null, jump = false, gallery = null, worked = false, retry = 0, followed = 0, untouched = 0;
  const failed = () => camera.state === 'failed';
  const camera = makeCamera((state, text) => {
    const on = state === 'on', wanted = on || state === 'asking' || state === 'loading';
    cameraButton.title = on ? 'Camera on' : wanted ? 'Cancel' : 'Camera off';
    cameraButton.setAttribute('aria-label', cameraButton.title);
    cameraButton.setAttribute('aria-pressed', String(wanted));
    cameraButton.classList.toggle('busy', wanted && !on);
    controls.hidden = wanted || !!gallery || !playing;
    seen.hidden = !on || !!gallery;
    wait.hidden = state !== 'loading' || (!!gallery && worked);
    wait.classList.remove('open');
    wait.style.setProperty('--part', (/(\d+)%/.exec(text)?.[1] ?? 0) / 100);
    followed = 0;
    guide.reset();
    // Kept when it is refused: right after "allow", the first try fails, and the page reloads.
    if (state === 'asking' || on) remember(!on);
    if (on) { worked = true; say(CAMERA_HINT, 'quiet'); }
    else if (gallery && worked) retry = GALLERY.again;           // nobody is there to press anything
    else if (gallery && state === 'failed') { closeGallery(); say(text); }
    else if (state === 'asking') say(text, 'late');
    else if (state === 'loading') say(text, 'quiet');
    else say(text || TOUCH_HINT, text ? '' : 'quiet');
    if (!on && !wanted) pointer.forget();
    fit();
  });
  const lead = makeLeader(pointer, restPose()), guide = makeGuide();
  const ends = () => ['setdown', 'broken', 'dark'].includes(story.state.stage);
  const show = showGuide(document.getElementById('guide'), document.getElementById('ring'), (f) => {
    const [arm, wrist, knuckle, tip] = [hand.pos[0], hand.pos[1], hand.pos[5], hand.tips()[f]].map((p) => look.toScreen(p));
    const between = (a, b) => a.map((v, i) => (v + b[i]) / 2);
    return { palm: between(wrist, knuckle), finger: tip, wrist: between(arm, wrist) };
  });
  function enter(withCamera) {
    playing = true;
    begin.hidden = true;
    nav.hidden = false;
    cameraButton.hidden = !canCamera;
    guide.reset();
    if (withCamera) camera.start(); else { controls.hidden = false; say(TOUCH_HINT, 'quiet'); }
    fit();
  }

  // Gallery mode. What happens there is not kept: every visitor is new.
  const screen = makeScreen(() => closeGallery());
  function openGallery() {
    gallery = makeGallery();
    playing = true; worked = false; retry = 0;
    begin.hidden = nav.hidden = controls.hidden = true;
    leave.hidden = false;
    document.body.classList.add('gallery');
    guide.reset();
    play.restart(makeBond());
    play.rest(true);
    screen.open();
    if (canCamera) camera.start(); else say('');
    fit();
  }
  function closeGallery() {
    if (!gallery) return;
    gallery = null;
    playing = false;
    document.body.classList.remove('gallery');
    leave.hidden = controls.hidden = true;
    begin.hidden = false;
    play.rest(false);
    play.restart(storedBond());
    screen.close();
    if (!['off', 'failed'].includes(camera.state)) camera.stop();
    say('');
    controls.hidden = nav.hidden = true;
    fit();
  }
  // Puppet mode: seen from the front, no story. `side` knows which hand is up.
  function openPuppet() {
    side = makeSide();
    play.puppetMode(true);
    camera.wide(true);
    shown.take(); shown.take();
    document.body.classList.add('front');
    leave.hidden = false;
    leave.setAttribute('aria-label', 'Leave puppet mode');
    turnRound();
    enter(canCamera);
  }
  function turnRound() {
    jump = true;
    look.setFront(!!side, side?.state.flip);
    document.body.classList.toggle('flipped', !!side?.state.flip);
  }
  function closePuppet() {
    if (!side) return;
    side = null;
    playing = false;
    if (!['off', 'failed'].includes(camera.state)) camera.stop();
    play.puppetMode(false);
    camera.wide(false);
    shown.take(); shown.take();
    document.body.classList.remove('front');
    turnRound();
    leave.setAttribute('aria-label', 'Leave gallery mode');
    leave.hidden = controls.hidden = nav.hidden = seen.hidden = true;
    begin.hidden = false;
    say('');
    fit();
  }
  const closeMode = () => { closeGallery(); closePuppet(); };
  function visit(dt) {
    const present = camera.state === 'on' && !!camera.points || pointer.pose.present;
    const event = gallery.step(dt, { present, stage: story.state.stage });
    if (event === 'begin') { play.rest(false); guide.reset(); }
    if (event === 'forget') { play.bond.forget(); play.rest(true); }
    if (event === 'restart') { play.bond.forget(); play.rest(true); play.restart(); shown.take(); shown.take(); }
    if (retry > 0 && (retry -= dt) <= 0 && failed()) camera.start();
  }

  document.getElementById('use-camera').hidden = begin.querySelector('small').hidden = !canCamera;
  document.getElementById('use-camera').addEventListener('click', () => enter(true));
  document.getElementById('use-touch').addEventListener('click', () => enter(false));
  document.getElementById('use-gallery').addEventListener('click', openGallery);
  document.getElementById('use-puppet').addEventListener('click', openPuppet);
  leave.addEventListener('click', closeMode);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMode(); });
  cameraButton.addEventListener('click', () => (['off', 'failed'].includes(camera.state) ? camera.start() : camera.stop()));
  // The buttons in the corner step back when nobody needs them. On a touch
  // screen in a gallery only a touch in that corner brings the way out.
  const stir = (e) => { if (!gallery || e.pointerType === 'mouse' || (e.clientY < 90 && e.clientX > innerWidth - 90)) untouched = 0; };
  for (const name of ['pointermove', 'pointerdown']) addEventListener(name, stir, true);
  begin.hidden = false;
  wait.hidden = true;
  fit();

  const advance = () => {
    let pose = lead(camera.pose, STEP);
    // As in a mirror: your right is the right of the picture.
    if (side) pose = { ...pose, x: pose.x * side.sign, turn: pose.turn * side.sign, tilt: pose.tilt * side.sign };
    play.advance(gallery?.state.stage === 'waiting' && !pose.present ? gallery.drift() : pose);
    shown.take();
  };
  // What the camera sees, what to show, and who is there.
  function watch(dt) {
    untouched += dt;
    document.body.classList.toggle('still', untouched > 3);
    if (!playing) { show(guide.step(dt, { on: false, pose: pointer.pose }), calm.matches); return; }
    camera.look();
    if (side?.step(dt, camera.points)) turnRound();
    if (gallery) visit(dt);
    const on = camera.state === 'on', waiting = gallery?.state.stage === 'waiting';
    if (on && !gallery) {
      drawSeen(seen, camera.points);
      if (camera.points) followed += dt;
      seen.classList.toggle('known', followed > 8);
    }
    if (camera.points && note.textContent === NO_HAND) say(CAMERA_HINT, 'quiet');
    else if (guide.now.what === 'raise' && note.textContent !== NO_HAND) say(NO_HAND, 'quiet');
    if (failed() && pointer.touched && !gallery) say('');
    show(guide.step(dt, { on: !ends() && (on || camera.state === 'off' || (failed() && !gallery)), camera: on, seen: on && !!camera.points,
      busy: pointer.pose.present, pose: on ? camera.pose : pointer.pose, rest: story.state.stage === 'pulling' && !side, invite: waiting, ask: play.duet.ask }), calm.matches);
  }
  // `share`: how far the picture is between the last two steps.
  function draw(time, share = 1) {
    const now = shown.at(share);
    showControls();
    controls.classList.toggle('away', ends());
    showHand(now);
    showFigure(now);
    look.setPost(now.post);
    // In the dark between two rounds the view jumps back, unseen.
    look.setShot(shotFor(play, calm.matches), calm.matches || jump || story.light() === 0 || (play.story.state.stage === 'hanging' && story.state.time < 0.1));
    look.setWake(story.glow(), story.light() * (gallery?.state.room ?? side?.state.dim ?? 1));
    jump = false;
    look.moveCamera(time, calm.matches);
    look.drawLines(now.lines);
    look.setMood(play.trust);
    look.render(calm.matches ? 0 : time);
    const { x, y, z } = look.eyes;                 // it looks at you: a little to the side your hand is on
    play.setYou([x + hand.now.x * 3, y, z]);
  }

  say(asked() ? 'If you allowed the camera, press the same button once more.' : '');
  let last = 0, left = 0, slow = 0, running = true;
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);                  // first, so one mistake never freezes the piece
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
    watch(Math.min(dt, 1));
    const heard = play.heard;
    sound.update(gallery ? { ...heard, light: heard.light * gallery.state.room } : heard, play.takeEvents());
    draw(now / 1000, left / STEP);
  }
  addEventListener('resize', fit);
  document.addEventListener('visibilitychange', () => { last = 0; });
  requestAnimationFrame(frame);
  // A machine set up for a show can open the page with #gallery at the end.
  if (location.hash === '#gallery') openGallery();
  if (location.hash === '#puppet') openPuppet();

  // For the browser tests only.
  if (location.hash === '#test') {
    window.strings = { play, story, hand, puppet, strings: play.strings, look, pointer, pick, sound, camera, guide, get side() { return side; }, get gallery() { return gallery; },
      pause() { running = false; }, setWake(w) { story.state.wake = w; },
      run(steps) { for (let i = 0; i < steps; i++) advance(); draw(0); } };
  }
}
start().catch((e) => {
  console.error(e);
  note.className = ''; wait.hidden = true;
  note.textContent = 'Something did not load. Reload the page to try again.';
});
