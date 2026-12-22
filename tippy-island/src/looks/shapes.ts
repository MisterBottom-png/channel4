import * as THREE from 'three';
import type { Kind } from '../data/things.ts';
import { makeClay, type Part, type Recipe } from './clay.ts';

// All shapes come from code: short lists of balls, eggs, sticks and boxes.
// y = 0 is the ground, z points forward. They stay close to the balls that the
// physics uses, so things touch where you see them touch.

type P3 = [number, number, number];

/** Where a thing wears eyes, a mouth and wings. The left side is the same as the right. */
export interface Face {
  eye: P3; eyeSize: number; eyeOut: number; // eyeOut: how far the eyes look to the side
  ownEyes: boolean; // else only while it is hungry
  mouth: P3; mouthSize: number;
  wing: P3; wingSize: number;
  top: number;
}

const cream = '#fff3df', brown = '#8f5234', pink = '#f5a9a0', dark = '#3b2b2c';
const grey = '#7587a6', pale = '#dfe4ec', bark = '#96613c', leaf = '#4fae4b', leafTop = '#7cc84f';
const piggy = '#f79bab', wool = '#fffaf0';
const red = '#e2483a', wall = '#f9dc9f', stone = '#9a9ca8';

export const recipes: Record<Kind, Recipe & { face: Face }> = {
  chicken: {
    cell: 0.0485,
    parts: [
      { egg: [0.27, 0.24, 0.31], at: [0, 0.36, -0.04], color: cream },
      { egg: [0.19, 0.2, 0.18], at: [0, 0.64, 0.17], color: cream, melt: 0.14, head: 1 },
      { at: [0, 0.45, -0.25], to: [0, 0.66, -0.36], r: 0.1, r2: 0.06, color: cream, melt: 0.1, tail: 1 },
      { egg: [0.06, 0.13, 0.19], at: [0.26, 0.38, -0.05], lean: 0.25, color: '#ffe2ad', melt: 0.03, both: true },
      { at: [0.12, 0.05, 0.02], to: [0.12, 0.2, 0], r: 0.052, color: '#ff9d2e', melt: 0.03, both: true, leg: 1 },
      { egg: [0.075, 0.045, 0.11], at: [0.12, 0.045, 0.07], color: '#ff9d2e', melt: 0.04, both: true, leg: 1 },
      { at: [0, 0.62, 0.32], to: [0, 0.59, 0.43], r: 0.07, r2: 0.03, color: '#ff9d2e', melt: 0.02, head: 1 },
      { egg: [0.05, 0.075, 0.06], at: [0, 0.84, 0.22], color: red, melt: 0.03, head: 1 },
      { egg: [0.05, 0.085, 0.06], at: [0, 0.85, 0.13], color: red, melt: 0.03, head: 1 },
      { egg: [0.045, 0.06, 0.06], at: [0, 0.8, 0.05], color: red, melt: 0.03, head: 1 },
      { egg: [0.045, 0.07, 0.045], at: [0, 0.49, 0.34], color: red, melt: 0.02, head: 1 },
    ],
    face: { eye: [0.105, 0.71, 0.29], eyeSize: 0.078, eyeOut: 0.45, ownEyes: true, mouth: [0, 0.5, 0.35], mouthSize: 0.21, wing: [0.2, 0.52, -0.05], wingSize: 0.62, top: 0.9 },
  },
  wolf: {
    cell: 0.098,
    parts: [
      { egg: [0.4, 0.38, 0.78], at: [0, 0.62, -0.08], color: grey },
      { egg: [0.4, 0.42, 0.36], at: [0, 0.68, 0.42], color: grey, melt: 0.2 },
      { egg: [0.36, 0.33, 0.34], at: [0, 1.02, 0.82], color: grey, melt: 0.12, head: 1 },
      { at: [0, 0.93, 1.02], to: [0, 0.9, 1.24], r: 0.17, r2: 0.12, color: pale, melt: 0.06, head: 1 },
      { egg: [0.09, 0.07, 0.07], at: [0, 1.0, 1.36], color: dark, melt: 0.02, head: 1 },
      { at: [0.2, 1.24, 0.76], to: [0.27, 1.5, 0.72], r: 0.13, r2: 0.05, color: grey, melt: 0.05, both: true, head: 1 },
      { at: [0.23, 0.1, 0.42], to: [0.23, 0.45, 0.4], r: 0.115, r2: 0.13, color: grey, melt: 0.08, both: true, leg: 1 },
      { at: [0.23, 0.1, -0.52], to: [0.23, 0.45, -0.5], r: 0.115, r2: 0.13, color: grey, melt: 0.08, both: true, leg: -1 },
      { at: [0, 0.76, -0.78], to: [0, 1.02, -1.16], r: 0.11, r2: 0.18, color: grey, melt: 0.1, tail: 1 },
      { egg: [0.25, 0.25, 0.2], at: [0, 1.13, -1.28], color: pale, paint: true },
      { egg: [0.26, 0.4, 0.3], at: [0, 0.5, 0.72], color: pale, paint: true },
      { egg: [0.5, 0.13, 1], at: [0, 0.02, 0], color: '#56637f', paint: true },
    ],
    face: { eye: [0.16, 1.13, 1.06], eyeSize: 0.12, eyeOut: 0.3, ownEyes: true, mouth: [0, 0.82, 1.2], mouthSize: 0.36, wing: [0.3, 0.92, 0], wingSize: 1.05, top: 1.45 },
  },
  cow: {
    cell: 0.145,
    parts: [
      { egg: [0.76, 0.68, 1.08], at: [0, 0.98, -0.12], color: cream },
      { egg: [0.47, 0.45, 0.46], at: [0, 1.5, 1.12], color: cream, melt: 0.25, head: 1 },
      { egg: [0.4, 0.27, 0.26], at: [0, 1.3, 1.5], color: pink, melt: 0.08, head: 1 },
      { egg: [0.07, 0.075, 0.07], at: [0.16, 1.36, 1.74], color: '#b8625c', paint: true, both: true },
      { egg: [0.24, 0.12, 0.13], at: [0.58, 1.6, 1.0], roll: -0.35, color: brown, melt: 0.06, both: true, head: 1 },
      { at: [0.25, 1.85, 1.05], to: [0.34, 2.06, 1.04], r: 0.1, r2: 0.06, color: '#ead9b0', melt: 0.03, both: true, head: 1 },
      { at: [0.42, 0.17, 0.55], to: [0.42, 0.62, 0.5], r: 0.19, r2: 0.22, color: cream, melt: 0.12, both: true, leg: 1 },
      { at: [0.42, 0.17, -0.8], to: [0.42, 0.62, -0.72], r: 0.19, r2: 0.22, color: cream, melt: 0.12, both: true, leg: -1 },
      { egg: [0.27, 0.2, 0.3], at: [0, 0.4, -0.45], color: pink, melt: 0.08 },
      { at: [0, 1.25, -1.12], to: [0, 0.75, -1.38], r: 0.075, color: cream, melt: 0.05, tail: 1 },
      { egg: [0.12, 0.17, 0.12], at: [0, 0.64, -1.41], color: brown, melt: 0.03, tail: 1 },
      { egg: [1, 0.17, 2], at: [0, 0.02, 0], color: dark, paint: true },
      { egg: [0.42, 0.55, 0.42], at: [0.62, 1.3, -0.62], color: brown, paint: true },
      { egg: [0.4, 0.45, 0.36], at: [-0.68, 1.15, 0.12], color: brown, paint: true },
      { egg: [0.3, 0.4, 0.3], at: [0.7, 0.95, 0.42], color: brown, paint: true },
      { egg: [0.34, 0.4, 0.4], at: [-0.5, 1.2, -1.0], color: brown, paint: true },
      { egg: [0.26, 0.3, 0.3], at: [-0.28, 1.78, 1.3], color: brown, paint: true },
    ],
    face: { eye: [0.22, 1.68, 1.42], eyeSize: 0.17, eyeOut: 0.3, ownEyes: true, mouth: [0, 1.2, 1.62], mouthSize: 0.52, wing: [0.55, 1.5, -0.1], wingSize: 1.45, top: 2.05 },
  },
  tree: {
    cell: 0.137,
    parts: [
      { at: [0, 0.2, 0], to: [0, 1.4, 0], r: 0.33, r2: 0.22, color: bark },
      { egg: [0.62, 0.14, 0.2], at: [0, 0.1, 0], color: bark, melt: 0.2 },
      { egg: [0.2, 0.14, 0.62], at: [0, 0.1, 0], color: bark, melt: 0.2 },
      { egg: [0.86, 0.52, 0.84], at: [0, 1.62, 0], color: leaf, melt: 0.08, tail: 0.5 },
      { egg: [0.5, 0.45, 0.5], at: [0.34, 2.1, 0.18], color: leaf, melt: 0.12, tail: 0.75 },
      { egg: [0.52, 0.48, 0.5], at: [-0.3, 2.2, -0.12], color: leaf, melt: 0.12, tail: 0.8 },
      { egg: [0.46, 0.42, 0.46], at: [0.03, 2.6, 0], color: leafTop, melt: 0.16, tail: 1 },
      { egg: [0.12, 0.12, 0.12], at: [0.55, 1.72, 0.6], color: red, melt: 0.01, tail: 0.5 },
      { egg: [0.12, 0.12, 0.12], at: [-0.5, 1.95, 0.42], color: red, melt: 0.01, tail: 0.6 },
      { egg: [0.12, 0.12, 0.12], at: [0.1, 1.75, -0.82], color: red, melt: 0.01, tail: 0.5 },
    ],
    face: { eye: [0.27, 2.22, 0.55], eyeSize: 0.19, eyeOut: 0.2, ownEyes: false, mouth: [0, 1.62, 0.76], mouthSize: 0.58, wing: [0.6, 2.0, 0], wingSize: 1.5, top: 3 },
  },
  rock: {
    cell: 0.1,
    parts: [
      { egg: [0.66, 0.6, 0.62], at: [0, 0.66, 0], color: stone },
      { egg: [0.4, 0.38, 0.42], at: [0.24, 0.9, 0.12], color: '#a9abb6', melt: 0.12 },
      { egg: [0.42, 0.36, 0.38], at: [-0.26, 0.5, -0.22], color: stone, melt: 0.12 },
      { egg: [0.38, 0.38, 0.36], at: [-0.2, 0.88, 0.26], color: stone, melt: 0.1 },
      { egg: [0.12, 0.12, 0.12], at: [0.5, 0.5, 0.42], color: '#7d7f8c', paint: true },
      { egg: [0.15, 0.15, 0.15], at: [-0.5, 0.96, -0.3], color: '#7d7f8c', paint: true },
      { egg: [0.12, 0.12, 0.12], at: [0.1, 1.28, 0.1], color: '#c3c5ce', paint: true },
    ],
    face: { eye: [0.24, 0.98, 0.56], eyeSize: 0.17, eyeOut: 0.25, ownEyes: false, mouth: [0, 0.55, 0.58], mouthSize: 0.46, wing: [0.5, 0.95, 0], wingSize: 1.15, top: 1.35 },
  },
  house: {
    cell: 0.23,
    parts: [
      { box: [1.55, 1.15, 1.55], at: [0, 1.12, 0], round: 0.32, color: wall },
      { box: [1.74, 0.42, 1.74], at: [0, 2.38, 0], round: 0.38, color: red, melt: 0.05 },
      { at: [0, 2.72, 0.72], to: [0, 2.72, -0.72], r: 0.78, color: red, melt: 0.5 },
      { box: [0.24, 0.5, 0.24], at: [0.86, 3.1, -0.7], round: 0.12, color: '#c98b62', melt: 0.05 },
      { box: [0.45, 0.68, 0.12], at: [0, 0.68, 1.55], round: 0.1, color: '#8d5a3a', melt: 0.02 },
      { egg: [0.1, 0.1, 0.1], at: [0.26, 0.7, 1.7], color: '#ffd45a', melt: 0.01 },
      { egg: [0.32, 0.32, 0.14], at: [0.95, 1.18, 1.54], color: '#8fd3f0', melt: 0.03, both: true },
      { egg: [0.14, 0.34, 0.34], at: [1.54, 1.15, 0], color: '#8fd3f0', melt: 0.03, both: true },
    ],
    face: { eye: [0.55, 1.78, 1.6], eyeSize: 0.34, eyeOut: 0.12, ownEyes: false, mouth: [0, 0.98, 1.6], mouthSize: 1.02, wing: [1.6, 2.1, 0], wingSize: 2, top: 3.5 },
  },
  pig: {
    cell: 0.118,
    parts: [
      { egg: [0.6, 0.56, 0.86], at: [0, 0.7, -0.06], color: piggy },
      { egg: [0.42, 0.4, 0.38], at: [0, 0.86, 0.72], color: piggy, melt: 0.16, head: 1 },
      { at: [0, 0.78, 1.0], to: [0, 0.78, 1.2], r: 0.22, r2: 0.2, color: '#e8768d', melt: 0.05, head: 1 },
      { egg: [0.055, 0.085, 0.06], at: [0.085, 0.79, 1.39], color: '#8c3348', paint: true, both: true },
      { at: [0.24, 1.14, 0.66], to: [0.36, 1.32, 0.8], r: 0.13, r2: 0.05, color: '#e8768d', melt: 0.04, both: true, head: 1 },
      { at: [0.32, 0.12, 0.42], to: [0.32, 0.4, 0.4], r: 0.14, r2: 0.17, color: piggy, melt: 0.08, both: true, leg: 1 },
      { at: [0.32, 0.12, -0.5], to: [0.32, 0.4, -0.46], r: 0.14, r2: 0.17, color: piggy, melt: 0.08, both: true, leg: -1 },
      { at: [0, 0.84, -0.88], to: [0.09, 1.02, -1.02], r: 0.07, color: '#e8768d', melt: 0.03, tail: 1 },
      { at: [0.09, 1.02, -1.02], to: [-0.06, 1.12, -1.08], r: 0.065, color: '#e8768d', melt: 0.03, tail: 1 },
      { egg: [1, 0.13, 2], at: [0, 0.02, 0], color: '#a3475c', paint: true },
    ],
    face: { eye: [0.18, 1.02, 1.0], eyeSize: 0.12, eyeOut: 0.32, ownEyes: true, mouth: [0, 0.62, 1.12], mouthSize: 0.36, wing: [0.45, 1.05, -0.05], wingSize: 1.15, top: 1.35 },
  },
  barrel: {
    cell: 0.093,
    parts: [
      { at: [0, 0.2, 0], to: [0, 1.15, 0], r: 0.43, color: '#e0503a' },
      { egg: [0.55, 0.62, 0.55], at: [0, 0.68, 0], color: '#e0503a', melt: 0.06 },
      { box: [2, 0.3, 2], at: [0, -0.27, 0], round: 0.02, color: '#b63a2b', cut: true, melt: 0.03 },
      { box: [2, 0.3, 2], at: [0, 1.64, 0], round: 0.02, color: '#b63a2b', cut: true, melt: 0.03 },
      { box: [2, 0.06, 2], at: [0, 0.3, 0], round: 0.02, color: '#4a4350', paint: true },
      { box: [2, 0.06, 2], at: [0, 1.08, 0], round: 0.02, color: '#4a4350', paint: true },
      // A bang painted on it, so you know.
      { egg: [0.27, 0.12, 0.4], at: [0, 0.7, 0.45], color: '#ffd23e', paint: true },
      { egg: [0.12, 0.26, 0.4], at: [0, 0.7, 0.45], color: '#ffd23e', paint: true },
      { at: [0, 1.3, 0], to: [0.1, 1.52, 0.02], r: 0.055, color: '#fff3df', melt: 0.02 },
      { egg: [0.09, 0.09, 0.09], at: [0.11, 1.57, 0.02], color: '#ffb02e', melt: 0.01 },
    ],
    face: { eye: [0.19, 0.95, 0.42], eyeSize: 0.13, eyeOut: 0.3, ownEyes: false, mouth: [0, 0.55, 0.48], mouthSize: 0.34, wing: [0.42, 0.85, 0], wingSize: 1, top: 1.4 },
  },
  sheep: {
    cell: 0.135,
    parts: [
      { egg: [0.62, 0.56, 0.78], at: [0, 0.86, -0.08], color: wool },
      // Wool: many soft bumps.
      ...([[0.36, 1.2, 0.3], [0.4, 1.22, -0.3], [0.58, 0.88, 0.02], [0.52, 0.8, 0.46], [0.5, 0.8, -0.5], [0.22, 1.3, 0], [0.24, 1.05, -0.78], [0.26, 0.7, -0.78], [0.3, 0.62, 0.36], [0.32, 0.6, -0.3]] as P3[])
        .map((at): Part => ({ egg: [0.25, 0.23, 0.25], at, color: wool, melt: 0.05, both: true })),
      { egg: [0.3, 0.33, 0.34], at: [0, 1.12, 0.84], color: '#4d4350', melt: 0.05, head: 1 },
      { egg: [0.28, 0.18, 0.24], at: [0, 1.42, 0.72], color: wool, melt: 0.05, head: 1 },
      { egg: [0.2, 0.075, 0.1], at: [0.38, 1.2, 0.76], roll: -0.5, color: '#4d4350', melt: 0.04, both: true, head: 1 },
      { at: [0.28, 0.12, 0.36], to: [0.28, 0.5, 0.34], r: 0.105, color: '#4d4350', melt: 0.03, both: true, leg: 1 },
      { at: [0.28, 0.12, -0.44], to: [0.28, 0.5, -0.42], r: 0.105, color: '#4d4350', melt: 0.03, both: true, leg: -1 },
      { egg: [0.16, 0.16, 0.18], at: [0, 1.0, -0.98], color: wool, melt: 0.04, tail: 1 },
    ],
    face: { eye: [0.15, 1.2, 1.1], eyeSize: 0.115, eyeOut: 0.36, ownEyes: true, mouth: [0, 0.98, 1.12], mouthSize: 0.3, wing: [0.5, 1.15, -0.05], wingSize: 1.2, top: 1.6 },
  },
};

const tooth = (x: number, y: number, way: number): Part =>
  ({ at: [x, y, 0.2], to: [x, y + way * 0.3, 0.24], r: 0.15, r2: 0.04, color: '#ffffff', melt: 0.01 });

/** Small shapes that any thing can wear, and things that lie around. */
export const extras = {
  mouth: {
    cell: 0.145,
    parts: [
      { egg: [1, 0.72, 0.2], at: [0, 0, 0], color: '#5a0a18' },
      { ring: [0.98, 0.7, 0.13], at: [0, 0, 0.05], color: '#d3283b', melt: 0.03 },
      { egg: [0.5, 0.22, 0.14], at: [0, -0.32, 0.12], color: '#ff7f8f', melt: 0.03 },
      ...[-0.62, -0.21, 0.21, 0.62].map((x) => tooth(x, 0.62 - x * x * 0.45, -1)),
      ...[-0.42, 0, 0.42].map((x) => tooth(x, -0.62 + x * x * 0.45, 1)),
    ],
  },
  wing: {
    cell: 0.08,
    parts: [
      { egg: [0.42, 0.1, 0.26], at: [0.36, 0, 0.05], color: '#ffffff' },
      { egg: [0.44, 0.075, 0.17], at: [0.62, 0, 0.0], color: '#ffffff', melt: 0.05 },
      { egg: [0.33, 0.07, 0.16], at: [0.58, 0, -0.22], color: '#cfe4fa', melt: 0.03 },
      { egg: [0.24, 0.07, 0.14], at: [0.4, 0, -0.38], color: '#a9cdf2', melt: 0.03 },
    ],
  },
  stump: {
    cell: 0.13,
    parts: [
      { at: [0, 0.1, 0], to: [0, 0.32, 0], r: 0.4, r2: 0.36, color: bark },
      { egg: [0.7, 0.13, 0.22], at: [0, 0.08, 0], color: bark, melt: 0.15 },
      { egg: [0.22, 0.13, 0.7], at: [0, 0.08, 0], color: bark, melt: 0.15 },
      { box: [0.6, 0.3, 0.6], at: [0, 0.78, 0], round: 0.05, color: '#e2b57c', cut: true, melt: 0.04 },
    ],
  },
  logs: {
    cell: 0.11,
    parts: [
      { at: [-0.55, 0.14, 0.15], to: [0.55, 0.14, -0.15], r: 0.14, color: bark },
      { at: [-0.3, 0.2, -0.5], to: [0.3, 0.2, 0.5], r: 0.14, color: '#7d4f30', melt: 0.03 },
      { at: [-0.45, 0.3, -0.35], to: [0.45, 0.26, 0.3], r: 0.12, color: bark, melt: 0.03 },
    ],
  },
  chute: {
    cell: 0.26,
    parts: [
      { egg: [1.4, 1.0, 1.4], at: [0, 2.2, 0], color: '#ff7a5c' },
      { egg: [2, 1.2, 2], at: [0, 1.35, 0], color: '#ffe9c9', cut: true, melt: 0.1 },
      { egg: [0.35, 3, 3], at: [0, 2.2, 0], color: '#ffffff', paint: true },
      { egg: [0.4, 3, 3], at: [1.25, 2.2, 0], color: '#ffffff', paint: true, both: true },
      { at: [1.1, 2.5, 0], to: [0.12, 0.05, 0], r: 0.09, color: '#fff6e6', melt: 0.05, both: true },
    ],
  },
  // What a loud thing wears on its head. Points forward.
  horn: {
    cell: 0.21,
    parts: [
      { at: [0, 0, -0.55], to: [0, 0, 0.75], r: 0.14, r2: 0.66, color: '#ff4f3e' },
      { egg: [0.62, 0.62, 0.42], at: [0, 0, 1.3], color: '#7a1420', cut: true, melt: 0.04 },
      { ring: [0.68, 0.68, 0.1], at: [0, 0, 1.0], color: '#fff3df', melt: 0.03 },
      { at: [0, -0.2, -0.25], to: [0, -0.55, -0.2], r: 0.1, color: '#4a4350', melt: 0.03 },
    ],
  },
  piece: { cell: 0.25, parts: [{ box: [0.5, 0.3, 0.4], at: [0, 0, 0], round: 0.14, color: '#ffffff' }] },
} satisfies Record<string, Recipe>;

export type Shape = Kind | keyof typeof extras;
export const shapeNames = [...Object.keys(recipes), ...Object.keys(extras)] as Shape[];
export const recipeFor = (name: Shape): Recipe => (recipes as Record<string, Recipe>)[name] ?? (extras as Record<string, Recipe>)[name]!;

/** Triangles for the graphics chip. `color` and `bend` are read by the main shader. */
export function clayShape(name: Shape): THREE.BufferGeometry {
  const clay = makeClay(recipeFor(name));
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(clay.place, 3));
  shape.setAttribute('normal', new THREE.BufferAttribute(clay.normal, 3));
  shape.setAttribute('skin', new THREE.BufferAttribute(clay.color, 4));
  shape.setAttribute('bend', new THREE.BufferAttribute(clay.bend, 3));
  shape.setIndex(new THREE.BufferAttribute(clay.index, 1));
  return shape;
}

/** A plain ball that the main shader can paint too: glue, strings and glowing balls. */
export function ballShape(): THREE.BufferGeometry {
  const ball = new THREE.SphereGeometry(1, 10, 7), n = ball.getAttribute('position').count;
  ball.setAttribute('skin', new THREE.BufferAttribute(new Float32Array(n * 4).fill(1), 4));
  ball.setAttribute('bend', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  return ball;
}
