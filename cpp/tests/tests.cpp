// The engine's tests, with nothing to install: cmake -S cpp -B build && cmake --build build && ctest --test-dir build
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <vector>

#include "../math/Math.hpp"
#include "ParticleSystem.hpp"
#include "ThreadPool.hpp"

using namespace particle;

static int failures = 0;
#define CHECK(ok)                                             \
  do {                                                        \
    if (!(ok)) {                                              \
      std::printf("%s:%d: %s\n", __FILE__, __LINE__, #ok);    \
      failures++;                                             \
    }                                                         \
  } while (0)

static bool near(float a, float b, float by) { return std::fabs(a - b) <= by; }

static void sineAndCosine() {
  for (float a = -50; a < 50; a += 0.37f) {
    F4 s, c;
    sinCos(set(a), s, c);
    float sine[4], cosine[4];
    store(sine, s);
    store(cosine, c);
    CHECK(near(sine[2], std::sin(a), 2e-6f));
    CHECK(near(cosine[1], std::cos(a), 2e-6f));
  }
}

static bool same(Vec3 a, Vec3 b, float by = 1e-5f) { return length(a - b) < by; }

static void vectors() {
  const Vec3 x(1, 0, 0), y(0, 1, 0), z(0, 0, 1), a(1, 2, 3), b(-4, 5, 0.5f);
  CHECK(same(cross(x, y), z) && same(cross(y, z), x) && same(cross(z, x), y));
  CHECK(near(dot(a, b), 7.5f, 1e-6f));
  CHECK(near(dot(cross(a, b), a), 0, 1e-5f) && near(dot(cross(a, b), b), 0, 1e-5f));
  CHECK(near(length(normalize(b)), 1, 1e-6f));
  CHECK(same(mix(a, b, 0.5f), Vec3(-1.5f, 3.5f, 1.75f)));
  const Vec4 c = Vec4(a, 4) * 2 - Vec4(1, 1, 1, 1);
  CHECK(c.x() == 1 && c.y() == 3 && c.z() == 5 && c.w() == 7 && dot(c, c) == 84);
  const Vec2 turned = rotate(Vec2{2, 0}, 1.5707963f);
  CHECK(near(turned.x, 0, 1e-6f) && near(turned.y, 2, 1e-6f) && cross(Vec2{1, 0}, Vec2{0, 1}) == 1);
}

static void turns() {
  const float quarter = 1.5707963f;
  const Vec3 x(1, 0, 0), y(0, 1, 0), z(0, 0, 1), a(1, 2, 3);
  const Quat aboutZ = Quat::about(z, quarter), aboutX = Quat::about(x, quarter);
  CHECK(same(rotate(x, aboutZ), y) && same(rotate(y, aboutX), z));
  // One after another, and back.
  CHECK(same(rotate(a, aboutX * aboutZ), rotate(rotate(a, aboutZ), aboutX)));
  CHECK(same(rotate(rotate(a, aboutZ), conjugate(aboutZ)), a));
  // A quarter turn a second, for a second.
  Quat q;
  for (int i = 0; i < 120; i++) q = integrate(q, z * quarter, 1 / 120.0f);
  CHECK(same(rotate(x, q), y, 1e-4f));
  CHECK(same(rotate(x, mix(Quat(), aboutZ, 0.5f)), normalize(x + y)));
}

static void matrices() {
  const Vec3 a(1, 2, 3), move(5, 6, 7), scale(2, 3, 4);
  const Quat q = Quat::about(normalize(Vec3(1, 1, 0)), 0.8f);
  const Mat4 m = Mat4::compose(move, q, scale);
  const Vec4 there = m * Vec4(a, 1);
  CHECK(same(Vec3(there.x(), there.y(), there.z()), rotate(a * scale, q) + move) && near(there.w(), 1, 1e-6f));
  const Mat4 n = Mat4::compose(a, Quat::about(Vec3(0, 0, 1), 2), scale);
  const Vec4 both = (m * n) * Vec4(move, 1), each = m * (n * Vec4(move, 1));
  CHECK(length(Vec3(both.x() - each.x(), both.y() - each.y(), both.z() - each.z())) < 1e-3f);
  float flat[16], turned[16];
  m.to(flat);
  transpose(m).to(turned);
  for (int i = 0; i < 16; i++) CHECK(flat[i] == turned[i % 4 * 4 + i / 4]);
  // What the camera looks at is in the middle; the near and the far planes are at 0 and 1.
  const Mat4 view = Mat4::lookAt(a, move, Vec3(0, 1, 0)), lens = Mat4::perspective(1, 1.5f, 0.5f, 50);
  const Vec4 centre = view * Vec4(move, 1);
  CHECK(near(centre.x(), 0, 1e-5f) && near(centre.y(), 0, 1e-5f) && near(centre.z(), -length(move - a), 1e-5f));
  const Vec4 first = lens * Vec4(0, 0, -0.5f, 1), last = lens * Vec4(0, 0, -50, 1);
  CHECK(near(first.z(), 0, 1e-6f) && near(last.z() / last.w(), 1, 1e-5f));
}

// Falling with drag, against the same sum done one by one.
static void fallsAsItShould() {
  Effect e;
  e.flat = false;
  e.life = {10, 10};
  e.velocityX = {3, 3};
  e.velocityZ = {5, 5};
  e.gravity = {0, 0, -10};
  e.drag = 0.7f;
  ParticleSystem s(7);
  s.setEffect(e);
  s.burst(7, {1, 2, 3});
  std::vector<Instance> out(7);
  float x = 1, z = 3, vx = 3, vz = 5;
  const float dt = 1 / 60.0f, keep = std::exp(-0.7f * dt);
  for (int i = 0; i < 90; i++) {
    CHECK(s.update(dt, out.data()) == 7);
    vx *= keep;
    vz = (vz - 10 * dt) * keep;
    x += vx * dt;
    z += vz * dt;
  }
  for (const Instance& p : out) {
    CHECK(near(p.x, x, 1e-3f) && near(p.y, 2, 1e-6f) && near(p.z, z, 1e-3f));
    CHECK(near(p.life, 0.15f, 1e-4f));
  }
}

static void looks() {
  Effect e;
  e.life = {10, 10};
  e.size = {4, 4};
  e.tints = {{0, 1, 0, 0, 1}, {0, 0, 1, 0, 1}, {0, 0, 0, 1, 1}};
  ParticleSystem s(900);
  s.setEffect(e);
  for (int tint = 0; tint < 3; tint++) s.burst(300, {}, {}, {0.5f * static_cast<float>(tint + 1), tint});
  std::vector<Instance> out(900);
  CHECK(s.update(0, out.data()) == 900);
  for (int i = 0; i < 900; i++) {
    CHECK(near(out[i].size, 2.0f * static_cast<float>(i / 300 + 1), 1e-5f));
    CHECK(out[i].color == s.colorTable()[static_cast<size_t>(i / 300) * ParticleSystem::kTableSize]);
  }
}

static void diesInOrder() {
  Effect e;
  e.life = {0.1f, 1};
  ParticleSystem s(1001);
  s.setEffect(e);
  std::vector<Instance> out(1002);
  for (int i = 0; i < 1001; i++) s.burst(1, {static_cast<float>(i), 0, 0});
  s.burst(5, {});  // full: no more fit
  out[1001].x = 1234;
  int before = s.update(0, out.data());
  CHECK(before == 1001 && out[1001].x == 1234);
  for (int i = 0; i < 70; i++) {
    const int now = s.update(1 / 60.0f, out.data());
    CHECK(now <= before);
    for (int k = 1; k < now; k++) CHECK(out[k].x > out[k - 1].x);
    before = now;
  }
  CHECK(before == 0);
}

static void tables() {
  Effect e;
  e.life = {1, 1};
  e.size = {10, 10};
  e.sizeOverLife = {{0, 0}, {0.5f, 1}, {1, 0}};
  e.colorOverLife = {{0, 1, 0, 0, 1}, {1, 0, 0, 1, 0}};
  e.tints = {{0, 1, 1, 1, 1}, {0, 0.5f, 1, 1, 1}};
  ParticleSystem s(400);
  s.setEffect(e);
  s.burst(400, {});
  std::vector<Instance> out(400);
  s.update(0, out.data());
  int whole = 0, halved = 0;
  for (const Instance& p : out) {
    whole += p.color == 0xFF0000FFu;
    halved += p.color == 0xFF000080u;
  }
  CHECK(whole + halved == 400 && whole > 120 && halved > 120);
  s.update(0.5f, out.data());
  CHECK(near(out[0].size, 10, 0.1f));
  CHECK((out[0].color >> 24) > 125 && (out[0].color >> 24) < 130);
}

static void emitterLeavesATrail() {
  Effect e;
  e.life = {5, 5};
  ParticleSystem s(100);
  s.setEffect(e);
  s.setRate(600);
  s.placeEmitter({0, 0, 0});
  s.moveEmitter({10, 0, 0});
  std::vector<Instance> out(100);
  CHECK(s.update(1 / 60.0f + 1e-5f, out.data()) == 10);
  for (int i = 0; i < 10; i++) CHECK(near(out[i].x, static_cast<float>(i + 1), 1e-4f));
  // The rate holds, whatever the frames are.
  s.clear();
  for (int i = 0; i < 8; i++) s.update(1 / 100.0f, out.data());
  CHECK(std::abs(s.count() - 48) <= 1);
}

static void shapes() {
  std::vector<Instance> out(2000);
  Effect e;
  e.flat = false;
  e.life = {9, 9};
  e.radius = 2;
  e.box = {2, 4, 6};
  const auto born = [&](Shape shape, Plane plane) {
    e.shape = shape;
    e.plane = plane;
    ParticleSystem s(2000);
    s.setEffect(e);
    s.burst(2000, {});
    s.update(0, out.data());
  };
  const auto radius = [](const Instance& p) { return std::sqrt(p.x * p.x + p.y * p.y + p.z * p.z); };
  born(Shape::Shell, Plane::XY);
  for (const auto& p : out) CHECK(near(radius(p), 2, 1e-4f));
  born(Shape::Ring, Plane::XZ);
  for (const auto& p : out) CHECK(near(radius(p), 2, 1e-4f) && p.y == 0);
  born(Shape::Disc, Plane::XY);
  int inner = 0;
  for (const auto& p : out) {
    CHECK(radius(p) <= 2.0001f && p.z == 0);
    inner += radius(p) < 1.41421f;
  }
  CHECK(inner > 900 && inner < 1100);  // half the area, half of them
  born(Shape::Box, Plane::XY);
  for (const auto& p : out) CHECK(std::fabs(p.x) <= 1 && std::fabs(p.y) <= 2 && std::fabs(p.z) <= 3);
}

// In 2D nothing leaves XY, whatever the effect says.
static void staysFlat() {
  Effect e;
  e.life = {9, 9};
  e.shape = Shape::Disc;
  e.plane = Plane::XZ;
  e.radius = 5;
  e.speed = {1, 2};
  e.velocityZ = {3, 3};
  e.gravity = {0, 1, 4};
  e.turbulence = {2, 2, 2};
  ParticleSystem s(50);
  s.setEffect(e);
  s.burst(50, {});
  std::vector<Instance> out(50);
  for (int i = 0; i < 30; i++) s.update(1 / 60.0f, out.data());
  for (const Instance& p : out) CHECK(p.z == 0 && p.y != 0);
}

static void triangles() {
  Effect e;
  e.life = {1, 1};
  e.size = {4, 4};
  e.rotation = {1.5707963f, 1.5707963f};
  ParticleSystem s(3);
  s.setEffect(e);
  s.burst(3, {10, 20, 0});
  std::vector<float> p(3 * kTriangleFloats + 4, -7), c(p);
  CHECK(s.update(0.5f, p.data(), c.data(), nullptr) == 3);
  CHECK(p[3 * kTriangleFloats] == -7 && c[3 * kTriangleFloats] == -7);
  // A quarter turn: the first corner, (-2, -2), goes to (2, -2).
  CHECK(near(p[0], 12, 1e-4f) && near(p[1], 18, 1e-4f));
  CHECK(near(p[4], 8, 1e-4f) && near(p[5], 22, 1e-4f));
  CHECK(p[6] == p[0] && p[7] == p[1]);
  CHECK(c[0] == 0 && c[1] == 2 * 127 && c[4] == 1 && c[5] == 2 * 127 + 1);
}

static void stretches() {
  Effect e;
  e.life = {1, 1};
  e.size = {2, 2};
  e.velocityX = {30, 30};
  e.velocityY = {40, 40};
  e.stretch = 0.2f;  // at 50 a second, 10 longer
  ParticleSystem s(5);
  s.setEffect(e);
  s.burst(5, {});
  std::vector<float> p(5 * kTriangleFloats), c(p);
  s.update(0, p.data(), c.data(), nullptr);
  // Its way is (0.6, 0.8): 6 ahead and behind, 1 to each side.
  CHECK(near(p[0], -3.6f + 0.8f, 1e-4f) && near(p[1], -4.8f - 0.6f, 1e-4f));
  CHECK(near(p[4], 3.6f - 0.8f, 1e-4f) && near(p[5], 4.8f + 0.6f, 1e-4f));
  std::vector<Instance> out(5);
  std::vector<Vec4> tips(5);
  s.update(0, out.data(), tips.data());
  for (const Vec4& tip : tips) CHECK(same(Vec3(tip.x(), tip.y(), tip.z()), Vec3(3, 4, 0)) && tip.w() == 0);
  // Still: a square, as it was.
  e.velocityX = e.velocityY = {0, 0};
  ParticleSystem still(1);
  still.setEffect(e);
  still.burst(1, {});
  still.update(0, p.data(), c.data(), nullptr);
  CHECK(near(p[0], -1, 1e-5f) && near(p[1], -1, 1e-5f) && near(p[4], 1, 1e-5f) && near(p[5], 1, 1e-5f));
}

// Through the camera, the tip falls where the projection puts it.
static void stretchesInDepth() {
  const Camera cam{Mat4::perspective(1, 0.5f, 0.1f, 100) * Mat4::lookAt(Vec3(4, 3, 9), Vec3(), Vec3(0, 1, 0)), 300, 600};
  const auto seen = [&](Vec3 at) {
    const Vec4 clip = cam.viewProjection * Vec4(at, 1);
    return Vec2{(clip.x() / clip.w() + 1) * 150, (1 - clip.y() / clip.w()) * 300};
  };
  Effect e;
  e.flat = false;
  e.life = {1, 1};
  e.size = {0, 0};
  e.velocityX = {1, 1};
  e.velocityY = {-2, -2};
  e.velocityZ = {1.5f, 1.5f};
  e.stretch = 0.02f;
  ParticleSystem s(1);
  s.setEffect(e);
  s.burst(1, {1, 1, 0});
  std::vector<float> p(kTriangleFloats), c(p);
  s.update(0, p.data(), c.data(), &cam);
  const Vec2 tip = seen(Vec3(1, 1, 0) + Vec3(1, -2, 1.5f) * 0.01f), centre = seen(Vec3(1, 1, 0));
  CHECK(length(Vec2{p[4], p[5]} - tip) < 0.02f && length(tip - centre) > 0.8f);
}

static void forces() {
  Effect e;
  e.life = {100, 100};
  Force pull;
  pull.position = Vec3(10, 0, 0);
  pull.pull = 6;
  e.forces = {pull};
  std::vector<Instance> out(8);
  ParticleSystem s(8);
  s.setEffect(e);
  s.burst(5, {});
  s.update(0.5f, out.data());
  CHECK(out[4].x > 0 && near(out[4].y, 0, 1e-5f));
  // Moved to the other side, it pulls back.
  s.moveForce(0, Vec3(-1000, 0, 0));
  for (int i = 0; i < 4; i++) s.update(0.5f, out.data());
  CHECK(out[4].x < 0);

  // Out of its radius, nothing; within `absorb`, gone the next frame.
  e.forces[0].radius = 5;
  s.clear();
  s.setEffect(e);
  s.burst(1, {});
  s.burst(1, {9.9f, 0, 0});
  s.update(0.1f, out.data());
  CHECK(out[0].x == 0);
  e.forces[0].absorb = 1;
  s.setEffect(e);
  s.update(0.01f, out.data());
  CHECK(s.update(0.01f, out.data()) == 1 && out[0].x == 0);

  // Round z: from the right of the centre, along y.
  Force swirl;
  swirl.swirl = 4;
  e.forces = {swirl};
  s.clear();
  s.setEffect(e);
  s.burst(1, {1, 0, 0});
  s.update(0.1f, out.data());
  CHECK(near(out[0].x, 1, 1e-4f) && std::abs(out[0].y) > 0.01f && out[0].z == 0);
}

static void flows() {
  Effect e;
  e.flat = false;
  e.life = {100, 100};
  e.flow = {10, 4, 0.2f};
  ParticleSystem s(3);
  s.setEffect(e);
  s.burst(1, {1, 2, 3});
  s.burst(1, {1.01f, 2, 3});
  s.burst(1, {2.7f, 3.1f, 1});
  std::vector<Instance> out(3);
  s.update(0.1f, out.data());
  const auto moved = [&](int i, Vec3 from) { return Vec3(out[i].x, out[i].y, out[i].z) - from; };
  const Vec3 a = moved(0, {1, 2, 3}), b = moved(1, {1.01f, 2, 3}), c = moved(2, {2.7f, 3.1f, 1});
  // Neighbours go together, the others their own way.
  CHECK(length(a) > 0.01f && length(a - b) < 0.1f * length(a) && length(a - c) > 0.3f * length(a));
}

static void throwing() {
  Effect e;
  e.life = {0.5f, 0.5f};
  e.velocityX = {2, 2};
  ParticleSystem s(4);
  s.setEffect(e);
  s.throws() = {{7}, {3}};
  s.burst(2, {1, 0, 0});
  std::vector<Instance> out(4);
  s.update(0.4f, out.data());
  CHECK(s.throws()[0].births.empty());
  int deaths = 0;
  for (int i = 0; i < 4; i++) {
    s.update(0.2f, out.data());
    CHECK(s.throws()[1].births.size() == s.throws()[0].births.size());
    for (const Birth& b : s.throws()[0].births) {
      CHECK(b.count == 7 && b.at.x() > 1.7f && near(b.velocity.x(), 2, 1e-5f));
      deaths++;
    }
  }
  CHECK(deaths == 2);
  // Along the way: 100 a second.
  e.life = {10, 10};
  s.setEffect(e);
  s.throws() = {{100, true}};
  s.burst(1, {});
  size_t left = 0;
  for (int i = 0; i < 60; i++) {
    s.update(1 / 60.0f, out.data());
    left += s.throws()[0].births.size();
    for (const Birth& b : s.throws()[0].births) CHECK(b.at.x() <= out[0].x + 1e-5f && b.at.x() >= out[0].x - 2 / 60.0f - 1e-4f);
  }
  CHECK(left > 70 && left < 130);
}

static void tumbling() {
  Effect e;
  e.flat = false;
  e.life = {100, 100};
  e.size = {2, 2};
  e.tumble = true;
  e.axis = Vec3(0, 0, 3);
  e.rotation = {0.5f, 0.5f};
  ParticleSystem s(6);
  s.setEffect(e);
  s.burst(6, {});
  std::vector<Instance> out(6);
  std::vector<Vec4> turns(6);
  s.update(0, out.data(), turns.data());
  CHECK(near(turns[5].z(), std::sin(0.25f), 1e-4f) && near(turns[5].w(), std::cos(0.25f), 1e-4f));
  // Round z it is the flat turn.
  std::vector<float> p(6 * kTriangleFloats), q(p), c(p);
  s.update(0, p.data(), c.data(), nullptr);
  e.tumble = false;
  ParticleSystem flat(6);
  flat.setEffect(e);
  flat.burst(6, {});
  flat.update(0, q.data(), c.data(), nullptr);
  for (size_t i = 0; i < p.size(); i++) CHECK(near(p[i], q[i], 1e-4f));
  // Each its own axis: turns of length 1, not all the same.
  e.tumble = true;
  e.axis = {};
  s.clear();
  s.setEffect(e);
  s.burst(6, {});
  s.update(0, out.data(), turns.data());
  for (const Vec4& t : turns) CHECK(near(dot(t, t), 1, 1e-3f));
  CHECK(std::abs(turns[0].x() - turns[1].x()) > 1e-4f);
}

// A plate that looks along y: the air brakes it whole along y, and not at all along x.
static void gliding() {
  Effect e;
  e.life = {100, 100};
  e.velocityX = {3, 3};
  e.velocityY = {3, 3};
  e.drag = 2;
  e.tumble = true;
  e.axis = Vec3(1, 0, 0);
  e.rotation = {1.5707963f, 1.5707963f};
  e.glide = 1;
  ParticleSystem s(5);
  s.setEffect(e);
  s.burst(5, {});
  std::vector<Instance> out(5);
  s.update(0.5f, out.data());
  CHECK(near(out[4].x, 1.5f, 1e-3f) && near(out[4].y, 1.5f * std::exp(-1.0f), 1e-3f) && out[4].z == 0);
}

static void grounds() {
  Effect e;
  e.flat = false;
  e.life = {100, 100};
  e.size = {0, 0};
  e.velocityX = {4, 4};
  e.velocityY = {-10, -10};
  Ground g;
  g.bounce = 0.5f;
  g.friction = 0.1f;
  e.grounds = {g};
  ParticleSystem s(5);
  s.setEffect(e);
  s.burst(5, {0, 0.5f, 0});
  std::vector<Instance> out(5);
  s.update(0.1f, out.data());  // it would be at -0.5
  CHECK(near(out[4].y, 0, 1e-3f));
  s.update(0.1f, out.data());
  // Up at half the speed; along it, slower by 0.1 of the blow: 15.
  CHECK(near(out[4].y, 0.5f, 1e-3f) && near(out[4].x, 0.25f + 0.25f, 1e-3f));

  // On a slope of 45 degrees: it stops if it is rough, and goes down if it is not. The same at 30 and 120 a second.
  e.velocityX = e.velocityY = {0, 0};
  e.gravity = Vec3(0, -10, 0);
  e.grounds[0].bounce = 0;
  e.grounds[0].normal = Vec3(1, 1, 0);
  const auto slide = [&](float friction, int frames) {
    e.grounds[0].friction = friction;
    ParticleSystem one(1);
    one.setEffect(e);
    one.burst(1, {});
    for (int i = 0; i < frames; i++) one.update(1.0f / frames, out.data());
    return Vec3(out[0].x, out[0].y, 0);
  };
  CHECK(length(slide(1.5f, 60)) < 0.02f);
  const Vec3 slow = slide(0.5f, 30), fast = slide(0.5f, 120);
  CHECK(near(fast.x(), 1.25f, 0.05f) && near(fast.x(), -fast.y(), 1e-2f) && near(slow.x(), fast.x(), 0.06f));

  // Past its edge, they fall. Born under it, they stay under.
  e.grounds[0].normal = Vec3(0, 1, 0);
  e.grounds[0].width = 2;
  ParticleSystem edge(3);
  edge.setEffect(e);
  edge.burst(1, {0.9f, 1, 0});
  edge.burst(1, {1.1f, 1, 0});
  edge.burst(1, {0, -1, 0});
  for (int i = 0; i < 60; i++) edge.update(1 / 60.0f, out.data());
  CHECK(near(out[0].y, 0, 1e-3f) && out[1].y < -3 && out[2].y < -5);

  // Raindrops: they die there, and throw.
  e.grounds[0].kills = true;
  ParticleSystem rain(1);
  rain.setEffect(e);
  rain.throws() = {{4}};
  rain.burst(1, {0, 0.2f, 0});
  size_t deaths = 0;
  for (int i = 0; i < 60; i++) {
    rain.update(1 / 60.0f, out.data());
    for (const Birth& b : rain.throws()[0].births) CHECK(near(b.at.y(), 0, 1e-3f) && ++deaths);
  }
  CHECK(deaths == 1 && rain.count() == 0);
}

static void events() {
  Effect e;
  e.flat = false;
  e.life = {2, 2};
  e.size = {0, 0};
  e.gravity = Vec3(0, -10, 0);
  Ground g;
  g.bounce = 0.5f;
  e.grounds = {g};
  // With all in one chunk, and in several with threads.
  for (int count : {3, 5000}) {
    ParticleSystem s(count + 1);
    s.setEffect(e);
    s.setThreads(count > 1000 ? 4 : 1);
    s.burst(count, {1, 0.2f, 0});
    s.burst(1, {2, 0.8f, 0});  // from higher up: the fastest
    std::vector<Instance> out(count + 1);
    const auto run = [&](int frames) {
      for (int i = 0; i < frames; i++) s.update(1 / 100.0f, out.data());
      return s.takeEvents();
    };
    const Events start = run(10);
    CHECK(start.births.count == count + 1 && start.touches.count == 0);
    const Event first = run(35).touches;
    CHECK(first.count > count && near(first.at.x(), 2, 1e-4f) && near(first.speed, 4, 0.15f));
    CHECK(run(0).touches.count == 0);
    run(105);
    // At rest by now: they lie on it, and that is no news.
    const Events rest = run(30);
    CHECK(rest.births.count == 0 && rest.touches.count == 0 && rest.deaths.count == 0);
    const Events last = run(40);
    CHECK(last.deaths.count == count + 1 && last.touches.count == 0 && s.count() == 0);
  }
}

// Towards a line along y: the height does not change.
static void lines() {
  Effect e;
  e.flat = false;
  e.life = {100, 100};
  Force f;
  f.pull = 5;
  f.axis = Vec3(0, 2, 0);
  f.line = true;
  e.forces = {f};
  ParticleSystem s(1);
  s.setEffect(e);
  s.burst(1, {3, 7, 0});
  std::vector<Instance> out(1);
  s.update(0.1f, out.data());
  CHECK(near(out[0].x, 3 - 0.05f, 1e-4f) && out[0].y == 7);

  // With no axis, it only pulls.
  e.forces[0].axis = Vec3();
  e.forces[0].swirl = 5;
  ParticleSystem none(1);
  none.setEffect(e);
  none.burst(1, {3, 0, 0});
  none.update(0.1f, out.data());
  CHECK(near(out[0].x, 3 - 0.05f, 1e-4f) && out[0].y == 0);
}

// As many for the same way, slow or fast.
static void alongTheWay() {
  Effect e;
  e.life = {100, 100};
  for (int frames : {1, 7, 50}) {
    ParticleSystem s(1000);
    s.setEffect(e);
    s.setRateAlong(2);
    std::vector<Instance> out(1000);
    s.update(0.01f, out.data());
    CHECK(s.count() == 0);
    for (int i = 1; i <= frames; i++) {
      s.moveEmitter({100.0f * i / frames, 0, 0});
      s.update(0.01f, out.data());
    }
    CHECK(std::abs(s.count() - 200) <= 1);
  }
}

// What `corners` has besides: the chosen picture and the light.
static void packing() {
  Effect e;
  e.life = {100, 100};
  e.variants = 5;
  e.tints = {{0, 1, 1, 1, 1}, {0, 1, 0, 0, 1}, {0, 0, 1, 0, 1}};
  e.tumble = true;
  const int n = 2000;
  ParticleSystem s(n);
  s.setEffect(e);
  s.burst(n, {});
  std::vector<float> p(n * kTriangleFloats), c(p);
  s.update(0, p.data(), c.data(), nullptr);
  int seen[5][3] = {};
  for (int i = 0; i < n; i++) {
    const int cell = static_cast<int>(c[i * kTriangleFloats] / 2), row = static_cast<int>(c[i * kTriangleFloats + 1] / 2);
    CHECK(cell / 16 < 5 && cell % 16 < 3 && row % 256 == 0);
    // Not turned yet: it faces the viewer, with the light at 0.8 / sqrt(1.09) of the most.
    CHECK(row / 256 == 23);
    seen[cell / 16][cell % 16]++;
  }
  for (const auto& tints : seen) for (int count : tints) CHECK(count > 80 && count < 190);
}

static void sorting() {
  const Camera cam{Mat4::perspective(1, 1, 0.1f, 100) * Mat4::lookAt(Vec3(0, 0, 20), Vec3(), Vec3(0, 1, 0)), 100, 100};
  Effect e;
  e.flat = false;
  e.life = {100, 100};
  e.sorted = true;
  const int n = 1003;
  ParticleSystem s(n);
  s.setEffect(e);
  for (int i = 0; i < n; i++) s.burst(1, {static_cast<float>(i), 0, static_cast<float>(i * 7919 % n) * 0.01f});
  std::vector<Instance> out(n);
  s.update(0, out.data(), nullptr, &cam);
  std::vector<bool> seen(n);
  for (int i = 0; i < n; i++) {
    if (i > 0) CHECK(out[i].z >= out[i - 1].z - 1e-3f);
    const int id = static_cast<int>(out[i].x + 0.5f);
    CHECK(!seen[id] && near(out[i].z, static_cast<float>(id * 7919 % n) * 0.01f, 1e-4f));
    seen[id] = true;
  }
}

static void camera() {
  // Looking along -z from the origin, 90 degrees tall, on a square canvas.
  const Camera cam{Mat4::perspective(1.5707963f, 1, 0.1f, 100), 200, 200};
  Effect e;
  e.flat = false;
  e.life = {1, 1};
  e.size = {2, 2};
  ParticleSystem s(2);
  s.setEffect(e);
  s.burst(1, {5, 5, -10});
  s.burst(1, {0, 0, 10});  // behind
  std::vector<float> p(2 * kTriangleFloats), c(p);
  s.update(0, p.data(), c.data(), &cam);
  CHECK(near(p[0], 140, 1e-3f) && near(p[1], 40, 1e-3f));  // its centre at (150, 50), 20 across
  CHECK(near(p[4], 160, 1e-3f) && near(p[5], 60, 1e-3f));
  for (int i = 0; i < kTriangleFloats; i++) CHECK(p[kTriangleFloats + i] == 0);
}

// On one thread or on many, the same to the bit.
static void threadsChangeNothing() {
  Effect e;
  e.flat = false;
  e.life = {0.2f, 2};
  e.speed = {1, 9};
  e.turbulence = {40, 40, 40};
  std::vector<Instance> a(30000), b(30000);
  ParticleSystem one(30000, 5), many(30000, 5);
  one.setThreads(1);
  many.setThreads(4);
  for (auto* s : {&one, &many}) {
    s->setEffect(e);
    s->setRate(20000);
  }
  for (int i = 0; i < 120; i++) {
    CHECK(one.update(1 / 60.0f, a.data()) == many.update(1 / 60.0f, b.data()));
  }
  CHECK(one.count() > 10000);
  CHECK(std::equal(a.begin(), a.begin() + one.count(), b.begin(),
                   [](const Instance& x, const Instance& y) { return std::memcmp(&x, &y, sizeof x) == 0; }));
}

static void poolDoesEachOnce() {
  ThreadPool pool(3);
  std::vector<std::atomic<int>> seen(500);
  for (int round = 0; round < 2000; round++) {
    pool.run(500, 4, [](void* v, int i) { (*static_cast<std::vector<std::atomic<int>>*>(v))[i]++; }, &seen);
  }
  for (auto& n : seen) CHECK(n == 2000);
}

int main() {
  sineAndCosine();
  vectors();
  turns();
  matrices();
  fallsAsItShould();
  diesInOrder();
  tables();
  emitterLeavesATrail();
  shapes();
  staysFlat();
  looks();
  triangles();
  stretches();
  stretchesInDepth();
  forces();
  flows();
  throwing();
  tumbling();
  gliding();
  grounds();
  events();
  lines();
  alongTheWay();
  packing();
  sorting();
  camera();
  threadsChangeNothing();
  poolDoesEachOnce();
  std::printf(failures ? "%d checks failed\n" : "all passed\n", failures);
  return failures != 0;
}
