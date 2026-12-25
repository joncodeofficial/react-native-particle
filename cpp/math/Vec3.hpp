#pragma once

#include <cmath>

#include "Simd.hpp"

namespace particle {

// One register: 16 bytes, the fourth float always 0.
struct Vec3 {
  F4 v;

  Vec3() : v(set(0.0f)) {}
  Vec3(float x, float y, float z) : v(set(x, y, z, 0)) {}
  explicit Vec3(F4 xyz0) : v(xyz0) {}

  float x() const { return lane<0>(v); }
  float y() const { return lane<1>(v); }
  float z() const { return lane<2>(v); }
};

inline Vec3 operator+(Vec3 a, Vec3 b) { return Vec3(a.v + b.v); }
inline Vec3 operator-(Vec3 a, Vec3 b) { return Vec3(a.v - b.v); }
inline Vec3 operator*(Vec3 a, Vec3 b) { return Vec3(a.v * b.v); }
inline Vec3 operator*(Vec3 a, float s) { return Vec3(a.v * set(s)); }
inline float dot(Vec3 a, Vec3 b) { return sum(a.v * b.v); }
inline Vec3 cross(Vec3 a, Vec3 b) { return Vec3(yzxw(a.v * yzxw(b.v) - yzxw(a.v) * b.v)); }
inline float length(Vec3 a) { return std::sqrt(dot(a, a)); }
inline Vec3 normalize(Vec3 a) { return a * (1 / length(a)); }
inline Vec3 mix(Vec3 a, Vec3 b, float t) { return a + (b - a) * t; }

}  // namespace particle
