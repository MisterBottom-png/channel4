// A new thing is one new entry here. Rules read these numbers, never the name.

export type Ball = [x: number, y: number, z: number, radius: number];

export interface Thing {
  label: string;
  weight: number; // a chicken is 1
  size: number;
  burns: boolean; // if not, fire only makes it hot
  burnsTo: 'soot' | 'stump' | 'ash' | null; // what is left after a fire
  legs: boolean; // walks, panics, can be squashed flat, keeps itself on its feet
  walkSpeed: number;
  hunter: boolean; // eats small animals without the hungry power
  roots: boolean; // fixed to the ground until it is smashed
  smashAt: number | null; // weight x speed of a hit that breaks it
  balls: Ball[]; // for physics. y = 0 is the ground, z points forward
  colors: string[]; // one plain colour for each ball
  // Drawn as a rounded block in place of the first `covers` balls.
  block?: { half: [number, number, number]; y: number; round: number; covers: number; color: string };
}

export const things = {
  chicken: {
    label: 'Chicken', weight: 1, size: 0.8,
    burns: true, burnsTo: 'soot', legs: true, walkSpeed: 2, hunter: false, roots: false, smashAt: null,
    balls: [[0, 0.3, 0, 0.3], [0, 0.6, 0.2, 0.2]],
    colors: ['#fff6de', '#ffc928'],
  },
  wolf: {
    label: 'Wolf', weight: 4, size: 1.6,
    burns: true, burnsTo: 'soot', legs: true, walkSpeed: 2.2, hunter: true, roots: false, smashAt: null,
    balls: [[0, 0.5, 0.4, 0.5], [0, 0.5, -0.4, 0.5], [0, 0.95, 0.9, 0.35]],
    colors: ['#6f7c94', '#6f7c94', '#4f5a70'],
  },
  tree: {
    label: 'Tree', weight: 8, size: 3,
    burns: true, burnsTo: 'stump', legs: false, walkSpeed: 0, hunter: false, roots: true, smashAt: 60,
    balls: [[0, 0.4, 0, 0.4], [0, 1, 0, 0.35], [0, 1.65, 0, 0.65], [0, 2.3, 0, 0.7]],
    colors: ['#93613c', '#93613c', '#2f8f4e', '#3aa65b'],
  },
  cow: {
    label: 'Cow', weight: 10, size: 2.2,
    burns: true, burnsTo: 'soot', legs: true, walkSpeed: 1.5, hunter: false, roots: false, smashAt: null,
    balls: [[0, 0.8, 0.5, 0.8], [0, 0.8, -0.5, 0.8], [0, 1.4, 1.2, 0.5]],
    colors: ['#ffffff', '#8a5238', '#f2b9a5'],
  },
  rock: {
    label: 'Rock', weight: 15, size: 1.4,
    burns: false, burnsTo: null, legs: false, walkSpeed: 0, hunter: false, roots: false, smashAt: null,
    balls: [[0.05, 0.7, 0, 0.66], [-0.03, 0.72, 0.045, 0.66], [-0.02, 0.67, -0.045, 0.66]],
    colors: ['#8d8f98', '#8d8f98', '#8d8f98'],
  },
  house: {
    label: 'House', weight: 30, size: 3.5,
    burns: true, burnsTo: 'ash', legs: false, walkSpeed: 0, hunter: false, roots: false, smashAt: 100,
    balls: [
      [0.8, 0.85, 0.8, 0.85], [-0.8, 0.85, 0.8, 0.85], [0.8, 0.85, -0.8, 0.85], [-0.8, 0.85, -0.8, 0.85],
      [0.8, 2.1, 0.8, 0.85], [-0.8, 2.1, 0.8, 0.85], [0.8, 2.1, -0.8, 0.85], [-0.8, 2.1, -0.8, 0.85],
      [0, 2.85, 0.5, 0.65], [0, 2.85, -0.5, 0.65],
    ],
    colors: ['#f7dfae', '#f7dfae', '#f7dfae', '#f7dfae', '#f7dfae', '#f7dfae', '#f7dfae', '#f7dfae', '#d9483b', '#d9483b'],
    block: { half: [1.65, 1.475, 1.65], y: 1.475, round: 0.5, covers: 8, color: '#f7dfae' },
  },
} satisfies Record<string, Thing>;

export type Kind = keyof typeof things;
export const kinds = Object.keys(things) as Kind[];
export const thing = (kind: Kind): Thing => things[kind];
