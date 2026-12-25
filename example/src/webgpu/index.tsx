import React, { useState } from 'react';
import { Chips } from '../Chips';
import { Coins } from './Coins';
import { Debris } from './Debris';
import { Fountain } from './Fountain';

const SCENES = [
  { name: 'Fountain', Scene: Fountain },
  { name: 'Debris', Scene: Debris },
  { name: 'Coins', Scene: Coins },
];

export function WebGPU3D() {
  const [chosen, choose] = useState(0);
  const Scene = SCENES[chosen]?.Scene;
  return (
    <>
      {Scene && <Scene />}
      <Chips
        names={SCENES.map(({ name }) => name)}
        chosen={chosen}
        onChoose={choose}
      />
    </>
  );
}
