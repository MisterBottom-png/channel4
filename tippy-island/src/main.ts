import './style.css';
import { MAX_THINGS, SLOW_MOTION, STEP } from './data/numbers.ts';
import { thing } from './data/things.ts';
import { makeInput } from './input.ts';
import { makeWatch } from './looks/slow.ts';
import { makeView } from './looks/view.ts';
import { tiltDegrees } from './physics/tilt.ts';
import { prizes, type StickerId } from './data/stickers.ts';
import { Watcher } from './stickers/check.ts';
import { Photographer } from './stickers/photo.ts';
import { openStore, type Pages } from './stickers/save.ts';
import { Ears } from './sound/ears.ts';
import { makeMixer } from './sound/mixer.ts';
import { makeBook } from './ui/book.ts';
import { makeButtons, makeMeter, makeSoundButtons } from './ui/buttons.ts';
import { makeGuide } from './ui/guide.ts';
import { makeShelf } from './ui/shelf.ts';
import { step } from './world/step.ts';
import { countThings, dropFromSky, isHere, makeWorld, startIsland, type Body, type World } from './world/world.ts';

const MOST_STEPS = 4; // a very slow phone gets slow motion, not a frozen page
const DROP_EVERY = 0.12; // seconds between things from the "Keep 30" button

const canvas = document.getElementById('island') as HTMLCanvasElement;
const shelf = document.getElementById('shelf')!;
const ghost = document.getElementById('ghost')!;

const won: typeof prizes = []; // the prizes you have
let moon = false;

function freshWorld(): World {
  const w = makeWorld(Date.now());
  startIsland(w);
  for (const { prize } of won) if ('kind' in prize) w.kinds.push(prize.kind);
  w.moon = moon;
  return w;
}

let world = freshWorld();
let slow = false, preparing = true, greeted = false, keepFull = false, nextDrop = 0;

const view = makeView(canvas);
const input = makeInput(canvas, shelf, ghost, view, () => world);
const items = makeShelf(shelf, view.picture, (what, e) => { guide.stop(); input.fromShelf(what, e); }, (on) => { world.moon = moon = on; });
const meter = makeMeter(() => ({ things: countThings(world), tilt: tiltDegrees(world) }));
const ears = new Ears(), mixer = makeMixer();
makeSoundButtons(() => { mixer.wake(); begin(); }, mixer.turn);
addEventListener('pointerdown', (e) => { // playing at once is fine too
  const play = document.getElementById('play')!;
  if (!play.hidden && !play.contains(e.target as Node)) play.hidden = true;
  begin();
});
// Any tap wakes the sound again, for example after a phone call.
for (const name of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(name, mixer.wake);

// Stickers: something happens, a photo, and into the book it goes.
const pages: Pages = new Map(), wanted = new Set<StickerId>(), retaking = new Set<StickerId>(), store = openStore();
const watcher = new Watcher();
const photographer = new Photographer((scene) => view.photo(world, scene), (id, photo) => {
  const again = retaking.delete(id), old = pages.get(id);
  if (photo || !old?.photo) pages.set(id, { at: Date.now(), photo });
  store.write(id, pages.get(id)!);
  mixer.chime('click');
  book.show(id, photo, again);
  book.changed();
  if (!again) givePrizes(true);
});
const book = makeBook({ pages, store, picture: view.picture, wanted, loaded: () => givePrizes(true) });

function givePrizes(fall: boolean): void {
  let wait = 500; // one after the other, after the photo
  for (const p of prizes) {
    if (p.at > pages.size || won.includes(p)) continue;
    won.push(p);
    if ('kind' in p.prize) world.kinds.push(p.prize.kind);
    if (!fall) { items.add(p.prize, false); continue; }
    setTimeout(() => { items.add(p.prize, true); setTimeout(() => mixer.chime('bells'), 780); }, wait);
    wait += 900;
  }
}
/** A sticker may be missed, but it may never stop the island. */
function lookForStickers(): void {
  try {
    for (const m of watcher.look(world)) {
      if (!pages.has(m.id)) pages.set(m.id, { at: Date.now(), photo: '' });
      else if (wanted.delete(m.id)) retaking.add(m.id);
      else continue;
      photographer.ask(m);
    }
  } catch (e) { console.error(e); }
}

// The first time, a ghost hand shows how it works. Who already has stickers knows.
const heaviest = (): Body | undefined => world.bodies.filter((b) => thing(b.kind).legs && isHere(b)).sort((a, b) => b.weight - a.weight)[0];
const guide = makeGuide('fire', () => items.spot('fire'), () => { const b = heaviest(); return b ? view.screenAt(b) : null; });
let played = false;
const known = store.read().then((saved) => {
  for (const [id, page] of saved) if (!pages.has(id)) pages.set(id, page);
  givePrizes(false);
  book.changed();
});
function begin(): void {
  if (played) return;
  played = true;
  void known.then(() => { if (!pages.size) guide.start(); });
}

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
  const passed = book.isOpen() ? 0 : (Math.max(0, now - last) / 1000) * (slow ? SLOW_MOTION : 1);
  waiting = Math.min(waiting + passed, MOST_STEPS * STEP);
  watch(now - last);
  last = now;

  input.update();
  const before = performance.now();
  while (waiting >= STEP) {
    if (keepFull && world.time >= nextDrop && countThings(world) < MAX_THINGS) {
      dropFromSky(world);
      nextDrop = world.time + DROP_EVERY;
    }
    step(world);
    lookForStickers();
    waiting -= STEP;
  }
  const physics = performance.now() - before; // and the rules
  view.draw(world, waiting / STEP, input.aimedAt());
  if (!book.isOpen()) photographer.update(world);
  guide.update(now);
  if (!greeted && mixer.awake()) { greeted = true; ears.greet(); }
  mixer.hear(world, ears.listen(world), view.hear);
  if (preparing) preparing = mixer.prepare(); // one sound for each picture, so nothing stops
  meter.picture(now, physics);
}
requestAnimationFrame(picture);
