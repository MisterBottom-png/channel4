// The big hand without any drawing: HandPose in, joint positions and string
// tie points out.
import { HAND } from './settings.js';
import { rad, clamp, add, sub, scale, cross, unit, qmul, turn, spin } from './math.js';

export const restPose = () => ({ x: 0, y: 0, tilt: 0, turn: 0, curls: [0, 0, 0, 0, 0], present: false });

const UP = [0, 1, 0], Z = [0, 0, 1], X = [1, 0, 0], NONE = [0, 0, 0, 1];

export function makeHand(rig, settings = HAND) {
  const joints = rig.joints;
  // Fingers close downward. The thumb closes across the palm.
  const axes = joints.map((j, k) => {
    if (k < 2) return Z;
    const along = unit(sub(j.end, j.at));
    const toward = k < 5 ? unit([-0.35, -0.55, -1]) : [0, -1, 0];
    return unit(cross(along, toward));
  });
  const now = restPose(), speed = { x: 0, y: 0, tilt: 0, turn: 0, curls: [0, 0, 0, 0, 0] };
  const local = joints.map(() => NONE), rot = joints.map(() => NONE), pos = joints.map((j) => j.at);
  const post = { x: settings.postX, height: settings.postHeight, lean: 0, yaw: 0, roll: 0 };
  let ties = [], anchors = [], before = null, drag = [0, 0], bent = [0, 0, 0, 0, 0];      // how far the figure drags the hand and its fingers

  function place() {
    const x = now.x + drag[0], y = now.y + drag[1], h = y >= 0 ? y * settings.rise : y * settings.drop;
    post.height = settings.postHeight + h;
    post.lean = -rad(settings.lean) * x;
    post.yaw = rad(settings.yaw) * x + rad(settings.turn) * now.turn;
    post.roll = rad(settings.roll) * now.tilt;
    const lean = spin(Z, post.lean), base = qmul(qmul(lean, spin(UP, post.yaw)), spin(X, post.roll));
    const top = add([settings.postX, 0, 0], turn(lean, [0, post.height, 0]));
    // Joint positions in the rig are measured from the wrist.
    const wrist = add(top, turn(base, [-settings.wristFromPost, rig.armDepth - joints[0].at[1], 0]));
    joints.forEach((j, k) => {
      if (k === 0) local[k] = base;
      else if (k === 1) local[k] = spin(Z, -rad(settings.wristBend));
      else {
        const f = Math.floor((k - 2) / 3), n = (k - 2) % 3;
        const bend = settings.fingerRest[f][n] + settings.fingerCurl[f][n] * Math.min(1, now.curls[f] + bent[f]);
        local[k] = spin(axes[k], rad(bend));
      }
      if (k === 0) {
        rot[0] = base;
        pos[0] = add(wrist, turn(base, j.at));
      } else {
        rot[k] = qmul(rot[j.parent], local[k]);
        pos[k] = add(pos[j.parent], turn(rot[j.parent], sub(j.at, joints[j.parent].at)));
      }
    });
  }

  // Where a point on the skin is now.
  function skin(tie) {
    let p = [0, 0, 0];
    for (let i = 0; i < 4; i++) {
      const w = tie.weights[i];
      if (!w) continue;
      const k = tie.joints[i];
      p = add(p, scale(add(pos[k], turn(rot[k], sub(tie.at, joints[k].at))), w));
    }
    return p;
  }

  // Move toward the wanted value with no overshoot and a top speed.
  function ease(value, v, goal, dt, w = settings.follow) {
    const off = value - goal, t = (v + w * off) * dt, e = Math.exp(-w * dt);
    let next = goal + (off + t) * e;
    const step = settings.maxSpeed * dt;
    next = value + clamp(next - value, -step, step);
    return [next, clamp((v - w * t) * e, -settings.maxSpeed, settings.maxSpeed)];
  }

  function update(pose, dt, dragged = [0, 0], fingers = [0, 0, 0, 0, 0]) {
    drag = dragged; bent = fingers;
    const ok = (n) => (Number.isFinite(n) ? n : 0);
    const old = { ...now, curls: [...now.curls] };
    const goal = {
      x: clamp(ok(pose.x), -1, 1), y: clamp(ok(pose.y), -1, 1),
      tilt: clamp(ok(pose.tilt), -1, 1), turn: clamp(ok(pose.turn), -1, 1) };
    for (const k of ['x', 'y', 'tilt', 'turn']) [now[k], speed[k]] = ease(now[k], speed[k], goal[k], dt);
    for (let f = 0; f < 5; f++) {
      const goal = clamp(ok(pose.curls[f]), 0, 1);
      [now.curls[f], speed.curls[f]] = ease(now.curls[f], speed.curls[f], goal, dt,
        goal > now.curls[f] ? settings.fingerPull : settings.fingerRelease);
    }
    now.present = pose.present;
    place();
    anchors = ties.map(skin);
    const moved = Math.hypot(now.x - old.x, now.y - old.y, (now.tilt - old.tilt) * 0.5, now.turn - old.turn,
      ...now.curls.map((c, f) => (c - old.curls[f]) * 0.5)) / dt;
    const jerk = before === null ? 0 : Math.abs(moved - before) / dt;
    before = moved;
    return { anchors, speed: moved, jerk, pulls: ties.map(pullOf) };
  }

  // Curling a finger takes in the strings tied to it.
  const pullOf = (t) => (t.finger < 0 ? 0 : now.curls[t.finger] * settings.pull * t.reach);

  place();
  return {
    joints, local, rot, pos, post, now, skin, update,
    // Back to the resting shape at once. Only for when nobody can see it.
    reset() {
      Object.assign(now, restPose());
      Object.assign(speed, { x: 0, y: 0, tilt: 0, turn: 0, curls: [0, 0, 0, 0, 0] });
      drag = [0, 0]; bent = [0, 0, 0, 0, 0]; before = null;
      place();
    },
    setTies(list) { ties = list; anchors = ties.map(skin); return anchors; },
    fingerOf(tie) {
      let best = 0;
      tie.weights.forEach((w, i) => { if (w > tie.weights[best]) best = i; });
      const k = tie.joints[best];
      return k < 2 ? { finger: -1, reach: 0 } : { finger: Math.floor((k - 2) / 3), reach: [0.8, 0.92, 1][(k - 2) % 3] };
    },
    tips() { return [4, 7, 10, 13, 16].map((k) => add(pos[k], turn(rot[k], sub(joints[k].end, joints[k].at)))); },
  };
}
