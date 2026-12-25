import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
} from 'react-native';
import { createParticleSystem } from 'react-native-particle';
import { Particles } from 'react-native-particle/skia';
import { Canvas } from 'react-native-skia';
import { Chips } from './Chips';
import { Meter } from './Meter';
import { flat, type Demo } from './effects';

// The demo's own system first, then those that take what it throws.
function createSystems(demo: Demo, x: number, y: number) {
  const main = createParticleSystem(demo.effect, {
    ...demo.options,
    position: { x, y },
  });
  if (demo.magnet) {
    main.moveForce(0, x, y);
  }
  const children = (demo.throws ?? []).map(thrown => {
    const system = createParticleSystem(thrown.effect, thrown.options);
    if (thrown.when === 'atDeath') {
      main.throwAtDeath(system, thrown.count, thrown.inherit);
    } else {
      main.throwAlong(system, thrown.count, thrown.inherit);
    }
    return { system, look: thrown.look };
  });
  return [{ system: main, look: demo.look }, ...children];
}

function Stage({ demo }: { demo: Demo }) {
  const { width, height } = useWindowDimensions();
  const { burst, magnet } = demo;
  const [layers] = useState(() =>
    createSystems(demo, width / 2, height * 0.55),
  );
  const system = layers[0]!.system;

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
    const { locationX: x, locationY: y } = nativeEvent;
    system.placeEmitter(x, y);
    if (magnet) {
      system.moveForce(0, x, y);
    } else if (burst) {
      system.burst(burst, x, y);
    }
  };
  const drag = ({ nativeEvent }: GestureResponderEvent) => {
    const { locationX: x, locationY: y } = nativeEvent;
    system.moveEmitter(x, y);
    if (magnet) {
      system.moveForce(0, x, y);
    }
  };

  return (
    <View
      style={StyleSheet.absoluteFill}
      onStartShouldSetResponder={() => true}
      onResponderGrant={touch}
      onResponderMove={drag}
    >
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        {layers.map((layer, i) => (
          <Particles key={i} system={layer.system} {...layer.look} />
        ))}
      </Canvas>
      <Meter systems={layers.map(layer => layer.system)} />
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
