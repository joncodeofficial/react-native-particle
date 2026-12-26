#pragma once

#include <memory>
#include <mutex>
#include <optional>
#include <vector>

#include "HybridParticleSystemSpec.hpp"
#include "engine/ParticleSystem.hpp"

namespace margelo::nitro::particle {

// A system for JS. Several threads may have it (one moves the emitter, another draws), so each call takes the lock.
class HybridParticleSystem : public HybridParticleSystemSpec {
 public:
  HybridParticleSystem(const ::particle::Effect& effect, int capacity, uint32_t seed, int threads);

  double getCount() override;
  double getCapacity() override;
  double getRate() override;
  void setRate(double rate) override;
  double getRateAlong() override;
  void setRateAlong(double rate) override;
  void moveEmitter(double x, double y, std::optional<double> z) override;
  void placeEmitter(double x, double y, std::optional<double> z) override;
  void burst(double count, double x, double y, std::optional<double> z) override;
  void burstAt(const std::shared_ptr<ArrayBuffer>& memory, double places, double count) override;
  void clear() override;
  void moveForce(double index, double x, double y, std::optional<double> z) override;
  void placeGround(double index, const NativeVec3& position, const NativeVec3& normal) override;
  void throwAtDeath(const std::shared_ptr<HybridParticleSystemSpec>& child, double count,
                    std::optional<double> inherit) override;
  void throwAlong(const std::shared_ptr<HybridParticleSystemSpec>& child, double rate,
                  std::optional<double> inherit) override;
  ParticleEvents takeEvents() override;
  double updateInstances(double dt, const std::optional<Camera>& camera) override;
  double updateTriangles(double dt, const std::optional<Camera>& camera) override;
  std::shared_ptr<ArrayBuffer> getInstances() override;
  std::shared_ptr<ArrayBuffer> getPoses() override;
  std::shared_ptr<ArrayBuffer> getPositions() override;
  std::shared_ptr<ArrayBuffer> getCorners() override;
  std::shared_ptr<ArrayBuffer> getColorTable() override;

 protected:
  size_t getExternalMemorySize() noexcept override;

 private:
  // Taken the first time it is asked for: a system is drawn one way or the other. JS may keep it after the system goes.
  template <class T> using Buffer = std::shared_ptr<std::vector<T>>;
  template <class T> T* take(Buffer<T>& buffer, size_t size);
  template <class T> std::shared_ptr<ArrayBuffer> share(Buffer<T>& buffer, size_t size);

  // Another system that takes what this one throws. Not held: two may throw to each other.
  struct Child {
    std::weak_ptr<HybridParticleSystem> system;
    float inherit = 0;
  };
  void throwTo(const std::shared_ptr<HybridParticleSystemSpec>& child, double count, std::optional<double> inherit,
               bool along);
  // Moves the particles and passes on what they throw, once unlocked: a child may be this same system.
  template <class Update> double advance(Update update);

  std::mutex _mutex;
  ::particle::ParticleSystem _system;
  std::vector<Child> _children;  // one for each of its throws
  Buffer<::particle::Instance> _instances;
  Buffer<::particle::Vec4> _poses;
  Buffer<float> _positions, _corners;
  Buffer<uint32_t> _colors;
};

}  // namespace margelo::nitro::particle
