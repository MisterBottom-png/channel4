import type { World } from '../world/world.ts';
import { any, spotOn, type Puffs } from './puffs.ts';

/** A drop, or goo, or a ball of dust: round, with a bright dot. */
export const drawDrop = /* glsl */ `
  vec4 dropAt(vec2 q, vec3 tint, float seed) {
    q.x *= 1.0 + 0.45 * max(q.y, 0.0); // a little pointed on top
    float r = length(q);
    vec3 n = vec3(q, sqrt(max(0.0, 1.0 - r * r)));
    vec3 c = tint * (0.72 + 0.4 * dot(n, vec3(-0.35, 0.75, 0.5)));
    c = mix(c, vec3(1.0), smoothstep(0.34, 0.2, length(q - vec2(-0.28, 0.32))) * 0.9);
    return vec4(c, smoothstep(1.0, 0.86, r));
  }`;

/** A puddle: darker at the edge, with rings and slow bright lines. */
export const drawPuddle = /* glsl */ `
  vec4 puddleAt(float r, float much) {
    float inside = smoothstep(1.0, 0.94, r);
    vec2 p = vPlace.xz;
    float wave = noise(p * 1.6 + vec2(time * 0.5, -time * 0.35)) + 0.5 * noise(p * 3.4 - vec2(time * 0.6, 0.0));
    vec3 c = mix(vec3(0.20, 0.56, 0.90), vec3(0.42, 0.78, 0.98), smoothstep(0.95, 0.2, r));
    c = mix(c, vec3(1.0), smoothstep(0.045, 0.01, abs(wave - 0.78)) * 0.75);
    c = mix(c, vec3(0.80, 0.94, 1.0), smoothstep(0.86, 0.93, r) * 0.7);
    return vec4(c, inside * 0.9 * much);
  }`;

const blue: [string, string] = ['#3f9df5', '#8fd0ff'];

export function splash(puffs: Puffs, e: { x: number; y: number; z: number }): void {
  puffs.cloud(30, { x: e.x, y: Math.max(e.y, 0.3), z: e.z }, 2.2, { type: 'drop', from: blue[0], to: blue[1], falls: true, vy: 7.5, size: 0.19 });
}

/** Wet things drip. */
export function drip(puffs: Puffs, world: World, dt: number): void {
  for (const b of world.bodies) {
    if (b.powers.has('water') && Math.random() < dt * (4 + b.reach * 2)) {
      puffs.add({ ...spotOn(b, -0.4), type: 'drop', vy: 0.4, size: any(0.08, 0.13), life: 0.8, falls: true, from: blue[0], to: blue[1] });
    }
  }
}
