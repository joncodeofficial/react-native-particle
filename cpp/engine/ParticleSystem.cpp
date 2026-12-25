#include "ParticleSystem.hpp"

#include <algorithm>
#include <cstring>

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

// xorshift32, four at a time; the numbers go from -1 to 1.
struct Noise {
  U4 state;
  Noise(uint32_t frame, uint32_t chunk) {
    uint32_t s[4];
    for (uint32_t i = 0; i < 4; i++) {
      uint32_t h = (frame * 0x9E3779B1u) ^ (chunk * 0x85EBCA77u) ^ (i * 0xC2B2AE3Du) ^ 0x27D4EB2Fu;
      h = (h ^ (h >> 15)) * 0x2C1B3C6Du;
      h ^= h >> 13;
      s[i] = h ? h : 1;
    }
    state = load(s);
  }
  F4 next() {
    state = state ^ shiftLeft<13>(state);
    state = state ^ shiftRight<17>(state);
    state = state ^ shiftLeft<5>(state);
    // The top 23 bits as a float in [2, 4), then moved.
    return asFloat(shiftRight<9>(state) | set(0x40000000u)) - set(3.0f);
  }
};

}  // namespace

// What a frame's chunks share.
struct ParticleSystem::Frame {
  ParticleSystem* system = nullptr;
  float dt = 0, keep = 1;  // `keep`: the share of the speed left after dt
  Instance* instances = nullptr;
  Vec3* stretches = nullptr;
  float *positions = nullptr, *corners = nullptr;
  const Camera* camera = nullptr;
};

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
  }
  const bool turned = effect.rotation.min != 0 || effect.rotation.max != 0 || effect.spin.min != 0 || effect.spin.max != 0;
  _pose = effect.stretch != 0 ? Pose::Stretched : turned ? Pose::Turned : Pose::Straight;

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

// Any way with the same chance: round the circle in 2D, round the sphere in 3D.
Vec3 ParticleSystem::direction() {
  const float turn = random() * kTau;
  if (_effect.flat) {
    return {std::cos(turn), std::sin(turn), 0};
  }
  const float z = random() * 2 - 1, r = std::sqrt(std::max(0.0f, 1 - z * z));
  return {r * std::cos(turn), r * std::sin(turn), z};
}

void ParticleSystem::spawn(Vec3 at) {
  const Effect& e = _effect;
  Vec3 way = direction();  // out from the emitter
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
  const Vec3 velocity = Vec3(random(e.velocityX), random(e.velocityY), random(e.velocityZ)) + way * random(e.speed);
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
}

void ParticleSystem::burst(int count, Vec3 at) {
  for (int n = std::min(count, _capacity - _count); n > 0; n--) {
    spawn(at);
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
  bury(dt);
  if (_rate > 0) {
    _owed += _rate * dt;
    const int due = static_cast<int>(_owed), born = std::min(due, _capacity - _count);
    _owed -= static_cast<float>(due);
    for (int i = 0; i < born; i++) {
      const float t = static_cast<float>(i + 1) / static_cast<float>(born);
      spawn(mix(_emitterBefore, _emitter, t));
    }
  }
  _emitterBefore = _emitter;
}

template <bool Turbulent> void ParticleSystem::move(const Frame& frame, int chunk, int from, int to) {
  float *px = field(X), *py = field(Y), *pz = field(Z), *vx = field(VX), *vy = field(VY), *vz = field(VZ);
  const Effect& e = _effect;
  const F4 dt = set(frame.dt), keep = set(frame.keep);
  const Vec3 gravity = e.gravity * frame.dt, push = e.turbulence * frame.dt;
  const F4 gx = splat<0>(gravity.v), gy = splat<1>(gravity.v), gz = splat<2>(gravity.v);
  const F4 tx = splat<0>(push.v), ty = splat<1>(push.v), tz = splat<2>(push.v);
  Noise noise(_frame, static_cast<uint32_t>(chunk));
  for (int i = from; i < to; i += 4) {
    F4 x = load(vx + i) + gx, y = load(vy + i) + gy, z = load(vz + i) + gz;
    if (Turbulent) {
      x = mulAdd(noise.next(), tx, x);
      y = mulAdd(noise.next(), ty, y);
      z = mulAdd(noise.next(), tz, z);
    }
    x = x * keep;
    y = y * keep;
    z = z * keep;
    store(vx + i, x);
    store(vy + i, y);
    store(vz + i, z);
    store(px + i, mulAdd(x, dt, load(px + i)));
    store(py + i, mulAdd(y, dt, load(py + i)));
    store(pz + i, mulAdd(z, dt, load(pz + i)));
  }
  if (_pose == Pose::Turned) {
    float *rotation = field(Rotation), *spin = field(Spin);
    for (int i = from; i < to; i += 4) {
      store(rotation + i, mulAdd(load(spin + i), dt, load(rotation + i)));
    }
  }
}

// The sizes of four, by the row their life is at.
F4 ParticleSystem::scales(U4 rows) const {
  alignas(16) uint32_t row[4];
  store(row, rows);
  return set(_sizes[row[0]], _sizes[row[1]], _sizes[row[2]], _sizes[row[3]]);
}

void ParticleSystem::writeInstances(Instance* out, int from, int to) {
  const float *px = field(X), *py = field(Y), *pz = field(Z), *size = field(Size), *age = field(Age);
  const float *rotation = field(Rotation), *own = field(Random);
  const F4 rows = set(static_cast<float>(kTableSize - 1)), tints = set(static_cast<float>(_tints)), one = set(1.0f);
  for (int i = from; i < to; i += 4) {
    const F4 life = min(load(age + i), one), random = load(own + i);
    alignas(16) uint32_t row[4], color[4];
    const U4 at = toInt(life * rows);
    store(row, at | shiftLeft<8>(toInt(random * tints)));
    for (int k = 0; k < 4; k++) {
      color[k] = _colors[row[k]];
    }
    F4 a = load(px + i), b = load(py + i), c = load(pz + i), d = load(size + i) * scales(at);
    F4 r = load(rotation + i), q = asFloat(load(color)), l = life, n = random;
    transpose(a, b, c, d);
    transpose(r, q, l, n);
    // The last four may go past the end: only the ones alive are written.
    const F4 left[4] = {a, b, c, d}, right[4] = {r, q, l, n};
    for (int k = 0, live = std::min(4, to - i); k < live; k++) {
      store(&out[i + k].x, left[k]);
      store(&out[i + k].rotation, right[k]);
    }
  }
}

void ParticleSystem::writeStretches(Vec3* out, int from, int to) {
  const float *vx = field(VX), *vy = field(VY), *vz = field(VZ);
  const F4 half = set(_effect.stretch * 0.5f);
  for (int i = from; i < to; i += 4) {
    F4 x = load(vx + i) * half, y = load(vy + i) * half, z = load(vz + i) * half, w = set(0.0f);
    transpose(x, y, z, w);
    const F4 all[4] = {x, y, z, w};
    for (int k = 0, live = std::min(4, to - i); k < live; k++) {
      out[i + k] = Vec3(all[k]);
    }
  }
}

template <ParticleSystem::Pose pose, bool Projected>
void ParticleSystem::writeTriangles(const Frame& frame, int from, int to) {
  const float *px = field(X), *py = field(Y), *pz = field(Z), *size = field(Size), *age = field(Age);
  const float *rotation = field(Rotation), *own = field(Random), *vx = field(VX), *vy = field(VY), *vz = field(VZ);
  const F4 rows = set(static_cast<float>(kTableSize - 1)), tints = set(static_cast<float>(_tints)), one = set(1.0f);
  const F4 stretch = set(_effect.stretch * 0.5f);
  const F4 zero = set(0.0f), half = set(0.5f), two = set(2.0f);
  F4 m[16], toX = zero, toY = zero, focal = zero;
  if (Projected) {
    const Camera& camera = *frame.camera;
    float v[16];
    camera.viewProjection.to(v);
    for (int k = 0; k < 16; k++) {
      m[k] = set(v[k]);
    }
    toX = set(camera.width * 0.5f);
    toY = set(camera.height * -0.5f);
    // Pixels a unit takes, one unit away: the length of the matrix's row for y.
    focal = set(std::sqrt(v[1] * v[1] + v[5] * v[5] + v[9] * v[9]) * camera.height * 0.5f);
  }
  // u, v of the corners of the two triangles: 0 1 2, 0 2 3.
  static const float kCorner[3][4] = {{0, 0, 1, 0}, {1, 1, 0, 0}, {1, 1, 0, 1}};
  const F4 corner[3] = {load(kCorner[0]), load(kCorner[1]), load(kCorner[2])};
  for (int i = from; i < to; i += 4) {
    const U4 at = toInt(min(load(age + i), one) * rows);
    const F4 row = toFloat(at), tint = toFloat(toInt(load(own + i) * tints));
    F4 x = load(px + i), y = load(py + i), h = load(size + i) * scales(at) * half;
    // From the centre to the tip, besides the size.
    F4 tx = zero, ty = zero;
    if (pose == Pose::Stretched) {
      tx = load(vx + i) * stretch;
      ty = load(vy + i) * stretch;
    }
    if (Projected) {
      const F4 z = load(pz + i);
      const F4 cx = mulAdd(m[0], x, mulAdd(m[4], y, mulAdd(m[8], z, m[12])));
      const F4 cy = mulAdd(m[1], x, mulAdd(m[5], y, mulAdd(m[9], z, m[13])));
      const F4 cw = mulAdd(m[3], x, mulAdd(m[7], y, mulAdd(m[11], z, m[15])));
      // Behind the camera, or on it: nothing to draw.
      const U4 behind = less(cw, set(1.0e-3f));
      const F4 inverse = one / max(cw, set(1.0e-3f));
      const F4 sx = cx * inverse, sy = cy * inverse;
      if (pose == Pose::Stretched) {
        // The same on the canvas: how the projection changes along it.
        const F4 tz = load(vz + i) * stretch;
        const F4 dx = mulAdd(m[0], tx, mulAdd(m[4], ty, m[8] * tz)), dy = mulAdd(m[1], tx, mulAdd(m[5], ty, m[9] * tz));
        const F4 dw = mulAdd(m[3], tx, mulAdd(m[7], ty, m[11] * tz));
        tx = select(behind, zero, (dx - sx * dw) * inverse * toX);
        ty = select(behind, zero, (dy - sy * dw) * inverse * toY);
      }
      x = select(behind, zero, mulAdd(sx, toX, toX));
      y = select(behind, zero, sy * toY - toY);
      h = select(behind, zero, h * focal * inverse);
    }
    // From the centre to the middle of two sides: u goes along (a, b) and v along (-q, p).
    F4 p = h, q = zero;
    if (pose == Pose::Turned) {
      F4 s, c;
      sinCos(load(rotation + i), s, c);
      p = h * c;
      q = h * s;
    } else if (pose == Pose::Stretched) {
      const F4 far = sqrt(mulAdd(tx, tx, ty * ty)), tiny = set(1.0e-6f);
      const U4 still = less(far, tiny);
      const F4 k = h / max(far, tiny);
      p = select(still, h, tx * k);
      q = select(still, zero, ty * k);
    }
    const F4 a = p + tx, b = q + ty;
    F4 x0 = x - a + q, y0 = y - b - p, x1 = x + a + q, y1 = y + b - p;
    F4 x2 = x + a - q, y2 = y + b + p, x3 = x - a - q, y3 = y - b + p;
    transpose(x0, y0, x1, y1);
    transpose(x2, y2, x3, y3);
    const F4 near[4] = {x0, y0, x1, y1}, far[4] = {x2, y2, x3, y3};
    F4 u = tint * two, v = row * two, u2 = u, v2 = v;
    transpose(u, v, u2, v2);
    const F4 cell[4] = {u, v, u2, v2};
    for (int k = 0, live = std::min(4, to - i); k < live; k++) {
      float* place = frame.positions + static_cast<size_t>(i + k) * kTriangleFloats;
      store(place, near[k]);
      store(place + 4, lowLow(far[k], near[k]));
      store(place + 8, far[k]);
      float* look = frame.corners + static_cast<size_t>(i + k) * kTriangleFloats;
      store(look, cell[k] + corner[0]);
      store(look + 4, cell[k] + corner[1]);
      store(look + 8, cell[k] + corner[2]);
    }
  }
}

void ParticleSystem::writeTriangles(const Frame& frame, int from, int to) {
  const bool projected = frame.camera != nullptr;
  switch (_pose) {
    case Pose::Straight:
      return projected ? writeTriangles<Pose::Straight, true>(frame, from, to) : writeTriangles<Pose::Straight, false>(frame, from, to);
    case Pose::Turned:
      return projected ? writeTriangles<Pose::Turned, true>(frame, from, to) : writeTriangles<Pose::Turned, false>(frame, from, to);
    case Pose::Stretched:
      return projected ? writeTriangles<Pose::Stretched, true>(frame, from, to) : writeTriangles<Pose::Stretched, false>(frame, from, to);
  }
}

// One frame. Moves and writes everyone, a chunk at a time while it is in the cache.
int ParticleSystem::run(Frame frame, float dt) {
  prepare(dt);
  frame.system = this;
  frame.dt = dt;
  frame.keep = std::exp(-_effect.drag * dt);
  const auto job = [](void* context, int chunk) {
    const Frame& f = *static_cast<const Frame*>(context);
    ParticleSystem& s = *f.system;
    const int from = chunk * kChunk, to = std::min(from + kChunk, s._count);
    const Vec3& t = s._effect.turbulence;
    if (dot(t, t) > 0) {
      s.move<true>(f, chunk, from, to);
    } else {
      s.move<false>(f, chunk, from, to);
    }
    if (f.instances) {
      s.writeInstances(f.instances, from, to);
    } else {
      s.writeTriangles(f, from, to);
    }
    if (f.stretches) {
      s.writeStretches(f.stretches, from, to);
    }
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
  return _count;
}

int ParticleSystem::update(float dt, Instance* out, Vec3* stretches) {
  Frame frame;
  frame.instances = out;
  frame.stretches = stretches;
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
