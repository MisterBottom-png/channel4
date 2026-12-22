// 21 points on a real hand -> HandPose. No camera here, so it can be tested.
import { CAMERA } from './settings.js';
import { clamp } from './math.js';

const MCP = [5, 9, 13, 17];                 // where the four fingers begin
const ramp = ([from, to], v) => clamp((v - from) / (to - from), 0, 1);

const degrees = (a) => a * 180 / Math.PI;
const wrap = (d) => d - 360 * Math.round(d / 360);

// Where the palm is (0 to 1), how far it leans and how far it is turned about
// its own length (degrees, 0 when it faces the camera or has its back to it).
// As in a mirror: right stays right. All of it is read from the picture. The
// library also guesses the hand in 3D, but that turns when only a finger curls.
export function stance({ points, width, height }) {
  const p = (k) => [points[k].x * width, points[k].y * height, points[k].z * width];
  const mean = (list, axis) => list.reduce((s, k) => s + p(k)[axis], 0) / list.length, palm = [0, ...MCP];
  const wrist = p(0), right = wrist[0] - mean(MCP, 0), up = wrist[1] - mean(MCP, 1);
  const a = p(5), b = p(17), size = Math.hypot(right, up) || 1;
  // Across the palm, in the direction the hand is held.
  const across = ((b[0] - a[0]) * up + (a[1] - b[1]) * right) / size;
  return { x: mean(palm, 0) / width, y: mean(palm, 1) / height, tilt: degrees(Math.atan2(right, up)),
    turn: degrees(Math.atan2((a[2] - b[2]) * (across < 0 ? -1 : 1), Math.abs(across))) };
}

// How far out the thumb and each finger are, in the picture. A curled one is
// nearer to the wrist.
export function reaches({ points, width, height }) {
  const p = (k) => [points[k].x * width, points[k].y * height];
  const far = (a, b) => { const [ax, ay] = p(a), [bx, by] = p(b); return Math.hypot(ax - bx, ay - by); };
  const wide = far(5, 17), size = Math.max(far(0, 9), far(0, 5), far(0, 17), wide * 1.2) || 1;
  return { out: [far(4, 17) / size, ...MCP.map((k) => far(k + 3, 0) / (far(k, 0) || 1))], long: far(0, 9) / (wide || 1) };
}
// Judges each finger against the same finger held straight, which it learns
// from the visitor's own hand and keeps learning as the hand turns.
export function makeFingers() {
  let straight = null, curls = [0, 0, 0, 0, 0];
  return function read(hand, dt) {
    const { out, long } = reaches(hand);
    if (long < CAMERA.flat) return curls;             // the fingers point at the camera: keep what was
    const kind = (f) => (f ? 'finger' : 'thumb'), limit = (v, f) => clamp(v, ...CAMERA.straight[kind(f)]);
    straight = out.map((v, f) => {
      const now = limit(v, f), old = straight?.[f] ?? now;
      return old + (now - old) * (1 - Math.exp(-dt / (now > old ? CAMERA.opens : CAMERA.closes)));
    });
    curls = out.map((v, f) => ramp(CAMERA[kind(f)], v / straight[f]));
    // From the side a straight thumb looks curled, so it does not count there.
    curls[0] *= ramp(CAMERA.thumbSeen, Math.abs(stance(hand).turn));
    return curls;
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
  const pose = { x: 0, y: 0, tilt: 0, turn: 0, curls: [0, 0, 0, 0, 0], present: false, quick: true };
  let start = null, samples = 0, filters = null, fingers = makeFingers(), last = 0, seen = -Infinity, missed = 0;
  function forget() { start = null; samples = 0; filters = null; fingers = makeFingers(); }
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
    const dt = clamp(time - last, 1 / 120, 0.2), now = stance(hand);
    last = seen = time;
    missed = 0;
    // However the hand is held when it appears counts as straight.
    start ??= { ...now };
    if (samples < CAMERA.learn) {
      samples++;
      for (const k of ['x', 'y']) start[k] += (now[k] - start[k]) / samples;
      for (const k of ['tilt', 'turn']) start[k] += wrap(now[k] - start[k]) / samples;
    }
    const raw = [from('x', 0, now.x), from('y', 1, now.y),
      ...['tilt', 'turn'].map((k) => clamp(wrap(now[k] - start[k]) / CAMERA[k], -1, 1)), ...fingers(hand, dt)];
    filters ??= raw.map((_, i) => calm(CAMERA.calm[i < 2 ? 'place' : i < 4 ? 'turning' : 'fingers']));
    const out = raw.map((v, i) => filters[i](v, dt));
    [pose.x, pose.y, pose.tilt, pose.turn] = out;
    pose.curls = out.slice(4).map((c) => (c < 0.06 ? 0 : c));
    pose.present = true;
    return pose;
  }
  return { pose, see, forget };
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
