import React from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { useParticleSystem } from 'react-native-particle';
import { Particles } from 'react-native-particle/skia';
import {
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
} from 'react-native-reanimated';
import { Canvas } from 'react-native-skia';
import { Meter } from './Meter';
import { orbit } from './camera';
import { fountain, halo } from './effects';

export function Skia3D() {
  const { width, height } = useWindowDimensions();
  const water = useParticleSystem(fountain, { capacity: 3000, rate: 1200 });
  const ring = useParticleSystem(halo, { capacity: 2000, rate: 700 });

  const seconds = useSharedValue(0);
  useFrameCallback(({ timeSinceFirstFrame }) => {
    seconds.value = timeSinceFirstFrame / 1000;
  });
  const camera = useDerivedValue(() =>
    orbit(seconds.value * 0.4, width, height),
  );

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
