import React, { useEffect, useMemo } from 'react';
import { useParticleSystem } from 'react-native-particle';
import { d, std, tgpu } from 'typegpu';
import { RAMP, debris } from '../effects';
import { BACKGROUND, Stage, type Scene } from './Stage';
import {
  DEPTH,
  depthView,
  gpuSystem,
  instances,
  poses,
  turn,
  viewLayout,
} from './layouts';

const CORNERS = 36;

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

const { position, normal, width: WIDE, length: LONG } = RAMP;

const rampVertex = tgpu.vertexFn({
  in: { index: d.builtin.vertexIndex },
  out: { position: d.builtin.position, at: d.vec2f },
})(input => {
  'use gpu';
  const k = d.f32(input.index);
  const at = d.vec2f(((k % 2) - 0.5) * WIDE, (std.floor(k / 2) - 0.5) * LONG);
  const up = std.normalize(d.vec3f(normal.x, normal.y, normal.z));
  const along = d.vec3f(0, 0, 1);
  const place = std.add(
    d.vec3f(position.x, position.y, position.z),
    std.add(std.mul(std.cross(up, along), at.x), std.mul(along, at.y)),
  );
  return {
    position: std.mul(viewLayout.$.view.viewProjection, d.vec4f(place, 1)),
    at,
  };
});

const rampFragment = tgpu.fragmentFn({ in: { at: d.vec2f }, out: d.vec4f })(
  input => {
    'use gpu';
    const tile = std.floor(input.at.x / 0.675) + std.floor(input.at.y / 0.675);
    const light = 0.2 + 0.06 * std.abs(tile % 2);
    return d.vec4f(light, light * 1.1, light * 1.6, 1);
  },
);

const scene: Scene = ({ root, format, width, height }, systems) => {
  const pipeline = root.createRenderPipeline({
    attribs: { ...instances.attrib, ...poses.attrib },
    vertex,
    fragment,
    targets: { format },
    depthStencil: DEPTH,
  });
  const ramp = root.createRenderPipeline({
    primitive: { topology: 'triangle-strip' },
    vertex: rampVertex,
    fragment: rampFragment,
    targets: { format },
    depthStencil: DEPTH,
  });
  const depth = depthView(root, width, height);
  const drawn = systems.map(system => gpuSystem(root, system));
  return (dt, target, view) => {
    const to = (loadOp: 'clear' | 'load') =>
      [
        {
          view: target,
          clearValue: BACKGROUND,
          loadOp,
          storeOp: 'store',
        },
        {
          view: depth,
          depthClearValue: 1,
          depthLoadOp: loadOp,
          depthStoreOp: 'store',
        },
      ] as const;
    const [color, deep] = to('clear');
    ramp
      .withColorAttachment(color)
      .withDepthStencilAttachment(deep)
      .with(view)
      .draw(4);
    const [over, deepOver] = to('load');
    for (const system of drawn) {
      pipeline
        .withColorAttachment(over)
        .withDepthStencilAttachment(deepOver)
        .with(instances, system.buffer)
        .with(poses, system.poseBuffer)
        .with(view)
        .draw(CORNERS, system.update(dt));
    }
  };
};

export function Debris() {
  const system = useParticleSystem(debris, { capacity: 3000 });
  const systems = useMemo(() => [system], [system]);
  useEffect(() => {
    const blow = () =>
      system.burst(90, Math.random() * 2 - 1.6, 3.6, Math.random() * 2 - 1);
    blow();
    const timer = setInterval(blow, 1700);
    return () => clearInterval(timer);
  }, [system]);
  return <Stage scene={scene} systems={systems} />;
}
