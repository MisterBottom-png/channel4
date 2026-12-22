// Physics of the figure and its strings. No drawing here.
//
// The figure is 17 solid parts joined at the joints. Each string is a line
// that can go slack but not stretch. Every step is split into small substeps:
// move the parts, then push them back until joints, limits, strings and floor
// are respected, then work out speeds from what actually happened.
import { PUPPET, LIMITS } from './settings.js';
import { rad, clamp, add, sub, scale, cross, dot, length, unit, qmul, qinv, qunit, turn, toVector, fromVector } from './math.js';

const kind = (name) => name.split('.')[0];

// For each joint: x bends (positive is forward), y twists, z goes sideways.
export function jointFrames(parts) {
  return parts.map((p) => {
    const y = unit(sub(p.end, p.joint));
    const front = kind(p.name) === 'foot' ? [0, 1, 0] : [0, 0, 1];
    const x = unit(cross(y, front));
    return [x, y, cross(x, y)];
  });
}

// A pose is { joint name: [bend, twist, sideways] } in degrees. A name without
// ".L" or ".R" is used for both sides.
export function poseRotation(frame, angles) {
  const v = angles.map(rad);
  return fromVector(add(add(scale(frame[0], v[0]), scale(frame[1], v[1])), scale(frame[2], v[2])));
}

// Place every part for a pose, starting from the pelvis.
export function layOut(parts, frames, pose, at, facing) {
  const rot = [], joint = [];
  parts.forEach((p, k) => {
    if (p.parent < 0) { rot[k] = facing; joint[k] = at; return; }
    const a = pose[p.name] ?? pose[kind(p.name)] ?? [0, 0, 0];
    rot[k] = qmul(rot[p.parent], poseRotation(frames[k], a));
    joint[k] = add(joint[p.parent], turn(rot[p.parent], sub(p.joint, parts[p.parent].joint)));
  });
  return { rot, joint };
}

export function makePuppet(rig, strings, start, settings = PUPPET) {
  const parts = rig.parts, frames = jointFrames(parts), n = parts.length;
  const h = 1 / settings.rate / settings.substeps;

  const bodies = parts.map((p) => {
    // Small parts are made a little rounder and heavier than life: steadier.
    const s = p.size.map((x) => Math.max(x, 0.42));
    const mass = Math.max(s[0] * s[1] * s[2], 0.12);
    const inertia = [s[1] ** 2 + s[2] ** 2, s[0] ** 2 + s[2] ** 2, s[0] ** 2 + s[1] ** 2]
      .map((x) => Math.max(mass * x / 12, 0.012));
    return {
      centre: p.centre, w: 1 / mass, iw: inertia.map((x) => 1 / x),
      x: [0, 0, 0], q: [0, 0, 0, 1], px: [0, 0, 0], pq: [0, 0, 0, 1], v: [0, 0, 0], o: [0, 0, 0],
      joint: sub(p.joint, p.centre), end: sub(p.end, p.centre),
      radius: Math.min(...p.size) * 0.42,
    };
  });
  const joints = parts.map((p, k) => p.parent < 0 ? null : {
    a: p.parent, b: k, at: sub(p.joint, parts[p.parent].centre), frame: frames[k],
    limit: LIMITS[kind(p.name)].map(rad), name: p.name,
  }).filter(Boolean);
  const lines = strings.map((s) => ({
    part: s.part, at: sub(s.at, parts[s.part].centre), length: s.length, cut: false, tension: 0,
  }));
  const muscle = { strength: 0, pose: {} };
  let held = null, resets = 0, weight = 1;

  function reset() {
    const { rot, joint } = layOut(parts, frames, start.pose, start.at, start.facing);
    bodies.forEach((b, k) => {
      b.q = rot[k];
      b.x = sub(joint[k], turn(rot[k], b.joint));
      b.px = b.x; b.pq = b.q; b.v = [0, 0, 0]; b.o = [0, 0, 0];
    });
    lines.forEach((l) => { l.tension = 0; });
    held = null;
  }

  const spinInv = (b, v) => {                  // inverse inertia times a vector
    const l = turn(qinv(b.q), v);
    return turn(b.q, [l[0] * b.iw[0], l[1] * b.iw[1], l[2] * b.iw[2]]);
  };
  const addSpin = (b, r) => {
    const d = qmul([r[0] / 2, r[1] / 2, r[2] / 2, 0], b.q);
    b.q = qunit([b.q[0] + d[0], b.q[1] + d[1], b.q[2] + d[2], b.q[3] + d[3]]);
  };
  // Move one point of part `b` by a push along `dir`; other side is fixed or `a`.
  function pull(a, ra, b, rb, dir, gap, soft = 0) {
    const cb = cross(rb, dir), ib = spinInv(b, cb);
    let w = b.w + dot(cb, ib), ca, ia;
    if (a) { ca = cross(ra, dir); ia = spinInv(a, ca); w += a.w + dot(ca, ia); }
    const s = gap / (w + soft / (h * h));
    b.x = add(b.x, scale(dir, s * b.w));
    addSpin(b, scale(ib, s));
    if (a) { a.x = sub(a.x, scale(dir, s * a.w)); addSpin(a, scale(ia, -s)); }
    return s;
  }
  // Turn `b` against `a` by the rotation vector `r` (world space).
  function twist(a, b, r, soft) {
    const angle = length(r);
    if (angle < 1e-7) return;
    const dir = scale(r, 1 / angle), ia = spinInv(a, dir), ib = spinInv(b, dir);
    const s = angle / (dot(dir, ia) + dot(dir, ib) + soft / (h * h));
    addSpin(b, scale(ib, s));
    addSpin(a, scale(ia, -s));
  }

  function solveJoint(j) {
    const a = bodies[j.a], b = bodies[j.b];
    const rel = qmul(qinv(a.q), b.q), v = toVector(rel), f = j.frame;
    const at = [dot(v, f[0]), dot(v, f[1]), dot(v, f[2])], [back, fwd, tw, side] = j.limit;
    const to = [clamp(at[0], back, fwd), clamp(at[1], -tw, tw), clamp(at[2], -side, side)];
    if (to[0] !== at[0] || to[1] !== at[1] || to[2] !== at[2]) turnTo(a, b, rel, f, to, settings.limitSoftness);
    if (muscle.strength > 0) {
      const p = muscle.pose[j.name] ?? muscle.pose[kind(j.name)];
      if (p) turnTo(a, b, qmul(qinv(a.q), b.q), f, p.map(rad), 0.02 / muscle.strength);
    }
    const ra = turn(a.q, j.at), rb = turn(b.q, b.joint);
    const d = sub(add(a.x, ra), add(b.x, rb)), gap = length(d);
    if (gap > 1e-9) pull(a, ra, b, rb, scale(d, 1 / gap), gap);
  }
  function turnTo(a, b, rel, f, to, soft) {
    const goal = fromVector(add(add(scale(f[0], to[0]), scale(f[1], to[1])), scale(f[2], to[2])));
    twist(a, b, turn(a.q, toVector(qmul(goal, qinv(rel)))), soft);
  }

  function solveString(l, anchor, reach) {
    const b = bodies[l.part], r = turn(b.q, l.at), d = sub(anchor, add(b.x, r)), dist = length(d);
    if (dist <= reach) return;
    l.tension += pull(null, null, b, r, scale(d, 1 / dist), dist - reach) / (h * h) / settings.substeps;
  }

  function solveFloor(b) {
    for (const p of [b.joint, b.end]) {
      const r = turn(b.q, p), low = b.x[1] + r[1] - b.radius;
      if (low >= 0) continue;
      const rc = [r[0], r[1] - b.radius, r[2]];
      const push = pull(null, null, b, rc, [0, 1, 0], -low);
      const was = add(b.px, sub(turn(b.pq, p), [0, b.radius, 0])), now = add(b.x, sub(turn(b.q, p), [0, b.radius, 0]));
      const slide = [was[0] - now[0], 0, was[2] - now[2]], far = length(slide);
      if (far > 1e-7) pull(null, null, b, rc, scale(slide, 1 / far), Math.min(far, push * b.w * settings.floorGrip + far * 0.05));
    }
  }

  // The stand's post is solid. It is a line from the floor up, leaning a bit.
  function solvePost(b, post) {
    for (const p of [b.joint, b.end]) {
      const r = turn(b.q, p), y = b.x[1] + r[1];
      if (y > post.height) continue;
      const d = [b.x[0] + r[0] - post.x + Math.sin(post.lean) * y, 0, b.x[2] + r[2]];
      const dist = length(d), gap = settings.postRadius + b.radius - dist;
      if (gap > 0) pull(null, null, b, r, dist > 1e-6 ? scale(d, 1 / dist) : [-1, 0, 0], gap);
    }
  }

  // Advance one fixed step. `anchors` are the tie points on the hand and
  // `pulls` how much of each string the fingers have taken in.
  // `post` is where the stand is, so that nothing passes through it.
  function step(anchors, pulls = [], post = null) {
    if (!held) held = { anchors, pulls };
    for (const l of lines) l.tension = 0;
    for (let i = 1; i <= settings.substeps; i++) {
      const t = i / settings.substeps;
      for (const b of bodies) {
        b.v[1] -= settings.gravity * weight * h;
        b.px = b.x; b.pq = b.q;
        b.x = add(b.x, scale(b.v, h));
        addSpin(b, scale(b.o, h));
      }
      lines.forEach((l, k) => {
        if (l.cut) return;
        const a = held.anchors[k], z = anchors[k];
        const p0 = held.pulls[k] ?? 0, p1 = pulls[k] ?? 0;
        solveString(l, [a[0] + (z[0] - a[0]) * t, a[1] + (z[1] - a[1]) * t, a[2] + (z[2] - a[2]) * t],
          Math.max(l.length - p0 - (p1 - p0) * t, 0.3));
      });
      for (const j of joints) solveJoint(j);
      for (const b of bodies) { solveFloor(b); if (post) solvePost(b, post); }
      const air = Math.exp(-settings.airDrag * h), sp = Math.exp(-settings.spinDrag * h);
      for (const b of bodies) {
        b.v = scale(sub(b.x, b.px), air / h);
        const d = qmul(b.q, qinv(b.pq)), k = 2 * sp / h * (d[3] < 0 ? -1 : 1);
        b.o = [d[0] * k, d[1] * k, d[2] * k];
        const fast = length(b.v);
        if (fast > settings.maxSpeed) b.v = scale(b.v, settings.maxSpeed / fast);
      }
      const share = 1 - Math.exp(-settings.jointDrag * h);
      for (const j of joints) {                 // friction inside the joints
        const a = bodies[j.a], b = bodies[j.b], d = sub(b.o, a.o), size = length(d);
        if (size < 1e-9) continue;
        const dir = scale(d, 1 / size), ia = spinInv(a, dir), ib = spinInv(b, dir);
        const s = size * share / (dot(dir, ia) + dot(dir, ib));
        a.o = add(a.o, scale(ia, s));
        b.o = sub(b.o, scale(ib, s));
      }
    }
    held = { anchors: anchors.map((a) => [...a]), pulls: [...pulls] };
    if (!bodies.every((b) => Number.isFinite(b.x[0] + b.x[1] + b.x[2] + b.q[0] + b.q[3] + b.v[0] + b.o[0]))) {
      reset();
      resets++;
    }
  }

  reset();
  return {
    parts, bodies, joints, lines, step, reset,
    get resets() { return resets; },
    // More than 1 makes the figure heavier: how it heaves on its strings.
    setWeight(w) { weight = w; },
    // Its shape now, as a pose in degrees, and where its hips are.
    shape() {
      const pose = {};
      for (const j of joints) pose[j.name] = this.angles(j).map((a) => a * 180 / Math.PI);
      return { pose, at: this.jointAt(0), facing: [...bodies[0].q] };
    },
    // Place it by hand instead of by physics (standing up and walking).
    place(shape, dt) {
      const { rot, joint } = layOut(parts, frames, shape.pose, shape.at, shape.facing);
      bodies.forEach((b, k) => {
        const x = sub(joint[k], turn(rot[k], b.joint));
        b.v = scale(sub(x, b.x), 1 / dt);
        b.o = [0, 0, 0];
        b.x = b.px = x; b.q = b.pq = rot[k];
      });
      for (const l of lines) l.tension = 0;
      held = null;
    },
    save() { return structuredClone({ b: bodies.map(({ x, q }) => ({ x, q })), l: lines.map((l) => l.length) }); },
    restore(saved) {
      reset();
      bodies.forEach((b, k) => { b.x = b.px = [...saved.b[k].x]; b.q = b.pq = [...saved.b[k].q]; });
      lines.forEach((l, k) => { l.length = saved.l[k]; l.cut = false; });
      muscle.strength = 0; weight = 1;
    },
    setMuscles(strength, pose) { muscle.strength = strength; muscle.pose = pose ?? muscle.pose; },
    // Take up small slack, so that the figure rests with every string straight.
    tighten(anchors) {
      lines.forEach((l, k) => { l.length = Math.min(l.length, length(sub(anchors[k], this.tie(k)))); });
    },
    cut(k) { lines[k].cut = true; lines[k].tension = 0; },
    tie(k) { const l = lines[k], b = bodies[l.part]; return add(b.x, turn(b.q, l.at)); },
    jointAt(k) { const b = bodies[k]; return add(b.x, turn(b.q, b.joint)); },
    angles(j) { const v = toVector(qmul(qinv(bodies[j.a].q), bodies[j.b].q)); return j.frame.map((f) => dot(v, f)); },
    energy() { return bodies.reduce((s, b) => s + dot(b.v, b.v) / b.w / 2 + dot(b.o, b.o) * 0.02, 0); },
    get feetDown() {
      return parts.some((p, k) => kind(p.name) === 'foot'
        && Math.min(...[bodies[k].joint, bodies[k].end].map((e) => bodies[k].x[1] + turn(bodies[k].q, e)[1])) < bodies[k].radius + 0.03);
    },
  };
}
