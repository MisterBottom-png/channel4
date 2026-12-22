import * as THREE from 'three';
import { GRAVITY, ISLAND_RADIUS } from '../data/numbers.ts';
import { powerSpec } from '../data/powers.ts';
import { thing } from '../data/things.ts';
import type { GameEvent } from '../world/events.ts';
import type { Body, World } from '../world/world.ts';
import { Copies, plain, plainShader } from './shapes.ts';

// Flames, smoke, drops and broken pieces. Only for the eye: they touch nothing
// but the ground, and the game never knows about them.

const MOST_PUFFS = 400;
const MOST_PIECES = 40;

interface Puff {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  size: number; grow: number;
  age: number; life: number;
  falls: boolean;
  from: THREE.Color; to: THREE.Color; glow: number;
}
interface Piece extends Puff { turn: number; spin: number }

const flameYoung = plain('#ffd23e'), flameOld = plain('#ff4a12');
const smoke = plain('#4a4650'), smokeOld = plain('#8d8a94');
const white = plain('#ffffff'), steamOld = plain('#dff1f7');
const drop = plain('#3d9bf0');
const slime = plain(powerSpec('sticky').color);

const any = (low: number, high: number): number => low + Math.random() * (high - low);

export class Puffs {
  private puffs: Puff[] = [];
  private pieces: Piece[] = [];
  private soft = new Copies(new THREE.SphereGeometry(1, 8, 6), plainShader(), MOST_PUFFS);
  private hard = new Copies(new THREE.BoxGeometry(1, 1, 1), plainShader(), MOST_PIECES);
  private seen = 0;
  private last = 0;
  meshes = [this.soft.mesh, this.hard.mesh];

  private puff(p: Partial<Puff> & { x: number; y: number; z: number }): void {
    if (this.puffs.length >= MOST_PUFFS) return;
    this.puffs.push({
      vx: 0, vy: 0, vz: 0, size: 0.3, grow: 0, age: 0, life: 0.6, falls: false,
      from: flameYoung, to: flameOld, glow: 1, ...p,
    });
  }

  private cloud(count: number, e: { x: number; y: number; z: number }, wide: number, p: Partial<Puff>): void {
    for (let i = 0; i < count; i++) {
      const angle = any(0, Math.PI * 2), out = any(0.2, 1);
      this.puff({
        life: any(0.5, 1), size: any(0.2, 0.4), ...p,
        x: e.x + Math.cos(angle) * out * wide * 0.4, y: e.y, z: e.z + Math.sin(angle) * out * wide * 0.4,
        vx: Math.cos(angle) * out * wide * 1.6, vy: (p.vy ?? 4) * any(0.5, 1.2), vz: Math.sin(angle) * out * wide * 1.6,
      });
    }
  }

  private break(e: GameEvent): void {
    if (!e.kind) return;
    const { colors } = thing(e.kind);
    for (let i = 0; i < 14; i++) {
      if (this.pieces.length >= MOST_PIECES) this.pieces.shift();
      this.pieces.push({
        x: e.x + any(-1, 1), y: Math.max(0.4, e.y + any(-1, 1)), z: e.z + any(-1, 1),
        vx: any(-6, 6), vy: any(4, 11), vz: any(-6, 6),
        size: any(0.35, 0.85) * e.size, grow: 0, age: 0, life: any(3, 5), falls: true,
        from: plain(colors[i % colors.length]!), to: white, glow: 0, turn: any(0, 6), spin: any(-9, 9),
      });
    }
  }

  /** Reads what happened since the last picture. */
  private react(world: World): void {
    if (world.said < this.seen) { this.seen = 0; this.puffs = []; this.pieces = []; }
    for (const e of world.events) {
      if (e.n <= this.seen) continue;
      switch (e.name) {
        case 'splash': this.cloud(26, { ...e, y: Math.max(e.y, 0.3) }, 2.2, { from: drop, to: white, falls: true, vy: 7, glow: 0.3, size: 0.2 }); break;
        case 'steam': this.cloud(18, e, 1.3, { from: white, to: steamOld, vy: 4, grow: 0.8, life: 1.1, glow: 0.6 }); break;
        case 'gotPower': this.cloud(10, e, 1 + e.size * 0.6, { from: plain(powerSpec(e.power!).color), to: white, vy: 3, size: 0.18 }); break;
        case 'glued': this.cloud(12, e, 1, { from: slime, to: slime, vy: 3, size: 0.16, falls: true, glow: 0.3 }); break;
        case 'glueLost': case 'melted': case 'washed': case 'brokeApart': case 'pulledOff':
          this.cloud(10, e, 1.4, { from: slime, to: white, vy: 4, size: 0.15, falls: true, glow: 0.3 }); break;
        case 'burntOut': this.cloud(8, e, 1, { from: smoke, to: smokeOld, vy: 3, grow: 0.5, glow: 0 }); break;
        case 'squashed': this.cloud(10, { ...e, y: 0.3 }, 2, { from: white, to: white, vy: 1.5, size: 0.2, glow: 0.4 }); break;
        case 'ate': this.cloud(8, e, 1, { from: plain('#c22a3a'), to: white, vy: 3, size: 0.16 }); break;
        case 'smashed': if (!world.bodies.some((b) => b.id === e.who)) this.break(e); break;
        default:
      }
    }
    this.seen = world.said;
  }

  private burnAndSmoke(world: World, dt: number): void {
    const spot = (b: Body): { x: number; y: number; z: number } => {
      const ball = b.balls[Math.floor(Math.random() * b.balls.length)]!;
      return { x: b.x + ball.x + any(-0.6, 0.6) * ball.r, y: b.y + ball.y + ball.r * 0.6, z: b.z + ball.z + any(-0.6, 0.6) * ball.r };
    };
    for (const b of world.bodies) {
      const wide = Math.min(b.reach, 2);
      if (b.powers.has('fire') && Math.random() < dt * (10 + wide * 9)) {
        this.puff({ ...spot(b), vy: any(2, 4), vx: any(-0.4, 0.4), vz: any(-0.4, 0.4), size: 0.2 + wide * any(0.12, 0.26), life: any(0.35, 0.7) });
      }
      if (b.soot > 0 && Math.random() < dt * 4) {
        this.puff({ ...spot(b), vy: any(1, 2), size: 0.12, grow: 0.25, life: 1.1, from: smoke, to: smokeOld, glow: 0 });
      }
      if (b.powers.has('water') && Math.random() < dt * 5) {
        this.puff({ ...spot(b), vy: 1, size: 0.1, life: 0.7, falls: true, from: drop, to: drop, glow: 0.3 });
      }
    }
    for (const m of world.marks) {
      if (m.type === 'campfire' && Math.random() < dt * 22) {
        this.puff({ x: m.x + any(-0.3, 0.3), y: 0.3, z: m.z + any(-0.3, 0.3), vy: any(2, 4), size: any(0.2, 0.4), life: any(0.3, 0.6) });
      }
    }
  }

  draw(world: World): void {
    this.react(world);
    const dt = Math.min(Math.max(world.time - this.last, 0), 0.1); // slow motion slows these too
    this.last = world.time;
    this.burnAndSmoke(world, dt);

    const m = new THREE.Matrix4(), color = new THREE.Color();
    const place = new THREE.Vector3(), size = new THREE.Vector3(), way = new THREE.Quaternion(), axis = new THREE.Vector3(0.6, 0.64, 0.48);
    const age = (p: Puff): boolean => {
      p.age += dt;
      if (p.falls) p.vy -= GRAVITY * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      return p.age < p.life && p.y > -20;
    };
    const grounded = (p: Puff, half: number): boolean => p.y < half && p.y > -1 && p.vy < 0 && Math.hypot(p.x, p.z) < ISLAND_RADIUS;

    this.soft.begin();
    this.puffs = this.puffs.filter((p) => age(p) && !(p.falls && grounded(p, 0.05)));
    for (const p of this.puffs) {
      const t = p.age / p.life;
      size.setScalar(Math.max(0.01, (p.size + p.grow * t) * (1 - t * t)));
      this.soft.add(m.compose(place.set(p.x, p.y, p.z), way.identity(), size), color.lerpColors(p.from, p.to, t), p.glow);
    }
    this.soft.end();

    this.hard.begin();
    this.pieces = this.pieces.filter(age);
    for (const p of this.pieces) {
      if (grounded(p, p.size / 2)) {
        p.y = p.size / 2; p.vy *= -0.4; p.vx *= 0.6; p.vz *= 0.6; p.spin *= 0.5;
      }
      p.turn += p.spin * dt;
      const left = Math.min(1, (p.life - p.age) * 2); // shrinks away at the end
      size.set(p.size, p.size * 0.6, p.size * 0.8).multiplyScalar(Math.max(left, 0.01));
      this.hard.add(m.compose(place.set(p.x, p.y, p.z), way.setFromAxisAngle(axis, p.turn), size), p.from, 0);
    }
    this.hard.end();
  }
}
