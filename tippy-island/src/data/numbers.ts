// Start numbers. The first block comes straight from the plan.
// The second block fills gaps the plan leaves open. Tune them by playing.

export const STEP = 1 / 60; // seconds
export const SMALL_STEPS = 4; // each step is cut into this many
export const GRAVITY = 20; // units/s²
export const TOP_THROW = 24; // units/s
export const BOUNCE = 0.2;
export const GRIP = 0.2; // slides at about 11 degrees
export const TILT_LIMIT = 20; // degrees
export const TILT_FULL_PUSH = 1000; // weight x distance that tips it all the way
export const TILT_SPRING = 6;
export const TILT_DAMPING = 2.5;
export const SKY_HEIGHT = 15; // fall height from the sky
export const ISLAND_RADIUS = 12; // 24 units across
export const MAX_THINGS = 30;
export const THROW_TIME = 0.08; // seconds of finger movement that make a throw
export const LIMP_TIME = 1; // seconds without the standing force after a hard hit

export const ISLAND_DEPTH = 9; // the rock below is a cone this deep
export const GONE_BELOW = -28; // under this height a thing is gone
export const ROLL_GRIP = 0.4; // radians/s² that calms a rolling thing (about 1 degree of slope)
export const HARD_HIT = 14; // change of speed that knocks a thing off its feet
export const STAND_SPRING = 150;
export const STAND_DAMPING = 17;
export const HOLD_SPRING = 22; // how fast a weight-1 thing follows the finger
export const HOLD_LAG = 0.35; // how much slower heavy things follow
export const HOLD_TOP_PULL = 300; // units/s²
export const THROW_LIFT = 0.28; // a throw also goes up by this part of its speed
export const TOP_SPEED = 40; // nothing ever moves faster, so nothing can explode
export const TOP_SPIN = 25; // radians/s
