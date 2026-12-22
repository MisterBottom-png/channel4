import * as THREE from 'three';
import { ISLAND_RADIUS, PHOTO_SIZE } from '../data/numbers.ts';
import type { Kind } from '../data/things.ts';
import type { Point } from '../physics/grab.ts';
import { tiltDegrees } from '../physics/tilt.ts';
import type { Scene } from '../stickers/photo.ts';
import type { Body, World } from '../world/world.ts';
import { Cast } from './cast.ts';
import { Flat, islandMeshes, Traces } from './ground.ts';
import { makeSun, shared } from './light.ts';
import { depthShader, mainShader } from './mainShader.ts';
import { Puffs } from './puffs.ts';
import { recipes } from './shapes.ts';
import { skyMesh } from './sky.ts';

const FAR_SIDE = 14; // behind this, moving your finger up lifts instead of moving away

export interface View {
  resize(): void;
  /** Makes the picture one step simpler, for a slow phone. */
  simpler(): void;
  /** A picture of one thing, for the shelf. */
  picture(kind: Kind): string;
  /** A photo with a second camera, of what was drawn last. Gives a JPEG as text. */
  photo(world: World, scene: Scene): Promise<string>;
  /** Where you see a thing now, in pixels. */
  screenAt(b: Body): { x: number; y: number };
  /** What the last picture cost. */
  cost(): { calls: number; triangles: number };
  draw(world: World, between: number, aimedAt: Body | null): void;
  turn(dx: number, dy: number): void;
  zoom(times: number): void;
  /** Where a sound comes from: -1 is far left, 1 far right; near is 1 at the normal distance. */
  hear(x: number, y: number, z: number): { side: number; near: number };
  /** The nearest thing to a finger, if one is within `extra` pixels. */
  thingAt(world: World, px: number, py: number, extra: number): Body | null;
  /** Where a thing held by a finger at this pixel should hang, as the island sees it. */
  handPoint(world: World, px: number, py: number, reach: number): Point;
  /** The spot on the grass at this pixel, or null if it is past the edge. */
  groundAt(world: World, px: number, py: number): { x: number; z: number } | null;
}

export function makeView(canvas: HTMLCanvasElement): View {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.info.autoReset = false;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 5, 260);
  const island = new THREE.Group(); // the whole finished picture tips together
  scene.add(skyMesh(), island);

  const main = mainShader(), sun = makeSun(renderer), onlyDepth = depthShader();
  const cast = new Cast(main), puffs = new Puffs(main), flat = new Flat(), traces = new Traces();
  const ground = islandMeshes();
  island.add(...ground, flat.mesh, ...cast.meshes, ...puffs.meshes);
  let simple = 0; // steps down on a slow phone

  let yaw = 0.5, pitch = 0.5, zoomed = 1, width = 1, height = 1;

  function placeCamera(): void {
    // Far enough away that the island just fits, sideways and up-down.
    const up = Math.tan((camera.fov * Math.PI) / 360);
    const fit = Math.max((ISLAND_RADIUS + 0.6) / (up * camera.aspect), (ISLAND_RADIUS + 3) / up);
    const far = fit / zoomed;
    normalFar = fit;
    camera.position.set(
      Math.sin(yaw) * Math.cos(pitch) * far,
      Math.sin(pitch) * far,
      Math.cos(yaw) * Math.cos(pitch) * far,
    );
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
  }

  const ear = new THREE.Vector3();
  let normalFar = 1;
  function hear(x: number, y: number, z: number): { side: number; near: number } {
    ear.set(x, y, z).applyMatrix4(island.matrixWorld);
    const near = Math.min(Math.max((normalFar / ear.distanceTo(camera.position)) ** 1.2, 0.3), 1.6);
    return { side: Math.min(Math.max(ear.project(camera).x, -1), 1), near };
  }

  function resize(): void {
    width = canvas.clientWidth || 1; height = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * (simple > 0 ? 0.7 : 1));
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
    island.position.y = cast.shake * Math.sin(world.time * 42);
    island.updateMatrixWorld();
  }

  const to = new THREE.Quaternion();
  let lastTime = 0, shownWorld: World | null = null;

  function draw(world: World, between: number, aimedAt: Body | null): void {
    if (world !== shownWorld) { // a new island
      shownWorld = world;
      lastTime = world.time;
      cast.forget(); puffs.forget(); traces.forget();
    }
    const dt = Math.min(Math.max(world.time - lastTime, 0), 0.05);
    lastTime = world.time;
    shared.time.value = world.time % 1000;
    shared.moon.value += ((world.moon ? 1 : 0) - shared.moon.value) * Math.min(1, dt * 3);
    cast.shake *= Math.exp(-dt * 9);
    cast.begin();
    flat.begin();
    traces.draw(world, flat);
    cast.drawMarks(world, flat);
    for (const b of world.bodies) cast.drawBody(world, b, between, dt, b === aimedAt, flat, puffs);
    cast.tidy(world);
    cast.end();
    flat.end();
    puffs.draw(world);
    tip(world);
    renderer.info.reset();
    sun.draw(scene, onlyDepth);
    renderer.render(scene, camera);
  }

  /** Draws one thing alone, and reads the picture back. */
  function picture(kind: Kind): string {
    const wide = 168, target = new THREE.WebGLRenderTarget(wide, wide, { samples: 4 });
    const { top } = recipes[kind].face;
    const eye = new THREE.PerspectiveCamera(24, 1, 0.5, 60), far = 0.5 + top * 2.95;
    eye.position.set(far * 0.62, top * 0.5 + far * 0.38, far * 0.78);
    eye.lookAt(0, top * 0.48, kind === 'wolf' ? 0.1 : 0);
    const others = [scene.children[0]!, ...ground, flat.mesh, ...puffs.meshes], shadows = shared.shadows.value;
    for (const o of others) o.visible = false;
    shared.shadows.value = 0;
    island.quaternion.identity(); island.position.set(0, 0, 0);
    cast.drawAlone(kind);
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, eye);
    const dots = new Uint8Array(wide * wide * 4);
    renderer.readRenderTargetPixels(target, 0, 0, wide, wide, dots);
    renderer.setRenderTarget(null);
    for (const o of others) o.visible = true;
    shared.shadows.value = shadows;
    target.dispose();

    const paper = document.createElement('canvas');
    paper.width = paper.height = wide;
    const pen = paper.getContext('2d')!, image = pen.createImageData(wide, wide);
    for (let y = 0; y < wide; y++) image.data.set(dots.subarray((wide - 1 - y) * wide * 4, (wide - y) * wide * 4), y * wide * 4);
    // Soft edges come back mixed with black, so take the black out again.
    for (let i = 0; i < image.data.length; i += 4) {
      const a = image.data[i + 3]! / 255;
      if (a > 0 && a < 1) for (let c = 0; c < 3; c++) image.data[i + c] = Math.min(255, image.data[i + c]! / a);
    }
    pen.putImageData(image, 0, 0);
    return paper.toDataURL();
  }

  const lens = new THREE.PerspectiveCamera(34, 1, 0.5, 260);
  let film: THREE.WebGLRenderTarget | null = null;

  /** From the side you look from, but turned if somebody stands in the way. */
  function placeLens(world: World, s: Scene): void {
    const far = (s.wide / Math.sin((lens.fov * Math.PI) / 360)) * 1.02;
    const middle = new THREE.Vector3(s.x, s.y, s.z), off = Math.hypot(s.x, s.z), over = off > ISLAND_RADIUS - 1 && s.y < 0.3;
    let best = Infinity;
    const eye = new THREE.Vector3(), spot = new THREE.Vector3(), line = new THREE.Vector3();
    for (const turned of [0, 0.5, -0.5, 1, -1, 2, -2, 3.1]) {
      // What falls past the edge is seen from outside.
      const angle = (over && off > 1 ? Math.atan2(s.x, s.z) : yaw) + turned, up = over ? 0.42 : s.wide > 7 ? 0.62 : 0.38;
      eye.set(Math.sin(angle) * Math.cos(up), Math.sin(up), Math.cos(angle) * Math.cos(up)).multiplyScalar(far).add(middle);
      let bad = Math.abs(turned) * 0.2;
      if (s.faces) bad += 0.8 * Math.max(0, 0.75 - s.faces.x * Math.sin(angle) - s.faces.z * Math.cos(angle));
      line.copy(middle).sub(eye).normalize();
      for (const b of world.bodies) {
        spot.set(b.x, b.y, b.z);
        if (spot.distanceTo(middle) < s.wide) continue; // it belongs to the photo
        const along = spot.sub(eye).dot(line);
        if (along < 0 || along > far - s.wide * 0.7) continue;
        const beside = Math.sqrt(Math.max(spot.lengthSq() - along * along, 0));
        bad += Math.max(0, 1 - beside / (b.reach + s.wide * 0.5)) * 3;
      }
      if (bad < best) { best = bad; lens.position.copy(eye); }
    }
    island.localToWorld(lens.position);
    lens.up.set(0, 1, 0);
    lens.lookAt(island.localToWorld(middle));
    lens.updateMatrixWorld();
  }

  async function photo(world: World, s: Scene): Promise<string> {
    const wide = PHOTO_SIZE;
    film ??= new THREE.WebGLRenderTarget(wide, wide, { samples: 4 });
    placeLens(world, s);
    renderer.setRenderTarget(film);
    renderer.clear();
    renderer.render(scene, lens);
    renderer.setRenderTarget(null);
    const dots = new Uint8Array(wide * wide * 4);
    await renderer.readRenderTargetPixelsAsync(film, 0, 0, wide, wide, dots); // does not stop the game
    const paper = document.createElement('canvas');
    paper.width = paper.height = wide;
    const pen = paper.getContext('2d')!, image = pen.createImageData(wide, wide);
    for (let y = 0; y < wide; y++) image.data.set(dots.subarray((wide - 1 - y) * wide * 4, (wide - y) * wide * 4), y * wide * 4);
    pen.putImageData(image, 0, 0);
    return paper.toDataURL('image/jpeg', 0.82);
  }

  function screenAt(b: Body): { x: number; y: number } {
    seen.set(b.x, b.y, b.z);
    island.localToWorld(seen).project(camera);
    return { x: (seen.x * 0.5 + 0.5) * width, y: (0.5 - seen.y * 0.5) * height };
  }

  function simpler(): void {
    if (simple >= 3) return;
    simple++;
    if (simple === 1) resize();
    if (simple === 2) puffs.part = 0.5;
    if (simple === 3) shared.shadows.value = 0; // the soft round ones stay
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
    resize, simpler, picture, photo, screenAt, draw, thingAt, handPoint, groundAt, hear,
    cost: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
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
