import * as THREE from 'three';
import { ISLAND_DEPTH, ISLAND_RADIUS } from '../data/numbers.ts';

/** A box with half sizes `half` and corners as round as `round`. */
export function roundBlock(half: [number, number, number], round: number): THREE.BufferGeometry {
  const box = new THREE.BoxGeometry(half[0] * 2, half[1] * 2, half[2] * 2, 7, 7, 7);
  const place = box.getAttribute('position'), normal = box.getAttribute('normal');
  const p = new THREE.Vector3(), inner = new THREE.Vector3();
  const flat = new THREE.Vector3(half[0] - round, half[1] - round, half[2] - round);
  for (let i = 0; i < place.count; i++) {
    p.fromBufferAttribute(place, i);
    inner.copy(p).clamp(flat.clone().negate(), flat);
    p.sub(inner).normalize();
    normal.setXYZ(i, p.x, p.y, p.z);
    place.setXYZ(i, inner.x + p.x * round, inner.y + p.y * round, inner.z + p.z * round);
  }
  return box;
}

/** Flat on top, a cone below: the same shape the physics uses. */
export function islandShape(): THREE.BufferGeometry {
  const outline = [
    new THREE.Vector2(0, -ISLAND_DEPTH),
    new THREE.Vector2(ISLAND_RADIUS, 0),
    new THREE.Vector2(ISLAND_RADIUS, 0),
    new THREE.Vector2(0, 0),
  ];
  const shape = new THREE.LatheGeometry(outline, 72).toNonIndexed();
  shape.computeVertexNormals();
  return shape;
}

// One small light for everything. Things far below fade into the sky.
const light = /* glsl */ `
  vec3 lit(vec3 color, vec3 n, float height, float glow) {
    float sun = clamp(dot(n, normalize(vec3(-0.45, 0.8, 0.4))) * 0.5 + 0.5, 0.0, 1.0);
    vec3 c = color * mix(vec3(0.52, 0.54, 0.64), vec3(1.05, 1.03, 0.98), sun * sqrt(sun));
    c = mix(c, color * 1.1, glow);
    return mix(vec3(SKY), c, smoothstep(-24.0, -7.0, height));
  }`;

export const SKY = '#bfe2f0';
const glsl = (hex: string): string =>
  [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(4)).join(',');
const defines = { SKY: glsl(SKY) };

/** Plain colours for now. `tint` is red, green, blue and glow. */
export function plainShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    defines,
    vertexShader: /* glsl */ `
      attribute vec4 tint;
      varying vec3 vNormal; varying vec4 vTint; varying float vHeight;
      void main() {
        mat4 m = modelMatrix * instanceMatrix;
        vec4 p = m * vec4(position, 1.0);
        mat3 t = mat3(m); // flat animals are stretched, so the normals need care
        vNormal = t * (normal / vec3(dot(t[0], t[0]), dot(t[1], t[1]), dot(t[2], t[2])));
        vTint = tint; vHeight = p.y;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vNormal; varying vec4 vTint; varying float vHeight;
      ${light}
      void main() { gl_FragColor = vec4(lit(vTint.rgb, normalize(vNormal), vHeight, vTint.a), 1.0); }`,
  });
}

export function islandShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    defines,
    vertexShader: /* glsl */ `
      varying vec3 vNormal, vPlace;
      void main() {
        vNormal = mat3(modelMatrix) * normal; vPlace = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    // Thin rings every 3 units show the middle and how far it tips.
    fragmentShader: /* glsl */ `
      varying vec3 vNormal, vPlace;
      ${light}
      void main() {
        vec3 color = vec3(${glsl('#a9805d')});
        if (vPlace.y > -0.01) {
          float r = length(vPlace.xz) / 3.0;
          float line = abs(fract(r - 0.5) - 0.5) / fwidth(r);
          color = mix(vec3(${glsl('#9ccb62')}), vec3(${glsl('#8dbd55')}), 1.0 - clamp(line - 0.4, 0.0, 1.0));
        }
        gl_FragColor = vec4(lit(color, normalize(vNormal), 0.0, 0.0), 1.0);
      }`,
  });
}

/** Soft spots on the ground: shadows, puddles and ash. `tint` ends in how strong it is. */
export function shadowShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec4 tint;
      varying vec2 vSpot; varying vec3 vPlace; varying vec4 vTint;
      void main() {
        vec4 p = instanceMatrix * vec4(position, 1.0);
        vSpot = position.xz; vPlace = p.xyz; vTint = tint;
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vSpot; varying vec3 vPlace; varying vec4 vTint;
      void main() {
        if (length(vPlace.xz) > ${ISLAND_RADIUS.toFixed(1)}) discard;
        gl_FragColor = vec4(vTint.rgb, vTint.a * smoothstep(1.0, 0.35, length(vSpot)));
      }`,
  });
}

/** Many copies of one shape, drawn in one go. */
export class Copies {
  mesh: THREE.InstancedMesh;
  private tint: THREE.InstancedBufferAttribute;
  private count = 0;
  private most: number;
  constructor(shape: THREE.BufferGeometry, shader: THREE.ShaderMaterial, most: number) {
    this.most = most;
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
    shape.setAttribute('tint', this.tint);
    this.mesh = new THREE.InstancedMesh(shape, shader, most);
    this.mesh.frustumCulled = false;
  }
  begin(): void { this.count = 0; }
  add(m: THREE.Matrix4, color: THREE.Color, last: number): void {
    if (this.count >= this.most) return;
    this.mesh.setMatrixAt(this.count, m);
    this.tint.setXYZW(this.count++, color.r, color.g, color.b, last);
  }
  end(): void {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.tint.needsUpdate = true;
  }
}

/** A plain colour, without three.js changing the numbers. */
export const plain = (hex: string): THREE.Color => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);
