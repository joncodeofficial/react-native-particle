import React, { useMemo } from 'react';
import { useParticleSystem } from 'react-native-particle';
import { d, std, tgpu } from 'typegpu';
import { fountain, halo } from '../effects';
import { BACKGROUND, Stage, type Scene } from './Stage';
import { gpuSystem, instances, poses, viewLayout } from './layouts';

const vertex = tgpu.vertexFn({
  in: {
    index: d.builtin.vertexIndex,
    position: d.vec3f,
    size: d.f32,
    color: d.vec4f,
    pose: d.vec4f,
  },
  out: { position: d.builtin.position, corner: d.vec2f, color: d.vec4f },
})(input => {
  'use gpu';
  const k = d.f32(input.index);
  const corner = d.vec2f((k % 2) * 2 - 1, std.floor(k / 2) * 2 - 1);
  const view = viewLayout.$.view;
  const center = std.mul(view.viewProjection, d.vec4f(input.position, 1));
  const tip = std.mul(
    view.viewProjection,
    d.vec4f(std.add(input.position, input.pose.xyz), 1),
  );
  // Its way on the screen, in metres one metre away; a still one goes right.
  const way = std.div(
    std.sub(std.div(tip.xy, tip.w), std.div(center.xy, center.w)),
    view.scale,
  );
  const length = std.length(way);
  const along = std.select(
    d.vec2f(1, 0),
    std.div(way, std.max(length, 0.000001)),
    length > 0.000001,
  );
  const half = input.size * 0.5;
  const side = std.add(
    std.mul(along, corner.x * (half + length * center.w)),
    std.mul(d.vec2f(-along.y, along.x), corner.y * half),
  );
  return {
    position: std.add(center, d.vec4f(std.mul(side, view.scale), 0, 0)),
    corner,
    color: input.color,
  };
});

const fragment = tgpu.fragmentFn({
  in: { corner: d.vec2f, color: d.vec4f },
  out: d.vec4f,
})(input => {
  'use gpu';
  const light = std.max(1 - std.length(input.corner), 0) * 0.35;
  return d.vec4f(std.mul(input.color.xyz, input.color.w * light), 0);
});

const scene: Scene = ({ root, format }, systems) => {
  const add = { srcFactor: 'one', dstFactor: 'one', operation: 'add' } as const;
  const pipeline = root.createRenderPipeline({
    primitive: { topology: 'triangle-strip' },
    attribs: { ...instances.attrib, ...poses.attrib },
    vertex,
    fragment,
    targets: { format, blend: { color: add, alpha: add } },
  });
  const drawn = systems.map(system => gpuSystem(root, system));
  return (dt, target, view) =>
    drawn.forEach((system, i) =>
      pipeline
        .withColorAttachment({
          view: target,
          clearValue: BACKGROUND,
          loadOp: i === 0 ? 'clear' : 'load',
          storeOp: 'store',
        })
        .with(instances, system.buffer)
        .with(poses, system.poseBuffer)
        .with(view)
        .draw(4, system.update(dt)),
    );
};

export function Fountain() {
  const water = useParticleSystem(fountain, { capacity: 20000, rate: 9000 });
  const ring = useParticleSystem(halo, { capacity: 10000, rate: 4000 });
  const systems = useMemo(() => [ring, water], [ring, water]);
  return <Stage scene={scene} systems={systems} />;
}
