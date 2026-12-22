// 21 points on a real hand -> HandPose. No camera here, so it can be tested.
import { CAMERA } from './settings.js';
import { clamp, sub, scale, add, unit, cross, dot, length, toVector } from './math.js';

const MCP = [5, 9, 13, 17];                 // where the four fingers begin
// As in a mirror: right stays right. Up is up, and z comes out of the screen.
const mirrored = (p) => [-p.x, -p.y, -p.z];
const angle = (a, b) => Math.acos(clamp(dot(a, b) / (length(a) * length(b) || 1), -1, 1)) * 180 / Math.PI;
const ramp = ([from, to], v) => clamp((v - from) / (to - from), 0, 1);

// Which way the hand faces: three directions, along, across and out of it.
export function facing(world) {
  const p = world.map(mirrored), middle = scale(MCP.reduce((s, k) => add(s, p[k]), [0, 0, 0]), 1 / 4);
  const along = unit(sub(middle, p[0])), side = sub(p[5], p[17]);
  const across = unit(sub(side, scale(along, dot(side, along))));
  return [along, across, cross(along, across)];
}
// The turn that takes `from` to `to`, as a vector in radians.
export function turned(from, to) {
  const m = [0, 1, 2].map((r) => [0, 1, 2].map((c) => from.reduce((s, _, k) => s + to[k][r] * from[k][c], 0)));
  const t = m[0][0] + m[1][1] + m[2][2], q = [0, 0, 0, 0], i = [0, 1, 2].reduce((a, k) => (m[k][k] > m[a][a] ? k : a), 0);
  if (t > 0) {
    q[3] = 1 + t; q[0] = m[2][1] - m[1][2]; q[1] = m[0][2] - m[2][0]; q[2] = m[1][0] - m[0][1];
  } else {
    const j = (i + 1) % 3, k = (i + 2) % 3;
    q[i] = 1 + m[i][i] - m[j][j] - m[k][k]; q[j] = m[j][i] + m[i][j]; q[k] = m[k][i] + m[i][k]; q[3] = m[k][j] - m[j][k];
  }
  const size = Math.hypot(...q) || 1;
  return toVector(q.map((v) => v / size));
}
export function curlsOf(world) {
  const p = world.map(mirrored), size = length(sub(p[9], p[0])) || 1;
  const thumb = ramp(CAMERA.thumb, length(sub(p[4], p[17])) / size);
  return [thumb, ...MCP.map((k) => {
    const chain = [0, k, k + 1, k + 2, k + 3], parts = chain.slice(1).map((c, i) => sub(p[c], p[chain[i]]));
    return ramp(CAMERA.bend, angle(parts[0], parts[1]) + angle(parts[1], parts[2]) + angle(parts[2], parts[3]));
  })];
}

// Calms a trembling value: heavy when it is slow, light when it is fast. The
// last bit of trembling is ignored, so a hand held still really is still.
function calm(slack) {
  let x = null, v = 0, held = 0;
  const share = (hz, dt) => 1 - Math.exp(-2 * Math.PI * hz * dt);
  return (raw, dt) => {
    if (x === null) { x = held = raw; return held; }
    v += ((raw - x) / dt - v) * share(1, dt);
    x += (raw - x) * share(CAMERA.steady + CAMERA.quick * Math.abs(v), dt);
    const off = x - held;
    if (Math.abs(off) > slack) held += off - Math.sign(off) * slack;
    return held;
  };
}

// Call `see(hand, time)` for every picture. `hand` is null when there is none.
export function makeHandReader() {
  const pose = { x: 0, y: 0, tilt: 0, turn: 0, curls: [0, 0, 0, 0, 0], present: false };
  let start = null, samples = 0, filters = null, last = 0, seen = -Infinity;
  function forget() { start = null; samples = 0; filters = null; }
  function see(hand, time) {
    if (!hand) {
      if (time - seen > CAMERA.hold) { pose.present = false; forget(); }
      return pose;
    }
    const dt = clamp(time - last, 1 / 120, 0.2), { points, world } = hand;
    last = seen = time;
    // However the hand is held when it appears counts as straight.
    const now = facing(world);
    if (samples < CAMERA.learn) {
      const sum = start ? start.map((d, i) => add(scale(d, samples), now[i])) : now;
      const along = unit(sum[0]), across = unit(sub(sum[1], scale(along, dot(sum[1], along))));
      start = [along, across, cross(along, across)];
      samples++;
    }
    const r = turned(start, now).map((v) => v * 180 / Math.PI);
    const palm = [0, ...MCP].map((k) => points[k]), mean = (axis) => palm.reduce((s, p) => s + p[axis], 0) / palm.length;
    const raw = [(CAMERA.middle[0] - mean('x')) / CAMERA.reach[0], (CAMERA.middle[1] - mean('y')) / CAMERA.reach[1],
      -r[2] / CAMERA.tilt, r[1] / CAMERA.turn].map((v) => clamp(v, -1, 1)).concat(curlsOf(world));
    filters ??= raw.map((_, i) => calm(i < 2 ? CAMERA.slack[0] : i < 4 ? CAMERA.slack[1] : CAMERA.slack[2]));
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
