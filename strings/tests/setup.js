import { readFileSync } from 'node:fs';
import { makeHand, restPose } from '../src/handmath.js';
import { makePuppet } from '../src/puppet.js';
import { tieStrings, START } from '../src/strings.js';
import { length, sub } from '../src/math.js';

export const rig = JSON.parse(readFileSync(new URL('../models/rig.json', import.meta.url)));
export const STEP = 1 / 60;

// The whole piece without drawing. `run(seconds, t => pose)` plays it.
export function world() {
  const hand = makeHand(rig.hand), strings = tieStrings(rig, hand);
  hand.setTies(strings.map((s) => s.hand));
  const puppet = makePuppet(rig.figure, strings, START);
  const w = { hand, puppet, strings, state: hand.update(restPose(), STEP) };
  w.run = (seconds, poseAt = () => ({}), each = () => {}) => {
    for (let i = 0; i < Math.round(seconds / STEP); i++) {
      w.state = hand.update({ ...restPose(), ...poseAt(i * STEP) }, STEP);
      puppet.step(w.state.anchors, w.state.pulls, hand.post);
      each(w);
    }
    return w;
  };
  w.stretch = () => Math.max(...puppet.lines.map((l, k) => l.cut ? 0
    : length(sub(w.state.anchors[k], puppet.tie(k))) / Math.max(l.length - w.state.pulls[k], 0.3) - 1));
  w.settle = () => { w.run(4); puppet.tighten(w.state.anchors); return w; };
  return w;
}
export const wild = (t) => ({
  x: Math.sin(t * 9), y: Math.sin(t * 7.3), tilt: Math.sin(t * 11), turn: Math.sin(t * 5),
  curls: [0, 1, 2, 3, 4].map((f) => (Math.sin(t * 8 + f) > 0 ? 1 : 0)) });
