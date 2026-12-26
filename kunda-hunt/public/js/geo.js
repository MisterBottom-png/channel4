// Positions. The map works in metres right (x) and down (y) from the top left corner of the area.
export const AREA = {e: 626000, n: 6607000, w: 35000, h: 25000};
const D = Math.PI / 180, A = 6378137, F = 1 / 298.257222101, EC = Math.sqrt(2 * F - F * F);
const P0 = 57.51755393055556 * D, L0 = 24 * D, P1 = 59.33333333333333 * D, P2 = 58 * D, FE = 500000, FN = 6375000;
const m = p => Math.cos(p) / Math.sqrt(1 - (EC * Math.sin(p)) ** 2);
const t = p => Math.tan(Math.PI / 4 - p / 2) / ((1 - EC * Math.sin(p)) / (1 + EC * Math.sin(p))) ** (EC / 2);
const N = Math.log(m(P1) / m(P2)) / Math.log(t(P1) / t(P2)), G = m(P1) / (N * t(P1) ** N), R0 = A * G * t(P0) ** N;

/** GPS degrees to the Estonian map grid (L-EST97, EPSG:3301). */
export function toGrid(lat, lon) {
  const r = A * G * t(lat * D) ** N, th = N * (lon * D - L0);
  return [FE + r * Math.sin(th), FN + R0 - r * Math.cos(th)];
}
export const toMap = (lat, lon) => { const [e, n] = toGrid(lat, lon); return [e - AREA.e, AREA.n - n]; };
export const inArea = (x, y) => x > 0 && y > 0 && x < AREA.w && y < AREA.h;
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Compass bearing from a to b in degrees, 0 = north. */
export const bearing = (a, b) => (Math.atan2(b[0] - a[0], a[1] - b[1]) / D + 360) % 360;
export const turn = (from, to) => ((to - from + 540) % 360) - 180;
const DIR = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const compass = b => DIR[Math.round(b / 45) % 8];
export const metres = d => d < 20 ? `${Math.max(1, Math.round(d))} m` : d < 950 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1)} km`;
export const minutes = d => { const q = Math.max(1, Math.round(d / 75)); return q < 60 ? `${q} min` : `${Math.floor(q / 60)} h ${q % 60 ? q % 60 + ' min' : ''}`.trim(); };
