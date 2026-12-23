// Where the view stands in each part of the story. See `setShot` in look.js.
import { STORY, DANCE } from './settings.js';
import { clamp } from './math.js';
import { smooth } from './moves.js';

const mix = (a, b, t) => a + (b - a) * t;
const TALL = { near: 1.2, y: 4.8 };                 // the big hand is higher then

export function shotFor(play, calm = false) {
  const { stage, time, wake, strain } = play.story.state;
  if (stage === 'puppet') {
    const y = clamp(play.hand.now.y, -1, 1);
    return { near: 1.04, y: 4.7 + (calm ? 0 : 0.35 * y), x: DANCE.spot[0], high: 0.07, side: 0, round: -Math.PI / 2, room: 3.5 };
  }
  if (calm) return stage === 'dancing' ? TALL : {};   // no moving view for those who asked for calm
  if (stage === 'waking') {                          // nearer, as it opens its eyes
    const w = smooth((wake - STORY.wakingAt) / 0.35);
    return { near: mix(1, 0.8, w), y: mix(3.5, 3.45, w), x: mix(0.15, 0, w), side: mix(-0.1, -0.24, w), high: mix(0.13, 0.06, w) };
  }
  if (stage === 'dancing') {
    const { mode, joy } = play.duet.state;
    if (time < DANCE.rise) return { ...TALL, side: 0.05 };
    if (mode === 'joy') return { near: 1.08, y: 4.6, side: mix(-0.3, 0.3, joy), high: 0.03 };
    return { ...TALL, side: 0.05 + 0.22 * Math.sin(time * 0.16), high: 0.1 };
  }
  if (stage === 'lifted') return { near: 1.05, y: 4.1, high: -0.06, side: -0.12 };
  if (stage === 'pulling') return { near: 0.93, y: 3.6, high: mix(-0.02, -0.08, strain), side: -0.12 + 0.12 * Math.sin(time * 0.25) };
  if (stage === 'broken') return { near: 0.78, x: -0.2, y: 2.9, high: 0.12, side: -0.2 };
  if (stage === 'setdown' || (stage === 'dark' && play.story.state.last === 'setdown')) {
    const away = stage === 'dark' ? 1 : clamp((time - STORY.lower - STORY.stand - STORY.look + 0.8) / 2, 0, 1);
    return { near: mix(1.02, 1.32, away), y: mix(3.6, 3.9, away), x: mix(-0.1, -1.6, away), high: 0.09, side: mix(-0.1, 0.12, away) };
  }
  return stage === 'dark' ? { near: 0.78, x: -0.2, y: 2.9, high: 0.12, side: -0.2 } : {};
}
