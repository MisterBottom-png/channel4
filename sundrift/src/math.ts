export const TAU = Math.PI * 2
export const clamp = (x: number, lo = 0, hi = 1): number => x < lo ? lo : x > hi ? hi : x
export const lerp = (a: number, b: number, f: number): number => a + (b - a) * f
export const smooth = (lo: number, hi: number, x: number): number => {
  const t = clamp((x - lo) / (hi - lo))
  return t * t * (3 - 2 * t)
}
export const damp = (a: number, b: number, speed: number, dt: number): number => lerp(a, b, 1 - Math.exp(-speed * dt))

/** Repeating the same course should produce the same obstacles and scenery. */
export function randomStream(seed: number) {
  let state = seed | 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0
    return (state >>> 0) / 4294967296
  }
}

export function asTime(seconds: number): string {
  const n = Math.floor(Math.max(0, seconds))
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0')
}
