import { powerSpec, type Power } from '../data/powers.ts';

// Plain drawings for the power buttons, in a 40 x 40 box.
const drawings: Record<Power, string> = {
  fire: '<path d="M21 3c2 8 11 12 11 22a12 12 0 0 1-24 0c0-6 4-8 5-13 3 2 4 4 4 7 3-4 5-9 4-16z"/><path fill="#ffd23e" d="M20 20c1 5 6 6 6 11a6 6 0 0 1-12 0c0-5 5-6 6-11z"/>',
  water: '<path d="M20 4c6 9 12 14 12 21a12 12 0 0 1-24 0c0-7 6-12 12-21z"/>',
  wings: '<path stroke="#56728f" stroke-width="2" d="M19 23C16 9 8 6 3 9c0 5 1 9 4 11-1 5 5 9 12 7zM21 23C24 9 32 6 37 9c0 5-1 9-4 11 1 5-5 9-12 7z"/>',
  giant: '<path d="M20 3l11 12h-6v6h-10v-6H9z"/><rect x="8" y="25" width="24" height="12" rx="4"/>',
  hungry: '<ellipse cx="20" cy="20" rx="17" ry="13"/><path fill="#fff" d="M8 12l4 8 4-10 4 10 4-10 4 10 4-8-5-4H13zM10 29l4-7 4 9 4-9 4 9 4-8-3 6-7 3-8-1z"/>',
  sticky: '<path d="M4 6c10-4 22-4 32 0v9c0 4-5 4-5 0v-1c0-2-3-2-3 0v14c0 5-7 5-7 0V17c0-2-3-2-3 0v7c0 4-6 4-6 0V15c0-2-3-2-3 0v3c0 4-5 4-5 0z"/><circle cx="24.5" cy="35" r="2.5"/>',
  bouncy: '<circle cx="20" cy="13" r="10"/><path fill="none" stroke="#c23f7c" stroke-width="3" stroke-linecap="round" d="M9 27h22M11 32h18M14 37h12"/>',
};

export const powerIcon = (power: Power): string =>
  `<svg viewBox="0 0 40 40" aria-hidden="true" fill="${powerSpec(power).color}">${drawings[power]}</svg>`;
