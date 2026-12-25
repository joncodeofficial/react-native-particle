#pragma once

#include "ParticleSystem.hpp"

namespace particle {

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
