import type { Effect, SystemOptions } from 'react-native-particle';
import type { ParticlesProps } from 'react-native-particle/skia';
import { PAPERS, explosion, papers } from './sheets';

export interface Demo {
  name: string;
  effect: Effect;
  options: SystemOptions;
  look?: Pick<ParticlesProps, 'sprite' | 'additive' | 'shine'>;
  /** This many at once where the screen is touched, and now and then on their own. */
  burst?: number;
  /** Its first force follows the finger, instead of the emitter. */
  magnet?: boolean;
  /** What its particles throw. */
  throws?: (Omit<Demo, 'name'> & {
    when: 'atDeath' | 'along';
    count: number;
    inherit?: number;
  })[];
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
      flow: { strength: 220, size: 260, speed: 0.4 },
      turbulence: { x: 300 },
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
      flow: { strength: 55, size: 300, speed: 0.12 },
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
      life: [3.5, 6],
      velocity: { x: [-260, 260], y: [-1900, -500] },
      speed: [0, 500],
      gravity: { y: 480 },
      drag: 3,
      flow: { strength: 160, size: 340, speed: 0.15 },
      size: [14, 24],
      sizeOverLife: [
        [0, 0.3],
        [0.04, 1],
        [1, 1],
      ],
      colorOverLife: [
        [0, 'white'],
        [0.9, 'white'],
        [1, 'transparent'],
      ],
      tints: PARTY,
      rotation: [0, 360],
      spin: [-520, 520],
      tumble: true,
      glide: 0.85,
      variants: PAPERS,
    },
    options: { capacity: 3000 },
    look: { sprite: papers, shine: 1 },
    burst: 220,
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
      shape: { type: 'box', width: 240 },
      life: [0.9, 1.3],
      velocity: { x: [-70, 70], y: [-600, -460] },
      gravity: { y: 420 },
      size: 6,
      colorOverLife: ['#fff3c4'],
    },
    options: { capacity: 20, rate: 1.6 },
    throws: [
      {
        when: 'along',
        count: 90,
        effect: {
          life: [0.2, 0.6],
          speed: [0, 30],
          gravity: { y: 120 },
          size: [2, 5],
          sizeOverLife: [1, 0],
          colorOverLife: ['#ffe08a', '#ff7a1a'],
        },
        options: { capacity: 1500 },
        look: { additive: true },
      },
      {
        when: 'atDeath',
        count: 260,
        inherit: 0.4,
        effect: {
          life: [0.8, 1.9],
          speed: [120, 560],
          gravity: { y: 200 },
          drag: 2.1,
          size: [3, 6],
          stretch: 0.05,
          sizeOverLife: [1, 0.8, 0],
          tints: PARTY,
        },
        options: { capacity: 4000 },
        look: { additive: true },
      },
    ],
  },
  {
    name: 'Coins',
    effect: {
      life: 5,
      speed: [150, 420],
      drag: 2.5,
      forces: [{ pull: 1500, absorb: 26 }],
      size: [16, 22],
      sizeOverLife: [
        [0, 0],
        [0.05, 1],
        [1, 1],
      ],
      colorOverLife: ['#ffd23f'],
    },
    options: { capacity: 400 },
    burst: 36,
    magnet: true,
    throws: [
      {
        when: 'atDeath',
        count: 6,
        effect: {
          life: [0.15, 0.4],
          speed: [60, 260],
          size: [3, 6],
          stretch: 0.04,
          sizeOverLife: [1, 0],
          colorOverLife: ['#fff7d6', '#ffb800'],
        },
        options: { capacity: 1000 },
        look: { additive: true },
      },
    ],
  },
  {
    name: 'Portal',
    effect: {
      shape: { type: 'ring', radius: 150 },
      life: [1.2, 2.4],
      forces: [{ pull: 1100, swirl: 720, absorb: 14 }],
      drag: 3,
      size: [4, 9],
      stretch: 0.06,
      colorOverLife: [
        [0, '#7b5cff00'],
        [0.2, '#7b5cff'],
        [0.7, '#4cc9f0'],
        [1, '#ffffff'],
      ],
    },
    options: { capacity: 2500, rate: 900 },
    look: { sprite: 'soft', additive: true },
    magnet: true,
  },
  {
    name: 'Explosion',
    effect: {
      shape: { type: 'disc', radius: 30 },
      life: [0.6, 0.8],
      size: [190, 260],
      rotation: [0, 360],
    },
    options: { capacity: 60 },
    look: { sprite: explosion },
    burst: 2,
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

/** It covers what is behind, so it goes sorted. */
export const smoke: Effect = {
  is3D: true,
  shape: { type: 'disc', radius: 0.5, plane: 'xz' },
  life: [3, 5],
  velocity: { y: [0.8, 1.5] },
  flow: { strength: 1.2, size: 4, speed: 0.1 },
  size: [1.2, 2.2],
  sizeOverLife: [0.2, 0.8, 1],
  colorOverLife: [
    [0, '#ff8a3d00'],
    [0.08, '#ff8a3dcc'],
    [0.3, '#5d6375bb'],
    [1, '#c6cbd800'],
  ],
  sorted: true,
};

export const paper: Effect = {
  is3D: true,
  shape: { type: 'box', width: 7, height: 1, depth: 7 },
  life: [4, 6],
  flow: { strength: 1, size: 5, speed: 0.1 },
  gravity: { y: -3.2 },
  drag: 2.6,
  glide: 0.85,
  variants: PAPERS,
  size: [0.2, 0.34],
  colorOverLife: [
    [0, '#ffffff00'],
    [0.05, '#ffffff'],
    [0.9, '#ffffff'],
    [1, '#ffffff00'],
  ],
  tints: PARTY,
  rotation: [0, 360],
  spin: [-360, 360],
  tumble: true,
  sorted: true,
};

/** Cubes. */
export const debris: Effect = {
  is3D: true,
  shape: { type: 'ball', radius: 0.4 },
  life: [1.6, 2.8],
  speed: [1, 6],
  velocity: { y: [2, 6] },
  gravity: { y: -8 },
  drag: 0.2,
  size: [0.08, 0.32],
  sizeOverLife: [
    [0, 1],
    [0.8, 1],
    [1, 0],
  ],
  tints: ['#8d99ae', '#edf2f4', '#ef233c', '#ff9f1c', '#5c677d'],
  rotation: [0, 360],
  spin: [-540, 540],
  tumble: true,
};
