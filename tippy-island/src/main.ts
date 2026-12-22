import './style.css';
import { MAX_THINGS, SLOW_MOTION, STEP } from './data/numbers.ts';
import { makeInput } from './input.ts';
import { makeWatch } from './looks/slow.ts';
import { makeView } from './looks/view.ts';
import { tiltDegrees } from './physics/tilt.ts';
import { Ears } from './sound/ears.ts';
import { makeMixer } from './sound/mixer.ts';
import { makeButtons, makeMeter, makeSoundButtons } from './ui/buttons.ts';
import { makeShelf } from './ui/shelf.ts';
import { step } from './world/step.ts';
import { countThings, dropFromSky, makeWorld, startIsland, type World } from './world/world.ts';

const MOST_STEPS = 4; // a very slow phone gets slow motion, not a frozen page
const DROP_EVERY = 0.12; // seconds between things from the "Keep 30" button

const canvas = document.getElementById('island') as HTMLCanvasElement;
const shelf = document.getElementById('shelf')!;
const hint = document.getElementById('hint')!;
const ghost = document.getElementById('ghost')!;

function freshWorld(): World {
  const w = makeWorld(Date.now());
  startIsland(w);
  return w;
}

let world = freshWorld();
let slow = false, preparing = true, greeted = false, keepFull = false, nextDrop = 0;

const view = makeView(canvas);
const input = makeInput(canvas, shelf, ghost, view, () => world);
makeShelf(shelf, view.picture, (what, e) => { hint.hidden = true; input.fromShelf(what, e); });
const meter = makeMeter(() => ({ things: countThings(world), tilt: tiltDegrees(world) }));
const ears = new Ears(), mixer = makeMixer();
makeSoundButtons(() => { mixer.wake(); hint.hidden = false; }, mixer.turn);
addEventListener('pointerdown', (e) => { // playing at once is fine too
  const play = document.getElementById('play')!;
  if (!play.hidden && !play.contains(e.target as Node)) play.hidden = true;
});
// Any tap wakes the sound again, for example after a phone call.
for (const name of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(name, mixer.wake);
makeButtons(
  (on) => { slow = on; mixer.slow(on); },
  (on) => { keepFull = on; nextDrop = 0; meter.forgetSlowest(); },
  () => { input.forget(); world = freshWorld(); nextDrop = 0; meter.forgetSlowest(); },
);
new ResizeObserver(() => view.resize()).observe(canvas);
view.resize();

const watch = makeWatch(view.simpler);
let last = performance.now(), waiting = 0;
function picture(now: number): void {
  requestAnimationFrame(picture);
  // Slow motion is simply fewer steps for each second.
  const passed = (Math.max(0, now - last) / 1000) * (slow ? SLOW_MOTION : 1);
  waiting = Math.min(waiting + passed, MOST_STEPS * STEP);
  watch(now - last);
  last = now;

  input.update();
  if (world.hand) hint.hidden = true;
  const before = performance.now();
  while (waiting >= STEP) {
    if (keepFull && world.time >= nextDrop && countThings(world) < MAX_THINGS) {
      dropFromSky(world);
      nextDrop = world.time + DROP_EVERY;
    }
    step(world);
    waiting -= STEP;
  }
  const physics = performance.now() - before; // and the rules
  view.draw(world, waiting / STEP, input.aimedAt());
  if (!greeted && mixer.awake()) { greeted = true; ears.greet(); }
  mixer.hear(world, ears.listen(world), view.hear);
  if (preparing) preparing = mixer.prepare(); // one sound for each picture, so nothing stops
  meter.picture(now, physics);
}
requestAnimationFrame(picture);
