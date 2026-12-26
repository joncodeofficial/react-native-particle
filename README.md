# react-native-particle

A particle engine for React Native: 2D and 3D, in C++ with SIMD, through [Nitro Modules](https://nitro.margelo.com).

![Fire, confetti, a cartoon explosion, a portal, fireworks, bubbles, coins and a trail, in 2D](https://raw.githubusercontent.com/joncodeofficial/react-native-particle/main/docs/2d.webp)

![A campfire, debris bouncing on a ramp, a fountain of 28,000 particles, a tornado, rain, coins, smoke and paper, in 3D](https://raw.githubusercontent.com/joncodeofficial/react-native-particle/main/docs/3d.webp)

Recorded on an Android phone, where they run at about 120 frames a second. All of them are in the [example](example/src).

It does the maths and nothing else. Each frame it moves the particles and leaves them ready in memory that JS reads without a copy, for you to draw with [React Native Skia](https://github.com/wcandillon/react-native-skia), [React Native WebGPU](https://github.com/wcandillon/react-native-webgpu), [TypeGPU](https://docs.swmansion.com/TypeGPU/) or anything else.

- Four particles at a time with NEON (arm64) or SSE2 (x86-64)
- One frame of 1,000 particles in 3D takes about 11,000 CPU cycles
- From 16,000 particles, shared between threads
- It can be used from any thread: a system goes into a worklet as it is
- Effects are typed objects: ranges, curves, colours, shapes

## Installation

```sh
npm install react-native-particle react-native-nitro-modules
```

To draw with Skia, also `react-native-skia` (3 or later), `react-native-reanimated` and `react-native-worklets`. On iOS, run `pod install`.

It needs the New Architecture.

## Quick start

```tsx
import { useParticleSystem, type Effect } from 'react-native-particle'
import { Particles } from 'react-native-particle/skia'
import { Canvas } from 'react-native-skia'

const fire: Effect = {
  shape: { type: 'disc', radius: 26 },
  life: [0.6, 1.5],
  velocity: { x: [-22, 22], y: [-240, -110] },
  drag: 0.6,
  size: [46, 84],
  sizeOverLife: [0.5, 1, 0.1],
  colorOverLife: ['#ffd45e', '#ff7a1a', '#c4200f', 'transparent'],
}

export function Fire() {
  const system = useParticleSystem(fire, {
    capacity: 600,
    rate: 320,
    position: { x: 200, y: 500 },
  })
  return (
    <Canvas style={{ flex: 1 }}>
      <Particles system={system} sprite="soft" additive />
    </Canvas>
  )
}
```

## Effects

An effect is in the units of what draws it: pixels, metres... Times are seconds and angles, degrees. A `Range` is a number, or `[min, max]` for each particle to take its own.

| Field | What it is |
| --- | --- |
| `is3D` | With depth. 2D unless told |
| `shape` | Where particles are born: `point`, `box`, `disc`, `ring`, `ball` or `shell` |
| `life` | Seconds each one lives |
| `velocity` | `{ x, y, z }`, each a `Range` |
| `speed` | Away from the emitter, on top of `velocity` |
| `gravity` | `{ x, y, z }` |
| `drag` | Slows down: the speed left after a second is `exp(-drag)` |
| `forces` | Points that pull, push, swirl or absorb: see below |
| `flow` | Currents that change little by little, for smoke and fire: `{ strength, size, speed }` |
| `turbulence` | A random push each frame, every way or by axis |
| `size`, `sizeOverLife` | The side, and what it is multiplied by along the life |
| `colorOverLife` | The colours along the life. `'transparent'` keeps the colour before it |
| `tints` | Each particle takes one of these colours |
| `rotation`, `spin` | Degrees, and degrees a second |
| `stretch` | Drawn along its way, longer by what it travels in these seconds: sparks, rain, speed lines. Instead of `rotation` |
| `tumble` | `rotation` and `spin` go round an axis in 3D, instead of flat. `true` for each its own, or `{ x, y, z }`. It works in 2D too |
| `glide` | With `tumble`, how little `drag` brakes it edge-on, from 0 to 1: paper that slides from side to side |
| `variants` | How many pictures there are to choose from: see [Images](#images) |
| `sorted` | 3D: the far ones first, for particles that cover each other. It needs the camera |

A curve is evenly spread, `[0, 1, 0]`, or placed along the life, `[[0, 0], [0.2, 1], [1, 0]]`.

### Forces

```ts
forces: [{ pull: 1500, absorb: 26 }] // coins that fly to the player
forces: [{ pull: 1100, swirl: 720, absorb: 14 }] // a portal
forces: [{ position: { x: 200, y: 300 }, pull: -900, radius: 150 }] // pushes away, nearby
```

`pull` and `swirl` are accelerations. In 3D, `swirl` goes round `axis` (Y unless told). `system.moveForce(0, x, y)` moves the first one. With `line: true` it acts from the whole line of `axis`, not from a point: a tornado.

## Grounds

```ts
grounds: [{ position: { x: 0, y: 2, z: 0 }, normal: { x: 0.3, y: 1 }, width: 6, length: 20, bounce: 0.4, friction: 0.3 }]
```

Flat, on any slope, and endless without `width` and `length`; past the edge, particles fall. They need no physics engine and know of nothing else, nor of each other. With `kills`, they die on it: throw something at their death and it splashes. `system.placeGround(0, position, normal)` moves the first one.

## Systems

`useParticleSystem(effect, options)` makes one that lives as long as the component; `createParticleSystem` is the same without React. Options: `capacity` (1000), `rate`, `position`, `seed`, `threads`.

```ts
system.burst(300, x, y) // at once
system.rate = 200 // particles a second, from the emitter
system.rateAlong = 0.3 // particles for each unit it moves: a trail with no gaps at any speed
system.moveEmitter(x, y) // they are born along the way
system.placeEmitter(x, y) // with no trail
system.clear()
system.count
```

To throw from many places, or each particle its own way, `burstAt` takes them all in one call, from memory you keep:

```ts
import { PLACE } from 'react-native-particle'

const places = new Float32Array(100 * PLACE.floats)
// for each: x, y, z, a scale for its size, a velocity (x, y, z) and one of the effect's tints (-1: any)
places.set([x, y, 0, 1, vx, vy, 0, -1], i * PLACE.floats)
system.burstAt(places.buffer, count, 1)
```

All of it works on the JS thread and in worklets.

A system can throw particles of another one:

```ts
rockets.throwAlong(trail, 90) // 90 a second, on its way
rockets.throwAtDeath(sparks, 260, 0.4) // 260 when it dies, with 0.4 of its velocity
```

Both are drawn as any other. Update the one that throws first, and keep a reference to the other. It can throw several.

## Events, for sound

```tsx
<Particles
  system={bubbles}
  onBirth={({ x, y }) => playBlow()}
  onDeath={({ count, x, y }) => playPop()}
  onTouch={({ count, speed }) => playHit(speed)} // landing on one of its grounds: how hard
/>
```

Each is called at most once a frame, with how many there were, and the place and the speed of the fastest one: ninety pieces of debris are not ninety sounds. They run on the JS thread, or on the UI thread if they are worklets. Without Skia, call `system.takeEvents()` after each update.

## 3D with Skia

Give `<Particles>` a camera, with the view and projection in one matrix by columns, as WebGPU has it:

```tsx
const camera = useDerivedValue(() => ({ viewProjection, width, height }))

<Particles system={system} camera={camera} />
```

Additive particles do not need `sorted`; smoke and paper do.

## Shapes

`sprite` is `'circle'` unless told, `'soft'`, `'square'`, an image or a rectangle of any proportions, whose longer side is the particle's `size`:

```tsx
<Particles system={system} sprite={{ width: 2, height: 1 }} />
```

With the effect's `stretch`, `width` goes along its way: `{ width: 5, height: 1 }` is a speed line.

## Images

An image loads by itself, keeps its proportions (its longer side is the particle's `size`) and is multiplied by the particle's colour, which is white unless told:

```tsx
<Particles system={system} sprite={require('./coin.png')} />
<Particles system={system} sprite={{ uri: 'https://...' }} />
<Particles system={system} sprite={image} /> // an SkImage
```

Or a sheet with the frames of an animation, played once along the life:

```tsx
<Particles
  system={system}
  sprite={{ image: require('./boom.png'), columns: 4, rows: 4 }}
/>
```

With `random: true`, each particle takes one picture instead, of as many as its effect's `variants`. `createSpriteSheet(count, side, draw)` draws a sheet with Skia, with no files.

## Confetti

```tsx
const confetti: Effect = {
  life: [3.5, 6],
  velocity: { x: [-260, 260], y: [-1900, -500] },
  gravity: { y: 480 },
  drag: 3,
  size: [14, 24],
  tints: ['#ff4d6d', '#ffd166', '#06d6a0', '#4cc9f0'],
  spin: [-520, 520],
  tumble: true,
  glide: 0.85,
  variants: 7,
}

<Particles system={system} sprite={papers} shine={1} />
```

`shine` lights the particles that tumble: shade, and a flash as they face the light. The papers are drawn in [`example/src/sheets.ts`](example/src/sheets.ts); photos or logos go the same way.

## WebGPU and TypeGPU

One call a frame moves the particles and writes one 32-byte instance each. The buffer goes to the GPU as it is:

```ts
import { INSTANCE_STRIDE, instanceLayout } from 'react-native-particle'

const count = system.updateInstances(dt)
device.queue.writeBuffer(buffer, 0, system.instances, 0, count * INSTANCE_STRIDE)
pass.draw(4, count)
```

`instanceLayout` goes in the pipeline's `vertex.buffers`. With TypeGPU:

```ts
const Instance = d.unstruct({
  position: d.float32x3,
  size: d.float32,
  rotation: d.float32,
  color: d.unorm8x4,
  life: d.float32,
  random: d.float32,
})
```

A second buffer, `system.poses`, has 16 bytes a particle, as `poseLayout` describes. With `tumble`, its turn: a quaternion, to draw a mesh for each particle. With `stretch`, x, y, z from its centre to its tip, and a 0.

For a `sorted` effect, give the camera too: `system.updateInstances(dt, camera)`.

[`example/src/webgpu`](example/src/webgpu) has a fountain of stretched particles, cubes that tumble and coins with a texture.

## Another 2D canvas

`system.updateTriangles(dt, camera?)` writes two triangles a particle in `system.positions` and, in `system.corners`, where each corner falls in the particle and in `system.colorTable`. [`src/skia.tsx`](src/skia.tsx) draws with it.

## The maths, for your own C++

[`cpp/math`](cpp/math) is what the engine stands on: `Vec2`, `Vec3`, `Vec4`, `Quat` and `Mat4`, on NEON, SSE2 or plain code. Only headers, with no dependencies, so any C++ project can take the folder:

```cpp
#include "math/Math.hpp"
using namespace particle;

Quat turn = Quat::about(Vec3(0, 1, 0), angle);
Mat4 model = Mat4::compose(position, turn, Vec3(1, 1, 1));
Mat4 seen = Mat4::perspective(fov, aspect, 0.1f, 100) * Mat4::lookAt(eye, target, up) * model;
```

It is not exposed to JS: a call for each vector would cost more than the sum.

The engine itself moves particles by fields, four at a time (`F4` in `Simd.hpp`), which beats a `Vec3` for each.

## What it costs

Cycles a particle for one frame (moved and written) on one thread of a phone, with 1,000 particles:

| | GPU instances | 2D triangles | 3D triangles |
| --- | --- | --- | --- |
| Plain | 11 | 19 | 23 |
| Turbulence | 19 | 28 | 31 |
| Flow | 50 | 58 | 60 |
| One force | 20 | 29 | 31 |
| One ground | 26 | 35 | 37 |
| Turning | 11 | 26 | 28 |
| Stretched | 14 | 25 | 32 |
| Tumbling | 22 | 32 | 40 |
| Tumbling and gliding | 33 | 43 | 51 |
| Sorted | 43 | | 54 |

Threads, in microseconds a frame, with the phone at rest between frames:

| Particles | 1 thread | 2 | 4 |
| --- | --- | --- | --- |
| 8,000 | 488 | 573 | 615 |
| 16,000 | 987 | 914 | 862 |
| 50,000 | 3,133 | 2,041 | 1,559 |
| 100,000 | 6,247 | 3,928 | 2,667 |

Waking them costs more than they save under 16,000, so a smaller system stays on one.

`cpp/bench` measures it. `yarn test:cpp` runs the engine's tests, which need only CMake.

## From 1.x

`NativeParticleSystem` and its presets are gone: the library no longer draws. An effect is an `Effect`, drawn by `<Particles>` from `react-native-particle/skia`. `dampingVelocity` (each frame) is now `drag` (each second): `-60 * Math.log(damping)`.

## Contributing

Help is welcome: an effect for the example, a fix, a question in an issue. What is left to do is in the [roadmap](ROADMAP.md). **Trying it on iOS** would help the most: since version 2, it has only been tried on Android.

```sh
yarn           # installs the library and the example
yarn test:cpp  # the engine's tests: only CMake, no phone
yarn workspace react-native-particle-example android  # the example, on a phone
```

The engine is in `cpp/engine`, its API in `src`. Commits follow [Conventional Commits](https://www.conventionalcommits.org); what is merged into `main` publishes itself.

If it is of use to you, a star helps others find it.

## Licence

MIT. The vector sine and cosine follow [Jolt Physics](https://github.com/jrouwe/JoltPhysics) (MIT, Jorrit Rouwe).
