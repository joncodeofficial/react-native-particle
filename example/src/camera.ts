import type { Camera } from 'react-native-particle';

type Vec3 = [number, number, number];

const FOV = (50 * Math.PI) / 180;
/** How much of the screen's height a metre takes, one metre away (2 is all of it). */
export const FOCAL = 1 / Math.tan(FOV / 2);
const NEAR = 0.1;
const FAR = 100;

/** A camera going round the origin, Y up. `viewProjection` goes by columns, with WebGPU's depth from 0 to 1. */
export function orbit(
  angle: number,
  width: number,
  height: number,
  distance = 11,
  up = 3.5,
  target = 2,
): Camera {
  'worklet';
  const eye: Vec3 = [
    Math.sin(angle) * distance,
    up,
    Math.cos(angle) * distance,
  ];
  // Forward, right and up of the camera.
  const length = Math.hypot(eye[0], target - eye[1], eye[2]);
  const f: Vec3 = [
    -eye[0] / length,
    (target - eye[1]) / length,
    -eye[2] / length,
  ];
  const flat = Math.hypot(f[0], f[2]);
  const r: Vec3 = [-f[2] / flat, 0, f[0] / flat];
  const u: Vec3 = [-r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1]];
  const along = (v: Vec3) => v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2];

  const sx = (FOCAL * height) / width;
  const depth = FAR / (NEAR - FAR);
  const column = (i: 0 | 1 | 2) => [
    r[i] * sx,
    u[i] * FOCAL,
    -f[i] * depth,
    f[i],
  ];
  return {
    viewProjection: [
      ...column(0),
      ...column(1),
      ...column(2),
      -along(r) * sx,
      -along(u) * FOCAL,
      along(f) * depth + NEAR * depth,
      -along(f),
    ],
    width,
    height,
  };
}
