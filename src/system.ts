import { useState } from 'react'
import { NitroModules } from 'react-native-nitro-modules'
import { toNative, type Effect } from './effect'
import type {
  ParticleFactory,
  ParticleSystem,
} from './specs/ParticleSystem.nitro'

export interface SystemOptions {
  /** The most particles alive at once: their memory is taken at the start. 1000 at first. */
  capacity?: number
  /** Particles born a second. 0 at first: only bursts. */
  rate?: number
  /** Particles born for each unit the emitter moves. 0 at first. */
  rateAlong?: number
  /** Where the emitter starts. */
  position?: { x: number; y: number; z?: number }
  /** The same seed and the same frames give the same particles. */
  seed?: number
  /** Threads to share a frame: as many as it is worth unless told (one, under 16,000 particles). */
  threads?: number
}

let factory: ParticleFactory | undefined

export function createParticleSystem(
  effect: Effect,
  options: SystemOptions = {}
): ParticleSystem {
  factory ??=
    NitroModules.createHybridObject<ParticleFactory>('ParticleFactory')
  const { capacity = 1000, rate = 0, position, threads = 0 } = options
  const seed = options.seed ?? Math.floor(Math.random() * 0xffffffff)
  const system = factory.create(toNative(effect), capacity, seed, threads)
  system.rate = rate
  system.rateAlong = options.rateAlong ?? 0
  if (position) {
    system.placeEmitter(position.x, position.y, position.z)
  }
  return system
}

/** A system that lives as long as the component. For another effect, give the component another `key`. */
export function useParticleSystem(
  effect: Effect,
  options?: SystemOptions
): ParticleSystem {
  return useState(() => createParticleSystem(effect, options))[0]
}
