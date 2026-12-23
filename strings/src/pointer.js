// Touch, mouse and keys -> HandPose.
//   Drag the palm or empty space   moves the hand
//   Drag the wrist                 turns it (sideways) and tilts it (up, down)
//   Drag a finger down, up         curls it, lifts it
//   Two fingers twisting, scroll   turns it
//   Keys 1-5, space                curl one finger, or all
import { clamp } from './math.js';

const FULL_CURL = 130;      // pixels of dragging for a full curl

// `pick(x, y)` answers what is under a point: a finger 0-4, 'wrist' or 'palm'.
export function makePointer(target, pick) {
  const pose = { x: 0, y: 0, tilt: 0, turn: 0, curls: [0, 0, 0, 0, 0], lifts: [0, 0, 0, 0, 0], present: false };
  const down = new Map(), holds = new Map();
  let touched = false;
  const movers = () => [...down.values()].filter((d) => d.on === 'palm');
  const angle = ([a, b]) => Math.atan2(b.y - a.y, b.x - a.x);
  const cursor = (name) => { if (target.style) target.style.cursor = name; };
  const cursorFor = (on, held) => (on === 'wrist' ? 'move' : on === 'palm' ? (held ? 'grabbing' : 'grab') : 'ns-resize');
  const reach = () => Math.min(target.clientWidth, target.clientHeight) * 0.42;

  // Several things can hold fingers at once: drags, the finger buttons, keys.
  // Below 0 is a finger that is lifted.
  function hold(who, curls) {
    if (curls) { holds.set(who, curls); touched = true; } else holds.delete(who);
    pose.curls = [0, 1, 2, 3, 4].map((f) => Math.max(0, ...[...holds.values()].map((c) => c[f] ?? 0)));
    pose.lifts = pose.curls.map((c, f) => (c ? 0 : -Math.min(0, ...[...holds.values()].map((h) => h[f] ?? 0)) || 0));
    pose.present = down.size > 0 || holds.size > 0;
  }
  const only = (f, amount) => [0, 1, 2, 3, 4].map((k) => (k === f ? amount : 0));

  target.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    target.setPointerCapture?.(e.pointerId);
    const on = pick(e.clientX, e.clientY);
    down.set(e.pointerId, { x: e.clientX, y: e.clientY, startY: e.clientY, on });
    pose.present = touched = true;
    cursor(cursorFor(on, true));
  });
  target.addEventListener('pointermove', (e) => {
    const d = down.get(e.pointerId);
    if (!d) {
      if (e.pointerType === 'mouse') cursor(cursorFor(pick(e.clientX, e.clientY), false));
      return;
    }
    const both = movers(), before = both.length === 2 ? angle(both) : 0;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    d.x = e.clientX; d.y = e.clientY;
    if (d.on === 'wrist') {
      pose.turn = clamp(pose.turn + dx / reach() * 1.6, -1, 1);
      pose.tilt = clamp(pose.tilt - dy / reach() * 1.6, -1, 1);
      return;
    }
    if (d.on !== 'palm') {
      hold(`drag ${e.pointerId}`, only(d.on, clamp((d.y - d.startY) / FULL_CURL, -1, 1)));
      return;
    }
    const share = 1 / Math.max(both.length, 1);
    pose.x = clamp(pose.x + dx / reach() * share, -1, 1);
    pose.y = clamp(pose.y - dy / reach() * share, -1, 1);
    if (both.length === 2) {
      let a = angle(both) - before;
      if (a > Math.PI) a -= 2 * Math.PI;
      if (a < -Math.PI) a += 2 * Math.PI;
      pose.turn = clamp(pose.turn + a * 1.1, -1, 1);
    }
  });
  const up = (e) => {
    if (!down.delete(e.pointerId)) return;
    hold(`drag ${e.pointerId}`, null);
    if (!down.size) cursor('grab');
  };
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) target.addEventListener(name, up);
  target.addEventListener('wheel', (e) => {
    e.preventDefault();
    pose.turn = clamp(pose.turn + (e.deltaY + e.deltaX) * 0.0012, -1, 1);
    touched = true;
  }, { passive: false });
  return { pose, hold, only, get touched() { return touched; }, forget() { touched = false; } };
}
