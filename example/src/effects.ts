import type { Effect, SystemOptions } from 'react-native-particle';
import type { ParticlesProps } from 'react-native-particle/skia';

export interface Demo {
  name: string;
  effect: Effect;
  options: SystemOptions;
  look?: Pick<ParticlesProps, 'sprite' | 'additive'>;
  /** This many at once where the screen is touched. */
  burst?: number;
}

const PARTY = [
  '#ff4d6d',
  '#ffd166',
  '#06d6a0',
  '#4cc9f0',
  '#b388ff',
  '#ff9f1c',
];

/** In pixels. */
export const flat: Demo[] = [
  {
    name: 'Fire',
    effect: {
      shape: { type: 'disc', radius: 26 },
      life: [0.6, 1.5],
      velocity: { x: [-22, 22], y: [-240, -110] },
      turbulence: { x: 700 },
      drag: 0.6,
      size: [46, 84],
      sizeOverLife: [0.5, 1, 0.1],
      colorOverLife: [
        [0, '#fff2a800'],
        [0.12, '#ffd45ecc'],
        [0.4, '#ff7a1a99'],
        [0.75, '#c4200f55'],
        [1, 'transparent'],
      ],
    },
    options: { capacity: 600, rate: 320 },
    look: { sprite: 'soft', additive: true },
  },
  {
    name: 'Smoke',
    effect: {
      shape: { type: 'disc', radius: 12 },
      life: [2.5, 4.5],
      velocity: { x: [-14, 14], y: [-120, -60] },
      turbulence: 260,
      drag: 0.35,
      size: [110, 190],
      sizeOverLife: [0.25, 0.8, 1],
      colorOverLife: [
        [0, '#aab2c200'],
        [0.15, '#aab2c255'],
        [1, 'transparent'],
      ],
    },
    options: { capacity: 400, rate: 60 },
    look: { sprite: 'soft' },
  },
  {
    name: 'Sparks',
    effect: {
      life: [0.3, 0.9],
      speed: [80, 620],
      gravity: { y: 900 },
      drag: 1.8,
      size: [3, 6],
      stretch: 0.05,
      sizeOverLife: [1, 0],
      colorOverLife: ['#fffbe0', '#ffc233', '#ff5a1f'],
    },
    options: { capacity: 2000, rate: 900 },
    look: { additive: true },
    burst: 300,
  },
  {
    name: 'Confetti',
    effect: {
      life: [2.2, 3.6],
      velocity: { x: [-60, 60], y: [-820, -420] },
      speed: [0, 320],
      gravity: { y: 760 },
      turbulence: 900,
      drag: 1.1,
      size: [9, 16],
      colorOverLife: [
        [0, 'white'],
        [0.85, 'white'],
        [1, 'transparent'],
      ],
      tints: PARTY,
      rotation: [0, 360],
      spin: [-540, 540],
    },
    options: { capacity: 3000, rate: 90 },
    look: { sprite: 'square' },
    burst: 250,
  },
  {
    name: 'Snow',
    effect: {
      shape: { type: 'box', width: 700, height: 500 },
      life: [4, 7],
      velocity: { x: [-22, 22], y: [40, 110] },
      turbulence: { x: 300 },
      size: [3, 9],
      colorOverLife: [
        [0, '#ffffff00'],
        [0.15, '#ffffffdd'],
        [0.8, '#ffffffdd'],
        [1, 'transparent'],
      ],
    },
    options: { capacity: 2000, rate: 260 },
  },
  {
    name: 'Rain',
    effect: {
      shape: { type: 'box', width: 700, height: 1100 },
      life: [0.3, 0.6],
      velocity: { x: [-190, -150], y: [1300, 1700] },
      size: [3, 5],
      stretch: 0.04,
      colorOverLife: ['#bcd9ff00', '#bcd9ff', '#bcd9ff00'],
    },
    options: { capacity: 1500, rate: 900 },
    look: { sprite: 'soft' },
  },
  {
    name: 'Fireworks',
    effect: {
      life: [0.7, 1.9],
      speed: [180, 640],
      gravity: { y: 220 },
      drag: 2.1,
      size: [4, 9],
      sizeOverLife: [1, 0.8, 0],
      tints: PARTY,
    },
    options: { capacity: 6000 },
    look: { additive: true },
    burst: 900,
  },
];

/** In metres, Y up. */
export const fountain: Effect = {
  is3D: true,
  shape: { type: 'disc', radius: 0.12, plane: 'xz' },
  life: [1.6, 2.6],
  velocity: { x: [-0.9, 0.9], y: [6.5, 9], z: [-0.9, 0.9] },
  gravity: { y: -7 },
  drag: 0.15,
  turbulence: 6,
  size: [0.04, 0.1],
  stretch: 0.05,
  sizeOverLife: [0.5, 1, 0.3],
  colorOverLife: ['#fff6c9', '#ffb02e', '#ff3d6e', '#5b2dff00'],
};

/** A ring on the ground that swirls up round the fountain. */
export const halo: Effect = {
  is3D: true,
  shape: { type: 'ring', radius: 3, plane: 'xz' },
  life: [1.5, 3],
  velocity: { y: [0.2, 1.2] },
  turbulence: 5,
  size: [0.04, 0.1],
  sizeOverLife: [0, 1, 0],
  colorOverLife: ['#4cc9f0', '#7b5cff', 'transparent'],
};
