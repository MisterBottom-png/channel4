import * as THREE from 'three';
import { GRAVITY, ISLAND_RADIUS } from '../data/numbers.ts';
import { powerSpec } from '../data/powers.ts';
import { placeBalls } from '../physics/bump.ts';
import type { GameEvent } from '../world/events.ts';
import type { Body, World } from '../world/world.ts';
import { rgb } from './clay.ts';
import { coldSmoke, ring, bangPuffs } from './prizes.ts';
import { burnAndSmoke, drawFlame, drawSmoke } from './flames.ts';
import { noiseCode, shared } from './light.ts';
import { Crowd, plainSkin, slimeColor } from './mainShader.ts';
import { clayShape, recipes } from './shapes.ts';
import { drawDrop, drip, splash } from './water.ts';

// Flames, smoke, drops and broken pieces. Only for the eye: they touch nothing
// but the ground, and the game never knows about them.

const MOST_PUFFS = 400;
const MOST_PIECES = 40;
// Later ones are drawn on top, so fire is always the brightest thing you see.
const types = ['smoke', 'drop', 'flame'] as const;

interface Puff {
  type: (typeof types)[number];
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  size: number; grow: number;
  age: number; life: number;
  falls: boolean;
  from: string; to: string;
  seed: number;
}
interface Piece { x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; age: number; life: number; color: THREE.Color; turn: number; spin: number }

export const any = (low: number, high: number): number => low + Math.random() * (high - low);

/** Somewhere on a thing. `high`: 1 is the top of one of its balls, -1 the bottom. */
export function spotOn(b: Body, high: number): { x: number; y: number; z: number } {
  const i = Math.floor(Math.random() * b.balls.length), r = b.balls[i]!.r, p = placeBalls(b);
  return { x: p[i * 3]! + any(-0.75, 0.75) * r, y: p[i * 3 + 1]! + high * r, z: p[i * 3 + 2]! + any(-0.75, 0.75) * r };
}

export class Puffs {
  part = 1; // half on a slow phone
  private puffs: Puff[] = [];
  private pieces: Piece[] = [];
  private spot = new THREE.InstancedBufferAttribute(new Float32Array(MOST_PUFFS * 4), 4);
  private look = new THREE.InstancedBufferAttribute(new Float32Array(MOST_PUFFS * 3), 3);
  private tint = new THREE.InstancedBufferAttribute(new Float32Array(MOST_PUFFS * 3), 3);
  private shape = new THREE.InstancedBufferGeometry();
  private seen = 0;
  private last = 0;
  private hard: Crowd;
  meshes: THREE.Object3D[];

  constructor(shader: THREE.ShaderMaterial) {
    const flat = new THREE.PlaneGeometry(2, 2);
    this.shape.index = flat.index;
    this.shape.setAttribute('position', flat.getAttribute('position'));
    this.shape.setAttribute('spot', this.spot);
    this.shape.setAttribute('look', this.look);
    this.shape.setAttribute('tint', this.tint);
    const soft = new THREE.Mesh(this.shape, new THREE.ShaderMaterial({
      uniforms: { time: shared.time },
      transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec4 spot; // place, size
        attribute vec3 look, tint; // type, age, a number of its own
        varying vec2 vQ; varying vec3 vLook, vTint;
        void main() {
          vQ = position.xy; vLook = look; vTint = tint;
          vec4 p = modelViewMatrix * vec4(spot.xyz, 1.0); // always turned to you
          p.xy += position.xy * spot.w * (look.x > 1.5 ? vec2(0.8, 1.25) : vec2(1.0));
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        uniform float time;
        varying vec2 vQ; varying vec3 vLook, vTint;
        ${noiseCode}
        ${drawFlame}
        ${drawSmoke}
        ${drawDrop}
        void main() {
          gl_FragColor = vLook.x > 1.5 ? flameAt(vQ, vLook.y, vLook.z)
            : vLook.x > 0.5 ? dropAt(vQ, vTint, vLook.z) : smokeAt(vQ, vTint, vLook.y, vLook.z);
          if (gl_FragColor.a < 0.01) discard;
        }`,
    }));
    soft.frustumCulled = false;
    soft.renderOrder = 3;
    this.hard = new Crowd(clayShape('piece'), shader, MOST_PIECES);
    this.meshes = [soft, this.hard.mesh];
  }

  add(p: Partial<Puff> & { x: number; y: number; z: number }): void {
    if (this.puffs.length >= MOST_PUFFS * this.part) return;
    this.puffs.push({
      type: 'drop', vx: 0, vy: 0, vz: 0, size: 0.3, grow: 0, age: 0, life: 0.6, falls: false,
      from: '#ffffff', to: '#ffffff', seed: Math.random(), ...p,
    });
  }

  cloud(count: number, e: { x: number; y: number; z: number }, wide: number, p: Partial<Puff>): void {
    for (let i = 0; i < count * this.part; i++) {
      const angle = any(0, Math.PI * 2), out = any(0.2, 1);
      this.add({
        ...p, life: (p.life ?? 0.75) * any(0.7, 1.3), size: (p.size ?? 0.3) * any(0.7, 1.4),
        x: e.x + Math.cos(angle) * out * wide * 0.4, y: e.y, z: e.z + Math.sin(angle) * out * wide * 0.4,
        vx: Math.cos(angle) * out * wide * 1.6, vy: (p.vy ?? 4) * any(0.5, 1.2), vz: Math.sin(angle) * out * wide * 1.6,
      });
    }
  }

  private break(e: GameEvent): void {
    if (!e.kind) return;
    const parts = recipes[e.kind].parts.filter((p) => !p.paint);
    for (let i = 0; i < 14; i++) {
      if (this.pieces.length >= MOST_PIECES) this.pieces.shift();
      this.pieces.push({
        x: e.x + any(-1, 1), y: Math.max(0.4, e.y + any(-1, 1)), z: e.z + any(-1, 1),
        vx: any(-6, 6), vy: any(4, 11), vz: any(-6, 6),
        size: any(0.5, 1.1) * e.size, age: 0, life: any(3, 5),
        color: new THREE.Color(...rgb(parts[i % Math.min(parts.length, 3)]!.color)), turn: any(0, 6), spin: any(-9, 9),
      });
    }
    this.cloud(12, e, 1.8, { type: 'smoke', from: '#e8dcc8', to: '#ffffff', vy: 2.5, size: 0.5, grow: 0.6, life: 0.9 });
  }

  forget(): void { this.seen = this.last = 0; this.puffs = []; this.pieces = []; }

  /** Reads what happened since the last picture. */
  private react(world: World): void {
    for (const e of world.events) {
      if (e.n <= this.seen) continue;
      const dust = { type: 'smoke', from: '#f4ecd8', to: '#ffffff' } as const;
      switch (e.name) {
        case 'splash': splash(this, e); break;
        case 'steam': case 'thawed': this.cloud(20, e, 1.3, { type: 'smoke', from: '#ffffff', to: '#eef7fb', vy: 4, size: 0.5, grow: 1, life: 1.3 }); break;
        case 'gotPower': this.cloud(10, e, 1 + e.size * 0.6, { from: powerSpec(e.power!).color, to: '#ffffff', vy: 3, size: 0.15 }); break;
        case 'burntOut': this.cloud(9, e, 1, { type: 'smoke', from: '#4b454f', to: '#97929b', vy: 3, size: 0.4, grow: 0.7, life: 1.2 }); break;
        case 'squashed': this.cloud(10, { ...e, y: 0.3 }, 2, { ...dust, vy: 1.2, size: 0.3, grow: 0.4 }); break;
        case 'hardHit': this.cloud(4, { ...e, y: Math.max(0.2, e.y - 0.5) }, 1.4, { ...dust, vy: 1, size: 0.25, grow: 0.4, life: 0.5 }); break;
        case 'ate': this.cloud(8, e, 1, { from: '#e0475a', to: '#ffffff', vy: 3, size: 0.14 }); break;
        case 'smashed': if (!world.bodies.some((b) => b.id === e.who)) this.break(e); break;
        case 'glued': this.cloud(12, e, 1, { from: slimeColor, to: slimeColor, vy: 3, size: 0.13, falls: true }); break;
        case 'glueLost': case 'melted': case 'washed': case 'brokeApart': case 'pulledOff':
          this.cloud(12, e, 1.4, { from: slimeColor, to: slimeColor, vy: 4, size: 0.14, falls: true }); break;
        case 'froze': this.cloud(12, e, 1 + e.size, { from: '#bfeaff', to: '#ffffff', vy: 3, size: 0.13, falls: true }); break;
        case 'bang': bangPuffs(this, e); this.break(e); break;
        case 'shout': ring(this, e); break;
        default:
      }
    }
    this.seen = world.said;
  }

  draw(world: World): void {
    this.react(world);
    const dt = Math.min(Math.max(world.time - this.last, 0), 0.1); // slow motion slows these too
    this.last = world.time;
    burnAndSmoke(this, world, dt);
    drip(this, world, dt);
    coldSmoke(this, world, dt);
    for (const b of world.bodies) {
      if (b.powers.has('sticky') && Math.random() < dt * (2 + b.reach * 2)) {
        this.add({ ...spotOn(b, -0.3), size: any(0.08, 0.15), life: 1, falls: true, from: slimeColor, to: slimeColor });
      }
    }

    const grounded = (y: number, x: number, z: number): boolean => y > -1 && Math.hypot(x, z) < ISLAND_RADIUS;
    this.puffs = this.puffs.filter((p) => {
      p.age += dt;
      if (p.falls) p.vy -= GRAVITY * 0.8 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      return p.age < p.life && p.y > -20 && !(p.falls && p.vy < 0 && p.y < 0.05 && grounded(p.y, p.x, p.z));
    });
    let n = 0;
    types.forEach((type, which) => {
      for (const p of this.puffs) {
        if (p.type !== type) continue;
        const t = p.age / p.life, [r, g, b] = rgb(p.from), [r2, g2, b2] = rgb(p.to);
        const size = (p.size + p.grow * t) * Math.min(1, p.age * 14) * (type === 'smoke' ? 1 : 1 - t * t * t);
        this.spot.setXYZW(n, p.x, p.y, p.z, Math.max(size, 0.01));
        this.look.setXYZ(n, which, t, p.seed);
        this.tint.setXYZ(n++, r + (r2 - r) * t, g + (g2 - g) * t, b + (b2 - b) * t);
      }
    });
    this.shape.instanceCount = n;
    this.spot.needsUpdate = this.look.needsUpdate = this.tint.needsUpdate = true;

    const m = new THREE.Matrix4(), place = new THREE.Vector3(), size = new THREE.Vector3(), way = new THREE.Quaternion(), axis = new THREE.Vector3(0.6, 0.64, 0.48);
    const skin = plainSkin();
    skin.much = 1;
    this.hard.begin();
    this.pieces = this.pieces.filter((p) => {
      p.age += dt;
      p.vy -= GRAVITY * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      return p.age < p.life && p.y > -24;
    });
    for (const p of this.pieces) {
      const half = p.size * 0.32;
      if (p.y < half && p.vy < 0 && grounded(p.y, p.x, p.z)) {
        p.y = half; p.vy *= -0.4; p.vx *= 0.6; p.vz *= 0.6; p.spin *= 0.5;
      }
      p.turn += p.spin * dt;
      size.setScalar(Math.max(p.size * Math.min(1, (p.life - p.age) * 2), 0.01)); // shrinks away at the end
      skin.paint = p.color;
      this.hard.add(m.compose(place.set(p.x, p.y, p.z), way.setFromAxisAngle(axis, p.turn), size), skin);
    }
    this.hard.end();
  }
}
