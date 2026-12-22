import * as THREE from 'three';
import { powerSpec } from '../data/powers.ts';
import { rgb } from './clay.ts';
import { lightCode, noiseCode, shared, skyCode } from './light.ts';

// One shader draws every thing with every power. Each thing sends a few
// numbers from 0 to 1, and the powers are painted over the clay in layers.

const color = (hex: string): string => `vec3(${rgb(hex).map((n) => n.toFixed(3)).join(', ')})`;

/** Legs, head, tail and wobble. The shadow uses it too. */
const moveCode = /* glsl */ `
  attribute vec3 bend; // leg, head, tail
  attribute vec4 feel; // bouncy, hot, aimed at, a number of its own
  attribute vec4 moves; // place in the walk, size of the steps, nod, wag
  attribute float cold;
  uniform float time;
  vec3 moved(vec3 p) {
    p.z += bend.x * sin(moves.x) * moves.y;
    p.y += max(0.0, bend.x * cos(moves.x)) * moves.y * 0.6;
    p.y += bend.y * moves.z;
    p.x += bend.z * moves.w;
    p.xz *= 1.0 + feel.x * 0.07 * sin(time * 13.0 + p.y * 3.2 + feel.w);
    return p;
  }`;

export function mainShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: /* glsl */ `
      attribute vec4 skin; // colour, folds
      attribute vec4 paint; // another colour, and how much of it
      attribute vec4 layers; // soot, wet, slime, fire
      varying vec3 vNormal, vPlace, vOwn, vFlat; varying vec4 vSkin; varying vec4 vLayers, vFeel; varying float vCold;
      ${moveCode}
      void main() {
        vec3 own = moved(position + normal * cold * (0.025 + 0.02 * sin(position.y * 9.0 + position.x * 7.0))); // ice is a shell around it
        mat4 m = modelMatrix * instanceMatrix;
        vec4 p = m * vec4(own, 1.0);
        mat3 t = mat3(m); // things are stretched, so the light needs care
        vNormal = mat3(cross(t[1], t[2]), cross(t[2], t[0]), cross(t[0], t[1])) * normal;
        vPlace = p.xyz;
        // Patterns are measured in units of the island, so a chicken gets a few big spots too.
        vOwn = position; vFlat = normal;
        vSkin = vec4(mix(skin.rgb, paint.rgb, paint.a), skin.a);
        vLayers = layers; vFeel = feel; vCold = cold;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      uniform float tall; // height of the shape
      varying vec3 vNormal, vPlace, vOwn, vFlat; varying vec4 vSkin, vLayers, vFeel; varying float vCold;
      ${noiseCode}
      ${skyCode}
      ${lightCode}
      void main() {
        vec3 n = normalize(vNormal), eye = normalize(cameraPosition - vPlace);
        float soot = vLayers.x, wet = vLayers.y, slime = vLayers.z, fire = vLayers.w;
        vec3 own = vOwn / tall * 3.0; // the same pattern on small and big things
        float up = clamp(vOwn.y / tall, 0.0, 1.0);
        float seed = vFeel.w * 1.7;

        // 1. Clay, with the marks of a thumb.
        float thumb = noise(own * 2.3 + seed);
        vec3 c = vSkin.rgb * (0.94 + 0.12 * thumb);
        c *= c;
        float shine = 0.07;
        vec3 glow = vec3(0.0);

        // Rubber: pink with pale bands, very shiny.
        if (vFeel.x > 0.01) {
          float band = smoothstep(0.35, 0.5, abs(fract(up * 2.4 + 0.1) - 0.5) * 1.3);
          vec3 rubber = mix(vec3(1.0, 0.16, 0.42), vec3(1.0, 0.62, 0.78), band);
          c = mix(c, rubber * (0.75 + 0.35 * dot(c, vec3(0.33))), vFeel.x * 0.82);
          shine = mix(shine, 1.0, vFeel.x);
        }

        // 2. Soot: black marks that grow from below.
        float rough = noise(own * 3.1 + seed + 5.0) * 0.65 + noise(own * 7.0 + seed) * 0.35;
        float front = soot * 1.5 - up * 0.8 - rough * 0.65; // above 0 is black
        float black = smoothstep(0.0, 0.09, front);
        c = mix(c, vec3(0.018, 0.015, 0.02), black * 0.95);
        shine *= 1.0 - black * 0.8;

        // 3. Wet: darker and shinier, with drops that run down.
        if (wet > 0.01) {
          c = mix(c, c * vec3(0.22, 0.42, 0.78) + vec3(0.0, 0.018, 0.075), wet * 0.95);
          vec2 q = vec2((abs(vFlat.x) > abs(vFlat.z) ? own.z + 5.0 : own.x) * 1.15 + seed, own.y * 1.25);
          float lane = floor(q.x * 1.6);
          q.y += time * (0.25 + 0.3 * hash(vec2(lane, 3.0))) + hash(vec2(lane, 7.0)) * 9.0;
          vec2 f = vec2(fract(q.x * 1.6) - 0.5, fract(q.y) - 0.5);
          f.y *= f.y > 0.0 ? 0.55 : 1.0;
          float bead = (1.0 - smoothstep(0.16, 0.24, length(f * vec2(0.8, 0.75)))) * step(0.3, hash(vec2(lane, floor(q.y)))) * wet;
          bead *= smoothstep(0.85, 0.6, abs(vFlat.y));
          c = mix(c, vec3(0.22, 0.58, 1.0), bead * 0.85);
          float dot_ = 1.0 - smoothstep(0.03, 0.08, length(f - vec2(-0.07, 0.05)));
          glow += vec3(0.8) * dot_ * bead;
          shine = mix(shine, 1.6, wet);
        }

        // 4. Slime: green, with drips that move down.
        if (slime > 0.01) {
          float around = atan(vOwn.x, vOwn.z) * 1.6 + seed;
          float lane = floor(around), side = abs(fract(around) - 0.5) * 2.0;
          float low = 0.58 - 0.38 * hash(vec2(lane, 1.0)) * (0.8 + 0.25 * sin(time * 1.3 + lane * 2.0));
          float cover = smoothstep(-0.02, 0.03, up - mix(low, 0.70, smoothstep(0.25, 0.95, side)));
          float thick = smoothstep(0.0, 0.09, up - mix(low, 0.70, smoothstep(0.25, 0.95, side))); // dark at its edge
          c = mix(c, mix(vec3(0.0, 0.20, 0.02), vec3(0.20, 0.86, 0.02), thick) * (0.8 + 0.4 * noise(own * 3.0 - vec3(0, time * 0.6, 0))), cover * slime * 0.97);
          glow += vec3(0.04, 0.16, 0.0) * thick * slime;
          shine = mix(shine, 1.5, cover * slime);
        }

        // 5. Ice: a blue shell with flat sides, white cracks and a bright edge. The clay still shows through.
        if (vCold > 0.01) {
          vec3 sides = normalize(floor(n * 2.2 + noise(own * 1.6 + seed) * 0.9) + 0.5);
          n = normalize(mix(n, sides, vCold * 0.55));
          float crack = smoothstep(0.045, 0.0, abs(noise(own * 1.7 + seed + 3.0) - 0.5)) + 0.6 * smoothstep(0.03, 0.0, abs(noise(own * 3.4 + seed) - 0.5));
          float edge = 1.0 - max(dot(n, eye), 0.0);
          c = mix(c, vec3(0.13, 0.50, 0.86) * (0.65 + 0.5 * dot(c, vec3(0.33))), vCold * 0.78);
          c = mix(c, vec3(0.86, 0.96, 1.0), vCold * clamp(crack * 0.7 + smoothstep(0.55, 0.95, up) * 0.45 * smoothstep(0.2, 0.7, n.y), 0.0, 1.0));
          glow += vCold * (vec3(0.05, 0.22, 0.36) * edge * edge * 1.6 + skyAt(reflect(-eye, n), 0.0) * 0.10);
          shine = mix(shine, 2.0, vCold);
        }

        // 6. Fire: orange glow and burning edges.
        if (fire > 0.01) {
          float flick = 0.8 + 0.2 * sin(time * 19.0 + seed * 9.0 + up * 4.0);
          float lick = noise(own * vec3(3.0, 2.0, 3.0) - vec3(0.0, time * 2.4, 0.0));
          float edge = exp(-abs(front - 0.02) * 16.0);
          float heat = smoothstep(0.35, 0.8, lick + 0.35 * (1.0 - up));
          glow += fire * flick * (vec3(1.0, 0.20, 0.015) * heat * mix(0.85, 0.5, black) + vec3(1.0, 0.42, 0.05) * edge * 1.1);
          c *= mix(vec3(1.0), vec3(1.2, 0.75, 0.3), fire); // everything looks warmer in firelight, never pink
          // What cannot burn glows red-hot from the inside.
          float crack = 1.0 - smoothstep(0.0, 0.16, abs(noise(own * 2.2 + seed) - 0.5));
          vec3 red = mix(vec3(0.85, 0.09, 0.01), vec3(1.0, 0.62, 0.10), crack);
          c = mix(c, red * 0.4, vFeel.y * fire);
          glow += red * vFeel.y * fire * flick * 0.8;
        }

        vec3 l = lit(c, n, vPlace, eye, vSkin.a, shine) + glow;
        float rim = 1.0 - max(dot(n, eye), 0.0);
        l = mix(l, vec3(1.0), vFeel.z * (0.35 + 0.65 * rim * rim)); // the thing you aim at
        gl_FragColor = vec4(fadeDown(sqrt(max(l, 0.0)), vPlace), 1.0);
      }`,
  });
}

/** Only how far away it is. The sun looks through this. */
export function depthShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { time: shared.time },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      ${moveCode}
      void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(moved(position), 1.0); }`,
    fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }',
  });
}

/** White eyes with a big pupil. `look` is where it looks (x, y), pupil size and how tired. */
export function eyeShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: /* glsl */ `
      attribute vec4 look;
      varying vec3 vNormal, vPlace, vOwn; varying vec4 vLook;
      void main() {
        mat4 m = modelMatrix * instanceMatrix;
        vec4 p = m * vec4(position, 1.0);
        mat3 t = mat3(m);
        vNormal = mat3(cross(t[1], t[2]), cross(t[2], t[0]), cross(t[0], t[1])) * normal;
        vPlace = p.xyz; vOwn = position; vLook = look;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vNormal, vPlace, vOwn; varying vec4 vLook;
      ${noiseCode}
      ${skyCode}
      ${lightCode}
      void main() {
        vec3 n = normalize(vNormal), eye = normalize(cameraPosition - vPlace), o = normalize(vOwn);
        float far = o.z > 0.0 ? length(o.xy - vLook.xy) : 9.0, soft = fwidth(far) + 0.01;
        vec3 c = mix(vec3(0.015, 0.012, 0.02), vec3(0.97), smoothstep(-soft, soft, far - vLook.z));
        // A white dot, so the eye looks alive.
        float dot_ = length(o.xy - vLook.xy - vec2(-0.3, 0.35) * vLook.z * 1.3);
        vec3 l = lit(c, n, vPlace, eye, 1.0, 0.8) + 0.05;
        if (o.z > 0.0) l = mix(vec3(1.0), l, smoothstep(0.0, soft, dot_ - vLook.z * 0.32));
        gl_FragColor = vec4(fadeDown(sqrt(l), vPlace), 1.0);
      }`,
  });
}

/** What one thing sends to the main shader. */
export interface Skin {
  paint: THREE.Color | null;
  much: number; // how much of `paint`
  soot: number; wet: number; slime: number; fire: number;
  ice: number; bouncy: number; hot: number; aimed: number; seed: number;
  walk: number; steps: number; nod: number; wag: number;
}
export const plainSkin = (): Skin => ({
  paint: null, much: 0, soot: 0, wet: 0, slime: 0, fire: 0,
  ice: 0, bouncy: 0, hot: 0, aimed: 0, seed: 0, walk: 0, steps: 0, nod: 0, wag: 0,
});

/** Many copies of one shape, drawn in one go. */
export class Crowd {
  mesh: THREE.InstancedMesh;
  private lists: Record<'paint' | 'layers' | 'feel' | 'moves' | 'cold', THREE.InstancedBufferAttribute>;
  private count = 0;
  private most: number;
  constructor(shape: THREE.BufferGeometry, shader: THREE.ShaderMaterial, most: number, shadow = true) {
    this.most = most;
    const list = (name: string, each = 4): THREE.InstancedBufferAttribute => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(most * each), each);
      a.setUsage(THREE.DynamicDrawUsage);
      shape.setAttribute(name, a);
      return a;
    };
    this.lists = { paint: list('paint'), layers: list('layers'), feel: list('feel'), moves: list('moves'), cold: list('cold', 1) };
    shape.computeBoundingBox();
    const mine = shader.clone();
    mine.uniforms = { ...shader.uniforms, tall: { value: Math.max(shape.boundingBox!.max.y, shape.boundingBox!.max.x) } };
    this.mesh = new THREE.InstancedMesh(shape, mine, most);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    if (shadow) this.mesh.layers.enable(1);
  }
  begin(): void { this.count = 0; }
  add(m: THREE.Matrix4, s: Skin): void {
    if (this.count >= this.most) return;
    const i = this.count++, l = this.lists, p = s.paint;
    this.mesh.setMatrixAt(i, m);
    l.paint.setXYZW(i, p?.r ?? 1, p?.g ?? 1, p?.b ?? 1, p ? s.much : 0);
    l.layers.setXYZW(i, s.soot, s.wet, s.slime, s.fire);
    l.feel.setXYZW(i, s.bouncy, s.hot, s.aimed, s.seed);
    l.cold.setX(i, s.ice);
    l.moves.setXYZW(i, s.walk, s.steps, s.nod, s.wag);
  }
  end(): void {
    this.mesh.count = this.count;
    this.mesh.visible = this.count > 0;
    // Only send what is used.
    for (const a of [this.mesh.instanceMatrix, ...Object.values(this.lists)]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.count * a.itemSize);
      a.needsUpdate = true;
    }
  }
}

export const slimeColor = powerSpec('sticky').color;
export { color as glslColor };
