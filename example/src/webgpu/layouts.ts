import {
  INSTANCE_STRIDE,
  POSE_STRIDE,
  type ParticleSystem,
} from 'react-native-particle';
import { d, tgpu, type TgpuRoot } from 'typegpu';

// `system.instances`, as TypeGPU describes it.
const Instance = d.unstruct({
  position: d.float32x3,
  size: d.float32,
  rotation: d.float32,
  color: d.unorm8x4,
  life: d.float32,
  random: d.float32,
});
export const instances = tgpu.vertexLayout(
  (n: number) => d.disarrayOf(Instance, n),
  'instance',
);

// `system.poses`: the way to the tip, or a turn.
const Pose = d.unstruct({ pose: d.float32x4 });
export const poses = tgpu.vertexLayout(
  (n: number) => d.disarrayOf(Pose, n),
  'instance',
);

// `scale`: how much of the screen a metre takes, one metre away.
export const View = d.struct({ viewProjection: d.mat4x4f, scale: d.vec2f });
export const viewLayout = tgpu.bindGroupLayout({ view: { uniform: View } });

/** A system with its two buffers in the GPU. */
export function gpuSystem(root: TgpuRoot, system: ParticleSystem) {
  const { capacity, instances: memory, poses: poseMemory } = system;
  const buffer = root
    .createBuffer(instances.schemaForCount(capacity))
    .$usage('vertex');
  const poseBuffer = root
    .createBuffer(poses.schemaForCount(capacity))
    .$usage('vertex');
  const { queue } = root.device;
  return {
    buffer,
    poseBuffer,
    /** One frame, straight from the engine's memory. Returns how many to draw. */
    update(dt: number) {
      const count = system.updateInstances(dt);
      if (count > 0) {
        queue.writeBuffer(
          root.unwrap(buffer),
          0,
          memory,
          0,
          count * INSTANCE_STRIDE,
        );
        queue.writeBuffer(
          root.unwrap(poseBuffer),
          0,
          poseMemory,
          0,
          count * POSE_STRIDE,
        );
      }
      return count;
    },
  };
}
