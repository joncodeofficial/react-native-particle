#include "HybridParticleFactory.hpp"

#include <algorithm>

#include "HybridParticleSystem.hpp"

namespace margelo::nitro::particle {

namespace {

// More than any phone draws; the memory is taken at once.
constexpr double kMaxCapacity = 1'000'000;

// The two lists are written in the same order.
static_assert(static_cast<int>(NativeShape::SHELL) == static_cast<int>(::particle::Shape::Shell));
static_assert(static_cast<int>(NativePlane::YZ) == static_cast<int>(::particle::Plane::YZ));

::particle::Vec3 vec3(const NativeVec3& v) {
  return {static_cast<float>(v.x), static_cast<float>(v.y), static_cast<float>(v.z)};
}

::particle::Range range(const NativeRange& r) { return {static_cast<float>(r.min), static_cast<float>(r.max)}; }

std::vector<::particle::ColorStop> colors(const std::vector<NativeColorStop>& stops) {
  std::vector<::particle::ColorStop> all;
  all.reserve(stops.size());
  for (const auto& s : stops) {
    all.push_back({static_cast<float>(s.at), static_cast<float>(s.r), static_cast<float>(s.g), static_cast<float>(s.b),
                   static_cast<float>(s.a)});
  }
  return all;
}

::particle::Effect toEngine(const NativeEffect& n) {
  ::particle::Effect e;
  e.flat = n.flat;
  e.shape = static_cast<::particle::Shape>(n.shape);
  e.plane = static_cast<::particle::Plane>(n.plane);
  e.radius = static_cast<float>(n.radius);
  e.box = vec3(n.box);
  e.life = range(n.life);
  e.velocityX = range(n.velocityX);
  e.velocityY = range(n.velocityY);
  e.velocityZ = range(n.velocityZ);
  e.speed = range(n.speed);
  e.gravity = vec3(n.gravity);
  e.drag = static_cast<float>(n.drag);
  e.turbulence = vec3(n.turbulence);
  e.size = range(n.size);
  for (const auto& s : n.sizeOverLife) {
    e.sizeOverLife.push_back({static_cast<float>(s.at), static_cast<float>(s.scale)});
  }
  e.colorOverLife = colors(n.colorOverLife);
  e.tints = colors(n.tints);
  e.rotation = range(n.rotation);
  e.spin = range(n.spin);
  e.stretch = static_cast<float>(n.stretch);
  e.tumble = n.tumble;
  e.axis = vec3(n.axis);
  e.glide = static_cast<float>(std::clamp(n.glide, 0.0, 1.0));
  e.variants = static_cast<int>(std::clamp(n.variants, 1.0, 64.0));
  for (const auto& f : n.forces) {
    e.forces.push_back({vec3(f.position), static_cast<float>(f.pull), static_cast<float>(f.swirl), vec3(f.axis),
                        static_cast<float>(f.radius), static_cast<float>(f.absorb), f.line});
  }
  for (const auto& g : n.grounds) {
    e.grounds.push_back({vec3(g.position), vec3(g.normal), vec3(g.along), static_cast<float>(g.width),
                         static_cast<float>(g.length), static_cast<float>(g.bounce), static_cast<float>(g.friction),
                         g.kills});
  }
  e.flow = {static_cast<float>(n.flow.strength), static_cast<float>(n.flow.size), static_cast<float>(n.flow.speed)};
  e.sorted = n.sorted;
  return e;
}

}  // namespace

std::shared_ptr<HybridParticleSystemSpec> HybridParticleFactory::create(const NativeEffect& effect, double capacity,
                                                                        double seed, double threads) {
  return std::make_shared<HybridParticleSystem>(toEngine(effect), static_cast<int>(std::clamp(capacity, 1.0, kMaxCapacity)),
                                                static_cast<uint32_t>(std::clamp(seed, 0.0, 4294967295.0)),
                                                static_cast<int>(std::clamp(threads, 0.0, 64.0)));
}

}  // namespace margelo::nitro::particle
