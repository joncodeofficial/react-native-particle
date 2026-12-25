import type { HybridObject } from 'react-native-nitro-modules'

// What the C++ engine takes, all filled in. Apps write an `Effect` (src/effect.ts), which becomes this.

export interface NativeVec3 {
  x: number
  y: number
  z: number
}

export interface NativeRange {
  min: number
  max: number
}

export interface NativeSizeStop {
  at: number
  scale: number
}

export interface NativeColorStop {
  at: number
  r: number
  g: number
  b: number
  a: number
}

export type NativeShape = 'point' | 'box' | 'disc' | 'ring' | 'ball' | 'shell'
export type NativePlane = 'xy' | 'xz' | 'yz'

export interface NativeEffect {
  flat: boolean
  shape: NativeShape
  plane: NativePlane
  radius: number
  box: NativeVec3
  life: NativeRange
  velocityX: NativeRange
  velocityY: NativeRange
  velocityZ: NativeRange
  speed: NativeRange
  gravity: NativeVec3
  drag: number
  turbulence: NativeVec3
  size: NativeRange
  sizeOverLife: NativeSizeStop[]
  colorOverLife: NativeColorStop[]
  tints: NativeColorStop[]
  rotation: NativeRange
  spin: NativeRange
  stretch: number
}

/** Where 3D particles are seen from, for a 2D canvas. */
export interface Camera {
  /** 16 numbers by columns, as WebGPU and TypeGPU have them. */
  viewProjection: number[]
  /** The canvas, in the units it is drawn in. */
  width: number
  height: number
}

/**
 * The particles of one effect. It can be used from any thread, worklets included.
 * It draws nothing: each frame, one `update` moves the particles and leaves them ready in its buffers.
 */
export interface ParticleSystem extends HybridObject<{
  ios: 'c++'
  android: 'c++'
}> {
  /** How many are alive. */
  readonly count: number
  /** The most that can be alive at once. */
  readonly capacity: number

  /** Particles born a second at the emitter. 0 at first. */
  rate: number
  /** Moves the emitter; until the next frame, particles are born along the way. */
  moveEmitter(x: number, y: number, z?: number): void
  /** Puts the emitter somewhere else, with no trail behind. */
  placeEmitter(x: number, y: number, z?: number): void
  /** `count` particles at once, or as many as fit. */
  burst(count: number, x: number, y: number, z?: number): void
  clear(): void

  /** One frame of `dt` seconds, for a GPU: writes `instances` (and `stretches`) and returns how many. */
  updateInstances(dt: number): number
  /** One frame of `dt` seconds, for a 2D canvas: writes `positions` and `corners` and returns how many particles. */
  updateTriangles(dt: number, camera?: Camera): number

  /** 32 bytes a particle, see `instanceLayout`. Always the same memory. */
  readonly instances: ArrayBuffer
  /**
   * If the effect has `stretch`, 16 bytes a particle: x, y, z from its centre to its tip, besides its size, and a 0.
   * See `stretchLayout`. Always the same memory.
   */
  readonly stretches: ArrayBuffer
  /** Two triangles a particle: 6 corners of x, y floats. Always the same memory. */
  readonly positions: ArrayBuffer
  /**
   * With each corner, 2 floats: `2 * tint + u` and `2 * life + v`, with `u`, `v` from 0 to 1 across the particle and
   * `life` from 0 to 255: its colour is the texel (life, tint) of `colorTable`.
   */
  readonly corners: ArrayBuffer
  /** The colours along the life: 256 RGBA texels (8 bits, not premultiplied) for each tint. */
  readonly colorTable: ArrayBuffer
}

export interface ParticleFactory extends HybridObject<{
  ios: 'c++'
  android: 'c++'
}> {
  create(
    effect: NativeEffect,
    capacity: number,
    seed: number,
    threads: number
  ): ParticleSystem
}
