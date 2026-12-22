// Touch and mouse -> HandPose. Drag the hand (or empty space) to move it, drag
// a finger down to curl it, twist two fingers or scroll to tilt.
import { clamp } from './math.js';

const FULL_CURL = 130;      // pixels of dragging for a full curl

// `pickFinger(x, y)` answers which finger is under a point: 0-4, or -1.
export function makePointer(target, pickFinger) {
  const pose = { x: 0, y: 0, tilt: 0, curls: [0, 0, 0, 0, 0], present: false };
  const down = new Map();
  let touched = false;
  const movers = () => [...down.values()].filter((d) => d.finger < 0);
  const angle = ([a, b]) => Math.atan2(b.y - a.y, b.x - a.x);
  const cursor = (name) => { if (target.style) target.style.cursor = name; };

  target.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    target.setPointerCapture?.(e.pointerId);
    const finger = pickFinger(e.clientX, e.clientY);
    down.set(e.pointerId, { x: e.clientX, y: e.clientY, startY: e.clientY, finger });
    pose.present = touched = true;
    cursor(finger < 0 ? 'grabbing' : 'ns-resize');
  });
  target.addEventListener('pointermove', (e) => {
    const d = down.get(e.pointerId);
    if (!d) {
      if (e.pointerType === 'mouse') cursor(pickFinger(e.clientX, e.clientY) < 0 ? 'grab' : 'ns-resize');
      return;
    }
    const both = movers(), before = both.length === 2 ? angle(both) : 0;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    d.x = e.clientX; d.y = e.clientY;
    if (d.finger >= 0) {
      pose.curls[d.finger] = clamp((d.y - d.startY) / FULL_CURL, 0, 1);
      return;
    }
    const reach = Math.min(target.clientWidth, target.clientHeight) * 0.42, share = 1 / Math.max(both.length, 1);
    pose.x = clamp(pose.x + dx / reach * share, -1, 1);
    pose.y = clamp(pose.y - dy / reach * share, -1, 1);
    if (both.length === 2) {
      let a = angle(both) - before;
      if (a > Math.PI) a -= 2 * Math.PI;
      if (a < -Math.PI) a += 2 * Math.PI;
      pose.tilt = clamp(pose.tilt + a * 1.2, -1, 1);
    }
  });
  const up = (e) => {
    const d = down.get(e.pointerId);
    if (!d) return;
    down.delete(e.pointerId);
    if (d.finger >= 0) pose.curls[d.finger] = 0;
    pose.present = down.size > 0;
    if (!down.size) cursor('grab');
  };
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) target.addEventListener(name, up);
  target.addEventListener('wheel', (e) => {
    e.preventDefault();
    pose.tilt = clamp(pose.tilt + e.deltaY * 0.0012, -1, 1);
    touched = true;
  }, { passive: false });
  return { pose, get touched() { return touched; } };
}
