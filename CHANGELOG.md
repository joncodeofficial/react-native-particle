# Changelog

All notable changes to this project will be documented in this file.

## [2.4.0](https://github.com/joncodeofficial/react-native-particle/compare/v2.3.1...v2.4.0) (2026-12-26)

### Features

* burstAt, particles from many places in one call ([0225b7f](https://github.com/joncodeofficial/react-native-particle/commit/0225b7ff523a6f81d03608654134eefa10001ac3))

## [2.3.1](https://github.com/joncodeofficial/react-native-particle/compare/v2.3.0...v2.3.1) (2026-12-25)

### Documentation

* the effects in motion, and how to help ([ad5876a](https://github.com/joncodeofficial/react-native-particle/commit/ad5876a8570736a4faf60f16e428f66bca25be6a))

## [2.3.0](https://github.com/joncodeofficial/react-native-particle/compare/v2.2.0...v2.3.0) (2026-12-25)

### Features

* rectangle sprites, and an event when particles are born ([ccc8b1f](https://github.com/joncodeofficial/react-native-particle/commit/ccc8b1f860022832d78918461cedb1d737e4c9ae))

### Documentation

* shapes and onBirth ([f3f1e0f](https://github.com/joncodeofficial/react-native-particle/commit/f3f1e0f12aadde0445be23355e391a1756d44e79))

## [2.2.0](https://github.com/joncodeofficial/react-native-particle/compare/v2.1.0...v2.2.0) (2026-12-25)

### Features

* grounds to bounce on, events, and trails by distance ([cf195e5](https://github.com/joncodeofficial/react-native-particle/commit/cf195e5901e9abe58c7593bef0b0b56b9e4cb6de))

### Documentation

* grounds, events and what is left to do ([a50de3e](https://github.com/joncodeofficial/react-native-particle/commit/a50de3e0adfdbde12de1e70aee9257c9449f051a))

## [2.1.0](https://github.com/joncodeofficial/react-native-particle/compare/v2.0.0...v2.1.0) (2026-12-25)

### Features

* forces, currents, thrown particles, tumbling, sorting and sprite sheets ([753436a](https://github.com/joncodeofficial/react-native-particle/commit/753436a127ab611f5bcca0407c5551c0fed43fb8))
* images by themselves as sprites ([04b6c49](https://github.com/joncodeofficial/react-native-particle/commit/04b6c49ee700dc43160429d44ab5c6bcfb678deb))
* paper that glides and shines, and mixed pictures ([45b2742](https://github.com/joncodeofficial/react-native-particle/commit/45b274217c12fb7d8aac45f4d7fb165d69538806))
* particles that stretch along their way ([7298f09](https://github.com/joncodeofficial/react-native-particle/commit/7298f09cefb1a92eacfa9e3a16c24c39a87cd78e))

### Documentation

* confetti ([04d2adc](https://github.com/joncodeofficial/react-native-particle/commit/04d2adcb3d88385919c264bdd3538330a6fa3e4f))
* images ([7d305d3](https://github.com/joncodeofficial/react-native-particle/commit/7d305d3c912da3fea8c788e7bae7cb58e1e2677f))
* the new features and what they cost ([57ba61d](https://github.com/joncodeofficial/react-native-particle/commit/57ba61d88c030dbfe6c1c8bf78c5fff5e0cd1274))

## [2.0.0](https://github.com/joncodeofficial/react-native-particle/compare/v1.0.2...v2.0.0) (2026-12-25)

### ⚠ BREAKING CHANGES

* NativeParticleSystem, its native canvas and its presets are gone.
Write an Effect and draw it with Particles from react-native-particle/skia.

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>

### Features

* a 2D and 3D engine that only does the maths ([b13a837](https://github.com/joncodeofficial/react-native-particle/commit/b13a8378dcbfc0f2e2d9242f6d8d9c88ddeadd23))
* **example:** 2D and 3D with Skia 3, and 3D with WebGPU and TypeGPU ([ab4e710](https://github.com/joncodeofficial/react-native-particle/commit/ab4e7102c3d77cbc10284c9298c0a97fc2571a08))
* vectors, quaternions and matrices with SIMD ([b85bbc3](https://github.com/joncodeofficial/react-native-particle/commit/b85bbc3999fe362d9cea608eacec31b572b4952c))

### Documentation

* the new engine, what it costs and how to move from 1.x ([675ad33](https://github.com/joncodeofficial/react-native-particle/commit/675ad336e58f947377c7129b4fb66dd5aeefa322))

## [1.0.2](https://github.com/joncodeofficial/react-native-particle/compare/v1.0.1...v1.0.2) (2026-05-03)

### Bug Fixes

* **release:** sync releaseRules with release-notes types ([9dbfe02](https://github.com/joncodeofficial/react-native-particle/commit/9dbfe02812577236d9888be5a1624ee9706ae0c1))

## [1.0.1](https://github.com/joncodeofficial/react-native-particle/compare/v1.0.0...v1.0.1) (2026-05-03)

## 1.0.0 (2026-05-03)

### Features

* add shape prop (circle | rect | line) to particle renderers ([c2e82ad](https://github.com/joncodeofficial/react-native-particle/commit/c2e82ad56333381f730903fc1f4ed43938e25fc2))
* add support for mid-color gradients in particle presets ([5e6c81d](https://github.com/joncodeofficial/react-native-particle/commit/5e6c81dac1f4071a77269d52f77a586b3c7f5c17))
* **core:** add independent alpha curves ([c6cb60d](https://github.com/joncodeofficial/react-native-particle/commit/c6cb60d6dddfb870eb068a888f8e3247622e3c33))
* **core:** add size easing curves ([6accc5b](https://github.com/joncodeofficial/react-native-particle/commit/6accc5bedb90ce5dc0859f852abf351760104e37))
* enhance particle system presets to support custom configurations ([1e3c140](https://github.com/joncodeofficial/react-native-particle/commit/1e3c1400ad60759cf2e2dfee872ad6c046b855c1))
* implement multiple particle presets for enhanced visual effects ([97db0b4](https://github.com/joncodeofficial/react-native-particle/commit/97db0b4197e596e8d2e59221729ee18d8e272b43))
* implement ParticleEngine MVP with pluggable adapter system ([e529863](https://github.com/joncodeofficial/react-native-particle/commit/e529863732eff8d15041f74699c0fb9a06fc29fb))
* **native:** add additive blend mode support ([822b70e](https://github.com/joncodeofficial/react-native-particle/commit/822b70e06bbfbc9f2c4aa8f92f0233b7713ce80f))
* NativeCanvasAdapter + engine refactor + performance optimizations ([9201175](https://github.com/joncodeofficial/react-native-particle/commit/9201175f36841033cd39ad777dc88862870fb359))
* update preset property to allow dynamic shape parsing for particles ([982d95b](https://github.com/joncodeofficial/react-native-particle/commit/982d95b5d86e1a2dce2bdc4644912478fd367283))

### Bug Fixes

* **ci:** bump Node to 22.14.0 to fix require() of ESM modules ([c54a4d6](https://github.com/joncodeofficial/react-native-particle/commit/c54a4d6f08de3ba482486f17368988968f6aedfb))
* **ci:** upgrade react-native-builder-bob to fix ESM incompatibility ([b4bcf4d](https://github.com/joncodeofficial/react-native-particle/commit/b4bcf4d55b8d41ff96d718b750cfa3e65c4b5182))
* **package:** align export paths ([2b0ae87](https://github.com/joncodeofficial/react-native-particle/commit/2b0ae87531c55981f4ebf28d1dddb51c11f4a6b4))
