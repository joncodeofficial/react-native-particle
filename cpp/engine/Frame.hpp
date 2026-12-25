#pragma once

#include "ParticleSystem.hpp"

namespace particle {

// Four vectors.
struct Arrow {
  F4 x, y, z;
};

// Where the face of something looks once turned by an angle, given by its sine and cosine, round an axis: the last
// column of the turn's matrix.
inline Arrow faceOf(const Arrow& axis, F4 s, F4 c) {
  const F4 t = (set(1.0f) - c) * axis.z;
  return {mulAdd(t, axis.x, s * axis.y), t * axis.y - s * axis.x, mulAdd(t, axis.z, c)};
}

// What a frame's chunks share.
struct ParticleSystem::Frame {
  ParticleSystem* system = nullptr;
  float dt = 0, keep = 1;  // `keep`: the share of the speed left after dt
  Instance* instances = nullptr;
  Vec4* poses = nullptr;
  float *positions = nullptr, *corners = nullptr;
  const Camera* camera = nullptr;
};

}  // namespace particle
