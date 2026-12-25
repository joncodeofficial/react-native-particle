import React, { useEffect, useMemo } from 'react';
import { useParticleSystem } from 'react-native-particle';
import { d, std, tgpu } from 'typegpu';
import { debris } from '../effects';
import { BACKGROUND, Stage, type Scene } from './Stage';
import { gpuSystem, instances, poses, viewLayout } from './layouts';

const CORNERS = 36;

// A vector turned by a quaternion.
const turn = tgpu.fn(
  [d.vec4f, d.vec3f],
  d.vec3f,
)((q, v) => {
  'use gpu';
  const t = std.mul(std.cross(q.xyz, v), 2);
  return std.add(std.add(v, std.mul(t, q.w)), std.cross(q.xyz, t));
});

const vertex = tgpu.vertexFn({
  in: {
    index: d.builtin.vertexIndex,
    position: d.vec3f,
    size: d.f32,
    color: d.vec4f,
    pose: d.vec4f,
  },
  out: { position: d.builtin.position, color: d.vec3f },
})(input => {
  'use gpu';
  // A cube with no mesh: two triangles a face, a pair of faces an axis.
  const face = std.floor(d.f32(input.index) / 6);
  const k = d.f32(input.index) - face * 6;
  const u = std.select(d.f32(-1), d.f32(1), k === 1 || k === 2 || k === 4);
  const v = std.select(d.f32(-1), d.f32(1), k === 2 || k === 4 || k === 5);
  const side = 1 - 2 * (face % 2);
  const axis = std.floor(face / 2);
  let normal = d.vec3f(side, 0, 0);
  let corner = d.vec3f(side, u, v);
  if (axis === 1) {
    normal = d.vec3f(0, side, 0);
    corner = d.vec3f(v, side, u);
  } else if (axis === 2) {
    normal = d.vec3f(0, 0, side);
    corner = d.vec3f(u, v, side);
  }
  const place = std.add(
    input.position,
    std.mul(turn(input.pose, corner), input.size * 0.5),
  );
  const light =
    0.35 +
    0.65 *
      std.max(std.dot(turn(input.pose, normal), d.vec3f(0.4, 0.8, 0.45)), 0);
  return {
    position: std.mul(viewLayout.$.view.viewProjection, d.vec4f(place, 1)),
    color: std.mul(input.color.xyz, light),
  };
});

const fragment = tgpu.fragmentFn({ in: { color: d.vec3f }, out: d.vec4f })(
  input => {
    'use gpu';
    return d.vec4f(input.color, 1);
  },
);

const scene: Scene = ({ root, format, width, height }, systems) => {
  const pipeline = root.createRenderPipeline({
    attribs: { ...instances.attrib, ...poses.attrib },
    vertex,
    fragment,
    targets: { format },
    depthStencil: {
      format: 'depth24plus',
      depthWriteEnabled: true,
      depthCompare: 'less',
    },
  });
  const depth = root.device
    .createTexture({
      size: [width, height],
      format: 'depth24plus',
      usage: GPUTextureUsage.RENDER_ATTACHMENT,
    })
    .createView();
  const drawn = systems.map(system => gpuSystem(root, system));
  return (dt, target, view) =>
    drawn.forEach((system, i) => {
      const loadOp = i === 0 ? 'clear' : 'load';
      pipeline
        .withColorAttachment({
          view: target,
          clearValue: BACKGROUND,
          loadOp,
          storeOp: 'store',
        })
        .withDepthStencilAttachment({
          view: depth,
          depthClearValue: 1,
          depthLoadOp: loadOp,
          depthStoreOp: 'store',
        })
        .with(instances, system.buffer)
        .with(poses, system.poseBuffer)
        .with(view)
        .draw(CORNERS, system.update(dt));
    });
};

export function Debris() {
  const system = useParticleSystem(debris, { capacity: 3000 });
  const systems = useMemo(() => [system], [system]);
  useEffect(() => {
    const blow = () =>
      system.burst(500, Math.random() * 3 - 1.5, 1, Math.random() * 3 - 1.5);
    blow();
    const timer = setInterval(blow, 1300);
    return () => clearInterval(timer);
  }, [system]);
  return <Stage scene={scene} systems={systems} />;
}
