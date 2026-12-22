import * as THREE from 'three';
import { ISLAND_DEPTH, ISLAND_RADIUS } from '../data/numbers.ts';
import type { World } from '../world/world.ts';
import { glslColor } from './mainShader.ts';
import { lightCode, noiseCode, shared, skyCode } from './light.ts';
import { drawPuddle } from './water.ts';

/** Grass with a soft lip on top, layers of earth and rock below. */
function islandShape(): THREE.BufferGeometry {
  const R = ISLAND_RADIUS;
  const line: [number, number][] = [
    [0, 0], [4, 0], [8, 0], [R - 0.5, 0], [R - 0.1, -0.03], [R + 0.14, -0.16], [R + 0.2, -0.36], [R + 0.08, -0.55], [R - 0.35, -0.66],
    [R - 0.75, -0.72], [R - 0.9, -1.1], [R - 1.5, -1.6], [R - 2.5, -2.1], [R - 3.1, -2.7], [R - 4.9, -3.7], [R - 6, -4.6], [R - 8, -6], [R - 9.4, -7.1], [R - 10.9, -8.2], [0, -ISLAND_DEPTH],
  ];
  const shape = new THREE.LatheGeometry(line.map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 88);
  const at = shape.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i), angle = Math.atan2(z, x), out = Math.hypot(x, z);
    if (y > -0.1 || out < 1e-4) continue;
    // The lip hangs down in soft waves, and the rock is lumpy.
    if (y > -0.7) { at.setY(i, y - 0.16 * Math.max(0, Math.sin(angle * 13) + 0.6 * Math.sin(angle * 7 + 2)) * Math.min(1, -y * 2)); continue; }
    const bump = 1 + (0.06 * Math.sin(angle * 5 + y * 1.3) + 0.05 * Math.sin(angle * 9 - y * 2.1) - 0.05) * Math.min(1, -y / 2);
    at.setX(i, x * bump); at.setZ(i, z * bump);
  }
  shape.computeVertexNormals();
  return shape;
}

/** Little tufts of grass and a few flowers, all in one shape. */
function tuftShape(): THREE.BufferGeometry {
  const place: number[] = [], normal: number[] = [], tint: number[] = [];
  let luck = 7;
  const any = (low: number, high: number): number => { luck = (luck * 16807) % 2147483647; return low + (luck / 2147483647) * (high - low); };
  const blade = (x: number, z: number, lean: number, way: number, high: number, wide: number, c: readonly number[]): void => {
    // A small pointed leaf with three sides.
    const tx = x + Math.cos(way) * lean, tz = z + Math.sin(way) * lean;
    for (let s = 0; s < 3; s++) {
      const a = way + (s * Math.PI * 2) / 3, b = a + (Math.PI * 2) / 3;
      place.push(x + Math.cos(b) * wide, 0, z + Math.sin(b) * wide, x + Math.cos(a) * wide, 0, z + Math.sin(a) * wide, tx, high, tz);
      for (const [n, up] of [[b, 0.6], [a, 0.6], [(a + b) / 2, 1]] as const) normal.push(Math.cos(n) * 0.5, up, Math.sin(n) * 0.5);
      for (const k of [0.8, 0.8, 1.12]) tint.push(c[0]! * k, c[1]! * k, c[2]! * k);
    }
  };
  for (let i = 0; i < 85; i++) {
    const out = Math.sqrt(any(0.02, 1)) * (ISLAND_RADIUS - 0.6), angle = any(0, Math.PI * 2);
    const x = Math.cos(angle) * out, z = Math.sin(angle) * out;
    if (i % 6 === 0) {
      const c = [[1, 0.97, 0.9], [1, 0.82, 0.3], [1, 0.62, 0.68]][(i / 6) % 3]!;
      blade(x, z, 0, 0, 0.16, 0.03, [0.42, 0.68, 0.3]);
      for (let k = 0; k < 5; k++) blade(x + Math.cos(k * 1.26) * 0.07, z + Math.sin(k * 1.26) * 0.07, 0.08, k * 1.26, 0.2, 0.055, c);
    } else for (let k = 0; k < 4; k++) blade(x + any(-0.1, 0.1), z + any(-0.1, 0.1), any(0.04, 0.14), any(0, 6.3), any(0.16, 0.32), 0.055, [0.42, 0.70, 0.28]);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(place, 3));
  shape.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  shape.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
  return shape;
}

const groundVertex = (more: string): string => /* glsl */ `
  varying vec3 vNormal, vPlace, vOwn, vTint;
  ${more}
  void main() {
    vNormal = mat3(modelMatrix) * normal; vOwn = position; vTint = ${more ? 'tint' : 'vec3(0.0)'};
    vec4 p = modelMatrix * vec4(position, 1.0);
    vPlace = p.xyz;
    gl_Position = projectionMatrix * viewMatrix * p;
  }`;

function groundShader(tufts: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: shared,
    side: tufts ? THREE.DoubleSide : THREE.FrontSide,
    vertexShader: groundVertex(tufts ? 'attribute vec3 tint;' : ''),
    fragmentShader: /* glsl */ `
      varying vec3 vNormal, vPlace, vOwn, vTint;
      ${noiseCode}
      ${skyCode}
      ${lightCode}
      void main() {
        vec3 n = normalize(vNormal), eye = normalize(cameraPosition - vPlace), c;
        ${tufts ? 'c = vTint;' : /* glsl */ `
        if (vOwn.y > -0.72) {
          // Two greens in soft patches.
          float patch_ = noise(vOwn.xz * 0.55) * 0.65 + noise(vOwn.xz * 1.7 + 4.0) * 0.35;
          c = mix(${glslColor('#7bb052')}, ${glslColor('#98c566')}, smoothstep(0.36, 0.62, patch_));
          c *= 0.96 + 0.08 * noise(vOwn.xz * 7.0);
          c *= mix(0.82, 1.0, smoothstep(-0.6, -0.1, vOwn.y));
        } else {
          float around = atan(vOwn.z, vOwn.x);
          float layer = vOwn.y + 0.35 * noise(vec2(around * 4.0, vOwn.y)) ;
          c = mix(${glslColor('#8d6a55')}, ${glslColor('#b5835a')}, smoothstep(-2.6, -2.3, layer));
          c = mix(c, ${glslColor('#7c7280')}, smoothstep(-4.3, -4.7, layer));
          c *= 0.88 + 0.24 * noise(vec2(around * 6.0, vOwn.y * 1.6));
          c *= mix(0.55, 1.0, smoothstep(-0.7, -1.8, vOwn.y));
        }`}
        vec3 l = lit(c * c, n, vPlace, eye, 1.0, 0.03);
        gl_FragColor = vec4(sqrt(l), 1.0);
      }`,
  });
}

export function islandMeshes(): THREE.Mesh[] {
  const tufts = new THREE.Mesh(tuftShape(), groundShader(true));
  return [new THREE.Mesh(islandShape(), groundShader(false)), tufts];
}

// ---- What lies flat on the grass: shadows, burnt and wet marks, puddles, ash and firelight.

export const flatMarks = { shadow: 0, burnt: 1, wet: 2, puddle: 3, ash: 4, light: 5 } as const;
const MOST_FLAT = 260;

export class Flat {
  mesh: THREE.InstancedMesh;
  private look = new THREE.InstancedBufferAttribute(new Float32Array(MOST_FLAT * 3), 3);
  private count = 0;
  private m = new THREE.Matrix4();
  constructor() {
    const shape = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    shape.setAttribute('look', this.look);
    this.mesh = new THREE.InstancedMesh(shape, new THREE.ShaderMaterial({
      uniforms: { time: shared.time },
      transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec3 look; // which mark, how strong, a number of its own
        varying vec2 vSpot; varying vec3 vPlace, vLook, vWorld;
        void main() {
          vec4 p = instanceMatrix * vec4(position, 1.0);
          vSpot = position.xz; vPlace = p.xyz; vLook = look;
          vWorld = (modelMatrix * p).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * p;
          gl_Position.z -= 0.0004 * gl_Position.w;
        }`,
      fragmentShader: /* glsl */ `
        uniform float time;
        varying vec2 vSpot; varying vec3 vPlace, vLook, vWorld;
        ${noiseCode}
        ${drawPuddle}
        void main() {
          if (length(vPlace.xz) > ${(ISLAND_RADIUS - 0.05).toFixed(2)}) discard;
          float r = length(vSpot), kind = floor(vLook.x + 0.5), much = vLook.y;
          if (kind < 0.5) { gl_FragColor = vec4(0.10, 0.16, 0.08, much * smoothstep(1.0, 0.3, r)); return; }
          if (kind > 4.5) { gl_FragColor = vec4(1.0, 0.50, 0.08, much * pow(max(0.0, 1.0 - r), 1.6)); return; }
          // A wavy edge, so a mark is never a perfect circle.
          float edge = 0.72 + 0.42 * (noise(normalize(vSpot + 1e-4) * 1.7 + vLook.z) - 0.35);
          if (kind > 2.5 && kind < 3.5) { gl_FragColor = puddleAt(r / edge, much); return; }
          float speck = noise(vPlace.xz * 3.1);
          float a = much * smoothstep(1.0, 0.45, r / edge + (speck - 0.5) * 0.5);
          vec3 c = kind < 1.5 ? vec3(0.12, 0.09, 0.07) : kind < 2.5 ? vec3(0.10, 0.30, 0.22) : mix(vec3(0.24, 0.22, 0.25), vec3(0.62, 0.60, 0.62), speck);
          gl_FragColor = vec4(c, a);
        }`,
    }), MOST_FLAT);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }
  begin(): void { this.count = 0; }
  add(kind: keyof typeof flatMarks, x: number, z: number, size: number, much: number, seed = 0): void {
    if (this.count >= MOST_FLAT || much <= 0) return;
    this.mesh.setMatrixAt(this.count, this.m.makeScale(size, 1, size).setPosition(x, 0.02, z));
    this.look.setXYZ(this.count++, flatMarks[kind], much, seed);
  }
  end(): void {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = this.look.needsUpdate = true;
  }
}

interface Trace { kind: 'burnt' | 'wet'; x: number; z: number; size: number; at: number }
const MOST_TRACES = 80;

/** Burnt and wet marks that things leave behind on the grass. They fade. */
export class Traces {
  private list: Trace[] = [];
  private next = 0;
  private leave(kind: Trace['kind'], x: number, z: number, size: number, now: number): void {
    const old = this.list.find((t) => t.kind === kind && Math.hypot(t.x - x, t.z - z) < Math.max(t.size, size) * 0.45);
    if (old) { old.at = now; old.size = Math.max(old.size, size); return; }
    this.list.push({ kind, x, z, size, at: now });
    if (this.list.length > MOST_TRACES) this.list.shift();
  }
  forget(): void { this.list = []; this.next = 0; }
  draw(world: World, flat: Flat): void {
    const now = world.time;
    if (now >= this.next) {
      this.next = now + 0.2;
      for (const b of world.bodies) {
        if (b.leaving || b.y > b.reach + 0.8 || b.y < 0) continue;
        if (b.powers.has('fire')) this.leave('burnt', b.x, b.z, b.reach * 0.85, now);
        else if (b.powers.has('water')) this.leave('wet', b.x, b.z, b.reach * 0.85, now);
      }
      for (const m of world.marks) if (m.type === 'campfire') this.leave('burnt', m.x, m.z, 1.1, now);
    }
    this.list = this.list.filter((t) => now - t.at < (t.kind === 'burnt' ? 25 : 10));
    for (const t of this.list) {
      const left = 1 - (now - t.at) / (t.kind === 'burnt' ? 25 : 10);
      flat.add(t.kind, t.x, t.z, t.size, (t.kind === 'burnt' ? 0.6 : 0.45) * Math.min(1, left * 1.6), t.x * 3 + t.z);
    }
  }
}
