#pragma once

#include <cstdint>
#include <vector>

#include "Effect.hpp"
#include "../math/Mat4.hpp"

namespace particle {

// What a GPU renderer reads, one record a particle.
struct Instance {
  float x, y, z, size;
  float rotation;
  uint32_t color;  // RGBA, 8 bits each, red first in memory, not premultiplied
  float life;  // 0 born, 1 dead
  float random;  // 0..1, its own for as long as it lives
};
static_assert(sizeof(Instance) == 32, "Instance is a flat record");

// What a 2D canvas reads: two triangles a particle, as x, y pairs. The other list goes with it, corner by corner:
// (2 * tint + u, 2 * row + v), with u and v from 0 to 1 across the particle and `row` its life, 0..255: the texel of
// the colour table is (row, tint).
constexpr int kTriangleFloats = 12;

// A 3D camera for the triangles.
struct Camera {
  Mat4 viewProjection;
  float width, height;  // of the canvas
};

// Particles for another system to throw: some left this frame, others died in it.
struct Birth {
  Vec3 at, velocity;
  int count;
};

// The particles of one effect. No drawing, no clock, no threads of its own.
class ParticleSystem {
 public:
  static constexpr int kTableSize = 256;
  static constexpr int kChunk = 1024;  // particles a thread takes at a time
  static constexpr int kMaxTints = 16;
  static constexpr int kLightLevels = 32;

  explicit ParticleSystem(int capacity, uint32_t seed = 1);

  // Those already alive keep their speed and their life, and take the new look.
  void setEffect(const Effect& effect);
  void setThreads(int threads) { _threads = threads; }  // 0: as many as it is worth

  // `count` at once, or as many as fit, with this velocity besides the effect's.
  void burst(int count, Vec3 at, Vec3 velocity = {});
  // `rate` a second from the emitter; between two frames they are born along its way.
  void setRate(float rate) { _rate = rate; }
  float rate() const { return _rate; }
  void moveEmitter(Vec3 to) { _emitter = to; }
  // There without a trail behind.
  void placeEmitter(Vec3 at) { _emitter = _emitterBefore = at; }
  void clear();
  void moveForce(size_t index, Vec3 to) {
    if (index < _effect.forces.size()) _effect.forces[index].position = to;
  }

  // What each one throws: this many when it dies, and this many a second on its way. After each update, in the lists.
  void throwAtDeath(int count) { _atDeath = count; }
  void throwAlong(float rate) { _along = rate; }
  const std::vector<Birth>& deaths() const { return _deaths; }
  const std::vector<Birth>& trails() const { return _trails; }

  // One frame: buries the old, gives birth, moves all and writes them. Returns how many there are.
  // `poses`, if the effect stretches or tumbles: from each particle's centre to its tip, besides its size, and a 0; or
  // its turn, a quaternion. `camera` is only to sort them.
  int update(float dt, Instance* out, Vec4* poses = nullptr, const Camera* camera = nullptr);
  int update(float dt, float* positions, float* corners, const Camera* camera);

  int count() const { return _count; }
  int capacity() const { return _capacity; }
  bool posed() const { return _pose == Pose::Stretched || _pose == Pose::Tumbled; }
  int tints() const { return _tints; }
  // kTableSize colours a tint, along the life.
  const std::vector<uint32_t>& colorTable() const { return _colors; }

 private:
  enum Field { X, Y, Z, VX, VY, VZ, Age, Pace, Size, Rotation, Spin, Random, AxisX, AxisY, AxisZ, kFields };
  enum class Pose { Straight, Turned, Stretched, Tumbled };
  struct Frame;

  float* field(Field f) { return _data.data() + static_cast<size_t>(f) * _stride; }
  float random();  // 0..1
  float random(const Range& r) { return r.min + (r.max - r.min) * random(); }
  Vec3 place(int i) { return {field(X)[i], field(Y)[i], field(Z)[i]}; }
  Vec3 velocity(int i) { return {field(VX)[i], field(VY)[i], field(VZ)[i]}; }
  Vec3 anyWay();
  Vec3 anyFlatWay();
  void spawn(Vec3 at, Vec3 push);
  void bury(float dt);
  void prepare(float dt);
  int run(Frame frame, float dt);
  void sort(const Camera& camera);
  void leaveTrails(float dt);
  // Motion.cpp
  void move(const Frame& frame, int chunk, int from, int to);
  void applyForce(const Force& force, float dt, int from, int to);
  void applyFlow(float dt, int from, int to);
  bool gliding() const { return _pose == Pose::Tumbled && _effect.glide > 0; }
  void glide(float dt, int from, int to);
  template <bool Turbulent> void integrate(const Frame& frame, int chunk, int from, int to);
  // Output.cpp
  void write(const Frame& frame, int from, int to);
  F4 scales(U4 rows) const;
  void writeInstances(Instance* out, int from, int to);
  void writePoses(Vec4* out, int from, int to);
  void writeTriangles(const Frame& frame, int from, int to);
  template <Pose pose, bool Projected> void writeTriangles(const Frame& frame, int from, int to);

  int _capacity, _stride, _count = 0;
  int _threads = 0;
  std::vector<float> _data;
  std::vector<float> _sizes;
  std::vector<uint32_t> _colors;
  int _tints = 1;
  Pose _pose = Pose::Straight;
  Effect _effect;
  Vec3 _emitter, _emitterBefore;
  float _rate = 0, _owed = 0;
  float _flowTurn = 0;  // where the flow is in its changes, from 0 to 1
  int _atDeath = 0;
  float _along = 0;
  std::vector<Birth> _deaths, _trails;
  // To sort.
  std::vector<float> _depth;
  std::vector<uint16_t> _keys;
  std::vector<int> _order, _orderBefore;
  uint32_t _random, _frame = 0;
};

}  // namespace particle
