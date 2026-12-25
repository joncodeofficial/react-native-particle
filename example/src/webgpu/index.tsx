import React, { useState } from 'react';
import { Chips } from '../Chips';
import { Debris } from './Debris';
import { Fountain } from './Fountain';

const SCENES = [
  { name: 'Fountain', Scene: Fountain },
  { name: 'Debris', Scene: Debris },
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
