import { processColor, type ColorValue } from 'react-native'
import type {
  NativeColorStop,
  NativeEffect,
  NativePlane,
  NativeRange,
  NativeSizeStop,
  NativeVec3,
} from './specs/ParticleSystem.nitro'

/** The same for all, or each particle its own between two. */
export type Range = number | readonly [min: number, max: number]

/** A value along the life: evenly spread, `[0, 1, 0]`, or placed from 0 to 1, `[[0, 0], [0.2, 1], [1, 0]]`. */
export type Curve<T> =
  readonly T[] | readonly (readonly [at: number, value: T])[]

export type Shape =
  | { type: 'point' }
  /** Its whole width, height and depth. */
  | { type: 'box'; width?: number; height?: number; depth?: number }
  /** Flat circles, on XY unless told. `ring` is only its edge. */
  | { type: 'disc' | 'ring'; radius: number; plane?: NativePlane }
  /** 3D. `shell` is only its surface. */
  | { type: 'ball' | 'shell'; radius: number }

/** Acts on the particles near a point. `system.moveForce` moves it. */
export interface Force {
  position?: Partial<NativeVec3>
  /** Acceleration towards it. Negative, away. */
  pull?: number
  /** Acceleration round it, or round `axis` in 3D (Y unless told). */
  swirl?: number
  axis?: Partial<NativeVec3>
  /** How far it reaches, less and less. Everywhere unless told. */
  radius?: number
  /** Particles that come this near die. */
  absorb?: number
  /** 3D: from the whole line of `axis`, not only from `position`: a tornado. */
  line?: boolean
}

/**
 * A flat ground to bounce on, on any slope. Particles know of nothing else: not of your physics, nor of each other.
 * They touch it with half their size. `system.placeGround` moves it.
 */
export interface Ground {
  /** Its middle. */
  position?: Partial<NativeVec3>
  /** Where it looks. Up unless told: Y in 3D, -Y in 2D. */
  normal?: Partial<NativeVec3>
  /** Where its `length` goes, in 3D. Z unless told. */
  along?: Partial<NativeVec3>
  /** Endless unless told. */
  width?: number
  length?: number
  /** The share of the speed against it they come back with. 0 unless told. */
  bounce?: number
  /** How much it brakes them, 0 unless told. On a slope they stop if it is over its rise by its run. */
  friction?: number
  /** They die as they touch it: with `throwAtDeath`, splashes. */
  kills?: boolean
}

/** Currents that change little by little from place to place. */
export interface Flow {
  /** The most it accelerates, roughly. */
  strength: number
  /** How far apart two whirls are. */
  size: number
  /** Times a second the currents go through all their changes. 0 unless told: they stay. */
  speed?: number
}

/** An effect, in the units of what draws it: pixels, metres... Times are seconds; angles, degrees. */
export interface Effect {
  /** With depth. */
  is3D?: boolean
  /** Where particles are born, round the emitter. A point at first. */
  shape?: Shape
  /** Seconds each one lives. */
  life: Range
  velocity?: { x?: Range; y?: Range; z?: Range }
  /** Away from the emitter, on top of `velocity`. */
  speed?: Range
  gravity?: Partial<NativeVec3>
  /** Slows down: the speed left after a second is `exp(-drag)`. */
  drag?: number
  forces?: readonly Force[]
  grounds?: readonly Ground[]
  /** For smoke and fire: neighbours go together. */
  flow?: Flow
  /** A random push each frame: the most it accelerates, every way or by axis. */
  turbulence?: number | Partial<NativeVec3>
  /** Its side when `sizeOverLife` is 1. */
  size: Range
  sizeOverLife?: Curve<number>
  /** `'transparent'` keeps the colour before it. */
  colorOverLife?: Curve<ColorValue>
  /** Each particle takes one of these (16 at most) and multiplies its colour by it. */
  tints?: readonly ColorValue[]
  rotation?: Range
  /** Degrees a second. */
  spin?: Range
  /** Drawn along its way, longer by what it travels in these seconds. Instead of `rotation`. */
  stretch?: number
  /** `rotation` and `spin` go round this axis in 3D, instead of flat. `true`: each particle its own. */
  tumble?: boolean | Partial<NativeVec3>
  /** With `tumble`, how little `drag` brakes it edge-on, from 0 to 1: paper that slides from side to side. */
  glide?: number
  /** Pictures to choose from: each particle takes one of this many. For a `random` sheet. */
  variants?: number
  /** 3D: draws the far ones first, for particles that cover each other. It needs the camera. */
  sorted?: boolean
}

const range = (r: Range = 0, scale = 1): NativeRange =>
  typeof r === 'number'
    ? { min: r * scale, max: r * scale }
    : { min: r[0] * scale, max: r[1] * scale }

const vec3 = (v: Partial<NativeVec3> = {}): NativeVec3 => ({
  x: v.x ?? 0,
  y: v.y ?? 0,
  z: v.z ?? 0,
})

const RADIANS = Math.PI / 180

function stops<T>(curve: Curve<T> = []): [at: number, value: T][] {
  return curve.map((stop, i) =>
    Array.isArray(stop)
      ? [stop[0], stop[1]]
      : [curve.length > 1 ? i / (curve.length - 1) : 0, stop as T]
  )
}

function color(value: ColorValue, at = 0): NativeColorStop {
  const argb = processColor(value)
  if (typeof argb !== 'number') {
    throw new Error(`react-native-particle: "${String(value)}" is not a color`)
  }
  const byte = (shift: number) => ((argb >>> shift) & 255) / 255
  return { at, r: byte(16), g: byte(8), b: byte(0), a: byte(24) }
}

function colors(curve?: Curve<ColorValue>): NativeColorStop[] {
  const all = stops(curve)
  const native = all.map(([at, value]) => color(value, at))
  // `transparent` is black: fading to it would darken.
  return native.map((stop, i) => {
    if (all[i]?.[1] !== 'transparent') {
      return stop
    }
    const { r, g, b } = native[i - 1] ?? native[i + 1] ?? stop
    return { ...stop, r, g, b }
  })
}

const sizes = (curve?: Curve<number>): NativeSizeStop[] =>
  stops(curve).map(([at, scale]) => ({ at, scale }))

export function toNative(effect: Effect): NativeEffect {
  const shape = effect.shape ?? { type: 'point' }
  const { turbulence = 0, velocity = {}, tumble = false } = effect
  return {
    flat: !effect.is3D,
    shape: shape.type,
    plane: ('plane' in shape && shape.plane) || 'xy',
    radius: 'radius' in shape ? shape.radius : 0,
    box:
      shape.type === 'box'
        ? vec3({ x: shape.width, y: shape.height, z: shape.depth })
        : vec3(),
    life: range(effect.life),
    velocityX: range(velocity.x),
    velocityY: range(velocity.y),
    velocityZ: range(velocity.z),
    speed: range(effect.speed),
    gravity: vec3(effect.gravity),
    drag: effect.drag ?? 0,
    turbulence:
      typeof turbulence === 'number'
        ? { x: turbulence, y: turbulence, z: turbulence }
        : vec3(turbulence),
    size: range(effect.size),
    sizeOverLife: sizes(effect.sizeOverLife),
    colorOverLife: colors(effect.colorOverLife),
    tints: effect.tints?.map((tint) => color(tint)) ?? [],
    rotation: range(effect.rotation, RADIANS),
    spin: range(effect.spin, RADIANS),
    stretch: effect.stretch ?? 0,
    tumble: tumble !== false,
    axis: vec3(typeof tumble === 'object' ? tumble : {}),
    glide: effect.glide ?? 0,
    variants: effect.variants ?? 1,
    forces:
      effect.forces?.map((force) => ({
        position: vec3(force.position),
        pull: force.pull ?? 0,
        swirl: force.swirl ?? 0,
        axis: vec3(force.axis ?? { y: 1 }),
        radius: force.radius ?? 0,
        absorb: force.absorb ?? 0,
        line: force.line ?? false,
      })) ?? [],
    grounds:
      effect.grounds?.map((ground) => ({
        position: vec3(ground.position),
        normal: vec3(ground.normal ?? { y: effect.is3D ? 1 : -1 }),
        along: vec3(ground.along ?? { z: 1 }),
        width: ground.width ?? 0,
        length: ground.length ?? 0,
        bounce: ground.bounce ?? 0,
        friction: ground.friction ?? 0,
        kills: ground.kills ?? false,
      })) ?? [],
    flow: { strength: 0, size: 1, speed: 0, ...effect.flow },
    sorted: effect.sorted ?? false,
  }
}
