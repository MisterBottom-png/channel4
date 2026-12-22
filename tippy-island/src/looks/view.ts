import * as THREE from 'three';
import { ISLAND_RADIUS, MAX_THINGS } from '../data/numbers.ts';
import { thing, things } from '../data/things.ts';
import { gravityNow, tiltDegrees } from '../physics/tilt.ts';
import type { Point } from '../physics/grab.ts';
import type { Body, World } from '../world/world.ts';
import { greyFor, greyShader, islandShader, islandShape, roundBlock, shadowShader, SKY } from './shapes.ts';

// Things on their way down are still drawn, so leave room for more than 30.
const MOST_BODIES = MAX_THINGS * 3;
const MOST_BALLS = MOST_BODIES * 4;
const FAR_SIDE = 14; // behind this, moving your finger up lifts instead of moving away

/** Many copies of one shape, drawn in one go. */
class Copies {
  mesh: THREE.InstancedMesh;
  private grey: THREE.InstancedBufferAttribute;
  private count = 0;
  private most: number;
  constructor(shape: THREE.BufferGeometry, shader: THREE.ShaderMaterial, most: number) {
    this.most = most;
    this.grey = new THREE.InstancedBufferAttribute(new Float32Array(most), 1);
    shape.setAttribute('grey', this.grey);
    this.mesh = new THREE.InstancedMesh(shape, shader, most);
    this.mesh.frustumCulled = false;
  }
  begin(): void { this.count = 0; }
  add(m: THREE.Matrix4, grey: number): void {
    if (this.count >= this.most) return;
    this.mesh.setMatrixAt(this.count, m);
    this.grey.setX(this.count++, grey);
  }
  end(): void {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.grey.needsUpdate = true;
  }
}

export interface View {
  resize(): void;
  draw(world: World, between: number): void;
  turn(dx: number, dy: number): void;
  zoom(times: number): void;
  /** The nearest thing to a finger, if one is within `extra` pixels. */
  thingAt(world: World, px: number, py: number, extra: number): Body | null;
  /** Where a thing held by a finger at this pixel should hang, as the island sees it. */
  handPoint(world: World, px: number, py: number, reach: number): Point;
}

export function makeView(canvas: HTMLCanvasElement): View {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(SKY);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 5, 260);
  const island = new THREE.Group(); // the whole finished picture tips together
  scene.add(island);
  island.add(new THREE.Mesh(islandShape(), islandShader()));

  const block = things.house.block;
  const balls = new Copies(new THREE.SphereGeometry(1, 20, 14), greyShader(), MOST_BALLS);
  const blocks = new Copies(roundBlock(block.half, block.round), greyShader(), MOST_BODIES);
  const spots = new Copies(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), shadowShader(), MOST_BODIES);
  spots.mesh.renderOrder = 1;
  island.add(balls.mesh, blocks.mesh, spots.mesh);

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
    camera.setViewOffset(width, height, 0, height * 0.05, width, height);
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

  const place = new THREE.Vector3(), turned = new THREE.Quaternion(), to = new THREE.Quaternion();
  const big = new THREE.Vector3(), spot = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const whole = new THREE.Matrix4(), part = new THREE.Matrix4();

  function draw(world: World, between: number): void {
    tip(world);
    const [gx, gy, gz] = gravityNow(world);
    balls.begin(); blocks.begin(); spots.begin();
    for (const b of world.bodies) {
      const o = b.old;
      place.set(o.x, o.y, o.z).lerp(spot.set(b.x, b.y, b.z), between);
      turned.set(o.qx, o.qy, o.qz, o.qw).slerp(to.set(b.qx, b.qy, b.qz, b.qw), between);
      whole.compose(place, turned, one);

      const spec = thing(b.kind), grey = greyFor(b.weight);
      if (spec.block) {
        part.makeTranslation(0, spec.block.y - b.middle, 0).premultiply(whole);
        blocks.add(part, grey);
      }
      for (let i = spec.block?.covers ?? 0; i < b.balls.length; i++) {
        const ball = b.balls[i]!;
        part.compose(spot.set(ball.x, ball.y, ball.z), to.identity(), big.setScalar(ball.r));
        balls.add(part.premultiply(whole), grey);
      }
      if (place.y > 0) {
        // Straight down as you see it, which is where gravity points.
        const k = place.y / -gy;
        const held = b.id === world.hand?.id;
        spot.set(place.x + gx * k, 0.03, place.z + gz * k);
        part.compose(spot, to.identity(), big.set(b.reach, 1, b.reach));
        spots.add(part, held ? 0.6 : 0.5 / (1 + place.y * 0.12));
      }
    }
    balls.end(); blocks.end(); spots.end();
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
      for (const ball of b.balls) {
        seen.set(ball.x, ball.y, ball.z).applyQuaternion(to);
        seen.x += b.x; seen.y += b.y; seen.z += b.z;
        island.localToWorld(seen);
        const far = seen.distanceTo(camera.position);
        seen.project(camera);
        const gap = Math.max(0, Math.hypot(
          (seen.x * 0.5 + 0.5) * width - px, (0.5 - seen.y * 0.5) * height - py,
        ) - (ball.r * perUnit) / far);
        if (gap < bestGap || (gap === bestGap && far < bestFar)) {
          best = b; bestGap = gap; bestFar = far;
        }
      }
    }
    return best;
  }

  const from = new THREE.Vector3(), way = new THREE.Vector3(), ahead = new THREE.Vector3();
  function handPoint(world: World, px: number, py: number, reach: number): Point {
    tip(world);
    from.copy(camera.position);
    way.set((px / width) * 2 - 1, 1 - (py / height) * 2, 0.5).unproject(camera).sub(from).normalize();
    ahead.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    to.copy(island.quaternion).invert();
    from.applyQuaternion(to); way.applyQuaternion(to); ahead.applyQuaternion(to).setY(0).normalize();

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

  return {
    resize, draw, thingAt, handPoint,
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
