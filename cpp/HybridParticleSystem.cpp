#include "HybridParticleSystem.hpp"

#include <algorithm>
#include <stdexcept>

namespace margelo::nitro::particle {

namespace {

::particle::Vec3 vec3(double x, double y, std::optional<double> z) {
  return {static_cast<float>(x), static_cast<float>(y), static_cast<float>(z.value_or(0))};
}

std::optional<::particle::Camera> toEngine(const std::optional<Camera>& camera) {
  if (!camera) {
    return std::nullopt;
  }
  if (camera->viewProjection.size() != 16) {
    throw std::invalid_argument("camera.viewProjection takes 16 numbers");
  }
  float matrix[16];
  std::copy(camera->viewProjection.begin(), camera->viewProjection.end(), matrix);
  return ::particle::Camera{::particle::Mat4::from(matrix), static_cast<float>(camera->width),
                            static_cast<float>(camera->height)};
}

// A place of `burstAt`: where, a scale, a velocity and a tint.
constexpr size_t kPlaceFloats = 8;

}  // namespace

HybridParticleSystem::HybridParticleSystem(const ::particle::Effect& effect, int capacity, uint32_t seed, int threads)
    : HybridObject(TAG), _system(capacity, seed) {
  _system.setEffect(effect);
  _system.setThreads(threads);
}

double HybridParticleSystem::getCount() {
  std::lock_guard lock(_mutex);
  return _system.count();
}

double HybridParticleSystem::getCapacity() { return _system.capacity(); }

double HybridParticleSystem::getRate() {
  std::lock_guard lock(_mutex);
  return _system.rate();
}

void HybridParticleSystem::setRate(double rate) {
  std::lock_guard lock(_mutex);
  _system.setRate(static_cast<float>(rate));
}

double HybridParticleSystem::getRateAlong() {
  std::lock_guard lock(_mutex);
  return _system.rateAlong();
}

void HybridParticleSystem::setRateAlong(double rate) {
  std::lock_guard lock(_mutex);
  _system.setRateAlong(static_cast<float>(rate));
}

void HybridParticleSystem::moveEmitter(double x, double y, std::optional<double> z) {
  std::lock_guard lock(_mutex);
  _system.moveEmitter(vec3(x, y, z));
}

void HybridParticleSystem::placeEmitter(double x, double y, std::optional<double> z) {
  std::lock_guard lock(_mutex);
  _system.placeEmitter(vec3(x, y, z));
}

void HybridParticleSystem::burst(double count, double x, double y, std::optional<double> z) {
  std::lock_guard lock(_mutex);
  _system.burst(static_cast<int>(std::min<double>(count, _system.capacity())), vec3(x, y, z));
}

void HybridParticleSystem::burstAt(const std::shared_ptr<ArrayBuffer>& memory, double places, double count) {
  const size_t room = memory->size() / (kPlaceFloats * sizeof(float));
  if (!(places >= 0 && places <= static_cast<double>(room))) {
    throw std::invalid_argument("burstAt: `memory` has no room for so many places");
  }
  const auto* place = reinterpret_cast<const float*>(memory->data());
  std::lock_guard lock(_mutex);
  const int each = static_cast<int>(std::min<double>(count, _system.capacity()));
  for (size_t i = 0; i < static_cast<size_t>(places); i++, place += kPlaceFloats) {
    _system.burst(each, {place[0], place[1], place[2]}, {place[4], place[5], place[6]},
                  {place[3], static_cast<int>(place[7])});
  }
}

void HybridParticleSystem::clear() {
  std::lock_guard lock(_mutex);
  _system.clear();
}

void HybridParticleSystem::moveForce(double index, double x, double y, std::optional<double> z) {
  std::lock_guard lock(_mutex);
  if (index >= 0) {
    _system.moveForce(static_cast<size_t>(index), vec3(x, y, z));
  }
}

void HybridParticleSystem::placeGround(double index, const NativeVec3& position, const NativeVec3& normal) {
  std::lock_guard lock(_mutex);
  if (index >= 0) {
    _system.placeGround(static_cast<size_t>(index), vec3(position.x, position.y, position.z),
                        vec3(normal.x, normal.y, normal.z));
  }
}

void HybridParticleSystem::throwTo(const std::shared_ptr<HybridParticleSystemSpec>& child, double count,
                                   std::optional<double> inherit, bool along) {
  const auto system = std::dynamic_pointer_cast<HybridParticleSystem>(child);
  std::lock_guard lock(_mutex);
  auto& throws = _system.throws();
  // The place it already has, or that of one that is gone.
  const auto fits = [&](size_t i) {
    const auto held = _children[i].system.lock();
    return !held || (held == system && throws[i].along == along);
  };
  size_t i = 0;
  while (i < throws.size() && !fits(i)) {
    i++;
  }
  if (i == throws.size()) {
    throws.emplace_back();
    _children.emplace_back();
  }
  throws[i].count = static_cast<float>(std::clamp(count, 0.0, 1.0e6));
  throws[i].along = along;
  _children[i] = {system, static_cast<float>(inherit.value_or(0))};
}

void HybridParticleSystem::throwAtDeath(const std::shared_ptr<HybridParticleSystemSpec>& child, double count,
                                        std::optional<double> inherit) {
  throwTo(child, count, inherit, false);
}

void HybridParticleSystem::throwAlong(const std::shared_ptr<HybridParticleSystemSpec>& child, double rate,
                                      std::optional<double> inherit) {
  throwTo(child, rate, inherit, true);
}

ParticleEvents HybridParticleSystem::takeEvents() {
  std::lock_guard lock(_mutex);
  const auto toJs = [](const ::particle::Event& e) {
    return ParticleEvent(e.count, e.at.x(), e.at.y(), e.at.z(), e.speed);
  };
  const auto events = _system.takeEvents();
  return ParticleEvents(toJs(events.births), toJs(events.deaths), toJs(events.touches));
}

template <class Update> double HybridParticleSystem::advance(Update update) {
  std::unique_lock lock(_mutex);
  const int count = update();
  if (_children.empty()) {
    return count;
  }
  const std::vector<::particle::Throw> throws = _system.throws();
  const std::vector<Child> children = _children;
  lock.unlock();
  for (size_t i = 0; i < children.size(); i++) {
    if (const auto child = children[i].system.lock()) {
      std::lock_guard childLock(child->_mutex);
      for (const auto& birth : throws[i].births) {
        child->_system.burst(birth.count, birth.at, birth.velocity * children[i].inherit);
      }
    }
  }
  return count;
}

double HybridParticleSystem::updateInstances(double dt, const std::optional<Camera>& camera) {
  const auto view = toEngine(camera);
  return advance([&] {
    const size_t capacity = _system.capacity();
    return _system.update(static_cast<float>(dt), take(_instances, capacity),
                          _system.posed() ? take(_poses, capacity) : nullptr, view ? &*view : nullptr);
  });
}

double HybridParticleSystem::updateTriangles(double dt, const std::optional<Camera>& camera) {
  const auto view = toEngine(camera);
  return advance([&] {
    const size_t floats = static_cast<size_t>(_system.capacity()) * ::particle::kTriangleFloats;
    return _system.update(static_cast<float>(dt), take(_positions, floats), take(_corners, floats),
                          view ? &*view : nullptr);
  });
}

template <class T> T* HybridParticleSystem::take(Buffer<T>& buffer, size_t size) {
  if (!buffer) {
    buffer = std::make_shared<std::vector<T>>(size);
  }
  return buffer->data();
}

template <class T> std::shared_ptr<ArrayBuffer> HybridParticleSystem::share(Buffer<T>& buffer, size_t size) {
  T* data = take(buffer, size);
  return ArrayBuffer::wrap(reinterpret_cast<uint8_t*>(data), size * sizeof(T), [keep = buffer]() {});
}

std::shared_ptr<ArrayBuffer> HybridParticleSystem::getInstances() {
  std::lock_guard lock(_mutex);
  return share(_instances, _system.capacity());
}

std::shared_ptr<ArrayBuffer> HybridParticleSystem::getPoses() {
  std::lock_guard lock(_mutex);
  return share(_poses, _system.capacity());
}

std::shared_ptr<ArrayBuffer> HybridParticleSystem::getPositions() {
  std::lock_guard lock(_mutex);
  return share(_positions, static_cast<size_t>(_system.capacity()) * ::particle::kTriangleFloats);
}

std::shared_ptr<ArrayBuffer> HybridParticleSystem::getCorners() {
  std::lock_guard lock(_mutex);
  return share(_corners, static_cast<size_t>(_system.capacity()) * ::particle::kTriangleFloats);
}

std::shared_ptr<ArrayBuffer> HybridParticleSystem::getColorTable() {
  std::lock_guard lock(_mutex);
  if (!_colors) {
    _colors = std::make_shared<std::vector<uint32_t>>(_system.colorTable());
  }
  return share(_colors, _colors->size());
}

size_t HybridParticleSystem::getExternalMemorySize() noexcept {
  // The most it takes: its own fields and the triangles, the larger of the two outputs.
  return static_cast<size_t>(_system.capacity()) * (15 + 2 * ::particle::kTriangleFloats) * sizeof(float);
}

}  // namespace margelo::nitro::particle
