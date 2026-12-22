import './style.css';
import { MAX_THINGS, STEP } from './data/numbers.ts';
import { makeInput } from './input.ts';
import { makeView } from './looks/view.ts';
import { letGo } from './physics/grab.ts';
import { step } from './physics/step.ts';
import { tiltDegrees } from './physics/tilt.ts';
import { makeButtons, makeMeter } from './ui/buttons.ts';
import { makeShelf } from './ui/shelf.ts';
import { countThings, dropFromSky, makeWorld, startIsland, type World } from './world/world.ts';

const MOST_STEPS = 4; // a very slow phone gets slow motion, not a frozen page
const DROP_EVERY = 0.12; // seconds between things from the "Keep 30" button

const canvas = document.getElementById('island') as HTMLCanvasElement;
const shelf = document.getElementById('shelf')!;
const hint = document.getElementById('hint')!;

function freshWorld(): World {
  const w = makeWorld(Date.now());
  startIsland(w);
  return w;
}

let world = freshWorld();
let keepFull = false, nextDrop = 0;

const view = makeView(canvas);
const input = makeInput(canvas, shelf, view, () => world);
makeShelf(shelf, (kind, e) => input.fromShelf(kind, e));
const meter = makeMeter(() => ({ things: countThings(world), tilt: tiltDegrees(world) }));
makeButtons(
  (on) => { keepFull = on; nextDrop = 0; meter.forgetSlowest(); },
  () => { letGo(world); world = freshWorld(); nextDrop = 0; meter.forgetSlowest(); },
);
new ResizeObserver(() => view.resize()).observe(canvas);
view.resize();

let last = performance.now(), waiting = 0;
function picture(now: number): void {
  requestAnimationFrame(picture);
  waiting = Math.min(waiting + Math.max(0, now - last) / 1000, MOST_STEPS * STEP);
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
  const physics = performance.now() - before;
  view.draw(world, waiting / STEP);
  meter.picture(now, physics);
}
requestAnimationFrame(picture);
