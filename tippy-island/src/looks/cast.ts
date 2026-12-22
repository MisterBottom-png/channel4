import * as THREE from 'three';
import { FIRE_TOP, MAX_THINGS } from '../data/numbers.ts';
import { powerNames, powerSpec, type Power } from '../data/powers.ts';
import { kinds, thing, type Kind } from '../data/things.ts';
import { spotInside } from '../physics/glue.ts';
import { lowest, type Body, type World } from '../world/world.ts';
import { rgb } from './clay.ts';
import type { Flat } from './ground.ts';
import { Crowd, eyeShader, plainSkin, slimeColor, type Skin } from './mainShader.ts';
import type { Puffs } from './puffs.ts';
import { ballShape, clayShape, recipes, type Shape } from './shapes.ts';

// Draws all things: their clay shape, and the eyes, mouth and wings they wear.

// Things on their way down are still drawn, so leave room for more than 30.
const MOST = MAX_THINGS * 2;
const HEAVY_STEP = 50; // from this weight on, steps shake the ground

const paint = (hex: string): THREE.Color => new THREE.Color(...rgb(hex));
const powerColors = Object.fromEntries(powerNames.map((p) => [p, paint(powerSpec(p).color)])) as Record<Power, THREE.Color>;
const slime = paint(slimeColor), rope = paint('#fff6e6');

/** What the picture shows now. It follows the game softly. */
interface Shown {
  size: number; speed: number; flat: number;
  walked: number;
  squish: number; squishSpeed: number; fell: number; // squash on landing, stretch in the air
  wet: number; slime: number; fire: number; bouncy: number; ice: number; wings: number; mouth: number; horn: number; soot: number;
}

export class Cast {
  meshes: THREE.Object3D[] = [];
  shake = 0; // how hard the ground shakes
  private crowds = new Map<Shape, Crowd>();
  private balls: Crowd;
  private eyes: THREE.InstancedMesh;
  private looks: THREE.InstancedBufferAttribute;
  private eyeCount = 0;
  private shown = new Map<number, Shown>();
  private skin = plainSkin();
  private extra = plainSkin();

  private place = new THREE.Vector3(); private turned = new THREE.Quaternion(); private to = new THREE.Quaternion();
  private a = new THREE.Vector3(); private b = new THREE.Vector3(); private one = new THREE.Vector3(1, 1, 1);
  private whole = new THREE.Matrix4(); private part = new THREE.Matrix4(); private m = new THREE.Matrix4();
  private q = new THREE.Quaternion(); private e = new THREE.Euler();

  constructor(shader: THREE.ShaderMaterial) {
    const many: [Shape, number][] = [...kinds.map((k) => [k, MOST] as [Shape, number]), ['mouth', MOST], ['wing', MOST * 2], ['stump', 24], ['logs', 24], ['chute', 12], ['horn', MOST]];
    for (const [name, most] of many) this.crowds.set(name, new Crowd(clayShape(name), shader, most, name !== 'mouth' && name !== 'horn' && name !== 'wing'));
    this.balls = new Crowd(ballShape(), shader, 500, false);
    const eye = new THREE.SphereGeometry(1, 12, 9);
    this.looks = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2 * 4), 4);
    eye.setAttribute('look', this.looks);
    this.eyes = new THREE.InstancedMesh(eye, eyeShader(), MOST * 2);
    this.eyes.frustumCulled = false;
    this.meshes = [...[...this.crowds.values()].map((c) => c.mesh), this.balls.mesh, this.eyes];
  }

  begin(): void {
    for (const c of this.crowds.values()) c.begin();
    this.balls.begin();
    this.eyeCount = 0;
  }
  end(): void {
    for (const c of this.crowds.values()) c.end();
    this.balls.end();
    this.eyes.count = this.eyeCount;
    this.eyes.visible = this.eyeCount > 0;
    this.eyes.instanceMatrix.needsUpdate = this.looks.needsUpdate = true;
  }

  /** Adds an extra shape at a place on the thing that is being drawn. */
  private wear(name: Shape, x: number, y: number, z: number, sx: number, sy: number, sz: number, turn: THREE.Quaternion, skin: Skin): void {
    this.part.compose(this.a.set(x, y, z), turn, this.b.set(sx, sy, sz)).premultiply(this.whole);
    this.crowds.get(name)!.add(this.part, skin);
  }

  /** A thing standing alone and doing nothing, for the pictures on the shelf. */
  drawAlone(kind: Kind): void {
    this.begin();
    this.whole.identity();
    this.crowds.get(kind)!.add(this.whole, plainSkin());
    if (recipes[kind].face.ownEyes) this.drawEyes(kind, 1, 0.1, 0.05, 0.5, 1, 0, 0);
    this.end();
  }

  private drawEyes(kind: Kind, wide: number, lookX: number, lookY: number, pupil: number, open: number, cross: number, nod: number): void {
    const { eye, eyeSize, eyeOut } = recipes[kind].face;
    for (const side of [-1, 1]) {
      if (this.eyeCount >= MOST * 2) return;
      const r = eyeSize * wide;
      this.q.setFromEuler(this.e.set(-0.12, side * eyeOut, 0));
      this.part.compose(this.a.set(eye[0] * side, eye[1] + nod, eye[2]), this.q, this.b.set(r, r * open, r * 0.8)).premultiply(this.whole);
      this.eyes.setMatrixAt(this.eyeCount, this.part);
      this.looks.setXYZW(this.eyeCount++, lookX - side * cross - side * eyeOut * 0.4, lookY, pupil, 0);
    }
  }

  drawBody(world: World, b: Body, between: number, dt: number, aimed: boolean, flat: Flat, puffs: Puffs): void {
    const { kind } = b, { face } = recipes[kind], spec = thing(kind), o = b.old, t = world.time;
    this.place.set(o.x, o.y, o.z).lerp(this.a.set(b.x, b.y, b.z), between);
    this.turned.set(o.qx, o.qy, o.qz, o.qw).slerp(this.to.set(b.qx, b.qy, b.qz, b.qw), between);

    const has = (p: Power): number => (b.powers.has(p) ? 1 : 0);
    let s = this.shown.get(b.id);
    if (!s) {
      this.shown.set(b.id, (s = {
        size: b.size, speed: 0, flat: b.flat > 0 ? 1 : 0, walked: b.id, squish: 0, squishSpeed: 0, fell: 0,
        wet: has('water'), slime: has('sticky'), fire: has('fire'), bouncy: has('bouncy'), ice: has('ice'), horn: has('loud'), wings: has('wings'), mouth: has('hungry'), soot: 0,
      }));
    }
    const soft = (now: number, wanted: number, fast: number): number => now + (wanted - now) * Math.min(1, dt * fast);
    s.speed += ((b.size - s.size) * 260 - s.speed * 16) * dt;
    s.size = Math.max(0.2, s.size + s.speed * dt);
    s.flat = soft(s.flat, b.flat > 0 ? 1 : 0, 18);
    s.wet = soft(s.wet, has('water') * Math.min(1, (b.powers.get('water') ?? 0) / 3), 8);
    s.slime = soft(s.slime, has('sticky'), 9);
    s.fire = soft(s.fire, has('fire'), 8);
    s.bouncy = soft(s.bouncy, has('bouncy'), 9);
    s.ice = soft(s.ice, has('ice') * (b.powers.has('water') ? 1 : 0.85), 7);
    s.horn = soft(s.horn, has('loud'), 10);
    s.wings = soft(s.wings, has('wings'), 10);
    s.mouth = soft(s.mouth, has('hungry'), 10);
    // A fire turns its thing black from below. Later the soot fades again.
    const burnt = has('fire') && spec.burns ? 0.15 + 0.85 * (1 - b.powers.get('fire')! / FIRE_TOP) : 0;
    s.soot = soft(s.soot, Math.max(burnt, Math.min(1, b.soot / 8)), 5);

    // Stretched while it flies fast, squashed when it lands.
    const held = b.id === world.hand?.id, free = !b.rooted && !b.lump && !held;
    const inAir = b.offGround > 0.12;
    if (free && s.fell < -4 && b.vy > -2) s.squishSpeed -= Math.min(-s.fell, 18) * (0.38 + 0.3 * s.bouncy);
    s.fell = b.vy;
    const pull = free && inAir ? Math.min(Math.max(Math.abs(b.vy) - 4, 0) * 0.02, 0.28) : 0;
    s.squishSpeed += ((pull - s.squish) * 240 - s.squishSpeed * 13) * dt;
    s.squish = Math.min(Math.max(s.squish + s.squishSpeed * dt, -0.42), 0.4);

    const going = Math.hypot(b.goX, b.goZ), walking = b.offGround < 0.1 && !held ? Math.min(1, going) : 0;
    const legsGo = held || (s.fell < -6 && inAir) ? 1.1 : walking;
    const before = s.walked;
    s.walked += (dt * (4.5 + 3.2 * (held ? 5 : going))) / Math.max(s.size, 0.8) ** 0.8;
    if (walking && b.weight >= HEAVY_STEP && Math.floor(s.walked / Math.PI) !== Math.floor(before / Math.PI)) {
      // Every step of a giant shakes the ground a little.
      this.shake = Math.max(this.shake, Math.min(0.11, b.weight * 0.001));
      puffs.cloud(5, { x: b.x, y: 0.2, z: b.z }, b.reach * 1.2, { type: 'smoke', from: '#efe6cf', to: '#ffffff', vy: 0.8, size: 0.35, grow: 0.5, life: 0.6 });
    }

    // Feet at y = 0, so size and flatness work from the ground up.
    this.whole.compose(this.place, this.turned, this.one);
    this.whole.multiply(this.m.makeTranslation(0, -b.middle, 0));
    // Goodbye: it stands up on one side and waves with its whole body.
    if (b.wave > 0) this.whole.multiply(this.m.makeRotationZ(0.38 * Math.sin(b.wave * 22)));
    this.whole.multiply(this.m.makeScale(s.size * (1 + 0.35 * s.flat), s.size * (1 - 0.82 * s.flat), s.size * (1 + 0.35 * s.flat)));
    if (Math.abs(s.squish) > 0.005) {
      const tall = 1 + s.squish, wide = 1 / Math.sqrt(tall);
      const foot = this.place.y + (s.squish < 0 ? lowest(b) - b.y : 0);
      this.m.makeScale(wide, tall, wide).setPosition(this.place.x * (1 - wide), foot * (1 - tall), this.place.z * (1 - wide));
      this.whole.premultiply(this.m);
    }

    const skin = this.skin, seed = (b.id * 0.618) % 1;
    skin.soot = s.soot; skin.wet = s.wet; skin.slime = s.slime; skin.fire = s.fire;
    skin.ice = s.ice; skin.bouncy = s.bouncy; skin.hot = spec.burns ? 0 : 1; skin.aimed = aimed ? 0.75 + 0.2 * Math.sin(t * 9) : 0; skin.seed = seed * 6;
    const stiff = 1 - s.ice * (b.powers.has('water') ? 1 : 0); // frozen solid: nothing moves
    skin.walk = s.walked; skin.steps = face.top * 0.15 * legsGo * stiff;
    skin.nod = face.top * (0.018 + 0.03 * legsGo) * Math.sin(s.walked * 2) * stiff;
    skin.wag = stiff * (spec.legs ? face.top * 0.05 * Math.sin(s.walked * 1.3) : face.top * 0.012 * Math.sin(t * 1.6 + b.id));
    this.crowds.get(kind)!.add(this.whole, skin);

    // Small shapes wear the same soot, water and fire, only thinner.
    const extra = this.extra;
    extra.soot = s.soot * 0.35; extra.wet = 0; extra.ice = s.ice * 0.5; extra.aimed = skin.aimed; extra.seed = skin.seed;
    const giant = s.size ** -0.3; // a giant has smaller eyes for its size, so it looks big
    if (face.ownEyes || s.mouth > 0.05) {
      const dizzy = b.limp > 0 || b.flat > 0;
      const scared = b.panic > 0 || held || b.leaving || (inAir && b.vy < -7);
      const hungry = b.powers.has('hungry');
      const wide = giant * (dizzy ? 1.15 : scared ? 1.35 : hungry ? 0.85 : 1) * (face.ownEyes ? 1 : s.mouth);
      const blink = stiff < 0.5 ? 1 : !scared && (t * 0.27 + seed) % 1 < 0.035 ? 0.12 : 1;
      const jump = scared ? 0.12 * Math.sin(t * 31 + b.id) : 0;
      this.drawEyes(
        kind, wide, 0.28 * Math.sin(t * 0.6 + b.id * 2) * (dizzy ? 0 : stiff) + jump, dizzy ? 0.15 * Math.sin(t * 7) : 0.05 + jump,
        dizzy ? 0.34 : scared ? 0.3 : hungry ? 0.24 : 0.52, blink, dizzy ? 0.5 : 0, skin.nod,
      );
    }
    if (s.mouth > 0.05) {
      const open = 0.62 + 0.42 * Math.abs(Math.sin(t * 6.5 + b.id)), r = face.mouthSize * s.mouth;
      const [x, y, z] = face.mouth;
      this.q.identity();
      this.wear('mouth', x, y + skin.nod, z, r, r * open, r, this.q, extra);
    }
    if (s.wings > 0.05) {
      // Two small, silly wings that flap too fast.
      const flap = 0.35 + 0.85 * Math.sin(t * 30 + b.id), r = face.wingSize * s.wings;
      const [x, y, z] = face.wing;
      for (const side of [1, -1]) {
        this.q.setFromEuler(this.e.set(0, 0, side > 0 ? flap : Math.PI - flap));
        this.wear('wing', x * side, y, z, r, r, r, this.q, extra);
      }
    }
    if (s.horn > 0.05) {
      // It jumps at every shout.
      const r = face.mouthSize * s.horn * (0.85 + 0.5 * Math.max(0, 1 - Math.abs(b.shout - 0.1) * 6));
      this.q.setFromEuler(this.e.set(-0.3, 0.75, 0));
      this.wear('horn', 0, face.top + r * 0.15 + skin.nod, 0, r, r, r, this.q, extra);
    }
    if (b.chute) {
      this.q.identity();
      extra.paint = null;
      this.wear('chute', 0, face.top - 0.1, 0, 1, 1, 1, this.q, extra);
      for (const [cx, cz] of [[1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]] as const) {
        this.thread(this.a.set(cx, face.top + 2.35, cz).applyMatrix4(this.whole).toArray(), this.a.set(0, face.top - 0.05, 0).applyMatrix4(this.whole).toArray(), 0.035, rope);
      }
    }
    if (b.lump) this.drawGlue(b, t);

    // Straight down, so you see where it will land.
    if (this.place.y > 0) {
      const high = Math.max(0, lowest(b)), strong = held ? 0.5 : high > 0.3 ? 0.38 / (1 + high * 0.08) : 0.3;
      flat.add('shadow', this.place.x, this.place.z, b.reach * 1.05, strong);
      if (s.fire > 0.05 && high < 3) flat.add('light', this.place.x, this.place.z, 1.6 + b.reach * 1.9, s.fire * (0.5 + 0.08 * Math.sin(t * 17 + b.id)) * (1 - high / 3));
    }
  }

  /** A thin rounded thread between two points. */
  private thread(from: readonly number[], to: readonly number[], thick: number, color: THREE.Color): void {
    const a = this.a.set(to[0]! - from[0]!, to[1]! - from[1]!, to[2]! - from[2]!), long = a.length();
    if (long < 1e-4) return;
    this.q.setFromUnitVectors(this.b.set(0, 1, 0), a.divideScalar(long));
    this.part.compose(this.a.set((from[0]! + to[0]!) / 2, (from[1]! + to[1]!) / 2, (from[2]! + to[2]!) / 2), this.q, this.b.set(thick, long * 0.56, thick));
    this.ball(color);
  }
  private ball(color: THREE.Color, slimy = 1): void {
    const e = this.extra;
    const { soot, wet, aimed, ice } = e;
    e.paint = color; e.much = 1; e.soot = e.wet = e.aimed = e.ice = 0; e.slime = color === slime ? slimy : 0;
    this.balls.add(this.part, e);
    e.paint = null; e.much = 0; e.slime = 0; e.soot = soot; e.wet = wet; e.aimed = aimed; e.ice = ice;
  }

  /** Slime between glued parts, with strings that hang and swing. */
  private drawGlue(b: Body, t: number): void {
    for (const g of b.lump!.glue) {
      if (g.a !== b) continue;
      const small = Math.min(g.a.balls[0]!.r, g.b.balls[0]!.r), r = 0.42 * small;
      const [x, y, z] = spotInside(b, g.onA);
      const c = this.a.set(x, y, z).applyQuaternion(this.turned).add(this.place).toArray();
      this.part.makeScale(r * 1.35, r * 1.2, r * 1.35).setPosition(c[0], c[1], c[2]);
      this.ball(slime);
      // Two directions square to the line between the parts.
      const n = new THREE.Vector3(g.b.x - b.x, g.b.y - b.y, g.b.z - b.z).normalize();
      const u = new THREE.Vector3(0, 1, 0).cross(n);
      if (u.lengthSq() < 0.05) u.set(1, 0, 0);
      u.normalize();
      const v = n.clone().cross(u);
      for (let i = 0; i < 6; i++) {
        const angle = i * 1.05 + 0.3, out = small * (0.72 + 0.2 * (i % 2)), half = small * (0.5 + 0.14 * (i % 3));
        const cos = Math.cos(angle) * out, sin = Math.sin(angle) * out;
        const end = (way: number): number[] => [
          c[0] + u.x * cos + v.x * sin + n.x * half * way,
          c[1] + u.y * cos + v.y * sin + n.y * half * way,
          c[2] + u.z * cos + v.z * sin + n.z * half * way,
        ];
        const p = end(-1), q = end(1);
        const low = [(p[0]! + q[0]!) / 2, (p[1]! + q[1]!) / 2 - r * (0.35 + 0.15 * Math.sin(t * 4 + i * 2)), (p[2]! + q[2]!) / 2];
        const thick = small * 0.09;
        this.thread(p, low, thick, slime);
        this.thread(low, q, thick, slime);
      }
    }
  }

  drawMarks(world: World, flat: Flat): void {
    const t = world.time, plain = plainSkin();
    this.q.identity();
    for (const m of world.marks) {
      const fade = m.type === 'stump' ? 1 : Math.min(1, m.left / 2);
      if (m.type === 'puddle') flat.add('puddle', m.x, m.z, m.size * 1.35, fade, m.x);
      else if (m.type === 'ash') flat.add('ash', m.x, m.z, m.size * 1.5, 0.95 * fade, m.x);
      else if (m.type === 'ball') {
        const r = 0.42 * fade * (1 + 0.06 * Math.sin(t * 6)), y = 0.72 + 0.14 * Math.sin(t * 3.5);
        this.part.makeScale(r, r, r).setPosition(m.x, y, m.z);
        plain.paint = powerColors[m.power!]; plain.much = 1; plain.aimed = 0.22; plain.soot = 0;
        this.balls.add(this.part, plain);
        flat.add('shadow', m.x, m.z, 0.6, 0.35 * fade);
      } else {
        this.part.makeScale(1, 1, 1).setPosition(m.x, 0, m.z);
        plain.paint = null; plain.much = 0; plain.aimed = 0; plain.soot = m.type === 'campfire' ? 0.75 : 0.45;
        this.crowds.get(m.type === 'campfire' ? 'logs' : 'stump')!.add(this.part, plain);
        if (m.type === 'campfire') flat.add('light', m.x, m.z, 2.6, 0.55 * fade);
      }
    }
  }

  /** Forgets things that are gone. */
  tidy(world: World): void {
    if (this.shown.size < 120) return;
    const alive = new Set(world.bodies.map((b) => b.id));
    for (const id of this.shown.keys()) if (!alive.has(id)) this.shown.delete(id);
  }
  forget(): void { this.shown.clear(); }
}
