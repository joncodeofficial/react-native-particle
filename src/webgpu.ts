/** Bytes a particle takes in `system.instances`. */
export const INSTANCE_STRIDE = 32

/** `system.instances` for a WebGPU pipeline's `vertex.buffers`, at the locations from 0 to 5. */
export const instanceLayout = {
  arrayStride: INSTANCE_STRIDE,
  stepMode: 'instance',
  attributes: [
    { shaderLocation: 0, offset: 0, format: 'float32x3' }, // position
    { shaderLocation: 1, offset: 12, format: 'float32' }, // size
    { shaderLocation: 2, offset: 16, format: 'float32' }, // rotation, in radians
    { shaderLocation: 3, offset: 20, format: 'unorm8x4' }, // color, not premultiplied
    { shaderLocation: 4, offset: 24, format: 'float32' }, // life: 0 born, 1 dead
    { shaderLocation: 5, offset: 28, format: 'float32' }, // random: 0 to 1, its own while it lives
  ],
} as const

/** Bytes a particle takes in `system.stretches`. */
export const STRETCH_STRIDE = 16

/** `system.stretches`, to follow `instanceLayout`, at the location 6. */
export const stretchLayout = {
  arrayStride: STRETCH_STRIDE,
  stepMode: 'instance',
  attributes: [
    { shaderLocation: 6, offset: 0, format: 'float32x3' }, // from the centre to the tip
  ],
} as const
