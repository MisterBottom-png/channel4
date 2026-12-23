// The story: what stage it is, how awake the figure is, when strings snap and
// which ending comes. It only counts. It moves and draws nothing.
//
//   hanging -> waking -> dancing -> lifted -> pulling -> setdown or broken
//   -> dark -> hanging
import { STORY } from './settings.js';
import { clamp } from './math.js';

const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

export function makeStory(settings = STORY) {
  // What trust changes: see `tune`.
  let own = settings;
  const s = { stage: 'hanging', time: 0, wake: 0, strain: 0, force: 0, calm: 0, feet: 0, snapped: 0, warm: 0, runs: 0, last: null };
  function go(stage) { s.stage = stage; s.time = 0; }

  // `seen` is what happened this step: { speed, curls, tension, cut, feetDown }.
  // Answers which strings snap now.
  function update(seen, dt) {
    s.time += dt;
    s.wake = s.stage === 'hanging' || s.stage === 'waking'
      ? Math.min(1, s.wake + clamp(seen.speed / settings.activeSpeed, 0, 1) * (seen.speed > settings.stillSpeed ? 1 : 0) * dt / own.wakeTime)
      : s.wake;
    if (s.stage === 'hanging' && s.wake >= settings.wakingAt) go('waking');
    if (s.stage === 'waking' && s.wake >= 1) { go('dancing'); s.warm = 0; }
    if (s.stage === 'dancing') {
      s.warm = Math.max(s.warm, seen.warm ?? 0);
      if (seen.danced || s.time >= settings.dance) go('lifted');
    }
    if (s.stage === 'lifted' && s.time >= settings.lifted) { go('pulling'); s.calm = s.feet = s.strain = 0; }
    // Puppet mode has no story: only how lively it is.
    if (s.stage === 'puppet') s.warm = clamp(s.warm + (clamp(seen.speed / 1.1, 0, 1) - s.warm) * dt / 2.5, 0, 1);
    if (s.stage === 'pulling') return pulling(seen, dt);
    if (s.stage === 'setdown' && s.time >= settings.lower + settings.stand + settings.look + settings.walk) go('dark');
    if (s.stage === 'broken' && s.time >= settings.fall) go('dark');
    if (s.stage === 'dark' && s.time >= settings.dark) restart();
    return [];
  }

  function restart() {
    go('hanging');
    Object.assign(s, { wake: 0, strain: 0, force: 0, calm: 0, feet: 0, snapped: 0, warm: 0, runs: s.runs + 1 });
  }

  function pulling(seen, dt) {
    const fast = clamp((seen.speed - settings.fastFrom) / (settings.fastFull - settings.fastFrom), 0, 1);
    s.force = Math.min(1, fast + settings.holdForce * mean(seen.curls));
    const still = seen.speed < settings.stillSpeed && s.force < 0.1;
    // A shaky camera reading should not wipe out seconds of calm.
    s.calm = still ? s.calm + dt : Math.max(0, s.calm - 4 * dt);
    s.feet = seen.feetDown ? s.feet + dt : 0;
    if (s.calm >= own.calmTime || s.feet >= settings.feetTime) {      // being set down wins
      go('setdown');
      s.last = 'setdown';
      s.strain = s.force = 0;
      return [];
    }
    if (s.force < 0.1) s.strain = Math.max(0, s.strain - dt / settings.strainRest);
    else s.strain += s.force * dt / settings.strainTime * (1 + s.snapped * settings.snapFaster);
    if (s.strain < 1) return [];
    s.strain = 0.5;
    let tight = -1;
    seen.tension.forEach((t, k) => { if (!seen.cut[k] && (tight < 0 || t > seen.tension[tight])) tight = k; });
    s.snapped++;
    if (s.snapped < own.lastSnap) return [tight];
    go('broken');
    s.last = 'broken';
    s.strain = s.force = 0;
    return seen.cut.flatMap((c, k) => (c ? [] : [k]));
  }

  // How bright the whole scene is, 0 to 1.
  const light = () => (s.stage === 'dark' ? clamp(1 - s.time / settings.fadeOut, 0, 1)
    : (s.stage === 'hanging' && s.runs) || s.stage === 'puppet' ? clamp(s.time / settings.fadeIn, 0, 1) : 1);
  // The orange glow follows the wake value, and dies when it breaks.
  // While it dances the glow grows with what they do together.
  const glow = () => (s.stage === 'puppet' ? 0.62 + 0.38 * s.warm : s.stage === 'hanging' || s.stage === 'waking' ? s.wake * 0.6 : s.stage === 'dancing' ? 0.6 + 0.3 * s.warm
    : s.stage === 'lifted' ? 0.6 + 0.3 * s.warm + (0.4 - 0.3 * s.warm) * clamp(s.time / settings.lifted, 0, 1) : s.stage === 'broken' ? s.wake * clamp(1 - s.time / 2.5, 0, 1) : s.stage === 'dark' && s.last === 'broken' ? 0 : s.wake);

  return { state: s, update, restart, light, glow, tune(changes) { own = { ...settings, ...changes }; },
    // For tests: start at a chosen stage.
    jump(stage) {
      s.wake = { hanging: 0, waking: settings.wakingAt }[stage] ?? 1;
      s.calm = s.feet = s.strain = 0;
      go(stage);
      if (stage === 'setdown' || stage === 'broken') s.last = stage;
    } };
}
