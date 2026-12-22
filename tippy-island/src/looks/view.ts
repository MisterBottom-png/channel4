import * as THREE from 'three';
import { ISLAND_RADIUS, MAX_THINGS } from '../data/numbers.ts';
import { powerNames, powerSpec, type Power } from '../data/powers.ts';
import { kinds, thing, things, type Kind } from '../data/things.ts';
import type { Point } from '../physics/grab.ts';
import { spotInside } from '../physics/glue.ts';
import { gravityNow, tiltDegrees } from '../physics/tilt.ts';
import type { Body, World } from '../world/world.ts';
import { Puffs } from './puffs.ts';
import { Copies, islandShader, islandShape, plain, plainShader, roundBlock, shadowShader, SKY } from './shapes.ts';

// Things on their way down are still drawn, so leave room for more than 30.
const MOST_BODIES = MAX_THINGS * 3;
const MOST_BALLS = MOST_BODIES * 8;
const FAR_SIDE = 14; // behind this, moving your finger up lifts instead of moving away

export interface View {
  resize(): void;
  draw(world: World, between: number, aimedAt: Body | null): void;
  turn(dx: number, dy: number): void;
  zoom(times: number): void;
  /** The nearest thing to a finger, if one is within `extra` pixels. */
  thingAt(world: World, px: number, py: number, extra: number): Body | null;
  /** Where a thing held by a finger at this pixel should hang, as the island sees it. */
  handPoint(world: World, px: number, py: number, reach: number): Point;
  /** The spot on the grass at this pixel, or null if it is past the edge. */
  groundAt(world: World, px: number, py: number): { x: number; z: number } | null;
}

const colors = Object.fromEntries(kinds.map((k) => [k, {
  balls: thing(k).colors.map(plain),
  block: plain(thing(k).block?.color ?? '#ffffff'),
}])) as Record<Kind, { balls: THREE.Color[]; block: THREE.Color }>;
const powerColors = Object.fromEntries(powerNames.map((p) => [p, plain(powerSpec(p).color)])) as Record<Power, THREE.Color>;
const fire = plain('#ff6a10'), soot = plain('#2b272d'), wetBlue = plain('#2a6fc4'), slime = plain(powerSpec('sticky').color), pink = plain('#ff86bd');
const white = plain('#ffffff'), mouthRed = plain('#8c1022'), shadow = plain('#20301f'), bark = plain('#93613c');
const ash = plain('#4b464d'), puddle = plain('#2f86dd');

export function makeView(canvas: HTMLCanvasElement): View {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(SKY);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 5, 260);
  const island = new THREE.Group(); // the whole finished picture tips together
  scene.add(island);
  island.add(new THREE.Mesh(islandShape(), islandShader()));

  const block = things.house.block;
  const balls = new Copies(new THREE.SphereGeometry(1, 18, 12), plainShader(), MOST_BALLS);
  const blocks = new Copies(roundBlock(block.half, block.round), plainShader(), MOST_BODIES);
  const spots = new Copies(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), shadowShader(), MOST_BODIES * 2);
  const puffs = new Puffs();
  spots.mesh.renderOrder = 1;
  island.add(balls.mesh, blocks.mesh, spots.mesh, ...puffs.meshes);

  let yaw = 0.5, pitch = 0.5, zoomed = 1, width = 1, height = 1;

  function placeCamera(): void {
    // Far enough away that the island just fits, sideways and up-down.
    const up = Math.tan((camera.fov * Math.PI) / 360);
    const fit = Math.max((ISLAND_RADIUS + 0.6) / (up * camera.aspect), (ISLAND_RADIUS + 3) / up);
    const far = fit / zoomed;
    camera.position.set(
      Math.sin(yaw) * Math.cos(pitch) * far,
      Math.sin(pitch) * far,
      Math.cos(yaw) * Math.cos(pitch) * far,
    );
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
  }

  function resize(): void {
    width = canvas.clientWidth || 1; height = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // The shelf hides the bottom, so the island sits a little above the middle.
    camera.setViewOffset(width, height, 0, height * 0.08, width, height);
    placeCamera();
  }

  const axis = new THREE.Vector3();
  function tip(world: World): void {
    const degrees = tiltDegrees(world);
    if (degrees < 1e-6) { island.quaternion.identity(); } else {
      axis.set(world.tilt.z / degrees, 0, -world.tilt.x / degrees);
      island.quaternion.setFromAxisAngle(axis, (degrees * Math.PI) / 180);
    }
    island.updateMatrixWorld();
  }

  // What the picture shows now. It follows the real size and flatness softly,
  // so a giant grows with a wobble instead of just being there.
  interface Shown { size: number; speed: number; flat: number; walked: number }
  const shown = new Map<number, Shown>();

  const place = new THREE.Vector3(), turned = new THREE.Quaternion(), to = new THREE.Quaternion();
  const big = new THREE.Vector3(), spot = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const whole = new THREE.Matrix4(), part = new THREE.Matrix4(), stretch = new THREE.Matrix4();
  const sway = new THREE.Quaternion(), forward = new THREE.Vector3(0, 0, 1), still = new THREE.Quaternion();
  const color = new THREE.Color();

  let lastTime = 0;

  /** A thing's own colour with its powers painted over it. Returns how much it glows. */
  function paint(b: Body, base: THREE.Color, time: number, aimed: boolean): number {
    color.copy(base);
    let glow = 0;
    if (b.powers.has('bouncy')) color.lerp(pink, 0.6);
    if (b.soot > 0) color.lerp(soot, 0.85 * Math.min(1, b.soot / 5));
    if (b.powers.has('sticky')) color.lerp(slime, 0.35);
    if (b.powers.has('water')) color.lerp(wetBlue, 0.45);
    if (b.powers.has('fire')) {
      const flicker = 0.5 + 0.2 * Math.sin(time * 17 + b.id * 2);
      color.lerp(fire, thing(b.kind).burns ? flicker : 0.75);
      glow = 0.7;
    }
    if (aimed) { color.lerp(white, 0.5); glow = 1; }
    return glow;
  }

  function ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, glow: number): void {
    part.compose(spot.set(x, y, z), still, big.set(rx, ry, rz)).premultiply(whole);
    balls.add(part, color, glow);
  }

  function drawBody(world: World, b: Body, between: number, dt: number, aimed: boolean): void {
    const o = b.old;
    place.set(o.x, o.y, o.z).lerp(spot.set(b.x, b.y, b.z), between);
    turned.set(o.qx, o.qy, o.qz, o.qw).slerp(to.set(b.qx, b.qy, b.qz, b.qw), between);

    let s = shown.get(b.id);
    if (!s) shown.set(b.id, (s = { size: b.size, speed: 0, flat: b.flat > 0 ? 1 : 0, walked: b.id }));
    s.speed += ((b.size - s.size) * 260 - s.speed * 16) * dt;
    s.size = Math.max(0.2, s.size + s.speed * dt);
    s.flat += ((b.flat > 0 ? 1 : 0) - s.flat) * Math.min(1, dt * 18);
    if (b.lump) {
      // Green glue where two parts are joined.
      color.copy(slime);
      for (const g of b.lump.glue) {
        if (g.a !== b) continue;
        const r = 0.4 * Math.min(g.a.balls[0]!.r, g.b.balls[0]!.r) * (1 + 0.06 * Math.sin(world.time * 5));
        whole.compose(place, turned, one);
        const [x, y, z] = spotInside(b, g.onA);
        ball(x, y, z, r * 1.5, r * 1.5, r * 1.5, 0.5);
        const s2 = r * 0.7;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) ball(x + dx * r * 1.3, y - r * 0.5, z + dz * r * 1.3, s2, s2 * 1.6, s2, 0.5);
      }
    }
    const moving = b.offGround < 0.1 ? Math.min(1, Math.hypot(b.goX, b.goZ)) : 0;
    s.walked += dt * (5 + 2.4 * Math.hypot(b.goX, b.goZ));
    const struggle = b.id === world.hand?.id && thing(b.kind).legs ? 0.22 : 0;

    // Feet at y = 0, so size and flatness work from the ground up.
    whole.compose(place, turned, one);
    stretch.makeTranslation(0, -b.middle, 0);
    whole.multiply(stretch);
    const swing = Math.sin(s.walked * (struggle ? 2.4 : 1)) * (struggle || moving * 0.13);
    stretch.compose(spot.set(0, 0, 0), sway.setFromAxisAngle(forward, swing), big.set(
      s.size * (1 + 0.35 * s.flat), s.size * (1 - 0.82 * s.flat), s.size * (1 + 0.35 * s.flat),
    ));
    whole.multiply(stretch);

    const spec = thing(b.kind), own = colors[b.kind];
    if (spec.block) {
      const glow = paint(b, own.block, world.time, aimed);
      part.makeTranslation(0, spec.block.y, 0).premultiply(whole);
      blocks.add(part, color, glow);
    }
    let top = 0, front = -Infinity, faceY = 0, faceR = 0;
    spec.balls.forEach(([x, y, z, r], i) => {
      top = Math.max(top, y + r);
      if (z + r > front) { front = z + r; faceY = y; faceR = r; }
      if (i < (spec.block?.covers ?? 0)) return;
      const glow = paint(b, own.balls[i]!, world.time, aimed);
      ball(x, y, z, r, r, r, glow);
    });

    if (b.powers.has('wings')) {
      // Two small, silly wings that flap too fast.
      const flap = Math.sin(world.time * 34 + b.id);
      const [, y, z, r] = spec.balls[0]!;
      const side = (spec.block ? spec.block.half[0] : r) + 0.25, high = spec.block ? 1.9 : y + r * 0.6;
      const w = 0.3 + top * 0.14;
      color.copy(white);
      for (const s2 of [-1, 1]) {
        ball(s2 * (side + w * 0.5), high + flap * w * 0.7, spec.block ? 0 : z * 0.4, w, w * 0.22, w * 0.6, 0.5);
      }
    }
    if (b.powers.has('sticky')) {
      // Green drops that hang down and drip.
      color.copy(slime);
      const { half, y: up } = spec.block ?? { half: [spec.balls[0]![3], 0, spec.balls[0]![3]], y: spec.balls[0]![1] };
      for (let i = 0; i < 6; i++) {
        const w = Math.min(half[0]! * 0.25, 0.25);
        const angle = i * 1.05 + b.id, long = w * (1 + 0.6 * Math.sin(world.time * 2.5 + i * 2));
        ball(Math.sin(angle) * half[0]!, up * 0.95 - long, Math.cos(angle) * half[2]!, w, long + w, w, 0.5);
      }
    }
    if (b.powers.has('hungry')) {
      // A big mouth with teeth that opens and closes.
      const open = 0.55 + 0.45 * Math.abs(Math.sin(world.time * 7 + b.id));
      const w = spec.block ? 1 : Math.max(faceR * 0.85, 0.2), y = spec.block ? 1.2 : faceY - faceR * 0.1;
      const z = spec.block ? spec.block.half[2] : front - faceR * 0.12;
      color.copy(mouthRed);
      ball(0, y, z, w, w * 0.75 * open, w * 0.28, 0);
      color.copy(white);
      for (const x of [-0.45, 0, 0.45]) {
        ball(x * w, y + w * 0.62 * open, z + w * 0.18, w * 0.17, w * 0.2, w * 0.14, 0.4);
        ball(x * w, y - w * 0.62 * open, z + w * 0.18, w * 0.17, w * 0.2, w * 0.14, 0.4);
      }
    }
    if (b.chute) {
      color.copy(white);
      ball(0, top + 2.1, 0, 1.3, 0.6, 1.3, 0.2);
      for (const s2 of [-1, 1]) ball(s2 * 0.6, top + 1, 0, 0.04, 1, 0.04, 0);
    }
  }

  function drawMarks(world: World): void {
    whole.identity();
    for (const m of world.marks) {
      const fade = Math.min(1, m.left / 2);
      if (m.type === 'puddle' || m.type === 'ash') {
        part.compose(spot.set(m.x, 0.02, m.z), still, big.set(m.size * 1.25, 1, m.size * 1.25));
        spots.add(part, m.type === 'puddle' ? puddle : ash, 0.8 * fade);
      } else if (m.type === 'ball') {
        color.copy(powerColors[m.power!]);
        const r = 0.45 * fade;
        ball(m.x, 0.65 + 0.15 * Math.sin(world.time * 4), m.z, r, r, r, 1);
      } else if (m.type === 'stump') {
        color.copy(bark);
        ball(m.x, 0.1, m.z, 0.5, 0.35, 0.5, 0);
      } else {
        color.copy(bark);
        ball(m.x, 0.1, m.z, 0.6, 0.14, 0.16, 0);
        ball(m.x, 0.1, m.z, 0.16, 0.14, 0.6, 0);
      }
    }
  }

  function draw(world: World, between: number, aimedAt: Body | null): void {
    tip(world);
    const dt = Math.min(Math.max(world.time - lastTime, 0), 0.05);
    lastTime = world.time;
    const [gx, gy, gz] = gravityNow(world);
    balls.begin(); blocks.begin(); spots.begin();
    drawMarks(world);
    for (const b of world.bodies) {
      drawBody(world, b, between, dt, b === aimedAt);
      if (place.y <= 0) continue;
      // Straight down as you see it, which is where gravity points.
      const k = place.y / -gy;
      const held = b.id === world.hand?.id;
      spot.set(place.x + gx * k, 0.03, place.z + gz * k);
      part.compose(spot, still, big.set(b.reach, 1, b.reach));
      spots.add(part, shadow, held ? 0.6 : 0.45 / (1 + place.y * 0.12));
    }
    if (shown.size > 200) {
      const alive = new Set(world.bodies.map((b) => b.id));
      for (const id of shown.keys()) if (!alive.has(id)) shown.delete(id);
    }
    balls.end(); blocks.end(); spots.end();
    puffs.draw(world);
    renderer.render(scene, camera);
  }

  const seen = new THREE.Vector3();
  function thingAt(world: World, px: number, py: number, extra: number): Body | null {
    tip(world);
    const perUnit = height / (2 * Math.tan((camera.fov * Math.PI) / 360)); // pixels, 1 unit away
    let best: Body | null = null, bestGap = extra, bestFar = Infinity;
    for (const b of world.bodies) {
      if (b.leaving || b.y < -6) continue;
      to.set(b.qx, b.qy, b.qz, b.qw);
      for (const p of b.balls) {
        seen.set(p.x, p.y, p.z).applyQuaternion(to);
        seen.x += b.x; seen.y += b.y; seen.z += b.z;
        island.localToWorld(seen);
        const far = seen.distanceTo(camera.position);
        seen.project(camera);
        const gap = Math.max(0, Math.hypot(
          (seen.x * 0.5 + 0.5) * width - px, (0.5 - seen.y * 0.5) * height - py,
        ) - (p.r * perUnit) / far);
        if (gap < bestGap || (gap === bestGap && far < bestFar)) {
          best = b; bestGap = gap; bestFar = far;
        }
      }
    }
    return best;
  }

  const from = new THREE.Vector3(), way = new THREE.Vector3(), ahead = new THREE.Vector3();
  /** A line from the camera through a pixel, as the island sees it. */
  function aim(world: World, px: number, py: number): void {
    tip(world);
    from.copy(camera.position);
    way.set((px / width) * 2 - 1, 1 - (py / height) * 2, 0.5).unproject(camera).sub(from).normalize();
    to.copy(island.quaternion).invert();
    from.applyQuaternion(to); way.applyQuaternion(to);
  }

  function handPoint(world: World, px: number, py: number, reach: number): Point {
    aim(world, px, py);
    ahead.set(-Math.sin(yaw), 0, -Math.cos(yaw)).applyQuaternion(to).setY(0).normalize();

    // The spot on the ground under the finger. The thing hangs above it, so
    // the finger does not hide it and it lands where you point.
    let far = way.y < -1e-4 ? -from.y / way.y : Infinity;
    if (far === Infinity || from.dot(ahead) + way.dot(ahead) * far > FAR_SIDE) {
      far = (FAR_SIDE - from.dot(ahead)) / way.dot(ahead);
    }
    from.addScaledVector(way, far);
    const pixels = height / (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.length());
    const up = Math.min(Math.max(2.5, 44 / (pixels * Math.cos(pitch))), 5) + reach * 0.5;
    return [from.x, from.y + up, from.z];
  }

  function groundAt(world: World, px: number, py: number): { x: number; z: number } | null {
    aim(world, px, py);
    if (way.y > -1e-4) return null;
    from.addScaledVector(way, -from.y / way.y);
    return Math.hypot(from.x, from.z) <= ISLAND_RADIUS ? { x: from.x, z: from.z } : null;
  }

  return {
    resize, draw, thingAt, handPoint, groundAt,
    turn(dx, dy) {
      yaw -= dx * 0.006;
      pitch = Math.min(Math.max(pitch + dy * 0.005, 0.2), 1.35);
      placeCamera();
    },
    zoom(times) {
      zoomed = Math.min(Math.max(zoomed * times, 0.6), 4);
      placeCamera();
    },
  };
}
