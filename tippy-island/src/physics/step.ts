import {
  CHUTE_SPEED, FLY_HIGH, FLY_LOW, GONE_BELOW, HARD_HIT, ISLAND_RADIUS, LIMP_TIME, ROLL_GRIP,
  SLIPPED_BELOW, SMALL_STEPS, STAND_DAMPING, STAND_SPRING, STEP, TOP_SPEED, TOP_SPIN,
} from '../data/numbers.ts';
import { thing } from '../data/things.ts';
import { say } from '../world/events.ts';
import { frozen, hopOff, removeThing, type Body, type Hit, type World } from '../world/world.ts';
import { eachTouch, findGround, findPairs, newSpeeds, pushApart, turn, type Touch } from './bump.ts';
import { canFly, follow, liftOf, minds, mover, pushAt, stick, twist, type Lump, type Mover } from './glue.ts';
import { pullToHand } from './grab.ts';
import { gravityNow, pullOf, stepTilt } from './tilt.ts';

const hitPower = new Map<Mover, number>(); // how hard each was hit in this small step
const FASTEST_HIT_KEPT = 1.5; // slower bumps are of no interest to the rules

/** Moves the whole world on by 1/60 s. */
export function stepPhysics(world: World): void {
  const { bodies } = world;
  for (const b of bodies) {
    const o = b.old;
    o.x = b.x; o.y = b.y; o.z = b.z;
    o.qx = b.qx; o.qy = b.qy; o.qz = b.qz; o.qw = b.qw;
  }
  stepTilt(world);
  const pull = gravityNow(world);
  const dt = STEP / SMALL_STEPS;

  for (let i = 0; i < SMALL_STEPS; i++) {
    for (const b of bodies) if (!b.rooted && !b.lump && b.wave <= 0) move(b, dt);
    for (const l of world.lumps) { move(l, dt); follow(l); }
    findPairs(world);
    const pairs = pushApart(0);
    for (const l of world.lumps) follow(l);
    findGround(world);
    pushApart(pairs);
    for (const b of bodies) if (!b.rooted && !b.lump && b.wave <= 0) forces(world, b, pull, dt);
    for (const l of world.lumps) { follow(l); lumpForces(world, l, pull, dt); }
    newSpeeds();
    for (const l of world.lumps) follow(l);
    noteHits(world);
    stick(world);
  }
  noteGround(world);

  world.time += STEP;
  for (let i = bodies.length - 1; i >= 0; i--) {
    const b = bodies[i]!;
    b.limp = Math.max(0, b.limp - STEP);
    if (b.wave > 0 && (b.wave -= STEP) <= 0) hopOff(world, b);
    if (b.y > -1) b.slipped = false;
    else if (b.y < SLIPPED_BELOW && !b.slipped && !b.leaving && b.id !== world.hand?.id) {
      b.slipped = true;
      const push = b.knocked && world.time - b.knocked.at < 6 ? b.knocked : null;
      say(world, 'slipped', b, { by: push?.by, how: push?.how });
    }
    if (b.y > GONE_BELOW || b.id === world.hand?.id) continue;
    if (!b.leaving) say(world, 'fellOff', b);
    removeThing(world, b);
  }
}

function forces(world: World, b: Body, [gx, gy, gz]: readonly number[], dt: number): void {
  const legs = thing(b.kind).legs;
  const alive = (legs || b.powers.has('hungry')) && !frozen(b); // whatever has a mouth stands up and looks ahead
  const upright = alive || legs || b.flat > 0 || (thing(b.kind).roots && !b.fallen);
  if (b.id === world.hand?.id) {
    pullToHand(world, b, dt);
    standUp(b, dt);
    return;
  }
  b.vx += gx! * dt; b.vy += gy! * dt; b.vz += gz! * dt;
  if (b.leaving) return;

  const flying = b.lift > 0 && b.y > -3;
  if (flying) fly(world, b, dt);
  if (b.chute && b.vy < -CHUTE_SPEED) {
    b.vy += (-CHUTE_SPEED - b.vy) * Math.min(1, 6 * dt);
  }
  // Without legs it hops, so it also has to keep its balance in the air.
  const onFeet = b.limp <= 0 && (b.offGround < 0.1 || (alive && !legs));
  if ((upright && onFeet) || (flying && b.limp <= 0) || b.chute) standUp(b, dt);
  if (alive && b.limp <= 0 && (onFeet || flying)) b.wy += facing(b) * dt;
}

/** The same for a lump: every part does what it would do alone, and the lump gets the sum. */
function lumpForces(world: World, l: Lump, [gx, gy, gz]: readonly number[], dt: number): void {
  const held = l.parts.find((b) => b.id === world.hand?.id);
  if (held) {
    pullToHand(world, held, dt);
    const [x, y, z] = standing3(held);
    l.wx += x * dt; l.wy += y * dt; l.wz += z * dt;
    return;
  }
  l.vx += gx! * dt; l.vy += gy! * dt; l.vz += gz! * dt;
  const animals = minds(l), leader = animals.length === 1 ? animals[0] : null;
  for (const b of l.parts) {
    const { legs, roots } = thing(b.kind);
    const flying = b.lift > 0 && b.y > -3 && canFly(l);
    if (flying) fly(world, b, dt);
    if (b.limp > 0 || !(flying || (b.offGround < 0.1 && (legs || (roots && !b.fallen))))) continue;
    // Several animals turn the lump only as hard as they would turn themselves.
    // One alone keeps its load in balance, so a cow can carry a house on its head.
    const strength = 0.3 * (b === leader ? l.weight : b.weight) * b.reach * b.reach * dt;
    const [x, , z] = standing3(b);
    // Only one animal decides the way: then the lump turns to look there.
    const y = b === leader ? facing(b) : 0;
    twist(l, x * strength, y * strength, z * strength);
  }
}

/** Wings push up with `lift` times the weight of the part that wears them, at most. */
function fly(world: World, b: Body, dt: number): void {
  const m = mover(b);
  // Several wings in one lump share the work.
  const carries = b.lump ? (b.lump.weight * b.weight * b.lift) / liftOf(b.lump.parts) : b.weight;
  const middle = (FLY_LOW + FLY_HIGH) / 2, swing = (FLY_HIGH - FLY_LOW) / 2;
  const height = b.flyAt ?? middle + swing * Math.sin(world.time * 0.6 + b.id);
  const pull = pullOf(world);
  const wanted = pull + (Math.max(height, b.middle + 0.3) - b.y) * 9 - b.vy * 5;
  const up = Math.min(Math.max(wanted, 0) * carries, pull * b.lift * b.weight);
  // In the air there is no grip, so wings also do the steering.
  let ax = (b.goX - b.vx) * 1.5, az = (b.goZ - b.vz) * 1.5;
  const out = Math.hypot(b.x, b.z);
  if (out > ISLAND_RADIUS - 2) { ax -= (b.x / out) * 6; az -= (b.z / out) * 6; }
  const push = Math.hypot(ax, az);
  const k = (push > 9 ? 9 / push : 1) * carries;
  pushAt(m, b, ax * k * dt, up * dt, az * k * dt);
}

function move(b: Mover, dt: number): void {
  const speed = Math.hypot(b.vx, b.vy, b.vz);
  if (speed > TOP_SPEED) {
    const k = TOP_SPEED / speed;
    b.vx *= k; b.vy *= k; b.vz *= k;
  }
  const spin = Math.hypot(b.wx, b.wy, b.wz);
  let calm = Math.min(1, TOP_SPIN / (spin || 1)) * (1 - 0.3 * dt); // spinning slowly fades
  if (b.offGround === 0) calm *= Math.max(0, 1 - (ROLL_GRIP * dt) / (spin || 1));
  b.wx *= calm; b.wy *= calm; b.wz *= calm;

  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  turn(b, b.wx * dt, b.wy * dt, b.wz * dt);
  turnInertia(b);
}

/** Turns the body's own inertia the way the body is turned now. */
function turnInertia(b: Mover): void {
  const { qx: x, qy: y, qz: z, qw: w, spinInv: i, spinInvNow: o } = b;
  const r0 = 1 - 2 * (y * y + z * z), r1 = 2 * (x * y - w * z), r2 = 2 * (x * z + w * y);
  const r3 = 2 * (x * y + w * z), r4 = 1 - 2 * (x * x + z * z), r5 = 2 * (y * z - w * x);
  const r6 = 2 * (x * z - w * y), r7 = 2 * (y * z + w * x), r8 = 1 - 2 * (x * x + y * y);
  const row = (a: number, c: number, d: number, at: number): void => {
    const p = a * i[0]! + c * i[3]! + d * i[6]!;
    const q = a * i[1]! + c * i[4]! + d * i[7]!;
    const s = a * i[2]! + c * i[5]! + d * i[8]!;
    o[at] = p * r0 + q * r1 + s * r2;
    o[at + 1] = p * r3 + q * r4 + s * r5;
    o[at + 2] = p * r6 + q * r7 + s * r8;
  };
  row(r0, r1, r2, 0);
  row(r3, r4, r5, 3);
  row(r6, r7, r8, 6);
}

/** The soft force that turns a body back onto its feet, as a change of spin for each second. */
function standing3(b: Body): [number, number, number] {
  // The body's own up direction.
  const ux = 2 * (b.qx * b.qy - b.qw * b.qz);
  const uy = 1 - 2 * (b.qx * b.qx + b.qz * b.qz);
  const uz = 2 * (b.qy * b.qz + b.qw * b.qx);
  // Turn around the line that brings it to straight up the shortest way.
  let ax = -uz, az = ux;
  const lean = Math.hypot(ax, az);
  const angle = Math.atan2(lean, uy);
  if (lean > 1e-6) { ax /= lean; az /= lean; } else { ax = 1; az = 0; }
  const pull = Math.min(angle, 1) * STAND_SPRING;
  return [ax * pull - b.wx * STAND_DAMPING, -b.wy * 3, az * pull - b.wz * STAND_DAMPING];
}

function standUp(b: Body, dt: number): void {
  const [x, y, z] = standing3(b);
  b.wx += x * dt; b.wy += y * dt; b.wz += z * dt;
}

/** Turns a walking animal to look where it goes, as a change of spin for each second. */
function facing(b: Body): number {
  const legs = thing(b.kind).legs;
  const x = legs ? b.goX : Math.sin(b.heading), z = legs ? b.goZ : Math.cos(b.heading);
  if (Math.hypot(x, z) < 0.1) return 0;
  const fx = 2 * (b.qx * b.qz + b.qw * b.qy), fz = 1 - 2 * (b.qx * b.qx + b.qy * b.qy);
  const angle = Math.atan2(fz * x - fx * z, fz * z + fx * x);
  return angle * 60 - b.wy * 12;
}

/** Who is behind this push? If a rock pushes a cow into a wolf, it was the rock. The hardest push of the last 2 seconds counts. */
function cause(world: World, who: Body, by: Body, speed: number): Body['knocked'] {
  const lately = (k: Body['knocked']): Body['knocked'] => (k && world.time - k.at < 2 ? k : null);
  const first = lately(by.knocked), pushed = first && first.by !== who ? first : null;
  const own = mover(by).weight * speed, behind = pushed && pushed.hard > own ? pushed : null;
  const hard = behind?.hard ?? own;
  if ((lately(who.knocked)?.hard ?? 0) >= hard) return null;
  return { by: behind?.by ?? by, at: world.time, how: behind?.how ?? 'hit', hard };
}

const isSoft = (b: Body): boolean => thing(b.kind).soft === true;

function noteHits(world: World): void {
  hitPower.clear();
  eachTouch((t) => {
    const soft = t.b !== null && (isSoft(t.a) || isSoft(t.b)); // nobody is hurt by a sheep
    if (!soft) hitPower.set(t.ma, (hitPower.get(t.ma) ?? 0) + t.pushN / t.ma.weight);
    if (!t.b || !t.mb) return;
    if (!soft) hitPower.set(t.mb, (hitPower.get(t.mb) ?? 0) + t.pushN / t.mb.weight);
    if (t.hit > FASTEST_HIT_KEPT) keepHit(world, t, t.b);
  });
  for (const b of world.bodies) {
    if ((hitPower.get(mover(b)) ?? 0) < HARD_HIT || b.rooted) continue;
    if (b.limp <= 0) say(world, 'hardHit', b);
    b.limp = LIMP_TIME;
  }
}

/** Keeps the hardest hit of each pair until the rules have looked at it. */
function keepHit(world: World, t: Touch, b: Body): void {
  let hit: Hit | undefined = world.hits.find((h) => h.a === t.a && h.b === b);
  if (hit && hit.speed >= t.hit) return;
  const causes = [cause(world, t.a, b, t.hit), cause(world, b, t.a, t.hit)] as const;
  if (causes[0]) t.a.knocked = causes[0];
  if (causes[1]) b.knocked = causes[1];
  const [top, under] = t.ny > 0.3 ? [t.a, b] : t.ny < -0.3 ? [b, t.a] : [null, null];
  if (top?.sky && !under.sky) { top.sky = false; say(world, 'landed', top, { by: under }); }
  if (!hit) world.hits.push((hit = { a: t.a, b, nx: 0, ny: 0, nz: 0, speed: 0, soft: isSoft(t.a) || isSoft(b) }));
  hit.nx = t.nx; hit.ny = t.ny; hit.nz = t.nz; hit.speed = t.hit;
}

const UP = 0.3; // a touch this much from below counts as standing on it
const standing = new Set<Mover>(); // things and lumps
const feet = new Set<Body>(); // the parts that carry them

/** Notes who stands on the island, also on top of something else. */
function noteGround(world: World): void {
  standing.clear();
  feet.clear();
  const hand = world.hand && world.bodies.find((b) => b.id === world.hand!.id);
  const held = hand ? mover(hand) : null;
  for (const b of world.bodies) if (b.rooted) { standing.add(b); feet.add(b); }
  const spread = (t: Touch): void => {
    if (t.ma !== held && t.ny > UP && (!t.mb || standing.has(t.mb))) { standing.add(t.ma); feet.add(t.a); }
    if (t.b && t.mb && t.mb !== held && t.ny < -UP && standing.has(t.ma)) { standing.add(t.mb); feet.add(t.b); }
  };
  let before = -1;
  while (standing.size + feet.size !== before) { before = standing.size + feet.size; eachTouch(spread); }
  for (const l of world.lumps) l.offGround = standing.has(l) ? 0 : l.offGround + STEP;
  for (const b of world.bodies) {
    const on = feet.has(b);
    // Bounces in a row: up into the air again at once.
    if (b.fell < -1.5 && b.vy > 1.5) b.bounces++;
    b.rests = on && b.vy < 1 ? b.rests + STEP : 0;
    if (b.rests > 0.12 || b.id === world.hand?.id) b.bounces = 0;
    b.fell = b.vy;
    b.offGround = on ? 0 : b.offGround + STEP;
    if (!on) continue;
    b.chute = b.sky = false;
    if (canRoot(world, b)) takeRoot(b);
  }
}

/** A whole tree that stands still and upright on the grass takes root. */
function canRoot(world: World, b: Body): boolean {
  return thing(b.kind).roots && !b.rooted && !b.fallen && !b.powers.has('wings') && !b.powers.has('hungry')
    && b.limp <= 0 && !b.lump && b.id !== world.hand?.id
    && 1 - 2 * (b.qx * b.qx + b.qz * b.qz) > 0.985
    && Math.abs(b.y - b.middle) < 0.12
    && Math.hypot(b.x, b.z) < ISLAND_RADIUS
    && Math.hypot(b.vx, b.vy, b.vz) < 1;
}

function takeRoot(b: Body): void {
  b.rooted = true;
  b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0;
  const k = Math.hypot(b.qy, b.qw);
  b.qy /= k; b.qw /= k; b.qx = b.qz = 0;
  b.y = b.middle;
}
