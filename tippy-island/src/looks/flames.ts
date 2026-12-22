import type { World } from '../world/world.ts';
import { any, spotOn, type Puffs } from './puffs.ts';

/** A soft flame with a point: white and yellow inside, orange and red outside. */
export const drawFlame = /* glsl */ `
  vec4 flameAt(vec2 q, float age, float seed) {
    float y = q.y * 0.5 + 0.5;
    q.x += sin(y * 5.0 - time * 11.0 + seed * 20.0) * 0.16 * y;
    float wide = 1.75 * sqrt(max(y, 0.0)) * pow(max(1.0 - y, 0.0), 0.85);
    float d = abs(q.x) / max(wide, 0.001);
    float hot = (1.0 - d) * (1.15 - y) * (1.25 - age);
    vec3 c = mix(vec3(0.93, 0.16, 0.03), vec3(1.0, 0.45, 0.04), smoothstep(0.0, 0.28, hot));
    c = mix(c, vec3(1.0, 0.80, 0.16), smoothstep(0.28, 0.55, hot));
    c = mix(c, vec3(1.0, 0.98, 0.78), smoothstep(0.62, 0.9, hot));
    return vec4(c, smoothstep(1.0, 0.8, d));
  }`;

/** Smoke and steam: slow, soft, and lit from above. */
export const drawSmoke = /* glsl */ `
  vec4 smokeAt(vec2 q, vec3 tint, float age, float seed) {
    float r = length(q) + (noise(q * 1.8 + seed * 30.0 + age) - 0.5) * 0.45;
    float light = 0.82 + 0.25 * dot(q, vec2(-0.4, 0.75));
    return vec4(tint * light, smoothstep(0.95, 0.45, r) * 0.72 * (1.0 - age * age));
  }`;

export function burnAndSmoke(puffs: Puffs, world: World, dt: number): void {
  let burning = 0;
  for (const b of world.bodies) if (b.powers.has('fire')) burning += 1 + b.reach;
  const less = Math.min(1, 26 / Math.max(burning, 1)) * puffs.part; // fewer flames each in a big fire
  for (const b of world.bodies) {
    if (b.powers.has('fire')) {
      const wide = Math.min(b.reach, 3);
      const many = dt * (14 + wide * 16) * less;
      for (let n = Math.floor(many + Math.random()); n > 0; n--) {
        const size = 0.2 + wide * any(0.16, 0.34);
        puffs.add({ ...spotOn(b, 0.75), type: 'flame', vy: any(1.2, 2.6), vx: any(-0.3, 0.3) + b.vx * 0.5, vz: any(-0.3, 0.3) + b.vz * 0.5, size, grow: -size * 0.45, life: any(0.4, 0.75) });
      }
      if (Math.random() < dt * 2.5 * less) {
        puffs.add({ ...spotOn(b, 1.4), type: 'smoke', vy: any(2, 3), size: 0.3 + wide * 0.12, grow: 0.7, life: 1.6, from: '#5d5661', to: '#a9a4ad' });
      }
    }
    if (b.soot > 0 && Math.random() < dt * 5 * puffs.part) {
      puffs.add({ ...spotOn(b, 1), type: 'smoke', vy: any(0.8, 1.6), size: 0.12 + b.reach * 0.06, grow: 0.35, life: 1.5, from: '#4b454f', to: '#97929b' });
    }
  }
  for (const m of world.marks) {
    if (m.type === 'campfire' && Math.random() < dt * 24 * puffs.part) {
      puffs.add({ type: 'flame', x: m.x + any(-0.3, 0.3), y: 0.45, z: m.z + any(-0.3, 0.3), vy: any(1, 2.4), size: any(0.35, 0.65), grow: -0.2, life: any(0.35, 0.6) });
    }
  }
}
