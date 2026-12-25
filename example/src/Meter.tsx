import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import type { ParticleSystem } from 'react-native-particle';
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';

/** The UI thread's frames a second, and the particles alive. */
export function Meter({ systems }: { systems: ParticleSystem[] }) {
  const frames = useSharedValue(0);
  useFrameCallback(() => {
    frames.value += 1;
  });
  const [text, setText] = useState('');
  const alive = useRef(systems);
  alive.current = systems;

  useEffect(() => {
    let before = frames.value;
    let at = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const count = alive.current.reduce((sum, { count: n }) => sum + n, 0);
      const fps = Math.round(((frames.value - before) * 1000) / (now - at));
      setText(`${fps} fps · ${count.toLocaleString('en')} particles`);
      before = frames.value;
      at = now;
    }, 1000);
    return () => clearInterval(timer);
  }, [frames]);

  return <Text style={styles.text}>{text}</Text>;
}

const styles = StyleSheet.create({
  text: {
    position: 'absolute',
    top: 104,
    alignSelf: 'center',
    color: '#ffffffaa',
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
});
