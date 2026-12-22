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
// 1 is the plan's straight line. Higher is harder to tip with small and middle
// loads, while a giant cow at the edge still tips it all the way.
export const TILT_CURVE = 1.25;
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

// Step 2, from the plan.
export const RULE_STEPS = 6; // rules run every 6th step, 10 times a second
export const FIRE_TOP = 12; // seconds a fire burns
export const FIRE_REACH = 1;
export const FIRE_CHANCE = 0.5; // each second
export const SPLASH_REACH = 2.5;
export const SOOT_TIME = 30;
export const FLAT_TIME = 4;
export const SQUASH_TIMES = 3; // this many times heavier squashes
export const CAMPFIRE_TIME = 10;
export const BALL_TIME = 15;
export const COME_BACK = [5, 15] as const;
export const GROW_BACK = 40;
export const FEW_THINGS = 6;
export const FEW_EVERY = 5;
export const HOUSE_AFTER = 60;
export const FLY_LOW = 3;
export const FLY_HIGH = 6;

// Step 6, from the plan.
export const ICE_GRIP = 0.03; // slides at about 2 degrees
export const PHOTO_AFTER = 0.2; // seconds after it happened, when the mess looks best
export const PHOTO_SIZE = 512;
export const STICKER_SHOWS = 2; // seconds in the corner
// The plan leaves these open.
export const MOON_PULL = 0.22; // part of the normal gravity when the moon is on
export const SOFT_BOUNCE = 0.85; // things that land on something soft
export const BANG_REACH = 5;
export const BANG_HIT = 45; // weight x speed of a hit that sets a barrel off
export const BANG_BURNS = 2; // seconds a barrel burns before it goes off
export const BANG_FUSE = 0.3; // seconds until the barrel next to it goes too
export const SHOUT_REACH = 4;
export const SLIPPED_BELOW = -2; // under this height it is lost, unless it can fly
export const WAVE_TIME = 0.8; // seconds the oldest thing waves before it jumps off

// Step 5, from the plan.
export const MOST_SOUNDS = 12; // at the same time, with the wind
export const WINGS_SHAKE = 6; // times a second
// The plan leaves these open.
export const SLOW_PITCH = 0.5; // how deep and slow every sound gets in slow motion
export const SOFTEST_HIT = 3.5; // loss of speed you can just hear
export const FALL_CRY_BELOW = -1; // a falling thing cries out under this height

// Step 4, from the plan.
export const SLOW_PICTURE = 20; // ms for one picture. Slower than this for a while...
export const SLOW_FOR = 2; // ...this many seconds, and the picture gets simpler

// Step 3, from the plan.
export const LUMP_LIMIT = 6; // parts in one lump
export const MELT_TIME = 6; // seconds of fire that melt glue

// Step 3, gaps the plan leaves open.
export const LUMP_BREAK = 70; // weight x speed of a hit that breaks glue. The lighter side counts most
export const LUMP_SPIN = 2.2; // radians/s that glued animals try to go round each other
export const PULL_SPEED = 1.8; // times walking speed, the most they reach that way
export const WEAK_HOP_EVERY = 1.3; // wings too weak for their lump make it hop
export const WEAK_HOP = 4.5; // units/s

// Step 2, gaps the plan leaves open.
export const FLAT_GRIP = 0.03; // a flat animal slides like paper
export const PUDDLE_TIME = 15;
export const PUDDLE_SIZE = 1.6;
export const COME_BACK_CHANCE = 0.6;
export const PANIC_SPEED = 3; // times the walking speed
export const CHASE_SPEED = 2.3;
export const SCARED_FROM = 4.5; // a hunter this close is scary
export const HUNT_FROM = 9; // a hunter sees its food from here
export const FULL_TIME = 15; // seconds a hunter leaves others alone after a meal
export const BITE_TIME = 0.8; // seconds between two bites
export const HOP_EVERY = 0.9;
export const CHUTE_SPEED = 3.5;
export const SLOW_MOTION = 0.25;
