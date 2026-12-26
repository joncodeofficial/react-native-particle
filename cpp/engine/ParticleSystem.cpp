#include "ParticleSystem.hpp"

#include <algorithm>
#include <cstring>

#include "Frame.hpp"
#include "ThreadPool.hpp"

namespace particle {

namespace {

constexpr float kTau = 6.28318530718f;

// Under this many, waking the threads costs more than they save (measured, see cpp/bench).
constexpr int kWorthThreads = 16384;

float mix(float a, float b, float t) { return a + (b - a) * t; }

// The value at `t` of a list of stops in order.
template <class Stop, class Mix> Stop at(const std::vector<Stop>& stops, float t, Mix blend) {
  if (t <= stops.front().at) {
    return stops.front();
  }
  for (size_t i = 1; i < stops.size(); i++) {
    const Stop &a = stops[i - 1], &b = stops[i];
    if (t <= b.at) {
      return blend(a, b, b.at > a.at ? (t - a.at) / (b.at - a.at) : 1.0f);
    }
  }
  return stops.back();
}

uint32_t pack(float r, float g, float b, float a) {
  const auto byte = [](float v) { return static_cast<uint32_t>(std::clamp(v, 0.0f, 1.0f) * 255.0f + 0.5f); };
  return byte(r) | byte(g) << 8 | byte(b) << 16 | byte(a) << 24;
}

// Of length 1, or 0 if it has no direction.
Vec3 unit(Vec3 way) {
  return dot(way, way) > 1.0e-12f ? normalize(way) : Vec3();
}

}  // namespace

ParticleSystem::ParticleSystem(int capacity, uint32_t seed)
    : _capacity(std::max(capacity, 1)), _stride((_capacity + 3) & ~3), _data(static_cast<size_t>(_stride) * kFields),
      _random(seed ? seed : 1) {
  setEffect(Effect());
}

void ParticleSystem::setEffect(const Effect& effect) {
  _effect = effect;
  if (effect.flat) {
    // Nothing of it leaves XY.
    const Vec3 onXY(1, 1, 0);
    _effect.plane = Plane::XY;
    _effect.box = effect.box * onXY;
    _effect.gravity = effect.gravity * onXY;
    _effect.turbulence = effect.turbulence * onXY;
    _effect.velocityZ = {};
    for (Force& force : _effect.forces) {
      force.axis = Vec3(0, 0, 1);
    }
    for (Ground& ground : _effect.grounds) {
      ground.along = Vec3(0, 0, 1);
    }
  }
  for (Force& force : _effect.forces) {
    force.axis = unit(force.axis);
  }
  for (Ground& ground : _effect.grounds) {
    square(ground);
  }
  const bool turned = effect.rotation.min != 0 || effect.rotation.max != 0 || effect.spin.min != 0 || effect.spin.max != 0;
  _pose = effect.tumble ? Pose::Tumbled : effect.stretch != 0 ? Pose::Stretched : turned ? Pose::Turned : Pose::Straight;

  // The curves, once: a particle only looks its life up.
  std::vector<SizeStop> sizes = effect.sizeOverLife;
  if (sizes.empty()) {
    sizes.push_back({0, 1});
  }
  std::vector<ColorStop> colors = effect.colorOverLife, tints = effect.tints;
  if (colors.empty()) {
    colors.push_back({0, 1, 1, 1, 1});
  }
  if (tints.empty()) {
    tints.push_back({0, 1, 1, 1, 1});
  }
  _tints = std::min<int>(static_cast<int>(tints.size()), kMaxTints);
  _sizes.resize(kTableSize);
  _colors.resize(static_cast<size_t>(kTableSize) * _tints);
  for (int i = 0; i < kTableSize; i++) {
    const float t = static_cast<float>(i) / (kTableSize - 1);
    _sizes[i] = at(sizes, t, [](const SizeStop& a, const SizeStop& b, float k) {
                  return SizeStop{0, mix(a.scale, b.scale, k)};
                }).scale;
    const ColorStop c = at(colors, t, [](const ColorStop& a, const ColorStop& b, float k) {
      return ColorStop{0, mix(a.r, b.r, k), mix(a.g, b.g, k), mix(a.b, b.b, k), mix(a.a, b.a, k)};
    });
    for (int j = 0; j < _tints; j++) {
      const ColorStop& tint = tints[j];
      _colors[static_cast<size_t>(j) * kTableSize + i] = pack(c.r * tint.r, c.g * tint.g, c.b * tint.b, c.a * tint.a);
    }
  }
}

float ParticleSystem::random() {
  _random ^= _random << 13;
  _random ^= _random >> 17;
  _random ^= _random << 5;
  return static_cast<float>(_random >> 8) * (1.0f / 16777216.0f);
}

// Any way out in 2D, with the same chance.
Vec3 ParticleSystem::anyFlatWay() {
  const float turn = random() * kTau;
  return {std::cos(turn), std::sin(turn), 0};
}

// The same in 3D.
Vec3 ParticleSystem::anyWay() {
  const float turn = random() * kTau;
  const float z = random() * 2 - 1, r = std::sqrt(std::max(0.0f, 1 - z * z));
  return {r * std::cos(turn), r * std::sin(turn), z};
}

void ParticleSystem::spawn(Vec3 at, Vec3 push) {
  const Effect& e = _effect;
  Vec3 way = e.flat ? anyFlatWay() : anyWay();  // out from the emitter
  Vec3 offset;
  switch (e.shape) {
    case Shape::Point:
      break;
    case Shape::Box:
      offset = Vec3(random() - 0.5f, random() - 0.5f, random() - 0.5f) * e.box;
      break;
    case Shape::Disc:
    case Shape::Ring: {
      const float turn = random() * kTau, c = std::cos(turn), s = std::sin(turn);
      way = e.plane == Plane::XY ? Vec3{c, s, 0} : e.plane == Plane::XZ ? Vec3{c, 0, s} : Vec3{0, c, s};
      offset = way * (e.shape == Shape::Ring ? e.radius : e.radius * std::sqrt(random()));
      break;
    }
    case Shape::Ball:
    case Shape::Shell:
      offset = way * (e.shape == Shape::Shell ? e.radius : e.radius * std::cbrt(random()));
      break;
  }
  const Vec3 place = at + offset;
  const Vec3 velocity = Vec3(random(e.velocityX), random(e.velocityY), random(e.velocityZ)) + way * random(e.speed) + push;
  _events.births.add({1, place, length(velocity)});
  const int i = _count++;
  field(X)[i] = place.x();
  field(Y)[i] = place.y();
  field(Z)[i] = place.z();
  field(VX)[i] = velocity.x();
  field(VY)[i] = velocity.y();
  field(VZ)[i] = velocity.z();
  field(Age)[i] = 0;
  field(Pace)[i] = 1.0f / std::max(random(e.life), 1.0e-3f);
  field(Size)[i] = random(e.size);
  field(Rotation)[i] = random(e.rotation);
  field(Spin)[i] = random(e.spin);
  field(Random)[i] = random();
  if (_pose == Pose::Tumbled) {
    const Vec3 axis = dot(e.axis, e.axis) > 0 ? normalize(e.axis) : anyWay();
    field(AxisX)[i] = axis.x();
    field(AxisY)[i] = axis.y();
    field(AxisZ)[i] = axis.z();
  }
}

void ParticleSystem::burst(int count, Vec3 at, Vec3 velocity, Look look) {
  for (int n = std::min(count, _capacity - _count); n > 0; n--) {
    spawn(at, velocity);
    const int i = _count - 1;
    field(Size)[i] *= look.scale;
    if (look.tint >= 0) {
      // The tint is taken from its random number: one in that tint's share, short of the next.
      const int tint = std::min(look.tint, _tints - 1);
      field(Random)[i] = (static_cast<float>(tint) + 0.999f * random()) / static_cast<float>(_tints);
    }
  }
}

void ParticleSystem::clear() {
  _count = 0;
  _owed = 0;
  _emitterBefore = _emitter;
}

// Ages everyone and closes the gaps the dead leave. The rest keep their order: drawn one over another, a change of
// order would show.
void ParticleSystem::bury(float dt) {
  float *age = field(Age), *pace = field(Pace);
  const F4 step = set(dt);
  for (int i = 0; i < _count; i += 4) {
    store(age + i, mulAdd(load(pace + i), step, load(age + i)));
  }
  int first = 0;
  while (first < _count && age[first] < 1) {
    first++;
  }
  int kept = first;
  for (int i = first; i < _count;) {
    while (i < _count && !(age[i] < 1)) {
      _events.deaths.add({1, place(i), length(velocity(i))});
      for (Throw& thrown : _throws) {
        if (!thrown.along) {
          thrown.births.push_back({place(i), velocity(i), static_cast<int>(thrown.count)});
        }
      }
      i++;
    }
    const int from = i;
    while (i < _count && age[i] < 1) {
      i++;
    }
    const size_t bytes = static_cast<size_t>(i - from) * sizeof(float);
    if (bytes > 0) {
      for (int f = 0; f < kFields; f++) {
        float* v = field(static_cast<Field>(f));
        std::memmove(v + kept, v + from, bytes);
      }
      kept += i - from;
    }
  }
  _count = kept;
}

void ParticleSystem::prepare(float dt) {
  _frame++;
  _flowTurn = std::fmod(_flowTurn + _effect.flow.speed * dt, 1.0f);
  for (Throw& thrown : _throws) {
    thrown.births.clear();
  }
  bury(dt);
  const float moved = _rateAlong > 0 ? length(_emitter - _emitterBefore) : 0;
  if (_rate > 0 || moved > 0) {
    _owed += _rate * dt + _rateAlong * moved;
    const int due = static_cast<int>(_owed), born = std::min(due, _capacity - _count);
    _owed -= static_cast<float>(due);
    for (int i = 0; i < born; i++) {
      const float t = static_cast<float>(i + 1) / static_cast<float>(born);
      spawn(mix(_emitterBefore, _emitter, t), {});
    }
  }
  _emitterBefore = _emitter;
}

// Its normal of length 1, and its length on it.
void ParticleSystem::square(Ground& ground) {
  ground.normal = unit(ground.normal);
  const auto onIt = [&](Vec3 way) { return way - ground.normal * dot(way, ground.normal); };
  Vec3 along = onIt(ground.along);
  if (dot(along, along) < 1.0e-6f) {
    // Upright, its length has no direction left: any will do.
    along = onIt(Vec3(ground.normal.z(), ground.normal.x(), ground.normal.y()));
  }
  ground.along = unit(along);
}

// Each one lets go of some along the way it has just made.
void ParticleSystem::leaveTrail(Throw& thrown, float dt) {
  for (int i = 0; i < _count; i++) {
    const int count = static_cast<int>(thrown.count * dt + random());
    for (int k = 0; k < count; k++) {
      thrown.births.push_back({place(i) - velocity(i) * (dt * random()), velocity(i), 1});
    }
  }
}

// Puts the far ones first, by where they were in the last frame: a counting sort of their depth in 16 bits, a byte at
// a time. They stay in order in memory, so what follows goes as fast as before.
void ParticleSystem::sort(const Camera& camera) {
  const float *px = field(X), *py = field(Y), *pz = field(Z);
  const Mat4& m = camera.viewProjection;
  const F4 ax = splat<3>(m.column[0]), ay = splat<3>(m.column[1]), az = splat<3>(m.column[2]);
  _depth.resize(_stride);
  F4 low = set(1.0e30f), high = set(-1.0e30f);
  for (int i = 0; i < _count; i += 4) {
    const F4 depth = mulAdd(ax, load(px + i), mulAdd(ay, load(py + i), az * load(pz + i)));
    store(_depth.data() + i, depth);
    low = min(low, depth);
    high = max(high, depth);
  }
  const float nearest = std::min({lane<0>(low), lane<1>(low), lane<2>(low), lane<3>(low)});
  const float farthest = std::max({lane<0>(high), lane<1>(high), lane<2>(high), lane<3>(high)});
  if (!(farthest > nearest)) {
    return;
  }
  const float scale = 65535.0f / (farthest - nearest);
  _keys.resize(_count);
  _order.resize(_count);
  _orderBefore.resize(_count);
  int starts[2][256] = {};
  for (int i = 0; i < _count; i++) {
    const uint32_t key = static_cast<uint32_t>(std::clamp((farthest - _depth[i]) * scale, 0.0f, 65535.0f));
    _keys[i] = static_cast<uint16_t>(key);
    _order[i] = i;
    starts[0][key & 255]++;
    starts[1][key >> 8]++;
  }
  for (int pass = 0; pass < 2; pass++) {
    int next = 0;
    for (int& start : starts[pass]) {
      const int count = start;
      start = next;
      next += count;
    }
    _order.swap(_orderBefore);
    for (const int i : _orderBefore) {
      _order[starts[pass][_keys[i] >> (8 * pass) & 255]++] = i;
    }
  }
  for (int f = 0; f < kFields; f++) {
    float* v = field(static_cast<Field>(f));
    for (int i = 0; i < _count; i++) {
      _depth[i] = v[_order[i]];
    }
    std::memcpy(v, _depth.data(), static_cast<size_t>(_count) * sizeof(float));
  }
}

// One frame. Moves and writes everyone, a chunk at a time while it is in the cache.
int ParticleSystem::run(Frame frame, float dt) {
  prepare(dt);
  if (_effect.sorted && frame.camera) {
    sort(*frame.camera);
  }
  frame.system = this;
  frame.dt = dt;
  // Gliding, this is what brakes edge-on; `glide` does the rest.
  const float edge = gliding() ? 1 - _effect.glide : 1;
  frame.keep = std::exp(-_effect.drag * edge * dt);
  const auto job = [](void* context, int chunk) {
    const Frame& f = *static_cast<const Frame*>(context);
    ParticleSystem& s = *f.system;
    const int from = chunk * kChunk, to = std::min(from + kChunk, s._count);
    s.move(f, chunk, from, to);
    s.write(f, from, to);
  };
  const int chunks = (_count + kChunk - 1) / kChunk;
  if (_threads == 1 || (_threads == 0 && _count < kWorthThreads)) {
    for (int i = 0; i < chunks; i++) {
      job(&frame, i);
    }
  } else {
    ThreadPool& pool = ThreadPool::shared();
    pool.run(chunks, _threads == 0 ? pool.threads() : _threads, job, &frame);
  }
  for (Throw& thrown : _throws) {
    if (thrown.along) {
      leaveTrail(thrown, dt);
    }
  }
  return _count;
}

int ParticleSystem::update(float dt, Instance* out, Vec4* poses, const Camera* camera) {
  Frame frame;
  frame.instances = out;
  frame.poses = poses;
  frame.camera = camera;
  return run(frame, dt);
}

int ParticleSystem::update(float dt, float* positions, float* corners, const Camera* camera) {
  Frame frame;
  frame.positions = positions;
  frame.corners = corners;
  frame.camera = camera;
  return run(frame, dt);
}

}  // namespace particle
