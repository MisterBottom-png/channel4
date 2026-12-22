import { rig } from './setup.js';
import { restPose } from '../src/handmath.js';
import { makePlay, STEP } from '../src/play.js';

// The whole piece, with simulated time.
export function piece(stage) {
  const p = makePlay(rig), stages = [];
  if (stage) p.story.jump(stage);
  p.go = (seconds, poseAt = () => ({}), until = () => false) => {
    for (let i = 0; i < Math.round(seconds / STEP); i++) {
      p.advance({ ...restPose(), ...poseAt(i * STEP) });
      if (stages.at(-1) !== p.story.state.stage) stages.push(p.story.state.stage);
      if (until(p)) break;
    }
    return p;
  };
  p.stages = stages;
  return p;
}
export const sway = (t) => ({ x: Math.sin(t * 0.8) * 0.7, y: Math.sin(t * 0.5) * 0.3 });
export const force = (t) => ({ x: Math.sin(t * 5) > 0 ? 1 : -1, y: Math.sin(t * 3.7) > 0 ? 0.8 : -0.1, curls: [1, 1, 1, 1, 1].map((c, f) => (Math.sin(t * 4 + f) > 0 ? 1 : 0)) });
