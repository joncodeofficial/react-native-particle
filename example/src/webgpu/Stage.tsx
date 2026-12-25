import React, { useEffect } from 'react';
import { PixelRatio, StyleSheet } from 'react-native';
import type { ParticleSystem } from 'react-native-particle';
import { Canvas, useCanvasRef } from 'react-native-webgpu';
import { tgpu, type TgpuRoot } from 'typegpu';
import { Meter } from '../Meter';
import { FOCAL, orbit } from '../camera';
import { View, viewLayout } from './layouts';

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

export type Gpu = {
  root: TgpuRoot;
  format: GPUTextureFormat;
  width: number;
  height: number;
};
type ViewGroup = ReturnType<typeof createView>['group'];
/** Draws one frame on `target`. */
type Draw = (dt: number, target: GPUTextureView, view: ViewGroup) => void;
/** Makes what a scene needs, once. */
export type Scene = (
  gpu: Gpu,
  systems: ParticleSystem[],
) => Draw | Promise<Draw>;

function createView(root: TgpuRoot) {
  const buffer = root.createBuffer(View).$usage('uniform');
  return { buffer, group: root.createBindGroup(viewLayout, { view: buffer }) };
}

async function start(
  context: Context,
  scene: Scene,
  systems: ParticleSystem[],
) {
  const canvas = context.canvas as unknown as SizedCanvas;
  const width = (canvas.width = canvas.clientWidth * PixelRatio.get());
  const height = (canvas.height = canvas.clientHeight * PixelRatio.get());

  const root = await tgpu.init();
  const { device } = root;
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: 'opaque' });
  const view = createView(root);
  const drawScene = await scene({ root, format, width, height }, systems);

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
      width,
      height,
    );
    device.queue.writeBuffer(
      root.unwrap(view.buffer),
      0,
      new Float32Array([
        ...viewProjection,
        (FOCAL * height) / width,
        FOCAL,
        0,
        0,
      ]),
    );
    drawScene(dt, context.getCurrentTexture().createView(), view.group);
    context.present();
  };
  frame = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(frame);
    root.destroy();
  };
}

/** A canvas where `scene` draws the systems. Both have to be the same ones each time. */
export function Stage({
  scene,
  systems,
}: {
  scene: Scene;
  systems: ParticleSystem[];
}) {
  const ref = useCanvasRef();
  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    const context = ref.current?.getContext('webgpu');
    if (context) {
      start(context, scene, systems)
        .then(end => (gone ? end() : (stop = end)))
        .catch(error => console.error('[WebGPU]', error));
    }
    return () => {
      gone = true;
      stop?.();
    };
  }, [ref, scene, systems]);

  return (
    <>
      <Canvas ref={ref} style={StyleSheet.absoluteFill} />
      <Meter systems={systems} />
    </>
  );
}

export const BACKGROUND = [0.027, 0.04, 0.09, 1] as const;
