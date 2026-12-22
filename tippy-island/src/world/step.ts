import { RULE_STEPS } from '../data/numbers.ts';
import { stepPhysics } from '../physics/step.ts';
import { runRules } from '../rules/run.ts';
import type { World } from './world.ts';

/** One step of the game: physics every time, rules 10 times a second. */
export function step(world: World): void {
  stepPhysics(world);
  if (++world.steps % RULE_STEPS === 0) runRules(world);
}
