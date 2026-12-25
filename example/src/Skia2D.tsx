import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
} from 'react-native';
import { useParticleSystem } from 'react-native-particle';
import { Particles } from 'react-native-particle/skia';
import { Canvas } from 'react-native-skia';
import { Chips } from './Chips';
import { Meter } from './Meter';
import { flat, type Demo } from './effects';

function Stage({ demo }: { demo: Demo }) {
  const { width, height } = useWindowDimensions();
  const { burst } = demo;
  const system = useParticleSystem(demo.effect, {
    ...demo.options,
    position: { x: width / 2, y: height * 0.55 },
  });

  useEffect(() => {
    if (!burst) {
      return;
    }
    const show = () =>
      system.burst(
        burst,
        width * (0.2 + Math.random() * 0.6),
        height * (0.25 + Math.random() * 0.35),
      );
    show();
    const timer = setInterval(show, 1100);
    return () => clearInterval(timer);
  }, [system, burst, width, height]);

  const touch = ({ nativeEvent }: GestureResponderEvent) => {
    system.placeEmitter(nativeEvent.locationX, nativeEvent.locationY);
    if (burst) {
      system.burst(burst, nativeEvent.locationX, nativeEvent.locationY);
    }
  };
  const drag = ({ nativeEvent }: GestureResponderEvent) =>
    system.moveEmitter(nativeEvent.locationX, nativeEvent.locationY);

  return (
    <View
      style={StyleSheet.absoluteFill}
      onStartShouldSetResponder={() => true}
      onResponderGrant={touch}
      onResponderMove={drag}
    >
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Particles system={system} {...demo.look} />
      </Canvas>
      <Meter systems={[system]} />
    </View>
  );
}

export function Skia2D() {
  const [chosen, choose] = useState(0);
  const demo = flat[chosen];
  return (
    <>
      {demo && <Stage key={demo.name} demo={demo} />}
      <Chips
        names={flat.map(({ name }) => name)}
        chosen={chosen}
        onChoose={choose}
      />
    </>
  );
}
