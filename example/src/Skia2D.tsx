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
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';
import { Chips } from './Chips';
import { Meter } from './Meter';
import { flat, type Demo } from './effects';

// The demo's own system first, then what goes over it and what takes its throws.
function createLayers(demo: Demo, x: number, y: number) {
  const position = { x, y };
  const main = createParticleSystem(demo.effect, {
    ...demo.options,
    position,
  });
  if (demo.magnet) {
    main.moveForce(0, x, y);
  }
  const over = (demo.over ?? []).map(({ effect, options, look, burst }) => ({
    system: createParticleSystem(effect, { ...options, position }),
    look,
    burst,
  }));
  const thrown = (demo.throws ?? []).map(
    ({ effect, options, look, when, count, inherit }) => {
      const system = createParticleSystem(effect, options);
      if (when === 'atDeath') {
        main.throwAtDeath(system, count, inherit);
      } else {
        main.throwAlong(system, count, inherit);
      }
      return { system, look, burst: undefined };
    },
  );
  return [
    { system: main, look: demo.look, burst: demo.burst },
    ...over,
    ...thrown,
  ];
}

// On the UI thread, so that all of them start in the same frame.
function burstAll(
  layers: ReturnType<typeof createLayers>,
  x: number,
  y: number,
) {
  const bursts = layers.map(({ system, burst = 0 }) => ({ system, burst }));
  scheduleOnUI(() => {
    'worklet';
    for (const { system, burst } of bursts) {
      system.burst(burst, x, y);
    }
  });
}

function Stage({ demo }: { demo: Demo }) {
  const { width, height } = useWindowDimensions();
  const { burst, magnet } = demo;
  const [layers] = useState(() => createLayers(demo, width / 2, height * 0.55));
  const system = layers[0]!.system;

  useEffect(() => {
    if (!burst) {
      return;
    }
    const show = () =>
      burstAll(
        layers,
        width * (0.2 + Math.random() * 0.6),
        height * (0.25 + Math.random() * 0.35),
      );
    show();
    const timer = setInterval(show, 1100);
    return () => clearInterval(timer);
  }, [layers, burst, width, height]);

  // Faster and slower, for the trail to prove it has no gaps.
  const flying = useSharedValue(demo.flies ?? false);
  useFrameCallback(({ timeSinceFirstFrame }) => {
    if (flying.value) {
      const t =
        timeSinceFirstFrame / 1000 + Math.sin(timeSinceFirstFrame / 700);
      system.moveEmitter(
        width * (0.5 + 0.36 * Math.sin(t * 2.6)),
        height * (0.45 + 0.24 * Math.sin(t * 3.9)),
      );
    }
  });

  const touch = ({ nativeEvent }: GestureResponderEvent) => {
    const { locationX: x, locationY: y } = nativeEvent;
    flying.value = false;
    system.placeEmitter(x, y);
    if (magnet) {
      system.moveForce(0, x, y);
    } else if (burst) {
      burstAll(layers, x, y);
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
