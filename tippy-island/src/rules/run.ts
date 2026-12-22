import { RULE_STEPS, STEP } from '../data/numbers.ts';
import type { World } from '../world/world.ts';
import { bang } from './bang.ts';
import { burn } from './burn.ts';
import { eat } from './eat.ts';
import { breakGlue, meltGlue, weakHops } from './lumps.ts';
import { loud } from './loud.ts';
import { panic } from './panic.ts';
import { groundPowers, timers } from './powers.ts';
import { refill } from './refill.ts';
import { smash } from './smash.ts';
import { squash } from './squash.ts';
import { walk } from './walk.ts';
import { wet } from './wet.ts';

export const TICK = RULE_STEPS * STEP; // seconds between two runs of the rules

/** Six rules run the whole island. They look at what a thing is like, never at its name. */
export function runRules(world: World): void {
  timers(world, TICK);
  eat(world); // before smash: a hungry giant eats the house, it does not break it
  smash(world);
  squash(world, TICK);
  breakGlue(world);
  bang(world, TICK);
  world.hits.length = 0;
  groundPowers(world);
  wet(world);
  burn(world, TICK);
  meltGlue(world, TICK);
  walk(world, TICK);
  weakHops(world, TICK);
  panic(world, TICK);
  loud(world, TICK);
  refill(world, TICK);
}
