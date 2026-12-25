import React, { useState } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { useParticleSystem } from 'react-native-particle';
import { Particles, type ParticlesProps } from 'react-native-particle/skia';
import {
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
} from 'react-native-reanimated';
import { Canvas } from 'react-native-skia';
import { Chips } from './Chips';
import { Meter } from './Meter';
import { orbit } from './camera';
import { fountain, halo, paper, smoke } from './effects';
import { papers, smokeTexture } from './sheets';

type SceneProps = Required<Pick<ParticlesProps, 'camera'>>;

function Fountain({ camera }: SceneProps) {
  const water = useParticleSystem(fountain, { capacity: 3000, rate: 1200 });
  const ring = useParticleSystem(halo, { capacity: 2000, rate: 700 });
  return (
    <>
      <Canvas style={StyleSheet.absoluteFill}>
        <Particles system={ring} camera={camera} sprite="soft" additive />
        <Particles system={water} camera={camera} additive />
      </Canvas>
      <Meter systems={[water, ring]} />
    </>
  );
}

function Smoke({ camera }: SceneProps) {
  const system = useParticleSystem(smoke, { capacity: 250, rate: 28 });
  return (
    <>
      <Canvas style={StyleSheet.absoluteFill}>
        <Particles system={system} camera={camera} sprite={smokeTexture} />
      </Canvas>
      <Meter systems={[system]} />
    </>
  );
}

function Paper({ camera }: SceneProps) {
  const system = useParticleSystem(paper, {
    capacity: 1500,
    rate: 220,
    position: { x: 0, y: 6, z: 0 },
  });
  return (
    <>
      <Canvas style={StyleSheet.absoluteFill}>
        <Particles system={system} camera={camera} sprite={papers} shine={1} />
      </Canvas>
      <Meter systems={[system]} />
    </>
  );
}

const SCENES = [
  { name: 'Fountain', Scene: Fountain },
  { name: 'Smoke', Scene: Smoke },
  { name: 'Paper', Scene: Paper },
];

export function Skia3D() {
  const { width, height } = useWindowDimensions();
  const [chosen, choose] = useState(0);
  const seconds = useSharedValue(0);
  useFrameCallback(({ timeSinceFirstFrame }) => {
    seconds.value = timeSinceFirstFrame / 1000;
  });
  const camera = useDerivedValue(() =>
    orbit(seconds.value * 0.4, width, height),
  );
  const Scene = SCENES[chosen]?.Scene;
  return (
    <>
      {Scene && <Scene camera={camera} />}
      <Chips
        names={SCENES.map(({ name }) => name)}
        chosen={chosen}
        onChoose={choose}
      />
    </>
  );
}
