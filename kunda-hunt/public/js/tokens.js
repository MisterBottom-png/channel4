// The small drawings: map tokens, arrows and button signs.
export const RED = '#c4281b', DARK = '#23261f', GREY = '#6f6c5e', PAPER = '#fff4d2', BLUE = '#1f62c4';
export const colour = s => s === 's' ? RED : s === 'u' ? GREY : DARK;
/* f = filled, l = line; 24 by 24 */
const ART = {
  bridge: ['l','M2 7h20M2 11h20M4 7V4m8 3V4m8 3V4M3 11v5m18-5v5M6 17a6 6 0 0 1 12 0M2 20q4-2 7 0t6 0q4-2 7 0'],
  works: ['l','M3 21V10l7-4v5l6-4v5l2-9h3v18zM7 16h1m4 0h1m4 0h1'],
  mill: ['l','M12 3a9 9 0 1 1-9 9 9 9 0 0 1 9-9M12 1v22M1 12h22M4 4l16 16M20 4 4 20','f','M12 9a3 3 0 1 0 .1 0Z'],
  beacon: ['l','M5 22h14M7 22l2-12h6l2 12M6 10h12M9 10V5l3-3 3 3v5M3 5l2 1m16-1-2 1M9 15h6'],
  school: ['l','M2 5q5-2 10 1 5-3 10-1v14q-5-2-10 1-5-3-10-1zM12 6v14M6 10h2m8 0h2M6 14h2m8 0h2'],
  cinema: ['l','M2 4h20v16H2zM7 4v16M17 4v16M2 10h5m-5 5h5m10-5h5m-5 5h5M7 12h10'],
  monument: ['l','M3 21h18M6 17h12v4H6zM9 17l1-14h4l1 14'],
  woods: ['l', 'M9 2 3 11h3l-4 6h14l-4-6h3zM9 17v4M16 5l5 8h-2l3 5h-5M18 18v3'],
  flag: ['l', 'M6 22V3', 'f', 'M6 3.5h13.5l-3.6 4.2 3.6 4.3H6z'],
  house: ['f', 'M12 3 2 11.4l1.6 1.8L5 12v9h5.4v-5.6h3.2V21H19v-9l1.4 1.2 1.6-1.8z'],
  anchor: ['l', 'M12 7.4V21M4.6 13.4c.4 4.8 3.8 7.4 7.4 7.4s7-2.6 7.4-7.4M8 11h8M14.2 5a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 0 1 4.4 0z'],
  tower: ['f', 'M5.4 3.6 12 1l6.6 2.6V10H5.4z', 'l', 'M8 10 5 22M16 10l3 12M6.8 16.4h10.4'],
  wire: ['l', 'M1.5 7.5h21M1.5 16.5h21M4.6 4.4l5 6.2M9.6 4.4l-5 6.2M14.4 4.4l5 6.2M19.4 4.4l-5 6.2M9.4 13.4l5 6.2M14.4 13.4l-5 6.2'],
  train: ['f', 'M2 6.5h20V17H2zM5 9v3.6h3.6V9zm5.2 0v3.6h3.6V9zm5.2 0v3.6H19V9z', 'f', 'M8.6 18.6a2.3 2.3 0 1 1-4.6 0 2.3 2.3 0 0 1 4.6 0zm11.4 0a2.3 2.3 0 1 1-4.6 0 2.3 2.3 0 0 1 4.6 0z'],
  tent: ['f', 'M12 3.4 1.4 20.6H9l3-7 3 7h7.6z'],
  gun: ['f', 'M1.6 9.8 19.8 3l1.8 4.4L8.4 13z', 'l', 'M12.6 16.6a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM12 18.6l9.4 2.6'],
  trench: ['l', 'M1.6 8.4h5v7.2h5.4V8.4h5v7.2h5.4M1.6 13h1.8M20.6 11h1.8'],
  flame: ['f', 'M12.6 1.6c.8 5 5.8 6.8 5.8 12.6a6.4 6.4 0 0 1-12.8 0c0-3.4 2.2-4.6 2.4-7.8 1.8 1 2.8 2.6 2.8 4.6 1.8-2.6 2.4-5.6 1.8-9.4z']
};
const art = (k, c) => { let out = ''; for (let i = 0; i < ART[k].length; i += 2) out += ART[k][i] === 'f' ? `<path d="${ART[k][i + 1]}" fill="${c}" fill-rule="evenodd"/>` : `<path d="${ART[k][i + 1]}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`; return out; };
/** A round token: red for Soviet, dark for German, both halves if both. A broken rim means that only the area is known. */
export function token(icon, sides, sure) {
  const a = colour(sides[0]), b = colour(sides[1] || sides[0]);
  return `<svg class="token" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="21" fill="${PAPER}"/><circle cx="22" cy="22" r="18" fill="${a}"/>${a === b ? '' : `<path d="M22 4a18 18 0 0 1 0 36z" fill="${b}"/>`}${sure === 'spot' ? '' : `<circle cx="22" cy="22" r="19.5" fill="none" stroke="${a}" stroke-width="3" stroke-dasharray="5.1 5.1"/>`}<g transform="translate(10.6 10.4) scale(.95)">${art(icon, PAPER)}</g><path class="x" d="M27 25l14 15M41 25 27 40" fill="none" stroke="${PAPER}" stroke-width="9" stroke-linecap="round"/><path class="x" d="M27 25l14 15M41 25 27 40" fill="none" stroke="#e0301e" stroke-width="5" stroke-linecap="round"/></svg>`;
}
const LINE = {on: 'M12 21V4M5 11l7-7 7 7', left: 'M18 21v-8a3 3 0 0 0-3-3H4M9 4 3.5 10 9 16', right: 'M6 21v-8a3 3 0 0 1 3-3h11M15 4l5.5 6L15 16', 'keep-left': 'M15 21v-7L7 5M7 12V5h7', 'keep-right': 'M9 21v-7l8-9M17 12V5h-7', back: 'M17 21V9a5 5 0 0 0-10 0v8M3 13l4 4.5L11 13', end: 'M5 5l14 14M19 5 5 19',
  close: 'M5 5l14 14M19 5 5 19', steps: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01', me: 'M12 2v4M12 18v4M2 12h4M18 12h4M18.5 12a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0z', check: 'M4 13l5.5 5.5L20 6', book: 'M12 6c-2-2-5-2.6-9-2.6v15c4 0 7 .6 9 2.6 2-2 5-2.6 9-2.6v-15c-4 0-7 .6-9 2.6zM12 6v15', warn: 'M12 3 1.8 20.6h20.4zM12 10v4.6M12 17.6h.01', town: 'M3 21V10l5-4 5 4v11M13 21V6h8v15M3 21h18M17 10h.01M17 14h.01M8 14h.01'};
LINE.start = LINE.on;
export const sign = (k, deg) => k === 'play' || k === 'pause' ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="none" d="${k === 'play' ? 'M6 3.5 20 12 6 20.5z' : 'M5.5 4h4.5v16H5.5zM14 4h4.5v16H14z'}"/></svg>` : `<svg viewBox="0 0 24 24" aria-hidden="true"${deg == null ? '' : ` style="transform:rotate(${Math.round(deg)}deg)"`}><path d="${LINE[k] || LINE.on}"/></svg>`;
/* the X, drawn with two strokes of a brush */
export const CROSS = 'M-23 -26C-14 -20 -7 -12 -1 -5C7 -14 14 -21 23 -27L28 -21C20 -13 13 -6 6 3C13 11 20 18 28 24L22 30C14 24 6 16 -1 9C-9 17 -16 24 -23 29L-29 23C-20 16 -13 9 -7 1C-14 -7 -21 -13 -28 -20Z';
export const cross = (cls = '') => `<svg class="${cls}" viewBox="-32 -32 64 64" aria-hidden="true"><path d="${CROSS}" fill="#d42a1a" stroke="none"/></svg>`;
