// The figure on its feet, worked like a string puppet. Placed by hand, not by
// physics, so it answers at once and never shakes. What the big hand does:
//   sideways     it steps along            up     it is lifted off the floor
//   down         it crouches               turn   it turns round
//   tilt         it bows or leans back     thumb  lifts its left arm
//   index, middle   its left knee, foot    ring, little   its right knee, foot
import { DANCE, FRONT } from './settings.js';
import { rad, clamp, add, sub, scale, dot, cross, length, unit, qmul, qinv, qunit, turn, spin, toVector } from './math.js';
import { jointFrames, layOut } from './puppet.js';
import { UPRIGHT, armPoses, follow, smooth } from './moves.js';

const mix = (a, b, t) => a + (b - a) * t, DEG = 180 / Math.PI, UP = [0, 1, 0];
const still = (x = 0) => ({ x, v: 0 });

// The rotation that takes one pair of directions onto another.
function between(y0, x0, y1, x1) {
  const base = (y, x) => { const a = unit(sub(x, scale(y, dot(x, y)))); return [a, y, cross(a, y)]; };
  const A = base(y0, x0), B = base(y1, x1), m = (r, c) => A[0][c] * B[0][r] + A[1][c] * B[1][r] + A[2][c] * B[2][r];
  const [a, b, c] = [m(0, 0), m(1, 1), m(2, 2)];
  const q = a + b + c > 0 ? [m(2, 1) - m(1, 2), m(0, 2) - m(2, 0), m(1, 0) - m(0, 1), 1 + a + b + c]
    : a > b && a > c ? [1 + a - b - c, m(0, 1) + m(1, 0), m(0, 2) + m(2, 0), m(2, 1) - m(1, 2)]
      : b > c ? [m(0, 1) + m(1, 0), 1 + b - a - c, m(1, 2) + m(2, 1), m(0, 2) - m(2, 0)]
        : [m(0, 2) + m(2, 0), m(1, 2) + m(2, 1), 1 + c - a - b, m(1, 0) - m(0, 1)];
  return qunit(q);
}

// How far a leg reaches. It never locks straight: near the end it gives softly,
// or the knee would snap.
const reach = (d, all) => { const soft = 0.955 * all, room = 0.038 * all; return d < soft ? Math.max(d, 0.3 * all) : soft + room * (1 - Math.exp((soft - d) / room)); };

export function makeDancer(puppet) {
  const parts = puppet.parts, frames = jointFrames(parts), arm = armPoses(parts), at = (name) => parts.findIndex((p) => p.name === name);
  const legs = ['L', 'R'].map((side) => {
    const [thigh, shin, foot] = ['thigh', 'shin', 'foot'].map((n) => at(`${n}.${side}`)), { joint, centre, size } = parts[foot];
    return { side, thigh, shin, foot, sign: side === 'L' ? 1 : -1, a: length(sub(parts[shin].joint, parts[thigh].joint)), b: length(sub(parts[foot].joint, parts[shin].joint)),
      sole: joint[1] - (centre[1] - size[1] / 2), toe: centre[2] + size[2] * 0.36 - joint[2], out: parts[thigh].joint[0] - parts[0].joint[0] };
  });
  const root = parts[0].joint, tall = root[1] - parts[legs[0].foot].joint[1] + legs[0].sole;
  // Hips a little lower than with straight legs: knees soft.
  const STANDS = tall - 0.06;
  const names = ['x', 'y', 'yaw', 'bow', 'lean', 'armL', 'armR', 'kneeL', 'footL', 'kneeR', 'footR', 'cower', 'n0', 'n1', 'h0', 'h1', 'elbowL', 'elbowR', 'side'];
  let last = null, from, s, feet, time, landed, spun, flew, moves, front = false, dangle;

  // `facing`: puppet mode, on its feet at once and turned to the viewer.
  function begin(facing = false) {
    front = facing;
    dangle = still();
    from = puppet.shape();
    s = Object.fromEntries(names.map((n) => [n, still()]));
    s.x = still(front ? DANCE.spot[1] : DANCE.spot[0]); s.yaw = still(front ? 0 : DANCE.faces);
    feet = legs.map(() => ({ at: null, yaw: s.yaw.x, swing: null, rest: 0 }));
    time = front ? DANCE.rise : 0;
    landed = spun = 0; flew = false;
    moves = []; last = null;
  }

  // `now` is the big hand, `own` what it does by itself for each finger (0 to
  // 1), `joy` runs from 0 to 1 while it is happy. `eyes`: neck and head angles.
  function step(dt, { now, own, joy = 0, fear = 0, eyes }) {
    time += dt;
    // In puppet mode the visitor leads, so it answers quicker than in the dance.
    const go = (name, goal, quick, led = quick) => follow(s[name], goal, front ? led : quick, dt);
    const c_ = now.curls.map((v, f) => Math.max(v, own[f]));
    // From the front: thumb and little finger are the arms, index and ring
    // finger the legs, and the middle finger bends it over.
    const c = front ? [c_[0], c_[1], 0, c_[3], 0] : c_, far = front ? c_[4] : 0, u = smooth(time / DANCE.rise), glad = Math.sin(Math.PI * clamp(joy, 0, 1)) ** 2;
    const y = clamp(now.y, -1, 1), high = Math.max(0, y - 0.12) * (front ? FRONT.rise : DANCE.lift), low = Math.max(0, -y - 0.06) * DANCE.sink;
    const x = front ? go('x', DANCE.spot[1] + clamp(now.x, -1, 1) * FRONT.reach, 7, 10) : go('x', DANCE.spot[0] + clamp(now.x, -1, 1) * DANCE.reach, 6);
    const along_ = (v) => (front ? [0, 0, v] : [v, 0, 0]);
    go('cower', fear, 6);
    // Both knees up: the strings carry it.
    const sits = Math.min(Math.max(c[1], c[2]), Math.max(c[3], c[4]));
    const up = go('y', high + glad * 0.75 + sits * 0.35 - Math.max(low, s.cower.x * 0.7), y > 0.12 || s.y.x > 0.05 ? 9 : 7, 10);
    const yaw = go('yaw', front ? clamp(now.turn, -1, 1) * FRONT.turn : DANCE.faces + clamp(now.turn, -1, 1) * DANCE.turn, 5, 10) + 360 * smooth(joy), face = qmul(spin(UP, rad(yaw)), UPRIGHT);
    const bow = go('bow', front ? c_[2] : clamp(now.tilt, -1, 1), 5, 10), side = go('side', front ? clamp(now.tilt, -1, 1) : 0, 6, 9), air = clamp(up / 0.25, 0, 1), sunk = Math.max(0, -up);
    const beat = Math.sin(time * 2 * Math.PI / DANCE.beat), breath = Math.sin(time * 1.9);
    const rock = 0.035 * Math.sin(time * Math.PI / DANCE.beat) * (1 - air);
    const hips = front ? [DANCE.spot[0], 0, x + rock] : [x, 0, DANCE.spot[1] + rock];
    hips[1] = STANDS + up + (air < 1 ? 0.018 * beat * (1 - air) : 0);
    // Off the floor it hangs like a weight on a string: it trails behind, then
    // swings slowly to rest.
    dangle.v += (-17 * dangle.x - 3.4 * dangle.v - (front ? s.x.v * 2.6 * air : 0)) * dt;
    dangle.x += dangle.v * dt;

    // Trunk and arms.
    const fold = Math.max(0, bow) * 1, back = Math.max(0, -bow), knees = [go('kneeL', c[1], 9, 13), go('footL', c[2], 9, 13), go('kneeR', c[3], 9, 13), go('footR', c[4], 9, 13)];
    const raised = go('armL', Math.max(c[0], glad * 0.95), 8, 13);
    // The other arm goes along a little later, and balances the legs.
    const other = go('armR', front ? Math.max(far, glad * 0.95) : Math.max(c[0] * 0.35, glad * 0.95, Math.max(knees[0], knees[1]) * 0.55), 4, 13);
    const swing = clamp(s.x.v * 9, -16, 16) * (1 - air), drift = clamp(-s.x.v * 7, -14, 14) * air, cower = s.cower.x;
    const pose = {
      abdomen: [30 * fold - 20 * back + 13 * Math.min(1, sunk) + 14 * cower + 1.2 * breath, 0, 3 * (knees[0] - knees[2])],
      chest: [26 * fold - 20 * back + 10 * Math.min(1, sunk) + 16 * cower + 2.2 * breath, 0, 3 * (knees[0] - knees[2])],
      neck: [go('n0', eyes.neck[0], 4) + 12 * fold - 12 * back, go('n1', eyes.neck[1], 4), 0],
      head: [go('h0', eyes.head[0], 4) + 10 * fold - 14 * back, go('h1', eyes.head[1], 4), 0],
      'upperarm.L': arm('L', mix(-3 - swing + drift + 22 * Math.min(1, sunk) + 50 * cower, 128, raised), mix(33 - 12 * air, 8, raised)),
      'upperarm.R': arm('R', mix(-3 + swing + drift + 22 * Math.min(1, sunk) + 50 * cower, 128, other), mix(33 - 12 * air, 8, other)),
      'forearm.L': [-22 - 12 * raised + 60 * cower, 0, 0], 'forearm.R': [-22 - 12 * other + 60 * cower, 0, 0],
      'hand.L': [-8 + 26 * raised, 0, 0], 'hand.R': [-8 + 26 * other, 0, 0],
    };
    if (front) {
      // Arms go out to the side and up. The lower arm follows a little later.
      for (const [n, a, sign] of [['L', raised, 1], ['R', other, -1]]) {
        const late = go(`elbow${n}`, a, 5, 8), wide = smooth(a), hang = clamp(dangle.x * 60, -30, 30) * sign;
        pose[`upperarm.${n}`] = arm(n, 4 + 16 * Math.sin(Math.PI * wide) + 14 * Math.min(1, sunk) + 16 * fold * (1 - wide), mix(30, -102, wide) - 10 * air * (1 - wide) - hang * 0.5);
        pose[`forearm.${n}`] = [-24 + 34 * (late - a) + 26 * wide, 0, (26 * (late - a) + 10 * wide) * sign];
        pose[`hand.${n}`] = [-8 + 24 * (late - a), 0, 30 * (late - a) * sign];
      }
      for (const k of ['abdomen', 'chest']) pose[k][2] += -FRONT.lean * 0.42 * side;
      for (const k of ['neck', 'head']) pose[k][2] += -FRONT.lean * 0.28 * side - dangle.x * 16;
    }
    const roll = front ? spin([1, 0, 0], FRONT.lean * 0.3 * side / DEG + dangle.x * 0.7) : [0, 0, 0, 1];
    const trunk = qmul(qmul(roll, face), spin([1, 0, 0], rad(10 * fold - 6 * back + 8 * Math.min(1, sunk))));

    // Feet. One steps when the hips have gone too far from where it stands.
    const seat = add(hips, turn(face, [0, 0, -0.22 * fold - 0.3 * Math.min(1, sunk)])), world = (k, f, h, wide = 0) => {
      const p = turn(face, [legs[k].out * (front ? 1.35 : 1.15) + legs[k].sign * wide, 0, f]);
      return [hips[0] + p[0], h, hips[2] + p[2]];
    };
    const pace = Math.abs(s.x.v), lifts = [Math.max(knees[0], knees[1]), Math.max(knees[2], knees[3])];
    const targets = legs.map((leg, k) => {
      const foot = feet[k], home = world(k, 0, 0, 0.12 * Math.min(1, sunk)), up_ = Math.max(air, smooth(lifts[k] * 1.4), 1 - smooth((time - DANCE.rise * 0.55) / 0.4));
      if (!foot.at) foot.at = home;
      const turnBy = yaw - foot.yaw, off = length(sub(home, foot.at)), taken = feet[1 - k].swing;
      if (up_ > 0.5) { foot.at = home; foot.yaw = yaw; foot.swing = null; foot.rest = 0; }
      else if (foot.swing) {
        const w = foot.swing;
        w.t += dt / clamp(DANCE.step - 0.05 * pace, 0.2, DANCE.step);
        const to = add(home, along_(clamp(s.x.v * 0.16, -0.4, 0.4))), go_ = smooth(w.t);
        foot.at = [0, 1, 2].map((i) => mix(w.from[i], to[i], go_));
        foot.yaw = mix(w.yaw, yaw, go_);
        if (w.t >= 1) { foot.swing = null; foot.rest = 0; landed++; }
      } else {
        foot.rest += dt;
        const need = off > DANCE.far || Math.abs(turnBy) > 28, tidy = off > 0.12 && pace < 0.1 && foot.rest > 0.6;
        // The leg on the side it goes to steps first.
        const wait = front && need && k === 0 && !taken && s.x.v * Math.cos(rad(yaw)) < 0 && off < DANCE.far * 1.3;
        if ((need || tidy) && !wait && (!taken || off > DANCE.far * 2.2)) foot.swing = { t: 0, from: foot.at, yaw: foot.yaw };
      }
      const w = foot.swing ? Math.sin(Math.PI * clamp(foot.swing.t, 0, 1)) : 0;
      const ground = [foot.at[0], leg.sole + 0.2 * w + Math.sin(rad(18 * w)) * leg.toe, foot.at[2]];
      // In the air the legs hang and trail a little behind.
      const hang = world(k, front ? -0.05 : clamp(s.x.v * 0.05, -0.2, 0.2) - 0.08, hips[1] - STANDS + leg.sole + 0.02);
      if (front) hang[2] -= dangle.x * 1.9;
      const knee = knees[k * 2], heel = knees[k * 2 + 1], kick = knee * heel;
      const free = world(k, knee * (front ? 0.75 : 0.55) - heel * 0.6 + kick * 1.7, Math.max(leg.sole, hips[1] - STANDS + leg.sole + knee * (front ? 1.25 : 0.95) + heel * 0.8 - kick * 0.35), front ? 0.22 * knee : 0);
      const share = smooth(lifts[k] * 1.4), base = ground.map((v, i) => mix(v, hang[i], smooth(air)));
      const tilt = -18 * w - mix(0, 42, smooth(air)) * (1 - share) + share * mix(mix(-30, -50, heel), -8, kick);
      const want = [...base.map((v, i) => mix(v, free[i], share)), mix(foot.yaw, yaw, Math.max(share, air)), tilt];
      // Whatever changes, the foot glides there. Nothing jumps.
      foot.glide ??= want.map((v) => still(v));
      const now_ = want.map((v, i) => follow(foot.glide[i], v, 24, dt));
      return { p: now_.slice(0, 3), yaw: now_[3], tilt: now_[4], down: !foot.swing && air < 0.2 && share < 0.3 };
    });

    // Bend each leg so its ankle gets there. Knees point where it faces.
    const { rot } = layOut(parts, frames, pose, seat, trunk);
    const angles = (k, q, parent) => { const v = toVector(qmul(qinv(parent), q)); return frames[k].map((f) => dot(v, f) * DEG); };
    legs.forEach((leg, k) => {
      const t = targets[k], hip = add(seat, turn(trunk, sub(parts[leg.thigh].joint, root))), side = turn(face, [1, 0, 0]), ahead = turn(face, [0, 0, 1]);
      const d = sub(t.p, hip), far = reach(length(d), leg.a + leg.b), dir = unit(d);
      const along = (leg.a ** 2 + far ** 2 - leg.b ** 2) / (2 * far), out = Math.sqrt(Math.max(0, leg.a ** 2 - along ** 2));
      // A knee that points straight ahead has no direction left: then it points up.
      const pole = unit(sub(add(ahead, [0, 0.35, 0]), scale(dir, dot(add(ahead, [0, 0.35, 0]), dir)))), knee = add(scale(dir, along), scale(pole, out)), shin = sub(scale(dir, far), knee);
      let flat = unit(cross(pole, dir));
      if (dot(flat, side) < 0) flat = scale(flat, -1);
      const rest = (a, b) => unit(sub(parts[b].joint, parts[a].joint));
      const q1 = between(rest(leg.thigh, leg.shin), [1, 0, 0], unit(knee), flat), q2 = between(rest(leg.shin, leg.foot), [1, 0, 0], unit(shin), flat);
      const q3 = qmul(qmul(spin(UP, rad(t.yaw)), UPRIGHT), spin([1, 0, 0], rad(-t.tilt)));
      pose[`thigh.${leg.side}`] = angles(leg.thigh, q1, rot[0]);
      pose[`shin.${leg.side}`] = angles(leg.shin, q2, q1);
      pose[`foot.${leg.side}`] = angles(leg.foot, q3, q2);
    });

    // At first, from however it was hanging, up onto its feet.
    let shape = { pose, at: seat, facing: trunk };
    if (u < 1) {
      const both = (p, n) => p[n] ?? p[n.split('.')[0]] ?? [0, 0, 0], late = smooth(time / DANCE.rise * 1.3 - 0.3), a = from.facing, sign = a.reduce((n, v, i) => n + v * trunk[i], 0) < 0 ? -1 : 1;
      shape = { at: [mix(from.at[0], seat[0], u), mix(from.at[1], seat[1], smooth(time / DANCE.rise * 1.15)) + 0.9 * Math.sin(Math.PI * u) ** 2, mix(from.at[2], seat[2], u)], facing: qunit(a.map((v, i) => mix(v, trunk[i] * sign, u))),
        pose: Object.fromEntries(parts.slice(1).map((p) => [p.name, both(from.pose, p.name).map((v, i) => mix(v, both(pose, p.name)[i], late))])) };
    }
    puppet.place(shape, dt);

    moves = [];
    if (u === 1) {
      if (landed > 1) moves.push('step');
      if (up > 0.4 && !joy) moves.push('fly');
      if (sunk > 0.6) moves.push('crouch');
      if (Math.abs(yaw - DANCE.faces) > 50 && !joy) moves.push('turn');
      if (Math.abs(bow) > 0.5) moves.push('bow');
      if (c[1] > 0.7 || c[2] > 0.7) moves.push('left');
      if (c[3] > 0.7 || c[4] > 0.7) moves.push('right');
      if (c[0] > 0.7) moves.push('arm');
    }
    // What can be heard: a foot set down, and both feet landing.
    const sounds = [], stepped = landed - spun;
    spun = landed;
    if (stepped > 0) sounds.push('step');
    if (air > 0.95) flew = true; else if (flew && up < 0.03) { flew = false; sounds.push('land'); }
    return (last = { feet: targets, moves, sounds, up, yaw, breath: time * 1.9 });
  }
  begin();
  return { begin, step, get last() { return last; }, get time() { return time; } };
}
