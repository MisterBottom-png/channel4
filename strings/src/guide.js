// Shows, without words, what to do: a faint drawn hand for the camera, a
// moving ring on the big hand for touch. Each part goes away once it is done.
import { GUIDE } from './settings.js';
import { clamp } from './math.js';
import { smooth } from './moves.js';

const TOUCH = ['move', 'pull', 'turn'];

// Decides what to show. No drawing, so it can be tested.
export function makeGuide() {
  const now = { what: null, t: 0, shade: 0, finger: 1 };
  let done = {}, next = null, still = 0, lost = 0, rounds = 0;
  function learn(pose) {
    if (Math.max(...pose.curls, ...(pose.lifts ?? []).map(Math.abs)) > 0.5) done.curl = done.pull = true;
    if (Math.hypot(pose.x, pose.y) > 0.15) done.move = true;
    if (Math.abs(pose.turn) > 0.12 || Math.abs(pose.tilt) > 0.12) done.turn = true;
  }
  return {
    now,
    reset() { done = {}; next = null; still = lost = rounds = 0; },
    // `on`: it may show anything at all. `camera`: the camera leads. `seen`: it
    // sees a hand. `busy`: a finger is on the screen. `rest`: letting go is fine
    // now, so nobody is asked to raise a hand. `invite`: it always asks again.
    step(dt, { on, camera, seen, busy, pose, rest = false, invite = false, ask = null }) {
      if (on && !invite && (camera ? seen : busy || pose.present)) learn(pose);
      still = busy ? 0 : still + dt;
      lost = seen ? 0 : lost + dt;
      next = null;
      if (!on) next = null;
      else if (camera) {
        if (lost > GUIDE.lost) next = rest ? null : 'raise';
        else if (seen && !done.curl) next = 'curl';
      } else if (still > GUIDE.wait) next = invite ? 'move' : TOUCH.find((k) => !done[k]) ?? null;
      // The figure waits for this finger.
      if (on && ask !== null && next !== 'raise') next = 'echo';
      now.finger = ask ?? now.finger;
      // Fade one out before the next comes in.
      if (now.what !== next) {
        now.shade = Math.max(0, now.shade - dt / 0.5);
        if (!now.shade) { now.what = next; now.t = 0; rounds = 0; }
        return now;
      }
      if (!next) return now;
      now.shade = Math.min(1, now.shade + dt / 0.9);
      now.t += dt;
      if (now.t < GUIDE.lasts) return now;
      now.t -= GUIDE.lasts;
      // Shown often enough: do not nag.
      if (++rounds >= GUIDE.rounds && next !== 'raise' && next !== 'echo' && !invite) done[next] = true;
      return now;
    },
  };
}

// The hand, 220 by 300, open, with its index finger folded by `curl`.
const PALM = [[70, 176], [150, 172], [146, 236], [92, 244]];
const FINGERS = [[[74, 226], [30, 168]], [[72, 168], [58, 84]], [[98, 162], [95, 60]], [[124, 163], [131, 72]], [[148, 170], [165, 100]]];
function outline(c, inset, curl) {
  c.lineJoin = c.lineCap = 'round';
  c.beginPath(); PALM.forEach(([x, y]) => c.lineTo(x, y)); c.closePath();
  c.lineWidth = 27 - 2 * inset; c.fill(); c.stroke();
  c.lineWidth = 50 - 2 * inset;
  c.beginPath(); c.moveTo(118, 236); c.lineTo(118, 330); c.stroke();
  FINGERS.forEach(([a, b], f) => {
    const far = f === 1 ? 1 - 0.74 * curl : 1;
    c.lineWidth = (f ? 24 : 26) - 2 * inset;
    c.beginPath(); c.moveTo(...a); c.lineTo(a[0] + (b[0] - a[0]) * far, a[1] + (b[1] - a[1]) * far); c.stroke();
  });
}
function drawHand(canvas, curl) {
  const c = canvas.getContext('2d'), k = canvas.width / 220;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.setTransform(k, 0, 0, k, 0, 0);
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = c.strokeStyle = '#f3ede6';
  outline(c, 0, curl);
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = c.strokeStyle = '#000';
  outline(c, 2.6, curl);
  // The arm fades away.
  const fade = c.createLinearGradient(0, 232, 0, 300);
  fade.addColorStop(0, '#0000'); fade.addColorStop(1, '#000');
  c.fillStyle = fade;
  c.fillRect(0, 232, 220, 70);
  if (curl > 0.05) {                       // the folded finger, seen in front of the palm
    c.globalCompositeOperation = 'source-over';
    c.strokeStyle = `rgba(243,237,230,${curl})`; c.lineWidth = 2.6;
    c.beginPath(); c.arc(73, 168 + 16 * curl, 11, 0, Math.PI); c.stroke();
  }
}

// Draws it. `at` answers where things of the big hand are on screen.
export function showGuide(hand, ring, at) {
  let drawn = null;
  return function show({ what, t, shade, finger: spot }, calm) {
    const u = t / GUIDE.lasts, there = what === 'raise' || what === 'curl';
    hand.style.opacity = there ? shade * 0.8 : 0;
    ring.style.opacity = 0;
    if (there) {
      // Raise: it comes up and leans a little to each side. Curl: twice down.
      const curl = what === 'curl' ? smooth(clamp(Math.sin(u * Math.PI * 4) * 1.6, 0, 1)) : 0;
      const sway = what === 'raise' && !calm ? Math.sin(u * Math.PI * 2) * 16 : 0;
      hand.style.transform = `translate(calc(-50% + ${sway.toFixed(1)}px), ${((1 - smooth(shade)) * 26).toFixed(1)}px)`;
      const key = curl.toFixed(2);
      if (key !== drawn) { drawHand(hand, curl); drawn = key; }
    } else if (what) {
      const { palm, finger, wrist } = at(what === 'echo' ? spot : 1), go = smooth(clamp((u - 0.18) / 0.6, 0, 1));
      const [x, y] = what === 'move' ? [palm[0] + Math.sin(go * Math.PI * 2) * 62, palm[1]] : what === 'pull' || what === 'echo' ? [finger[0], finger[1] + go * 74] : [wrist[0] - 40 + go * 80, wrist[1]];
      ring.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${1.35 - 0.35 * smooth(clamp(u / 0.16, 0, 1))})`;
      ring.style.opacity = shade * 0.9 * clamp(u / 0.12, 0, 1) * clamp((1 - u) / 0.16, 0, 1);
    }
  };
}
