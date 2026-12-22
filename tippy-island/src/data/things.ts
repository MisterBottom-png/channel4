// A new thing is one new entry here, and one drawing recipe in looks/shapes.ts. Rules read these numbers, never the name.

import type { Voice } from '../sound/voices.ts';

export type Ball = [x: number, y: number, z: number, radius: number];

export interface Thing {
  label: string;
  voice: Voice; // sound recipe in sound/voices.ts
  weight: number; // a chicken is 1
  size: number;
  burns: boolean; // if not, fire only makes it hot
  burnsTo: 'soot' | 'stump' | 'ash' | null; // what is left after a fire
  legs: boolean; // walks, panics, can be squashed flat, keeps itself on its feet
  walkSpeed: number;
  hunter: boolean; // eats small animals without the hungry power
  roots: boolean; // fixed to the ground until it is smashed
  glutton?: boolean; // eats anything lighter, hungry power or not
  soft?: boolean; // what lands on it bounces and is not hurt
  bang?: boolean; // goes bang when it burns or is hit hard
  smashAt: number | null; // weight x speed of a hit that breaks it
  balls: Ball[]; // for physics. y = 0 is the ground, z points forward
}

export const things = {
  chicken: {
    label: 'Chicken', voice: 'cluck', weight: 1, size: 0.8,
    burns: true, burnsTo: 'soot', legs: true, walkSpeed: 2, hunter: false, roots: false, smashAt: null,
    balls: [[0, 0.3, 0, 0.3], [0, 0.6, 0.2, 0.2]],
  },
  wolf: {
    label: 'Wolf', voice: 'howl', weight: 4, size: 1.6,
    burns: true, burnsTo: 'soot', legs: true, walkSpeed: 2.2, hunter: true, roots: false, smashAt: null,
    balls: [[0, 0.5, 0.4, 0.5], [0, 0.5, -0.4, 0.5], [0, 0.95, 0.9, 0.35]],
  },
  tree: {
    label: 'Tree', voice: 'creak', weight: 8, size: 3,
    burns: true, burnsTo: 'stump', legs: false, walkSpeed: 0, hunter: false, roots: true, smashAt: 60,
    balls: [[0, 0.4, 0, 0.4], [0, 1, 0, 0.35], [0, 1.65, 0, 0.65], [0, 2.3, 0, 0.7]],
  },
  cow: {
    label: 'Cow', voice: 'moo', weight: 10, size: 2.2,
    burns: true, burnsTo: 'soot', legs: true, walkSpeed: 1.5, hunter: false, roots: false, smashAt: null,
    balls: [[0, 0.8, 0.5, 0.8], [0, 0.8, -0.5, 0.8], [0, 1.4, 1.2, 0.5]],
  },
  rock: {
    label: 'Rock', voice: 'rumble', weight: 15, size: 1.4,
    burns: false, burnsTo: null, legs: false, walkSpeed: 0, hunter: false, roots: false, smashAt: null,
    balls: [[0.05, 0.7, 0, 0.66], [-0.03, 0.72, 0.045, 0.66], [-0.02, 0.67, -0.045, 0.66]],
  },
  house: {
    label: 'House', voice: 'knocks', weight: 30, size: 3.5,
    burns: true, burnsTo: 'ash', legs: false, walkSpeed: 0, hunter: false, roots: false, smashAt: 100,
    balls: [
      [0.8, 0.85, 0.8, 0.85], [-0.8, 0.85, 0.8, 0.85], [0.8, 0.85, -0.8, 0.85], [-0.8, 0.85, -0.8, 0.85],
      [0.8, 2.1, 0.8, 0.85], [-0.8, 2.1, 0.8, 0.85], [0.8, 2.1, -0.8, 0.85], [-0.8, 2.1, -0.8, 0.85],
      [0, 2.85, 0.5, 0.65], [0, 2.85, -0.5, 0.65],
    ],
  },
  // Prizes.
  pig: {
    label: 'Pig', voice: 'oink', weight: 6, size: 1.4,
    burns: true, burnsTo: 'soot', legs: true, walkSpeed: 1.6, hunter: false, glutton: true, roots: false, smashAt: null,
    balls: [[0, 0.58, 0.28, 0.58], [0, 0.58, -0.32, 0.58], [0, 0.78, 0.82, 0.4]],
  },
  barrel: {
    label: 'Barrel', voice: 'bonk', weight: 5, size: 1.4,
    burns: true, burnsTo: null, legs: false, walkSpeed: 0, hunter: false, bang: true, roots: false, smashAt: null,
    balls: [[0, 0.7, 0, 0.5], [0.27, 0.22, 0.15, 0.22], [-0.27, 0.22, 0.15, 0.22], [0, 0.22, -0.3, 0.22], [0, 1.1, 0, 0.32]],
  },
  sheep: {
    label: 'Sheep', voice: 'baa', weight: 5, size: 1.6,
    burns: true, burnsTo: 'soot', legs: true, walkSpeed: 1.4, hunter: false, soft: true, roots: false, smashAt: null,
    balls: [[0, 0.72, 0.22, 0.66], [0, 0.72, -0.3, 0.66], [0, 1.05, 0.8, 0.34]],
  },
} satisfies Record<string, Thing>;

export type Kind = keyof typeof things;
export const kinds = Object.keys(things) as Kind[];
/** What is on the shelf from the start. The others are prizes. */
export const startKinds: Kind[] = ['chicken', 'wolf', 'tree', 'cow', 'rock', 'house'];
export const thing = (kind: Kind): Thing => things[kind];
