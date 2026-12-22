// What the figure does by itself. Poses are [bend, twist, sideways] in degrees.
import { HANGING, STORY } from './settings.js';
import { clamp, add, sub, turn, qunit, spin } from './math.js';
import { jointFrames, layOut } from './puppet.js';

const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;
const kind = (name) => name.split('.')[0];
const both = (pose, name) => pose[name] ?? pose[kind(name)] ?? [0, 0, 0];
export const UPRIGHT = spin([0, 1, 0], -Math.PI / 2);        // standing, facing left

// One short push: rises quickly, eases off, then rests until the next.
export function pulse(t, every, lasts) {
  const u = (t % every) / lasts;
  return u >= 1 ? 0 : Math.sin(Math.PI * Math.min(1, u ** 0.7)) ** 2;
}

// Waking: breath first, then a twitching hand, then the head comes round.
export function waking(time, wake) {
  const w = clamp((wake - STORY.wakingAt) / (1 - STORY.wakingAt), 0, 1);
  const breath = Math.sin(time * mix(1.5, 2.6, w)), look = smooth((w - 0.35) / 0.4);
  const left = pulse(time, mix(4.5, 2.1, w), 0.55) * smooth(w / 0.15), right = pulse(time + 1.7, mix(6.5, 2.7, w), 0.6) * smooth((w - 0.25) / 0.2);
  const pose = {
    chest: [HANGING.chest[0] + 9 * breath * smooth(w / 0.1), 0, 0],
    abdomen: [HANGING.abdomen[0] - 5 * breath * smooth(w / 0.1), 0, 0],
    'hand.L': [HANGING.hand[0] + 50 * left, 0, 14 * left], 'forearm.L': [HANGING.forearm[0] + 46 * left, 0, 0],
    'hand.R': [HANGING.hand[0] + 50 * right, 0, 0], 'forearm.R': [HANGING.forearm[0] + 46 * right, 0, 0],
  };
  if (look > 0) {
    pose.neck = [mix(HANGING.neck[0], -4, look), 32 * look, 0];
    pose.head = [mix(HANGING.head[0], -2, look), 46 * look, 0];
  }
  return { strength: 0.25 + 0.75 * w, pose };
}

// Pulling back: it curls up against the strings, arms and legs working.
export function pulling(time, strain) {
  const [every, lasts] = STORY.heave, pace = 1 + strain * 0.8, t = time * pace;
  const pull = pulse(t, every, lasts), side = Math.floor(t / every) % 2 ? 1 : -1;
  const near = side > 0 ? 1 : 0.35, other = side > 0 ? 0.35 : 1, shake = Math.sin(time * 17) * 4 * strain;
  const breath = Math.sin(time * mix(2.8, 5, strain)) * 5;
  return {
    pull, side,
    strength: 1 + 1.5 * pull,
    pose: {
      abdomen: [mix(-10, 26, pull) - breath * 0.5, 8 * side * pull, shake], chest: [mix(-10, 22, pull) + breath, 10 * side * pull, 0],
      neck: [mix(-4, 12, pull), 24, 0], head: [mix(-2, 10, pull) + shake, 34, 0],
      'upperarm.L': [mix(-40, 60, pull * near), 0, 0], 'upperarm.R': [mix(-40, 60, pull * other), 0, 0],
      'forearm.L': [mix(-10, 62, pull * near), 0, 0], 'forearm.R': [mix(-10, 62, pull * other), 0, 0],
      'thigh.L': [mix(-6, 62, pull * other), 0, 0], 'thigh.R': [mix(-6, 62, pull * near), 0, 0],
      'shin.L': [mix(-48, -92, pull * other), 0, 0], 'shin.R': [mix(-48, -92, pull * near), 0, 0],
    },
  };
}

const STAND = {
  abdomen: [0, 0, 0], chest: [0, 0, 0], neck: [2, 0, 0], head: [2, 0, 0],
  'upperarm.L': [-6, 0, -30], 'upperarm.R': [-6, 0, 30], forearm: [-26, 0, 0], hand: [0, 0, 0],
  'thigh.L': [2, 0, -4], 'thigh.R': [2, 0, 4], shin: [-4, 0, 0], foot: [0, 0, 0],
};
const CROUCH = {
  abdomen: [26, 0, 0], chest: [22, 0, 0], neck: [6, 0, 0], head: [4, 0, 0],
  'upperarm.L': [28, 0, -20], 'upperarm.R': [28, 0, 20], forearm: [-8, 0, 0], hand: [0, 0, 0],
  'thigh.L': [98, 0, -4], 'thigh.R': [98, 0, 4], shin: [-116, 0, 0], foot: [12, 0, 0],
};

// Standing up and walking away. These are placed by hand, not by physics, with
// the feet kept where they are on the floor.
export function makeActor(puppet, spot = [-1.7, 0, -0.1]) {
  const parts = puppet.parts, frames = jointFrames(parts);
  const feet = parts.flatMap((p, k) => (kind(p.name) === 'foot' ? [k] : []));
  let from = null, foot0 = null, stride = 0, hips = null, planted = null;

  const blend = (a, b, t) => Object.fromEntries(parts.slice(1).map((p) => {
    const x = both(a, p.name), y = both(b, p.name);
    return [p.name, x.map((v, i) => mix(v, y[i], t))];
  }));
  const turned = (a, b, t) => {
    const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
    return qunit(a.map((v, i) => mix(v, b[i] * s, t)));
  };
  // Lay the body out with the hips at zero. Tells where feet and lowest point are.
  function measure(pose, facing) {
    const { rot, joint } = layOut(parts, frames, pose, [0, 0, 0], facing);
    const end = (k) => add(joint[k], turn(rot[k], sub(parts[k].end, parts[k].joint)));
    let low = Infinity;
    parts.forEach((p, k) => { low = Math.min(low, joint[k][1] - puppet.bodies[k].radius, end(k)[1] - puppet.bodies[k].radius); });
    return { low, feet: feet.map((k) => ({ at: joint[k], low: Math.min(joint[k][1], end(k)[1]) - puppet.bodies[k].radius })) };
  }
  const middle = (m) => [0, 1, 2].map((i) => (m.feet[0].at[i] + m.feet[1].at[i]) / 2);

  return {
    begin() {
      from = puppet.shape();
      foot0 = add(from.at, middle(measure(from.pose, from.facing)));
      stride = 0; hips = planted = null;
    },
    // u goes from 0, however it was hanging, to 1, standing.
    stand(u, look, dt) {
      const down = smooth(u / 0.5), up = smooth((u - 0.42) / 0.58);
      const pose = blend(blend(from.pose, CROUCH, down), STAND, up);
      pose.neck = add(pose.neck, [-4 * look, 30 * look, 0]);
      pose.head = add(pose.head, [-3 * look, 42 * look, 0]);
      const facing = turned(from.facing, UPRIGHT, smooth(u / 0.6)), m = measure(pose, facing), mid = middle(m);
      const x = mix(foot0[0], spot[0], down) - mid[0], z = mix(foot0[2], spot[2], down) - mid[2];
      const y = Math.max(-m.low, mix(from.at[1], -m.low, smooth(u / 0.35)));
      hips = [x, y, z];
      puppet.place({ pose, at: hips, facing }, dt);
    },
    // The foot on the floor stays put, and that carries the body forward.
    walk(t, look, dt) {
      const ease = smooth(t / 0.9);
      stride += dt * 4.3 * ease;
      const leg = (a) => {
        const thigh = 5 + 25 * Math.sin(a), knee = -7 - 50 * Math.max(0, Math.cos(a - 0.25)) ** 1.5;
        return { thigh: [mix(2, thigh, ease), 0], shin: mix(-4, knee, ease), foot: mix(0, clamp(-(thigh + knee) * 0.55, -16, 14), ease) };
      };
      const l = leg(stride), r = leg(stride + Math.PI), arm = 20 * Math.sin(stride) * ease;
      const pose = { ...STAND,
        abdomen: [3 * ease, -4 * Math.sin(stride) * ease, 0], chest: [0, 7 * Math.sin(stride) * ease, 0],
        neck: [2 - 4 * look, 30 * look, 0], head: [2 - 3 * look, 42 * look, 0],
        'thigh.L': [l.thigh[0], 0, -4], 'thigh.R': [r.thigh[0], 0, 4], 'shin.L': [l.shin, 0, 0], 'shin.R': [r.shin, 0, 0],
        'foot.L': [l.foot, 0, 0], 'foot.R': [r.foot, 0, 0],
        'upperarm.L': [-6 - arm, 0, -30], 'upperarm.R': [-6 + arm, 0, 30], 'forearm.L': [-22 - arm * 0.5, 0, 0], 'forearm.R': [-22 + arm * 0.5, 0, 0] };
      const m = measure(pose, UPRIGHT), stance = m.feet[0].low < m.feet[1].low ? 0 : 1;
      if (planted) {
        const was = planted.feet[stance].at, now = m.feet[stance].at;
        hips = [hips[0] - (now[0] - was[0]), 0, hips[2]];
      }
      hips = [hips[0], -m.low, hips[2]];
      planted = m;
      puppet.place({ pose, at: hips, facing: UPRIGHT }, dt);
    },
  };
}
