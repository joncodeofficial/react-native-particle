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

HybridParticleSystem::Child HybridParticleSystem::childOf(const std::shared_ptr<HybridParticleSystemSpec>& system,
                                                          std::optional<double> inherit) {
  return {std::dynamic_pointer_cast<HybridParticleSystem>(system), static_cast<float>(inherit.value_or(0))};
}

void HybridParticleSystem::throwAtDeath(const std::shared_ptr<HybridParticleSystemSpec>& child, double count,
                                        std::optional<double> inherit) {
  std::lock_guard lock(_mutex);
  _atDeath = childOf(child, inherit);
  _system.throwAtDeath(static_cast<int>(std::clamp<double>(count, 0, child->getCapacity())));
}

void HybridParticleSystem::throwAlong(const std::shared_ptr<HybridParticleSystemSpec>& child, double rate,
                                      std::optional<double> inherit) {
  std::lock_guard lock(_mutex);
  _along = childOf(child, inherit);
  _system.throwAlong(static_cast<float>(std::max(rate, 0.0)));
}

template <class Update> double HybridParticleSystem::advance(Update update) {
  std::unique_lock lock(_mutex);
  const int count = update();
  if (_system.deaths().empty() && _system.trails().empty()) {
    return count;
  }
  const std::vector<::particle::Birth> deaths = _system.deaths(), trails = _system.trails();
  const Child atDeath = _atDeath, along = _along;
  lock.unlock();
  const auto pass = [](const Child& child, const std::vector<::particle::Birth>& births) {
    if (const auto to = child.system.lock()) {
      std::lock_guard childLock(to->_mutex);
      for (const auto& birth : births) {
        to->_system.burst(birth.count, birth.at, birth.velocity * child.inherit);
      }
    }
  };
  pass(atDeath, deaths);
  pass(along, trails);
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
