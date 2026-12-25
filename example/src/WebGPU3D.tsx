import React, { useEffect } from 'react';
import { PixelRatio, StyleSheet } from 'react-native';
import {
  INSTANCE_STRIDE,
  useParticleSystem,
  type ParticleSystem,
} from 'react-native-particle';
import { Canvas, useCanvasRef } from 'react-native-webgpu';
import { d, std, tgpu } from 'typegpu';
import { Meter } from './Meter';
import { FOCAL, orbit } from './camera';
import { fountain, halo } from './effects';

// `system.instances`, as TypeGPU describes it.
const Instance = d.unstruct({
  position: d.float32x3,
  size: d.float32,
  rotation: d.float32,
  color: d.unorm8x4,
  life: d.float32,
  random: d.float32,
});
const instances = tgpu.vertexLayout(
  (n: number) => d.disarrayOf(Instance, n),
  'instance',
);

// `scale`: how much of the screen a metre takes, one metre away.
const View = d.struct({ viewProjection: d.mat4x4f, scale: d.vec2f });
const viewLayout = tgpu.bindGroupLayout({ view: { uniform: View } });

const vertex = tgpu.vertexFn({
  in: {
    index: d.builtin.vertexIndex,
    position: d.vec3f,
    size: d.f32,
    color: d.vec4f,
  },
  out: { position: d.builtin.position, corner: d.vec2f, color: d.vec4f },
})(input => {
  'use gpu';
  const k = d.f32(input.index);
  const corner = d.vec2f((k % 2) * 2 - 1, std.floor(k / 2) * 2 - 1);
  const view = viewLayout.$.view;
  const center = std.mul(view.viewProjection, d.vec4f(input.position, 1));
  const side = std.mul(std.mul(corner, view.scale), input.size * 0.5);
  return {
    position: std.add(center, d.vec4f(side, 0, 0)),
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

type SizedCanvas = {
  width: number;
  height: number;
  clientWidth: number;
  clientHeight: number;
};
type Context = NonNullable<
  ReturnType<
    NonNullable<ReturnType<typeof useCanvasRef>['current']>['getContext']
  >
>;

async function start(context: Context, systems: ParticleSystem[]) {
  const canvas = context.canvas as unknown as SizedCanvas;
  canvas.width = canvas.clientWidth * PixelRatio.get();
  canvas.height = canvas.clientHeight * PixelRatio.get();

  const root = await tgpu.init();
  const { device } = root;
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: 'opaque' });

  const add = { srcFactor: 'one', dstFactor: 'one', operation: 'add' } as const;
  const pipeline = root.createRenderPipeline({
    primitive: { topology: 'triangle-strip' },
    attribs: instances.attrib,
    vertex,
    fragment,
    targets: { format, blend: { color: add, alpha: add } },
  });
  const view = root.createBuffer(View).$usage('uniform');
  const viewGroup = root.createBindGroup(viewLayout, { view });
  const drawn = systems.map(system => ({
    system,
    memory: system.instances,
    buffer: root
      .createBuffer(instances.schemaForCount(system.capacity))
      .$usage('vertex'),
  }));

  let frame = 0;
  let first = 0;
  let last = 0;
  const draw = (now: number) => {
    frame = requestAnimationFrame(draw);
    first ||= now;
    const dt = Math.min((now - (last || now)) / 1000, 0.1);
    last = now;
    const { viewProjection } = orbit(
      ((now - first) / 1000) * 0.4,
      canvas.width,
      canvas.height,
    );
    device.queue.writeBuffer(
      root.unwrap(view),
      0,
      new Float32Array([
        ...viewProjection,
        (FOCAL * canvas.height) / canvas.width,
        FOCAL,
        0,
        0,
      ]),
    );
    let load: 'clear' | 'load' = 'clear';
    for (const { system, memory, buffer } of drawn) {
      const count = system.updateInstances(dt);
      if (count === 0) {
        continue;
      }
      // Straight from the engine's memory.
      device.queue.writeBuffer(
        root.unwrap(buffer),
        0,
        memory,
        0,
        count * INSTANCE_STRIDE,
      );
      pipeline
        .withColorAttachment({
          view: context.getCurrentTexture().createView(),
          clearValue: [0.027, 0.04, 0.09, 1],
          loadOp: load,
          storeOp: 'store',
        })
        .with(instances, buffer)
        .with(viewGroup)
        .draw(4, count);
      load = 'load';
    }
    if (load === 'load') {
      context.present();
    }
  };
  frame = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(frame);
    root.destroy();
  };
}

export function WebGPU3D() {
  const ref = useCanvasRef();
  const water = useParticleSystem(fountain, { capacity: 20000, rate: 9000 });
  const ring = useParticleSystem(halo, { capacity: 10000, rate: 4000 });

  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    const context = ref.current?.getContext('webgpu');
    if (context) {
      start(context, [ring, water])
        .then(end => (gone ? end() : (stop = end)))
        .catch(error => console.error('[WebGPU3D]', error));
    }
    return () => {
      gone = true;
      stop?.();
    };
  }, [ref, ring, water]);

  return (
    <>
      <Canvas ref={ref} style={StyleSheet.absoluteFill} />
      <Meter systems={[water, ring]} />
    </>
  );
}
