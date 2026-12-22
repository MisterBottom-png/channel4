import * as THREE from 'three';
import { ISLAND_RADIUS } from '../data/numbers.ts';

// What all shaders share: noise, the sky, one sun and one shadow picture.

export const TO_SUN = new THREE.Vector3(-0.5, 0.78, 0.42).normalize();
const SHADOW_SIZE = 1024;
const REACH = ISLAND_RADIUS + 1.5;

/** The same numbers for every shader. Changing one here changes it everywhere. */
export const shared = {
  time: { value: 0 },
  sunView: { value: new THREE.Matrix4() },
  sunPicture: { value: null as THREE.Texture | null },
  shadows: { value: 1 }, // 0 on a slow phone
  moon: { value: 0 }, // 1 when the moon is on
};

export const noiseCode = /* glsl */ `
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float noise(vec3 p) { // smooth enough for clay: two flat noises, slid over each other
    float z = floor(p.z), f = fract(p.z); f = f * f * (3.0 - 2.0 * f);
    return mix(noise(p.xy + z * vec2(17.3, 9.1)), noise(p.xy + (z + 1.0) * vec2(17.3, 9.1)), f);
  }`;

/** Colour from top to bottom, and slow clouds above and far below. */
export const skyCode = /* glsl */ `
  uniform float moon;
  vec3 skyAt(vec3 way, float t) {
    float up = way.y;
    vec3 c = up > 0.0
      ? mix(vec3(0.89, 0.95, 0.95), vec3(0.48, 0.76, 0.93), pow(up, 0.55))
      : mix(vec3(0.89, 0.95, 0.95), vec3(0.62, 0.84, 0.94), pow(-up, 0.6));
    vec2 p = way.xz / (abs(up) + (up > 0.0 ? 0.12 : 0.55)) * (up > 0.0 ? 1.1 : 3.4) + vec2(t * 0.012, t * 0.004);
    // Bent and turned layers, or you would see squares.
    mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
    p += 0.45 * vec2(noise(turn * p * 1.3 + 11.0), noise(turn * p * 1.3 + 27.0));
    float f = noise(p) * 0.52 + noise(turn * p * 2.1 + 3.7) * 0.3 + noise(turn * turn * p * 4.3 + 8.1) * 0.18;
    float cloud = smoothstep(0.5, 0.68, f);
    vec3 white = mix(vec3(0.86, 0.92, 0.97), vec3(0.98, 0.99, 0.99), smoothstep(0.5, 0.8, f));
    c = mix(c, white, cloud * 0.75 * smoothstep(0.02, 0.25, abs(up)));
    if (moon < 0.01) return c;
    // A soft evening with a few stars, still light enough to see everything.
    vec3 late = c * mix(vec3(0.62, 0.62, 0.86), vec3(0.36, 0.42, 0.74), clamp(abs(up) * 1.6, 0.0, 1.0));
    vec2 s = way.xz / (abs(up) + 0.3) * 9.0, f2 = fract(s) - 0.5;
    late += vec3(1.0, 0.96, 0.8) * step(0.86, hash(floor(s))) * smoothstep(0.06, 0.02, length(f2)) * (1.0 - cloud) * smoothstep(0.05, 0.3, abs(up));
    return mix(c, late, moon);
  }`;

/** `lit` gives soft light, and things far below fade into the clouds. */
export const lightCode = /* glsl */ `
  uniform float time;
  uniform mat4 sunView;
  uniform highp sampler2DShadow sunPicture;
  uniform float shadows;
  const vec3 SUN = vec3(${TO_SUN.toArray().map((n) => n.toFixed(4)).join(', ')});
  float sunAt(vec3 place, vec3 n) {
    if (shadows < 0.5) return 1.0;
    vec4 s = sunView * vec4(place + n * 0.07, 1.0);
    vec3 p = s.xyz * 0.5 + 0.5;
    if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 1.0;
    float e = 1.1 / ${SHADOW_SIZE.toFixed(1)}, sum = 0.0;
    p.z -= 0.0012;
    sum += texture(sunPicture, p + vec3(-e, -e * 0.4, 0));
    sum += texture(sunPicture, p + vec3(e * 0.4, -e, 0));
    sum += texture(sunPicture, p + vec3(e, e * 0.4, 0));
    sum += texture(sunPicture, p + vec3(-e * 0.4, e, 0));
    return sum * 0.25;
  }
  // Colours are squared before light is added and rooted after, which keeps them warm.
  vec3 lit(vec3 color, vec3 n, vec3 place, vec3 eye, float fold, float shine) {
    float facing = dot(n, SUN);
    float sun = smoothstep(-0.25, 0.95, facing) * mix(0.25, 1.0, sunAt(place, n) * step(-0.2, facing));
    vec3 soft = mix(vec3(0.40, 0.36, 0.34), vec3(0.52, 0.60, 0.72), n.y * 0.5 + 0.5);
    vec3 c = color * (soft * mix(0.45, 1.0, fold) + vec3(1.0, 0.93, 0.80) * sun * 0.86 * mix(0.75, 1.0, fold));
    float edge = 1.0 - max(dot(n, eye), 0.0);
    c += (color + 0.08) * edge * edge * edge * 0.45 * (0.4 + 0.6 * sun);
    vec3 half_ = normalize(SUN + eye);
    float spot = max(dot(n, half_), 0.0);
    c += shine * (0.9 * pow(spot, 90.0) + 0.16 * pow(spot, 12.0)) * (0.35 + 0.65 * sun);
    return c;
  }
  vec3 fadeDown(vec3 color, vec3 place) {
    if (place.y > -6.0) return color;
    return mix(color, skyAt(normalize(place - cameraPosition), time), smoothstep(-6.0, -23.0, place.y));
  }`;

/** One sun that looks at the island and writes down how far away everything is. */
export function makeSun(renderer: THREE.WebGLRenderer): { draw(scene: THREE.Scene, shader: THREE.Material): void } {
  const picture = new THREE.WebGLRenderTarget(SHADOW_SIZE, SHADOW_SIZE);
  const depth = new THREE.DepthTexture(SHADOW_SIZE, SHADOW_SIZE);
  depth.compareFunction = THREE.LessEqualCompare;
  depth.minFilter = depth.magFilter = THREE.LinearFilter;
  picture.depthTexture = depth;
  const sun = new THREE.OrthographicCamera(-REACH, REACH, REACH, -REACH, 5, 75);
  sun.position.copy(TO_SUN).multiplyScalar(42);
  sun.lookAt(0, 0, 0);
  sun.updateMatrixWorld();
  sun.layers.set(1); // only what is on layer 1 makes a shadow
  shared.sunView.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse);
  return {
    draw(scene, shader) {
      if (shared.shadows.value < 0.5) return;
      scene.overrideMaterial = shader;
      shared.sunPicture.value = null; // it cannot be read while it is being drawn
      renderer.setRenderTarget(picture);
      renderer.clear();
      renderer.render(scene, sun);
      renderer.setRenderTarget(null);
      shared.sunPicture.value = depth;
      scene.overrideMaterial = null;
    },
  };
}
