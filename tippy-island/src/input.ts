import type { Power } from './data/powers.ts';
import { thing, type Kind } from './data/things.ts';
import type { View } from './looks/view.ts';
import { fingerBefore, letGo, moveHand, pickUp, throwSpeed, type FingerSpot } from './physics/grab.ts';
import { dropPower, givePower, newestPower, takePower } from './rules/powers.ts';
import { pullOff } from './rules/lumps.ts';
import { powerIcon } from './ui/icons.ts';
import { addThing, findBody, removeThing, type Body, type World } from './world/world.ts';

const MOVED = 6; // pixels before a touch becomes a drag
const NEAR_FINGER = 24; // a small thing can be grabbed from this many pixels away
const NEAR_MOUSE = 8;
const POWER_EXTRA = 12; // a power is easier to drop on a thing that walks away
const HOLD_STILL = 0.4; // seconds before you get hold of a power instead of the thing
const HOLD_LONGER = 1.1; // seconds before you get hold of one part of a lump instead of its power
const ABOVE_FINGER = 46; // a held power hangs this many pixels above a finger

interface Finger {
  id: number;
  mouse: boolean;
  since: number; // seconds
  startX: number; startY: number;
  x: number; y: number;
  job: 'wait' | 'hold' | 'power' | 'look';
  grab: number | null; // id of the thing under it
  kind: Kind | null; // a thing taken from the shelf
  power: Power | null; // a power taken from the shelf or off a thing
  loose: boolean; // that power is still on its thing, but one move takes it off
  part: boolean; // one move pulls this part out of its lump
  path: FingerSpot[];
}

export interface Input {
  /** Called once per picture: keeps what you hold under the finger. */
  update(): void;
  fromShelf(what: { kind: Kind } | { power: Power }, e: PointerEvent): void;
  /** The thing that would get the power you hold now, or the part that would come off. */
  aimedAt(): Body | null;
  /** Lets go of everything, for a new island. */
  forget(): void;
}

export function makeInput(
  canvas: HTMLElement, shelf: HTMLElement, ghost: HTMLElement, view: View, getWorld: () => World,
): Input {
  const fingers = new Map<number, Finger>();
  let holder: Finger | null = null; // the one finger that holds a thing or a power

  const spot = (e: PointerEvent): FingerSpot => {
    const box = canvas.getBoundingClientRect();
    return { t: e.timeStamp / 1000, x: e.clientX - box.left, y: e.clientY - box.top };
  };
  const press = (e: PointerEvent): Finger => {
    const s = spot(e);
    const f: Finger = {
      id: e.pointerId, mouse: e.pointerType === 'mouse', since: s.t,
      startX: s.x, startY: s.y, x: s.x, y: s.y,
      job: 'wait', grab: null, kind: null, power: null, loose: false, part: false, path: [s],
    };
    fingers.set(e.pointerId, f);
    return f;
  };
  const near = (f: Finger): number => (f.mouse ? NEAR_MOUSE : NEAR_FINGER);
  const heldReach = (): number => findBody(getWorld(), getWorld().hand?.id ?? -1)?.reach ?? 1;
  const overShelf = (y: number): boolean =>
    y > shelf.getBoundingClientRect().top - canvas.getBoundingClientRect().top;

  // A held power points at the place where you see it, not under the finger.
  const powerX = (f: Finger): number => f.x;
  const powerY = (f: Finger): number => f.y - (f.mouse ? 0 : ABOVE_FINGER);
  function showGhost(f: Finger): void {
    if (!f.power) return;
    if (ghost.dataset.power !== f.power) {
      ghost.innerHTML = powerIcon(f.power);
      ghost.dataset.power = f.power;
    }
    ghost.hidden = false;
    ghost.style.transform = `translate(${powerX(f)}px, ${powerY(f)}px) translate(-50%, -50%)`;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button === 2) {
      // Right-click takes the newest power off.
      const s = spot(e), world = getWorld();
      const b = view.thingAt(world, s.x, s.y, NEAR_MOUSE);
      const power = b && newestPower(b);
      if (b && power) takePower(world, b, power);
      return;
    }
    if (e.button !== 0) return;
    const f = press(e);
    // A second finger means zoom, so a waiting first finger does not grab.
    if (fingers.size > 1) {
      for (const other of fingers.values()) {
        if (other.job !== 'wait') continue;
        other.job = 'look';
        other.part = false;
        if (other.loose) { other.loose = false; other.power = null; ghost.hidden = true; }
      }
      return;
    }
    f.grab = view.thingAt(getWorld(), f.x, f.y, near(f))?.id ?? null;
    if (f.grab === null) f.job = 'look';
  });

  /** A finger that waited has moved far enough: now it is a drag. */
  function startDrag(f: Finger): void {
    const world = getWorld();
    if (holder) { f.job = 'look'; return; }
    if (f.power) {
      if (f.loose) {
        const b = findBody(world, f.grab ?? -1);
        // It may have burnt out while you held still.
        if (!b?.powers.has(f.power)) { f.job = 'look'; f.power = null; ghost.hidden = true; return; }
        takePower(world, b, f.power);
        f.loose = false;
      }
      f.job = 'power';
      holder = f;
      showGhost(f);
      return;
    }
    if (f.kind) {
      const [x, y, z] = view.handPoint(world, f.x, f.y, thing(f.kind).size / 2);
      f.grab = addThing(world, f.kind, x, y - 1, z).id;
    }
    if (f.grab === null || !findBody(world, f.grab)) { f.job = 'look'; return; }
    if (f.part) pullOff(world, findBody(world, f.grab)!);
    f.part = false;
    f.job = 'hold';
    holder = f;
    pickUp(world, f.grab);
  }

  addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const s = spot(e);
    const dx = s.x - f.x, dy = s.y - f.y;
    if (f.job === 'wait') {
      if (Math.hypot(s.x - f.startX, s.y - f.startY) < MOVED) return;
      f.x = s.x; f.y = s.y;
      startDrag(f);
      return;
    }
    if (f.job === 'look') {
      const looking = [...fingers.values()].filter((o) => o.job === 'look');
      if (looking.length >= 2) {
        const other = looking.find((o) => o !== f)!;
        const before = Math.hypot(f.x - other.x, f.y - other.y);
        const after = Math.hypot(s.x - other.x, s.y - other.y);
        if (before > 10 && after > 10) view.zoom(after / before);
      } else if (!holder) view.turn(dx, dy);
    }
    f.x = s.x; f.y = s.y;
    f.path.push(s);
    if (f.path.length > 60) f.path.shift();
  });

  function release(e: PointerEvent, thrown: boolean): void {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    fingers.delete(e.pointerId);
    if (f.power) ghost.hidden = true;
    if (holder !== f) return;
    holder = null;
    const now = spot(e);
    f.x = now.x; f.y = now.y;
    if (f.job === 'power') { if (thrown) usePower(f); return; }
    dropThing(f, now, thrown);
  }

  function usePower(f: Finger): void {
    const world = getWorld();
    const x = powerX(f), y = powerY(f);
    if (!f.power || overShelf(f.y)) return; // back on the shelf
    const b = view.thingAt(world, x, y, near(f) + POWER_EXTRA);
    if (b) { givePower(world, b, f.power); return; }
    const ground = view.groundAt(world, x, y);
    if (ground) dropPower(world, f.power, ground.x, ground.z);
  }

  function dropThing(f: Finger, now: FingerSpot, thrown: boolean): void {
    const world = getWorld();
    const held = world.hand && findBody(world, world.hand.id);
    if (!held) return;
    // Back on the shelf: you changed your mind.
    if (f.kind && overShelf(now.y)) { removeThing(world, held); return; }
    if (!thrown) { letGo(world); return; }
    const old = fingerBefore(f.path, now.t);
    const reach = heldReach();
    letGo(world, throwSpeed(
      view.handPoint(world, old.x, old.y, reach),
      view.handPoint(world, now.x, now.y, reach),
      now.t - old.t,
    ));
  }
  addEventListener('pointerup', (e) => release(e, true));
  addEventListener('pointercancel', (e) => release(e, false));
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    view.zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.004));
  }, { passive: false });
  for (const name of ['contextmenu', 'gesturestart', 'dblclick']) {
    document.addEventListener(name, (e) => e.preventDefault());
  }

  return {
    update() {
      const world = getWorld();
      const now = performance.now() / 1000;
      for (const f of fingers.values()) {
        if (f.job !== 'wait' || f.grab === null || f.part || (f.power && !f.loose)) continue;
        const b = findBody(world, f.grab), still = now - f.since;
        const power = b && newestPower(b);
        if (b?.lump && still >= (power ? HOLD_LONGER : HOLD_STILL)) {
          // A part without powers comes loose at once, others when you hold on.
          f.part = true;
          f.power = null; f.loose = false;
          ghost.hidden = true;
        } else if (power && !f.power && still >= HOLD_STILL) {
          // Held still long enough: the newest power comes loose.
          f.power = power;
          f.loose = true;
          showGhost(f);
        } else continue;
        try { navigator.vibrate?.(15); } catch { /* not allowed here */ }
      }
      if (holder?.job === 'power') showGhost(holder);
      if (holder?.job !== 'hold') return;
      // It was eaten or burnt in your hand.
      if (!world.hand) { holder.job = 'look'; holder = null; return; }
      moveHand(world, view.handPoint(world, holder.x, holder.y, heldReach()));
    },
    fromShelf(what, e) {
      const f = press(e);
      if ('kind' in what) f.kind = what.kind; else f.power = what.power;
    },
    aimedAt() {
      for (const f of fingers.values()) if (f.part) return findBody(getWorld(), f.grab ?? -1) ?? null;
      if (holder?.job !== 'power' || overShelf(holder.y)) return null;
      return view.thingAt(getWorld(), powerX(holder), powerY(holder), near(holder) + POWER_EXTRA);
    },
    forget() {
      letGo(getWorld());
      holder = null;
      fingers.clear();
      ghost.hidden = true;
    },
  };
}
