import type { Effect, SystemOptions } from 'react-native-particle';
import type { ParticlesProps } from 'react-native-particle/skia';
import {
  bubble,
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
  /** Its emitter flies round until the screen is touched. */
  flies?: boolean;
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
  {
    name: 'Speed',
    effect: {
      shape: { type: 'ring', radius: 150 },
      life: [0.25, 0.5],
      speed: [500, 1300],
      size: [16, 34],
      stretch: 0.07,
      sizeOverLife: [0.3, 1],
      colorOverLife: ['#ffffff00', '#ffffffdd', '#8fd3ff00'],
    },
    options: { capacity: 300, rate: 170 },
    look: { sprite: { width: 5, height: 1 } },
  },
  {
    name: 'Ribbons',
    effect: {
      life: [2.5, 4],
      velocity: { x: [-240, 240], y: [-1500, -500] },
      gravity: { y: 480 },
      drag: 2.6,
      size: [22, 40],
      tints: ['#ff4d6d', '#ffd166', '#06d6a0', '#4cc9f0'],
      rotation: [0, 360],
      spin: [-520, 520],
      tumble: true,
      glide: 0.8,
    },
    options: { capacity: 600 },
    look: { sprite: { width: 3, height: 1 }, shine: 1 },
    burst: 90,
  },
  {
    name: 'Dash',
    effect: {
      life: [0.6, 0.75],
      size: [30, 36],
      sizeOverLife: [1, 0.55, 0],
      colorOverLife: ['#f2feff', '#4cc9f0', '#6a4dff', '#6a4dff00'],
    },
    options: { capacity: 1500, rateAlong: 0.3 },
    look: { sprite: 'soft', additive: true },
    flies: true,
    throws: [
      {
        when: 'along',
        count: 2.5,
        effect: {
          life: [0.3, 0.8],
          speed: [10, 110],
          drag: 2,
          size: [2, 5],
          sizeOverLife: [1, 0],
          colorOverLife: ['#ffffff', '#4cc9f0'],
        },
        options: { capacity: 1500 },
        look: { additive: true },
      },
    ],
  },
  {
    name: 'Bubbles',
    effect: {
      shape: { type: 'box', width: 220, height: 20 },
      life: [2.2, 5],
      velocity: { x: [-20, 20], y: [-60, -20] },
      gravity: { y: -70 },
      drag: 0.7,
      flow: { strength: 90, size: 170, speed: 0.2 },
      size: [18, 62],
      sizeOverLife: [
        [0, 0.2],
        [0.12, 1],
        [1, 1.08],
      ],
    },
    options: { capacity: 200, rate: 13 },
    look: { sprite: bubble },
    throws: [
      {
        when: 'atDeath',
        count: 9,
        inherit: 0.5,
        effect: {
          shape: { type: 'ring', radius: 18 },
          life: [0.2, 0.45],
          speed: [40, 130],
          gravity: { y: 420 },
          size: [2, 5],
          sizeOverLife: [1, 0],
          colorOverLife: ['#d9f6ff', '#8fd3ff'],
        },
        options: { capacity: 600 },
      },
    ],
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

/** A slope with edges, where the debris bounces, slides and falls. */
export const RAMP = {
  position: { x: 0, y: 0.6, z: 0 },
  normal: { x: 0.36, y: 1, z: 0 },
  width: 5.4,
  length: 5.4,
};

/** Cubes. */
export const debris: Effect = {
  is3D: true,
  shape: { type: 'ball', radius: 0.4 },
  life: [3, 4.5],
  speed: [0.5, 4],
  velocity: { y: [0, 4] },
  gravity: { y: -9.8 },
  drag: 0.1,
  grounds: [{ ...RAMP, bounce: 0.45, friction: 0.25 }],
  size: [0.1, 0.34],
  sizeOverLife: [
    [0, 1],
    [0.9, 1],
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

/** Its drops die on the ground, and each one throws a ring and droplets. */
export const rain: Effect = {
  is3D: true,
  shape: { type: 'box', width: 9, height: 1, depth: 9 },
  life: 3,
  velocity: { x: [-0.8, -0.6], y: [-12, -10] },
  grounds: [{ bounce: 1, kills: true }],
  size: [0.025, 0.04],
  stretch: 0.05,
  colorOverLife: ['#bcd9ffaa'],
};

export const droplets: Effect = {
  is3D: true,
  life: [0.2, 0.4],
  velocity: { x: [-1, 1], y: [1, 2.6], z: [-1, 1] },
  gravity: { y: -9.8 },
  size: [0.03, 0.06],
  sizeOverLife: [1, 0.3],
  colorOverLife: ['#dcecff', '#bcd9ff88'],
};

/** Lying on the ground: it tumbles round X, a quarter of a turn. */
export const ripple: Effect = {
  is3D: true,
  life: [0.5, 0.8],
  size: [0.5, 0.9],
  sizeOverLife: [0.05, 0.75, 1],
  colorOverLife: ['#dcecffcc', '#bcd9ff00'],
  tumble: { x: 1 },
  rotation: 90,
};

export const flames: Effect = {
  is3D: true,
  shape: { type: 'disc', radius: 0.42, plane: 'xz' },
  life: [0.5, 1.15],
  velocity: { x: [-0.15, 0.15], y: [1.6, 3], z: [-0.15, 0.15] },
  flow: { strength: 4, size: 1.8, speed: 0.6 },
  // Drawn in as they rise.
  forces: [{ pull: 2.2, axis: { y: 1 }, line: true }],
  size: [0.7, 1.2],
  sizeOverLife: [0.5, 1, 0.15],
  colorOverLife: [
    [0, '#ffe9a000'],
    [0.12, '#ffd057aa'],
    [0.45, '#ff7a1a88'],
    [0.8, '#d4281044'],
    [1, '#80100000'],
  ],
};

export const embers: Effect = {
  is3D: true,
  shape: { type: 'disc', radius: 0.45, plane: 'xz' },
  life: [1.2, 3],
  velocity: { y: [1.5, 3.8] },
  speed: [0, 0.6],
  flow: { strength: 6, size: 1.6, speed: 0.4 },
  drag: 0.6,
  size: [0.03, 0.06],
  stretch: 0.03,
  sizeOverLife: [1, 1, 0],
  colorOverLife: ['#fff3b0', '#ff9a2e', '#ff4d1a'],
};

/** On the ground, and never the same: the light of the fire. */
export const glow: Effect = {
  is3D: true,
  life: [0.15, 0.35],
  size: [5, 7],
  sizeOverLife: [0.85, 1, 0.85],
  colorOverLife: ['#ff7a1a00', '#ff7a1a30', '#ff7a1a00'],
  tumble: { x: 1 },
  rotation: 90,
};

/** Dust that goes round a line and opens as it rises. */
export const tornado: Effect = {
  is3D: true,
  shape: { type: 'disc', radius: 0.25, plane: 'xz' },
  life: [2.4, 3.6],
  velocity: { y: [1.7, 2.5] },
  forces: [{ pull: 5, swirl: 9, axis: { y: 1 }, line: true }],
  flow: { strength: 1.5, size: 3, speed: 0.2 },
  drag: 3,
  gravity: { y: 6 },
  size: [0.25, 0.6],
  sizeOverLife: [0.4, 1, 1.5],
  colorOverLife: [
    [0, '#c9a87800'],
    [0.08, '#c9a87899'],
    [0.7, '#a08c7866'],
    [1, '#8c806f00'],
  ],
  rotation: [0, 360],
  variants: 4,
  sorted: true,
};

/** What it has torn off. */
export const torn: Effect = {
  ...tornado,
  life: [3, 4.5],
  size: [0.08, 0.2],
  sizeOverLife: [1, 1, 0],
  colorOverLife: ['#ffffff'],
  tints: ['#7a5a3a', '#4f6b3a', '#8f8aa8', '#5d5775'],
  spin: [-720, 720],
  tumble: true,
  variants: 3,
};

export const campSmoke: Effect = {
  ...smoke,
  shape: { type: 'disc', radius: 0.2, plane: 'xz' },
  life: [2.5, 4],
  size: [1.2, 2],
  colorOverLife: [
    [0, '#6b646000'],
    [0.2, '#6b646066'],
    [1, '#8f96a600'],
  ],
};
