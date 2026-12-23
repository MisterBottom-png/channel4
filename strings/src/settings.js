// Every number that needs tuning lives here. Lengths are scene units
// (the figure is 5.3 tall), times are seconds, angles are degrees.

export const HAND = {
  postX: 3.3,            // where the stand is
  postHeight: 5.47,
  wristFromPost: 1.15,   // how far the wrist sits in front of the post
  rise: 0.7,             // highest and lowest travel of the hand
  drop: 1.9,
  yaw: 14,               // left and right: turn around the post a little...
  lean: 9,               // ...and lean of the whole post
  turn: 65,              // turning the hand around the post, each way
  roll: 26,
  wristBend: 23,         // resting shape, as in the reference pictures
  fingerRest: [[-4, 4, 6], [10, 14, 8], [13, 14, 9], [17, 16, 10], [22, 18, 10]],
  fingerCurl: [[14, 26, 30], [38, 52, 34], [38, 52, 34], [38, 52, 34], [38, 50, 34]],
  fingerLift: 30,        // how far a straight finger goes up, in degrees
  pull: 1.35,            // how much string a full curl takes in
  follow: 9,             // how quickly the hand answers (higher is quicker)
  fingerPull: 4.5,       // the same for fingers: closing...
  fingerRelease: 3,      // ...and opening again
  maxSpeed: 3.2,         // pose units per second
  // A real hand already moves smoothly, so the big hand can keep right up with it.
  quick: { follow: 26, fingerPull: 24, fingerRelease: 18, lift: 20, maxSpeed: 12, wind: 6 },
};

export const PUPPET = {
  gravity: 13,
  rate: 60,              // steps per second
  substeps: 14,
  airDrag: 1.4,
  spinDrag: 0.9,
  jointDrag: 8,          // stiffness of a limp body: higher swings less
  muscleDrag: 26,        // extra when it uses its muscles: calm, not springy
  limitSoftness: 2e-4,
  floorGrip: 0.7,
  postRadius: 0.34,
  maxSpeed: 18,
};

// Joint limits: [bend back, bend forward, twist, sideways].
// Puppet mode: a puppet of wood. Next to that hand it is small, so everything
// falls and swings quicker than a person would. It has no will of its own.
export const WOODEN = {
  ...PUPPET,
  gravity: 48,
  substeps: 16,
  airDrag: 0.5,
  spinDrag: 0.8,
  jointDrag: 3.2,        // loose joints
  drags: { abdomen: 25, neck: 25 },      // but waist and neck rub, wood on wood
  floorGrip: 0.8,
  maxSpeed: 40,
  soles: true,
  shove: 3,              // parts that touch are pushed apart this quickly at most
  weights: { foot: 4, hand: 2.2, pelvis: 1.8 },      // lead in the feet, as in a real one
  // Back, forward, twist, sideways, in degrees. Belly and chest are one block
  // with one joint at the waist, neck and head are another. Elbows and knees are
  // hinges: they bend one way.
  limits: {
    abdomen: [-6, 20, 10, 8], chest: [0, 0, 0, 0], neck: [-18, 32, 35, 12], head: [0, 0, 0, 0],
    upperarm: { to: [0.55, -0.5, 0.6], round: 122, twist: 55 }, forearm: [-30, 110, 5, 2], hand: [-40, 50, 12, 25],
    thigh: [-28, 115, 14, 18], shin: [-125, 0, 3, 2], foot: [-34, 18, 4, 5],
  },
  apart: [['forearm', 'pelvis', 0.55], ['forearm', 'abdomen', 0.52], ['forearm', 'chest', 0.55], ['hand', 'pelvis', 0.55], ['hand', 'abdomen', 0.5], ['hand', 'chest', 0.5],
    ['hand', 'thigh', 0.42], ['forearm', 'thigh', 0.42], ['forearm', 'head', 0.42], ['hand', 'head', 0.42], ['upperarm', 'head', 0.4],
    ['thigh.L', 'thigh.R', 0.5], ['shin.L', 'shin.R', 0.38], ['foot.L', 'foot.R', 0.32], ['foot.L', 'shin.R', 0.34], ['shin.L', 'foot.R', 0.34], ['hand.L', 'hand.R', 0.35]],
};

export const LIMITS = {
  abdomen: [-22, 30, 14, 14],
  chest: [-22, 26, 14, 12],
  neck: [-32, 25, 35, 18],
  head: [-38, 22, 50, 18],
  upperarm: [-75, 120, 45, 60],
  forearm: [-48, 95, 30, 4],
  hand: [-45, 50, 12, 18],
  thigh: [-24, 105, 25, 32],
  shin: [-135, 3, 5, 4],
  foot: [-38, 22, 8, 12],
};

// The resting shape in the air: [bend, twist, sideways] per joint.
export const HANGING = {
  abdomen: [-14, 0, 0], chest: [-16, 0, 0], neck: [-24, 0, 0], head: [-30, 0, 0],
  upperarm: [-52, 0, 0], forearm: [-20, 0, 0], hand: [-8, 0, 0],
  thigh: [-10, 0, 0], shin: [-50, 0, 0], foot: [-26, 0, 0],
};
export const HANGING_AT = [-0.35, 3.3, 0.05];   // where the pelvis is

export const STRINGS = {
  head: 3, chest: 5, abdomen: 4, pelvis: 4, upperarm: 2, forearm: 1, hand: 1,
  thigh: 4, shin: 3, foot: 1,                     // 40 with both sides counted
};

// Which fingers hold which part: 0 thumb, 1 index, 2 middle, 3 ring, 4 little.
// Parts not named here hang from whatever is right above them.
export const HOLDERS = {
  'upperarm.L': [0], 'forearm.L': [0], 'hand.L': [0],
  'thigh.L': [1], 'shin.L': [2], 'foot.L': [2],
  'thigh.R': [3], 'shin.R': [4], 'foot.R': [4],
};

export const STORY = {
  activeSpeed: 0.25,     // hand speed that counts as full play
  stillSpeed: 0.06,      // below this the hand is calm
  wakeTime: 20,          // seconds of full play until fully awake
  wakingAt: 0.3,
  dance: 80,             // seconds on its feet, at the very most
  lifted: 3.6,           // seconds for the strings to take it up again
  calmTime: 8,           // calm for this long while it pulls: it is set down
  feetTime: 1.5,         // or feet on the floor for this long
  fastFrom: 1.0,         // hand speed where force begins...
  fastFull: 2.5,         // ...and where it is full
  holdForce: 0.6,        // force of holding all fingers closed
  strainTime: 2.2,       // seconds of full force that fill the strain
  strainRest: 4,         // seconds of calm that empty it
  snapFaster: 0.1,       // each snapped string makes the next come sooner
  lastSnap: 28,          // when this many are gone, the rest go together
  lower: 2.4, stand: 3.6, look: 2.8, walk: 6,      // parts of being set down
  fall: 4, dark: 3, fadeOut: 1.6, fadeIn: 1.8,
};

// On its feet, worked like a string puppet. See dance.js.
export const DANCE = {
  hand: 2.5,             // how much higher the big hand is while it stands
  rise: 2.8,             // seconds to get it on its feet
  spot: [-0.35, 0],      // where it stands, and how far it goes to each side
  reach: 1.5,
  faces: 38,             // degrees it is turned to the viewer
  turn: 130,             // how far it turns round with the big hand
  lift: 1.5, sink: 1.7,  // how far up and down it goes with the big hand
  far: 0.42,             // how far a foot falls behind before it steps
  step: 0.34,            // seconds for one step
  beat: 1.9,             // seconds for one slow sway
};
// Puppet mode: seen from the front, each finger over the limb it moves.
export const FRONT = {
  // Nine strings, as on a real one. Which finger works it, part, where on it,
  // how loose it is at rest, how much string the finger takes in (or lets out).
  // `raises`: the same for a finger that goes up.
  // `palm`: it is tied to the palm: this far to the front and to the side.
  ties: [
    { finger: 0, part: 'hand.L', at: [1.55, 3.235, 0.85], loose: 0.3, takes: 2.6, raises: 1.2 },
    { finger: 1, part: 'thigh.L', at: [0.47, 1.62, 0.277], loose: 0.02, takes: 1.5, raises: 1.1 },
    { finger: 2, part: 'head', at: [0.226, 5.02, 0.13], loose: 0, takes: -1.7, raises: 0.35, palm: [0.35, 0.3] },
    { finger: 2, part: 'head', at: [-0.226, 5.02, 0.13], loose: 0, takes: -1.7, raises: 0.35, palm: [0.35, -0.3] },
    { finger: 2, part: 'chest', at: [0.5, 4.432, 0.02], loose: 0, takes: -1.6, raises: 0.35, palm: [0, 0.75] },
    { finger: 2, part: 'chest', at: [-0.5, 4.432, 0.02], loose: 0, takes: -1.6, raises: 0.35, palm: [0, -0.75] },
    { finger: -1, part: 'pelvis', at: [0, 3, -0.219], loose: 0.03, takes: 0, palm: [-0.5, 0] },
    { finger: 3, part: 'thigh.R', at: [-0.47, 1.62, 0.277], loose: 0.02, takes: 1.3, raises: 1 },
    { finger: 4, part: 'hand.R', at: [-1.55, 3.235, 0.85], loose: 0.3, takes: 1.95, raises: 1.3 },
  ],
  wind: 12,              // how quickly the strings follow the fingers
  knock: [0.5, 5],       // a foot that lands this fast is just heard, or loud
  off: -0.02,            // how far his soles hang over the floor at rest
  height: 7.45,          // how high the big hand is
  over: -1.7,            // this point along the hand is over the figure
  pitch: 30,             // how far its fingers point down
  reach: 1.7,            // how far it goes to each side
  rise: 1.25, sink: 1.75,       // and up and down
  yaw: 85, roll: 34,     // turning and leaning, in degrees
  sure: [0.35, 1.5],     // seconds to be sure which hand it is: at first, and later
};
// First you play with it, then it plays a few notes and waits for them back.
export const DUET = {
  free: [10, 20],        // seconds of free play: at least, and at most
  enough: 4,             // this many different moves found: it goes on sooner
  // One tune of each length. 0 thumb, 1 index, 2 middle, 3 ring, 4 little.
  phrases: [[[1], [0], [2]], [[1, 0], [0, 2], [4, 1]], [[1, 2, 0], [0, 1, 4], [4, 2, 1]]],
  breath: 0.7,           // seconds before its first note
  note: 0.85, held: 0.5, // seconds from note to note, and how long it pulls
  waits: 7,              // seconds it waits for an answer
  tries: 2,              // how often it plays one tune
  joy: 2.4,              // seconds it is happy about an answer
};
// A pulled finger plays its strings.
export const PLUCK = { on: 0.42, off: 0.24, soft: 0.6, hard: 4.5 };      // curl, and curl per second

// How it pulls back. Each act is a row of moments: [name, seconds].
export const WILL = {
  arm: [['aim', 0.9], ['reach', 1.4], ['grip', 0.4], ['pull', 1.4], ['hold', 1.3], ['open', 1.1], ['rest', 1.6]],
  both: [['aim', 0.9], ['reach', 1.5], ['grip', 0.4], ['pull', 1.8], ['hold', 1.6], ['open', 1.3], ['rest', 1.8]],
  leg: [['aim', 0.8], ['draw', 1.4], ['push', 1.1], ['hold', 1.2], ['open', 1.1], ['rest', 1.6]],
  yield: [['offer', 30]],
  yieldAt: 2.2,          // seconds of stillness until it stops fighting
  beg: [['beg', 2.8]],
  begAt: [8, 18],        // strings gone when it stops to beg
  order: ['armL', 'legR', 'armR', 'both', 'legL'],
  hurry: 0.3,            // how much shorter every moment gets at full strain
  give: 0.75,            // how much of a pull on a string moves the big hand
  most: 0.8,             // the furthest it can drag the hand down
  finger: 0.42,          // how far a leg bends the finger that holds it
};

// From one time to the next.
export const BOND = {
  hurt: 0.5,             // trust lost by breaking it
  heal: 0.6,             // trust won by letting it go
  wake: 0.4,             // how much sooner it wakes with full trust, or later with none
  sooner: 3,             // seconds less of stillness it needs with full trust
  // Strings still torn at the start, worst case. Its near arm goes first.
  torn: ['hand.L', 'forearm.L', 'chest', 'shin.R', 'pelvis', 'foot.R', 'thigh.L', 'abdomen', 'chest', 'thigh.R', 'upperarm.R', 'head'],
};
export const MIND = {
  nerve: 0.3,            // how easily it is frightened when it does not know you
  fast: [0.95, 2.1],     // hand speed where fear begins, and where it is full
  calmsIn: 1.8,          // seconds until fear lets go
};

// The drawn hand and the ring that show what to do.
export const GUIDE = {
  lost: 1.5,             // seconds without a hand until it asks for one
  wait: 1.2,             // seconds of nobody touching until it shows a move
  lasts: 3.6,            // one showing, seconds
  rounds: 3,             // how often one thing is shown before it gives up
};
export const GALLERY = {
  low: 0.42,             // light while it waits for a visitor
  comes: 0.6,            // seconds a hand must be seen before it begins
  leaves: 10,            // seconds without a hand until the visitor has left
  ended: 1,              // the same, once an ending has gone dark
  again: 10,             // seconds until it tries a lost camera again
};

export const SOUND = {
  loud: 1.4,
  low: [0.065, 0.10],     // the low tone, asleep and awake
  hum: 0.014,
  breath: 0.17,
  creak: 0.16,
  note: 0.34,            // a plucked string
  notes: [220, 261.6, 293.7, 329.6, 392],      // thumb to little finger
  bass: [110, 130.8, 87.3, 98],
  chords: [[220, 261.6, 329.6], [196, 261.6, 329.6], [220, 261.6, 349.2], [196, 246.9, 293.7]],   // over each bass note
  pad: 0.035,
  creakEvery: 0.55,      // how much the pull must change for one creak
  swinging: 7,           // in puppet mode the pull changes all the time: creak less
  creakRest: 0.8,        // shortest time between creaks, seconds
  echo: 0.34,
  tight: 2.5,            // the pull at which a string counts as half tight
};

// Reading a real hand.
export const CAMERA = {
  middle: [[0.38, 0.62], [0.4, 0.64]],   // where the hand first shows is its middle, within this part of the picture
  reach: [0.22, 0.2],    // how far from there is the full way
  turn: [45, 80],        // degrees of turning for the full way: in the story, and in puppet mode
  tilt: 34,              // the same for leaning
  off: 25,               // a hand this far from flat still counts as straight
  // Fingers, from 0 (straight) to 1 (closed). Where a pull begins, counted from
  // how this visitor holds a loose finger, and where it is full.
  finger: [0.16, 0.76],
  thumb: [0.16, 0.72],
  rest: 0.3,             // more bent than this is never a loose finger
  opens: 0.2, closes: 14,          // seconds to learn a straighter finger, and to forget it
  // How far each finger is taken along by the others: thumb, index, middle, ring, little.
  along: [[0, 0, 0, 0, 0], [0, 0, 0.2, 0.1, 0], [0, 0.25, 0, 0.65, 0.25], [0, 0.12, 0.65, 0, 0.72], [0, 0, 0.25, 0.72, 0]],
  fist: [0.3, 0.6],      // all four bent this far: a fist
  // A finger that goes up at its knuckle, in degrees from how this visitor holds
  // it: where it begins, and where it is full.
  up: [5, 18],
  down: [20, 50],        // the same for one that goes down, which counts as closing
  turning: [60, 140],    // a hand that turns this fast, in degrees a second, lifts no finger
  steady: 0.06,          // seconds of smoothing for it
  loose: [5, 12, 100],   // seconds to learn how high a loose finger is held, one that is up, and one while others are closed
  busy: 0.8,             // while others are closed, going up counts this much less
  taken: 0.6,            // how far a finger that goes up takes its neighbours along
  leap: 40,              // turned more than this from one picture to the next: wait for one more
  flat: 0.35,            // hand this short in the picture points at the camera: lean and turn wait
  learn: 12,             // pictures used to learn how the hand is held
  // Smoothing: how quick when slow, how much quicker when fast, and the
  // trembling that is ignored. Turning trembles most.
  calm: { place: [3, 5, 0.012], turning: [1.6, 2, 0.1], fingers: [2, 2, 0.06] },
  hold: 0.5,             // seconds to wait when the hand is lost
  forget: 1.5,           // and until its middle and its straight fingers are learned anew
  touch: 2,              // seconds after a touch until the camera leads again
};
