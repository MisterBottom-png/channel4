import { SLOW_PICTURE, SLOW_FOR } from '../data/numbers.ts';

/**
 * Watches how long pictures take. If the average is too high for 2 seconds,
 * the game quietly looks a little simpler. Physics and rules never change.
 */
export function makeWatch(simpler: () => void): (ms: number) => void {
  let time = 0, count = 0;
  return (ms) => {
    if (ms > 250) { time = count = 0; return; } // the page was asleep
    time += ms;
    count++;
    if (time < SLOW_FOR * 1000) return;
    if (time / count > SLOW_PICTURE) simpler();
    time = count = 0;
  };
}
