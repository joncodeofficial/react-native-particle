import type { Effect, SystemOptions } from 'react-native-particle';
import type { ParticlesProps } from 'react-native-particle/skia';
import {
  PAPERS,
  chunks,
  firePuffs,
  flash,
  papers,
  smokePuffs,
  crystals,
  smokeTexture,
} from './sheets';

export interface Demo {
  name: string;
  effect: Effect;
  options: SystemOptions;
  look?: Pick<ParticlesProps, 'sprite' | 'additive' | 'shine'>;
  /** This many at once where the screen is touched, and now and then on their own. */
  burst?: number;
  /** Its first force follows the finger, instead of the emitter. */
  magnet?: boolean;
  /** More layers, drawn over it, that burst with it. */
  over?: Omit<Demo, 'name'>[];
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

const INK = '#211c33';

const smokeBall: Effect = {
  shape: { type: 'disc', radius: 20 },
  life: [0.7, 1.25],
  speed: [150, 520],
  gravity: { y: -90 },
  drag: 4.5,
  size: [50, 105],
  sizeOverLife: [
    [0, 0.2],
    [0.12, 1.08],
    [0.2, 1],
    [0.55, 0.95],
    [1, 0.35],
  ],
};

const fireBall: Effect = {
  ...smokeBall,
  life: [0.4, 0.75],
  speed: [40, 330],
  size: [60, 110],
  colorOverLife: [
    [0, '#fffbe0'],
    [0.2, '#ffe04d'],
    [0.5, '#ff9a2e'],
    [0.85, '#f0483e'],
  ],
};

// The same balls (same seed) in ink and a bit larger: behind the others, one outline for all.
const inOutline = (effect: Effect): Effect => ({
  ...effect,
  size: (effect.size as [number, number]).map(size => size + 7) as [
    number,
    number,
  ],
  colorOverLife: [INK],
});

/** Cartoon, by layers. */
const explosion: Demo = {
  name: 'Explosion',
  effect: inOutline(smokeBall),
  options: { capacity: 100, seed: 1 },
  look: { sprite: smokePuffs },
  burst: 20,
  over: [
    {
      effect: inOutline(fireBall),
      options: { capacity: 80, seed: 2 },
      look: { sprite: firePuffs },
      burst: 14,
    },
    {
      effect: smokeBall,
      options: { capacity: 100, seed: 1 },
      look: { sprite: smokePuffs },
      burst: 20,
    },
    {
      effect: fireBall,
      options: { capacity: 80, seed: 2 },
      look: { sprite: firePuffs },
      burst: 14,
    },
    {
      effect: {
        life: [0.7, 1.2],
        speed: [250, 900],
        velocity: { y: [-420, -80] },
        gravity: { y: 1500 },
        drag: 0.8,
        size: [22, 42],
        sizeOverLife: [
          [0, 1],
          [0.75, 1],
          [1, 0],
        ],
        tints: ['#ff6b4a', '#ffd23f', '#8f8aa8', '#5d5775'],
        rotation: [0, 360],
        spin: [-720, 720],
        tumble: true,
        variants: 3,
      },
      options: { capacity: 80 },
      look: { sprite: chunks, shine: 0.4 },
      burst: 14,
    },
    {
      effect: {
        life: 0.16,
        size: 300,
        sizeOverLife: [0.35, 1, 0.9],
        colorOverLife: ['#ffffff', '#fff3a0'],
        rotation: [0, 360],
      },
      options: { capacity: 8 },
      look: { sprite: flash },
      burst: 1,
    },
  ],
};

// Falls all over the screen, on a wind that changes; `near` is how close: 1 for the middle.
const flakes = (near: number, opacity: string): Effect => ({
  shape: { type: 'box', width: 800, height: 1100 },
  life: [5, 8],
  velocity: { x: [-15 * near, 25 * near], y: [45 * near, 85 * near] },
  flow: { strength: 34 * near, size: 420, speed: 0.06 },
  size: 1,
  colorOverLife: [
    [0, '#ffffff00'],
    [0.12, `#ffffff${opacity}`],
    [0.85, `#ffffff${opacity}`],
    [1, '#ffffff00'],
  ],
});

/** From the far flakes to the near ones, out of focus. */
const snow: Demo = {
  name: 'Snow',
  effect: { ...flakes(0.55, '70'), size: [2, 4.5] },
  options: { capacity: 1500, rate: 160 },
  over: [
    {
      effect: { ...flakes(1, 'c0'), size: [5, 9] },
      options: { capacity: 600, rate: 50 },
      look: { sprite: 'soft' },
    },
    {
      effect: {
        ...flakes(1.35, 'e6'),
        size: [13, 24],
        rotation: [0, 360],
        spin: [-110, 110],
        tumble: true,
        variants: 3,
      },
      options: { capacity: 250, rate: 17 },
      look: { sprite: crystals, shine: 0.7 },
    },
    {
      effect: { ...flakes(2.6, '30'), size: [38, 80] },
      options: { capacity: 60, rate: 2.6 },
      look: { sprite: 'soft' },
    },
  ],
};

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
      shape: { type: 'disc', radius: 14 },
      life: [3, 5],
      velocity: { x: [-12, 12], y: [-190, -130] },
      flow: { strength: 42, size: 260, speed: 0.12 },
      drag: 0.35,
      size: [210, 330],
      sizeOverLife: [
        [0, 0.16],
        [0.3, 0.55],
        [1, 1],
      ],
      colorOverLife: [
        [0, '#e8e4e000'],
        [0.06, '#e8e4e0b0'],
        [0.4, '#b9bcc670'],
        [1, '#9aa0ae00'],
      ],
      // The light is in the texture, from above: they hardly turn.
      rotation: [-50, 50],
      spin: [-16, 16],
      variants: 4,
    },
    options: { capacity: 400, rate: 34 },
    look: { sprite: smokeTexture },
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
  snow,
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
      forces: [{ pull: 1500, absorb: 30 }],
      tumble: { y: 1 },
      rotation: [0, 360],
      spin: [360, 720],
      size: [34, 44],
      sizeOverLife: [
        [0, 0],
        [0.05, 1],
        [1, 1],
      ],
    },
    options: { capacity: 400 },
    look: { sprite: require('../assets/coin.png'), shine: 0.6 },
    burst: 26,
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
  explosion,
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
  shape: { type: 'disc', radius: 0.35, plane: 'xz' },
  life: [3.5, 5.5],
  velocity: { x: [-0.12, 0.12], y: [1.5, 2.1], z: [-0.12, 0.12] },
  flow: { strength: 0.5, size: 3.5, speed: 0.1 },
  drag: 0.25,
  size: [2, 3],
  sizeOverLife: [
    [0, 0.2],
    [0.3, 0.55],
    [1, 1],
  ],
  colorOverLife: [
    [0, '#ffb06a00'],
    [0.05, '#ff9a4de0'],
    [0.16, '#a89c98c8'],
    [0.45, '#a3a7b480'],
    [1, '#8f96a600'],
  ],
  // The light is in the texture, from above: they hardly turn.
  rotation: [-50, 50],
  spin: [-14, 14],
  variants: 4,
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

/** A rain of coins. */
export const coins: Effect = {
  is3D: true,
  shape: { type: 'box', width: 7, height: 1, depth: 7 },
  life: [2.4, 3],
  gravity: { y: -5 },
  drag: 0.4,
  size: [0.4, 0.6],
  rotation: [0, 360],
  spin: [200, 620],
  tumble: true,
};
