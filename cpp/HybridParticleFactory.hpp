#pragma once

#include <memory>

#include "HybridParticleFactorySpec.hpp"

namespace margelo::nitro::particle {

class HybridParticleFactory : public HybridParticleFactorySpec {
 public:
  HybridParticleFactory() : HybridObject(TAG) {}

  std::shared_ptr<HybridParticleSystemSpec> create(const NativeEffect& effect, double capacity, double seed,
                                                   double threads) override;
};

}  // namespace margelo::nitro::particle
