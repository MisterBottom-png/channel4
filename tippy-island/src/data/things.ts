// Step 1 has only bodies: weight, size and balls. What things do by
// themselves (walk, burn, break) is added to these entries in step 2.

export type Ball = [x: number, y: number, z: number, radius: number];

export interface Thing {
  label: string;
  weight: number; // a chicken is 1
  size: number;
  stands: boolean; // has the soft force that keeps it on its feet
  balls: Ball[]; // for physics. y = 0 is the ground, z points forward
  // Drawn as a rounded block in place of the first `covers` balls.
  block?: { half: [number, number, number]; y: number; round: number; covers: number };
}

const cowBalls: Ball[] = [
  [0, 0.8, 0.5, 0.8],
  [0, 0.8, -0.5, 0.8],
  [0, 1.4, 1.2, 0.5],
];

export const things = {
  chicken: {
    label: 'Chicken',
    weight: 1,
    size: 0.8,
    stands: true,
    balls: [
      [0, 0.3, 0, 0.3],
      [0, 0.6, 0.2, 0.2],
    ],
  },
  wolf: {
    label: 'Wolf',
    weight: 4,
    size: 1.6,
    stands: true,
    balls: [
      [0, 0.5, 0.4, 0.5],
      [0, 0.5, -0.4, 0.5],
      [0, 0.95, 0.9, 0.35],
    ],
  },
  // From step 2 a tree is fixed to the ground until it is smashed.
  // Nothing can smash it yet, so for now it is loose and stands by itself.
  tree: {
    label: 'Tree',
    weight: 8,
    size: 3,
    stands: true,
    balls: [
      [0, 0.4, 0, 0.4],
      [0, 1, 0, 0.35],
      [0, 1.65, 0, 0.65],
      [0, 2.3, 0, 0.7],
    ],
  },
  cow: { label: 'Cow', weight: 10, size: 2.2, stands: true, balls: cowBalls },
  rock: {
    label: 'Rock',
    weight: 15,
    size: 1.4,
    stands: false,
    balls: [
      [0.05, 0.7, 0, 0.66],
      [-0.03, 0.72, 0.045, 0.66],
      [-0.02, 0.67, -0.045, 0.66],
    ],
  },
  house: {
    label: 'House',
    weight: 30,
    size: 3.5,
    stands: false,
    balls: [
      [0.8, 0.85, 0.8, 0.85],
      [-0.8, 0.85, 0.8, 0.85],
      [0.8, 0.85, -0.8, 0.85],
      [-0.8, 0.85, -0.8, 0.85],
      [0.8, 2.1, 0.8, 0.85],
      [-0.8, 2.1, 0.8, 0.85],
      [0.8, 2.1, -0.8, 0.85],
      [-0.8, 2.1, -0.8, 0.85],
      [0, 2.85, 0.5, 0.65],
      [0, 2.85, -0.5, 0.65],
    ],
    block: { half: [1.65, 1.475, 1.65], y: 1.475, round: 0.5, covers: 8 },
  },
  // The giant power comes in step 2 (2 times the size, 8 times the weight).
  // Here is one ready-made giant, because tipping is what step 1 must prove.
  giantCow: {
    label: 'Giant cow',
    weight: 80,
    size: 4.4,
    stands: true,
    balls: cowBalls.map(([x, y, z, r]): Ball => [x * 2, y * 2, z * 2, r * 2]),
  },
} satisfies Record<string, Thing>;

export type Kind = keyof typeof things;
export const kinds = Object.keys(things) as Kind[];
export const thing = (kind: Kind): Thing => things[kind];
