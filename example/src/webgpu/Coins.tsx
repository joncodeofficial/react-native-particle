import React, { useMemo } from 'react';
import { useParticleSystem } from 'react-native-particle';
import { d, std, tgpu } from 'typegpu';
import { coins } from '../effects';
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
import { loadTexture } from './loadTexture';

const pictureLayout = tgpu.bindGroupLayout({
  picture: { texture: d.texture2d() },
  smooth: { sampler: 'filtering' },
});

const vertex = tgpu.vertexFn({
  in: {
    index: d.builtin.vertexIndex,
    position: d.vec3f,
    size: d.f32,
    pose: d.vec4f,
  },
  out: { position: d.builtin.position, uv: d.vec2f, light: d.f32 },
})(input => {
  'use gpu';
  const k = d.f32(input.index);
  const x = (k % 2) * 2 - 1;
  const y = std.floor(k / 2) * 2 - 1;
  const place = std.add(
    input.position,
    std.mul(turn(input.pose, d.vec3f(x, y, 0)), input.size * 0.5),
  );
  const face = turn(input.pose, d.vec3f(0, 0, 1));
  return {
    position: std.mul(viewLayout.$.view.viewProjection, d.vec4f(place, 1)),
    uv: d.vec2f(x * 0.5 + 0.5, 0.5 - y * 0.5),
    light: std.abs(std.dot(face, d.vec3f(0.29, 0.57, 0.77))),
  };
});

const fragment = tgpu.fragmentFn({
  in: { uv: d.vec2f, light: d.f32 },
  out: d.vec4f,
})(input => {
  'use gpu';
  const color = std.textureSample(
    pictureLayout.$.picture,
    pictureLayout.$.smooth,
    input.uv,
  );
  if (color.w < 0.5) {
    std.discard();
  }
  const flash = std.pow(input.light, 24) * 0.3;
  return d.vec4f(
    std.add(std.mul(color.xyz, 0.55 + 0.45 * input.light), flash),
    1,
  );
});

const scene: Scene = async ({ root, format, width, height }, systems) => {
  const texture = await loadTexture(root, require('../../assets/coin.png'));
  const picture = root.createBindGroup(pictureLayout, {
    picture: texture.createView(),
    smooth: root.createSampler({
      magFilter: 'linear',
      minFilter: 'linear',
      mipmapFilter: 'linear',
    }),
  });
  const pipeline = root.createRenderPipeline({
    primitive: { topology: 'triangle-strip' },
    attribs: { ...instances.attrib, ...poses.attrib },
    vertex,
    fragment,
    targets: { format },
    depthStencil: DEPTH,
  });
  const depth = depthView(root, width, height);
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
        .with(picture)
        .draw(4, system.update(dt));
    });
};

export function Coins() {
  const system = useParticleSystem(coins, {
    capacity: 1500,
    rate: 260,
    position: { x: 0, y: 8, z: 0 },
  });
  const systems = useMemo(() => [system], [system]);
  return <Stage scene={scene} systems={systems} />;
}
