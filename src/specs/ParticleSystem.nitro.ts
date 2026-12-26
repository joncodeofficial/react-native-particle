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

export interface NativeForce {
  position: NativeVec3
  pull: number
  swirl: number
  axis: NativeVec3
  radius: number
  absorb: number
  line: boolean
}

export interface NativeGround {
  position: NativeVec3
  normal: NativeVec3
  along: NativeVec3
  width: number
  length: number
  bounce: number
  friction: number
  kills: boolean
}

export interface NativeFlow {
  strength: number
  size: number
  speed: number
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
  tumble: boolean
  axis: NativeVec3
  glide: number
  variants: number
  forces: NativeForce[]
  grounds: NativeGround[]
  flow: NativeFlow
  sorted: boolean
}

/** Something that has happened to some particles: where, and how fast, for the fastest one. */
export interface ParticleEvent {
  /** How many times. */
  count: number
  x: number
  y: number
  z: number
  /** Units a second; landing on a ground, only against it: how hard it hit. */
  speed: number
}

export interface ParticleEvents {
  /** By `rate`, `burst` or thrown by another system. */
  births: ParticleEvent
  deaths: ParticleEvent
  /** On the effect's `grounds`, each time one lands: not while it rests or slides. */
  touches: ParticleEvent
}

/** Where 3D particles are seen from. */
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
  /** Particles born for each unit the emitter moves, however fast: a trail with no gaps. 0 at first. */
  rateAlong: number
  /** Moves the emitter; until the next frame, particles are born along the way. */
  moveEmitter(x: number, y: number, z?: number): void
  /** Puts the emitter somewhere else, with no trail behind. */
  placeEmitter(x: number, y: number, z?: number): void
  /** `count` particles at once, or as many as fit. */
  burst(count: number, x: number, y: number, z?: number): void
  /**
   * `count` particles at each of the first `places` of `memory`, in one call however many they are.
   * A place is 8 floats: x, y, z, a scale for their size (1: as it is), a velocity they take besides their own (x, y, z)
   * and which of the effect's `tints` (-1: any), see `PLACE`. Keep the memory and write over it.
   */
  burstAt(memory: ArrayBuffer, places: number, count: number): void
  clear(): void
  /** Puts one of the effect's `forces` somewhere else. */
  moveForce(index: number, x: number, y: number, z?: number): void
  /** Puts one of the effect's `grounds` somewhere else, looking to `normal`. */
  placeGround(index: number, position: NativeVec3, normal: NativeVec3): void

  /**
   * Each particle, when it dies, throws `count` of `child` where it was. They take `inherit` of its velocity: 0 unless
   * told, 1 for all of it. It can have several children; for one it already has, this changes the numbers.
   * Update this system before `child`, and keep `child`: this does not hold it.
   */
  throwAtDeath(child: ParticleSystem, count: number, inherit?: number): void
  /** The same, `rate` a second along its way: a trail. */
  throwAlong(child: ParticleSystem, rate: number, inherit?: number): void

  /**
   * What has happened since the last call, for a sound or a tremor. In Skia, `onBirth`, `onDeath` and `onTouch` of
   * `<Particles>` call it: do not mix them.
   */
  takeEvents(): ParticleEvents

  /**
   * One frame of `dt` seconds, for a GPU: writes `instances` (and `poses`) and returns how many.
   * `camera` is only for `sorted` effects.
   */
  updateInstances(dt: number, camera?: Camera): number
  /** One frame of `dt` seconds, for a 2D canvas: writes `positions` and `corners` and returns how many particles. */
  updateTriangles(dt: number, camera?: Camera): number

  /** 32 bytes a particle, see `instanceLayout`. Always the same memory. */
  readonly instances: ArrayBuffer
  /**
   * 16 bytes a particle, see `poseLayout`. If the effect has `tumble`, its turn, a quaternion x, y, z, w. If it has
   * `stretch`, x, y, z from its centre to its tip, besides its size, and a 0. Always the same memory.
   */
  readonly poses: ArrayBuffer
  /** Two triangles a particle: 6 corners of x, y floats. Always the same memory. */
  readonly positions: ArrayBuffer
  /**
   * With each corner, 2 floats: `2 * tint + u` and `2 * life + v`, with `u`, `v` from 0 to 1 across the particle and
   * `life` from 0 to 255: its colour is the texel (life, tint) of `colorTable`.
   * If the effect has `variants`, `tint` has 16 times the chosen one besides. If it has `tumble`, `life` has 256 times
   * the light on it besides, from 0 to 31.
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
