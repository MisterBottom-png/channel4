// 21 points on a real hand -> HandPose. No camera here, so it can be tested.
import { CAMERA } from './settings.js';
import { clamp } from './math.js';
import { readHand } from './reader.js';

const PALM = [0, 5, 9, 13, 17];
const ramp = ([from, to], v) => clamp((v - from) / (to - from), 0, 1);
const degrees = (a) => a * 180 / Math.PI;
const wrap = (d) => d - 360 * Math.round(d / 360);

// Where the palm is (0 to 1), how far it leans, and how far it is turned about
// its own length (degrees; 0 when its back faces the camera, 180 when the palm
// does, 90 from the side). As in a mirror: right stays right. `sure` is false
// when the fingers point at the camera: then nobody can tell lean and turn.
export function stance({ points }, { up, back }) {
  const mean = (axis) => PALM.reduce((s, k) => s + points[k][axis], 0) / PALM.length;
  // What of "toward the camera" is left across the hand, and the direction beside it.
  const flat = Math.hypot(up[0], up[1]), ahead = up.map((v, i) => (i === 2 ? 1 : 0) - up[2] * v);
  const beside = [up[1] * ahead[2] - up[2] * ahead[1], up[2] * ahead[0] - up[0] * ahead[2], up[0] * ahead[1] - up[1] * ahead[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return { x: mean('x'), y: mean('y'), tilt: degrees(Math.atan2(-up[0], -up[1])), turn: degrees(Math.atan2(dot(back, beside), dot(back, ahead))), sure: flat > CAMERA.flat };
}

// From how each finger is held to how far it is closed (0 to 1), and how far a
// straight one is up (to 1) or down (to -1) at its knuckle.
export function makeFingers() {
  let straight = null, level = null, loose = null, time = 0;
  return function read(bends, heights, dt, turning = 0) {
    time += dt;
    // Nobody holds all fingers quite straight: learn this visitor's own rest.
    straight = bends.map((b, f) => {
      const old = straight?.[f] ?? clamp(b, 0, CAMERA.rest / 2), now = b > CAMERA.rest ? old : Math.max(b, 0);   // a pull is no rest
      return old + (now - old) * (1 - Math.exp(-dt / (now < old ? CAMERA.opens : CAMERA.closes)));
    });
    const curls = bends.map((b, f) => { const [from, to] = CAMERA[f ? 'finger' : 'thumb']; return ramp([straight[f] + from, to], b); });
    // A finger takes its neighbours along, whether one wants it or not. That
    // part is not meant, so it does not count. In a closing fist all are meant.
    const apart = 1 - ramp(CAMERA.fist, Math.min(...curls.slice(1)));
    const closed = curls.map((c, f) => {
      const along = apart * CAMERA.along[f].reduce((most, part, n) => Math.max(most, part * curls[n]), 0);
      return clamp((c - along) / (1 - along), 0, 1);
    });
    // A finger that goes up or down at its knuckle. Going down straight cannot be
    // told from half closed, so it counts as closing, and shows in views where
    // closing hardly does. While a finger pulls the others tremble along, so
    // they count less.
    level = heights.map((h, f) => { const old = level?.[f] ?? h; return old + (h - old) * (1 - Math.exp(-dt / CAMERA.steady)); });
    loose ??= [...level];
    const others = (of, f) => Math.max(...of.filter((_, n) => n !== f)), busy = (of, f) => 1 - CAMERA.busy * ramp([0.1, 0.5], others(of, f));
    const pulls = closed.map((c, f) => Math.max(c, ramp(CAMERA.down, loose[f] - level[f]) * busy(closed, f)));
    const high = level.map((h, f) => ramp(CAMERA.up, h - loose[f]) * (1 - ramp([0.1, 0.4], pulls[f])) * busy(pulls, f) * (1 - turning));
    // Neighbours again, unless all four go up.
    const single = CAMERA.taken * (1 - ramp([0.2, 0.5], Math.min(...high.slice(1))));
    const lifts = high.map((v, f) => {
      const along = f ? single * Math.max(f > 1 ? high[f - 1] : 0, high[f + 1] ?? 0) : 0;
      return clamp((v - along) / (1 - along), 0, 1);
    });
    // How high a loose finger is held: learned at once, then slowly, and hardly
    // while others are closed.
    loose = loose.map((old, f) => {
      const [soon, up, closing] = CAMERA.loose, wait = time < 0.4 ? 0.12 : high[f] > 0.2 ? up : others(closed, f) > 0.1 ? closing : soon;
      return closed[f] > 0.1 ? old : old + (heights[f] - old) * (1 - Math.exp(-dt / wait));
    });
    return { curls: pulls, lifts };
  };
}

// Calms a trembling value: heavy when it is slow, light when it is fast. The
// last bit of trembling is ignored, so a hand held still really is still.
function calm([steady, quick, slack]) {
  let x = null, v = 0, held = 0;
  const share = (hz, dt) => 1 - Math.exp(-2 * Math.PI * hz * dt);
  return (raw, dt) => {
    if (x === null) { x = held = raw; return held; }
    v += ((raw - x) / dt - v) * share(1, dt);
    x += (raw - x) * share(steady + quick * Math.abs(v), dt);
    const off = x - held;
    if (Math.abs(off) > slack) held += off - Math.sign(off) * slack;
    return held;
  };
}

// Call `see(hand, time)` for every picture. `hand` is null when there is none.
export function makeHandReader() {
  const pose = { x: 0, y: 0, tilt: 0, turn: 0, curls: [0, 0, 0, 0, 0], lifts: [0, 0, 0, 0, 0], present: false, quick: true };
  let start = null, held = null, odd = null, moved = 0, zero = 0, full = CAMERA.turn[0], samples = 0, filters = null, fingers = makeFingers(), last = 0, seen = -Infinity, missed = 0;
  function forget() { start = held = odd = null; moved = 0; samples = 0; filters = null; fingers = makeFingers(); }
  // How far from the middle, -1 to 1. The middle moves along when the hand goes
  // past the full way, so it answers at once on the way back.
  function from(axis, k, value) {
    const reach = CAMERA.reach[k], [low, high] = CAMERA.middle[k];
    start[axis] = clamp(clamp(start[axis], value - reach, value + reach), low, high);
    return clamp((start[axis] - value) / reach, -1, 1);
  }
  function see(hand, time) {
    if (!hand) {
      // One missed picture is no reason to let go, or to learn its middle anew.
      missed++;
      if (time - seen > CAMERA.hold && missed > 1) pose.present = false;
      if (time - seen > CAMERA.forget && missed > 2) forget();
      return pose;
    }
    const dt = clamp(time - last, 1 / 120, 0.2), read = readHand(hand), now = stance(hand, read);
    if (!now.sure && held) { now.tilt = held.tilt; now.turn = held.turn; }
    // One picture in a thousand shows a hand turned quite another way, and the
    // next is right again. So a big turn counts once a second picture says so.
    const leap = held && Math.abs(wrap(now.turn - held.turn)) > CAMERA.leap;
    if (leap && !(odd !== null && Math.abs(wrap(now.turn - odd)) < CAMERA.leap)) { odd = now.turn; now.tilt = held.tilt; now.turn = held.turn; } else odd = null;
    // How fast the hand turns, in degrees a second. Then heights change by themselves.
    if (held) moved += ((Math.abs(wrap(now.turn - held.turn)) + Math.abs(wrap(now.tilt - held.tilt))) / dt - moved) * (1 - Math.exp(-dt / 0.15));
    held = now;
    last = seen = time;
    missed = 0;
    // A hand that shows its palm or its back is straight, give or take how this
    // visitor holds it. One that appears sideways is a hand turned sideways.
    start ??= { ...now };
    if (samples < CAMERA.learn) {
      samples++;
      for (const k of ['x', 'y']) start[k] += (now[k] - start[k]) / samples;
      for (const k of ['tilt', 'turn']) start[k] += wrap(now[k] - start[k]) / samples;
      const flat = 180 * Math.round(start.turn / 180);
      const off = start.turn - flat;
      zero = flat + clamp(off, -CAMERA.off, CAMERA.off) * ramp([60, 35], Math.abs(off));
    }
    const { curls, lifts } = fingers(read.bends, read.heights, dt, ramp(CAMERA.turning, moved));
    const raw = [from('x', 0, now.x), from('y', 1, now.y),
      clamp(wrap(now.tilt - start.tilt) / CAMERA.tilt, -1, 1), clamp(wrap(now.turn - zero) / full, -1, 1), ...curls, ...lifts];
    filters ??= raw.map((_, i) => calm(CAMERA.calm[i < 2 ? 'place' : i < 4 ? 'turning' : 'fingers']));
    const out = raw.map((v, i) => filters[i](v, dt));
    [pose.x, pose.y, pose.tilt, pose.turn] = out;
    pose.curls = out.slice(4, 9).map((c) => (c < 0.06 ? 0 : c));
    pose.lifts = out.slice(9).map((l) => (l < 0.06 ? 0 : l));
    pose.present = true;
    return pose;
  }
  // In puppet mode the hand turns further, and the figure as far as the hand.
  return { pose, see, forget, wide(on) { full = CAMERA.turn[on ? 1 : 0]; } };
}

// Who leads the big hand: the camera, or fingers on the screen. Touching takes
// over, and the camera gets it back a moment after the last touch.
export function makeLeader(pointer, rest) {
  let touch = 0;
  return function lead(camera, dt) {                  // `camera`: a pose, or null when it is off
    if (!camera) { touch = 0; return pointer.pose; }
    touch = pointer.pose.present ? CAMERA.touch : Math.max(0, touch - dt);
    if (touch > 0) return pointer.pose;
    const pose = camera.present ? camera : rest;
    // So that a touch goes on from where the hand is.
    for (const k of ['x', 'y', 'tilt', 'turn']) pointer.pose[k] = pose[k];
    return pose;
  };
}
