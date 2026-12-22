import { thing, type Kind } from './data/things.ts';
import type { View } from './looks/view.ts';
import { fingerBefore, letGo, moveHand, pickUp, throwSpeed, type FingerSpot } from './physics/grab.ts';
import { addThing, findBody, type World } from './world/world.ts';

const MOVED = 6; // pixels before a touch becomes a drag
const NEAR_FINGER = 24; // a small thing can be grabbed from this many pixels away
const NEAR_MOUSE = 8;

interface Finger {
  id: number;
  startX: number; startY: number;
  x: number; y: number;
  job: 'wait' | 'hold' | 'look';
  grab: number | null; // id of the thing under it
  kind: Kind | null; // taken from the shelf
  path: FingerSpot[];
}

export interface Input {
  /** Called once per picture: keeps the held thing under the finger. */
  update(): void;
  fromShelf(kind: Kind, e: PointerEvent): void;
}

export function makeInput(canvas: HTMLElement, shelf: HTMLElement, view: View, getWorld: () => World): Input {
  const fingers = new Map<number, Finger>();
  let holder: Finger | null = null;

  const spot = (e: PointerEvent): FingerSpot => {
    const box = canvas.getBoundingClientRect();
    return { t: e.timeStamp / 1000, x: e.clientX - box.left, y: e.clientY - box.top };
  };
  const press = (e: PointerEvent): Finger => {
    const s = spot(e);
    const f: Finger = {
      id: e.pointerId, startX: s.x, startY: s.y, x: s.x, y: s.y,
      job: 'wait', grab: null, kind: null, path: [s],
    };
    fingers.set(e.pointerId, f);
    return f;
  };
  const heldReach = (): number => findBody(getWorld(), getWorld().hand?.id ?? -1)?.reach ?? 1;

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const f = press(e);
    // A second finger means zoom, so a waiting first finger does not grab.
    if (fingers.size > 1) {
      for (const other of fingers.values()) if (other.job === 'wait') other.job = 'look';
      return;
    }
    const near = e.pointerType === 'mouse' ? NEAR_MOUSE : NEAR_FINGER;
    f.grab = view.thingAt(getWorld(), f.x, f.y, near)?.id ?? null;
    if (f.grab === null) f.job = 'look';
  });

  function startHold(f: Finger): void {
    const world = getWorld();
    if (holder) { f.job = 'look'; return; }
    if (f.kind) {
      const [x, y, z] = view.handPoint(world, f.x, f.y, thing(f.kind).size / 2);
      const body = addThing(world, f.kind, x, y - 1, z);
      body.vx = body.vy = body.vz = 0;
      f.grab = body.id;
    }
    if (f.grab === null || !findBody(world, f.grab)) { f.job = 'look'; return; }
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
      startHold(f);
      return;
    }
    if (f.job === 'look') {
      const looking = [...fingers.values()].filter((o) => o.job === 'look');
      if (looking.length >= 2) {
        const other = looking.find((o) => o !== f)!;
        const before = Math.hypot(f.x - other.x, f.y - other.y);
        const after = Math.hypot(s.x - other.x, s.y - other.y);
        if (before > 10 && after > 10) view.zoom(after / before);
      } else if (!holder || holder === f) view.turn(dx, dy);
    }
    f.x = s.x; f.y = s.y;
    f.path.push(s);
    if (f.path.length > 60) f.path.shift();
  });

  function release(e: PointerEvent, thrown: boolean): void {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    fingers.delete(e.pointerId);
    if (holder !== f) return;
    holder = null;
    const world = getWorld();
    if (!world.hand) return;
    const now = spot(e);
    // Back on the shelf: you changed your mind.
    if (f.kind && now.y > shelf.getBoundingClientRect().top - canvas.getBoundingClientRect().top) {
      const id = world.hand.id;
      letGo(world);
      world.bodies.splice(world.bodies.findIndex((b) => b.id === id), 1);
      return;
    }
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
      if (!holder) return;
      if (!world.hand) { holder.job = 'look'; holder = null; return; }
      moveHand(world, view.handPoint(world, holder.x, holder.y, heldReach()));
    },
    fromShelf(kind, e) {
      press(e).kind = kind;
    },
  };
}

