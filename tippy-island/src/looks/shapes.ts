import * as THREE from 'three';
import { ISLAND_DEPTH, ISLAND_RADIUS } from '../data/numbers.ts';

// Everything is grey in step 1. Light things are light grey, heavy ones darker.
export function greyFor(weight: number): number {
  return 1 - 0.085 * Math.log(weight);
}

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

// One small light for all greys. Things far below fade into the sky.
const light = /* glsl */ `
  vec3 lit(float grey, vec3 n, float height) {
    float sun = clamp(dot(n, normalize(vec3(-0.45, 0.8, 0.4))) * 0.5 + 0.5, 0.0, 1.0);
    vec3 c = grey * mix(vec3(0.50, 0.51, 0.54), vec3(1.0), sun * sqrt(sun));
    return mix(vec3(SKY), c, smoothstep(-24.0, -7.0, height));
  }`;

export const SKY = '#dfe1e4';
const defines = {
  SKY: [1, 3, 5].map((i) => (parseInt(SKY.slice(i, i + 2), 16) / 255).toFixed(4)).join(','),
};

export function greyShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    defines,
    vertexShader: /* glsl */ `
      attribute float grey;
      varying vec3 vNormal; varying float vGrey, vHeight;
      void main() {
        mat4 m = modelMatrix * instanceMatrix;
        vec4 p = m * vec4(position, 1.0);
        vNormal = mat3(m) * normal; vGrey = grey; vHeight = p.y;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vNormal; varying float vGrey, vHeight;
      ${light}
      void main() { gl_FragColor = vec4(lit(vGrey, normalize(vNormal), vHeight), 1.0); }`,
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
        float grey = 0.42;
        if (vPlace.y > -0.01) {
          float r = length(vPlace.xz) / 3.0;
          float line = abs(fract(r - 0.5) - 0.5) / fwidth(r);
          grey = mix(0.54, 0.47, 1.0 - clamp(line - 0.4, 0.0, 1.0));
        }
        gl_FragColor = vec4(lit(grey, normalize(vNormal), 0.0), 1.0);
      }`,
  });
}

/** A soft dark spot under each thing, so you see where it will land. */
export function shadowShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float grey;
      varying vec2 vSpot; varying vec3 vPlace; varying float vDark;
      void main() {
        vec4 p = instanceMatrix * vec4(position, 1.0);
        vSpot = position.xz; vPlace = p.xyz; vDark = grey;
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vSpot; varying vec3 vPlace; varying float vDark;
      void main() {
        if (length(vPlace.xz) > ${ISLAND_RADIUS.toFixed(1)}) discard;
        gl_FragColor = vec4(0.12, 0.12, 0.16, vDark * smoothstep(1.0, 0.35, length(vSpot)));
      }`,
  });
}
