import React, { useEffect, useState } from 'react';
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
import {
  campSmoke,
  droplets,
  embers,
  flames,
  fountain,
  glow,
  halo,
  paper,
  rain,
  ripple,
  smoke,
  torn,
  tornado,
} from './effects';
import { chunks, papers, ring, smokeTexture } from './sheets';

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

function Rain({ camera }: SceneProps) {
  const drops = useParticleSystem(rain, {
    capacity: 1500,
    rate: 420,
    position: { x: 0, y: 9, z: 0 },
  });
  const splashes = useParticleSystem(droplets, { capacity: 1500 });
  const rings = useParticleSystem(ripple, { capacity: 800 });
  useEffect(() => {
    drops.throwAtDeath(rings, 1);
    drops.throwAtDeath(splashes, 4);
  }, [drops, rings, splashes]);
  return (
    <>
      <Canvas style={StyleSheet.absoluteFill}>
        <Particles system={drops} camera={camera} />
        <Particles system={rings} camera={camera} sprite={ring} />
        <Particles system={splashes} camera={camera} />
      </Canvas>
      <Meter systems={[drops, rings, splashes]} />
    </>
  );
}

function Campfire({ camera }: SceneProps) {
  const light = useParticleSystem(glow, { capacity: 20, rate: 14 });
  const fire = useParticleSystem(flames, { capacity: 300, rate: 130 });
  const sparks = useParticleSystem(embers, { capacity: 200, rate: 26 });
  const above = useParticleSystem(campSmoke, {
    capacity: 100,
    rate: 9,
    position: { x: 0, y: 1.9, z: 0 },
  });
  return (
    <>
      <Canvas style={StyleSheet.absoluteFill}>
        <Particles system={light} camera={camera} sprite="soft" additive />
        <Particles system={above} camera={camera} sprite={smokeTexture} />
        <Particles system={fire} camera={camera} sprite="soft" additive />
        <Particles system={sparks} camera={camera} additive />
      </Canvas>
      <Meter systems={[light, fire, sparks, above]} />
    </>
  );
}

function Tornado({ camera }: SceneProps) {
  const dust = useParticleSystem(tornado, { capacity: 1500, rate: 330 });
  const pieces = useParticleSystem(torn, { capacity: 200, rate: 26 });
  return (
    <>
      <Canvas style={StyleSheet.absoluteFill}>
        <Particles system={dust} camera={camera} sprite={smokeTexture} />
        <Particles
          system={pieces}
          camera={camera}
          sprite={chunks}
          shine={0.5}
        />
      </Canvas>
      <Meter systems={[dust, pieces]} />
    </>
  );
}

const SCENES = [
  { name: 'Fountain', Scene: Fountain },
  { name: 'Smoke', Scene: Smoke },
  { name: 'Paper', Scene: Paper },
  { name: 'Rain', Scene: Rain },
  { name: 'Campfire', Scene: Campfire },
  { name: 'Tornado', Scene: Tornado },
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
