#pragma once

#include <cmath>

#include "Vec4.hpp"

namespace particle {

// A turn in 3D: x, y, z, w. The ones made here have length 1, as those that turn things must.
struct Quat {
  F4 v;

  Quat() : v(set(0, 0, 0, 1)) {}
  Quat(float x, float y, float z, float w) : v(set(x, y, z, w)) {}
  explicit Quat(F4 xyzw) : v(xyzw) {}

  // `axis` of length 1; radians, anticlockwise with the axis towards you.
  static Quat about(Vec3 axis, float angle) {
    return Quat(Vec4(axis * std::sin(angle * 0.5f), std::cos(angle * 0.5f)).v);
  }

  Vec3 xyz() const { return Vec3(v * set(1, 1, 1, 0)); }
  float w() const { return lane<3>(v); }
};

inline float dot(Quat a, Quat b) { return sum(a.v * b.v); }
inline Quat normalize(Quat a) { return Quat(a.v * set(1 / std::sqrt(dot(a, a)))); }
inline Quat conjugate(Quat a) { return Quat(a.v * set(-1, -1, -1, 1)); }

// First b, then a.
inline Quat operator*(Quat a, Quat b) {
  const Vec3 p = a.xyz(), q = b.xyz();
  return Quat(Vec4(q * a.w() + p * b.w() + cross(p, q), a.w() * b.w() - dot(p, q)).v);
}

inline Vec3 rotate(Vec3 a, Quat q) {
  const Vec3 t = cross(q.xyz(), a) * 2;
  return a + t * q.w() + cross(q.xyz(), t);
}

// Turned further by `spin`, in radians a second round each axis, during dt.
inline Quat integrate(Quat q, Vec3 spin, float dt) {
  return normalize(Quat(q.v + (Quat(spin.v) * q).v * set(dt * 0.5f)));
}

// From a to b the short way. Straight and then normalized: near enough to a slerp between close turns.
inline Quat mix(Quat a, Quat b, float t) {
  const F4 to = dot(a, b) < 0 ? b.v * set(-1.0f) : b.v;
  return normalize(Quat(a.v + (to - a.v) * set(t)));
}

}  // namespace particle
