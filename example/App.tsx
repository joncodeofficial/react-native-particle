import React, { useState } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { Chips } from './src/Chips';
import { Skia2D } from './src/Skia2D';
import { Skia3D } from './src/Skia3D';
import { WebGPU3D } from './src/WebGPU3D';

const SCREENS = [
  { name: '2D · Skia', Screen: Skia2D },
  { name: '3D · Skia', Screen: Skia3D },
  { name: '3D · WebGPU', Screen: WebGPU3D },
];

export default function App() {
  const [chosen, choose] = useState(0);
  const Screen = SCREENS[chosen]?.Screen;
  return (
    <View style={styles.app}>
      <StatusBar barStyle="light-content" />
      {Screen && <Screen />}
      <Chips
        top
        names={SCREENS.map(({ name }) => name)}
        chosen={chosen}
        onChoose={choose}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1, backgroundColor: '#070a17' },
});
