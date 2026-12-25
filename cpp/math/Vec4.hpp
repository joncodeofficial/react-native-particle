#pragma once

#include "Vec3.hpp"

namespace particle {

struct Vec4 {
  F4 v;

  Vec4() : v(set(0.0f)) {}
  Vec4(float x, float y, float z, float w) : v(set(x, y, z, w)) {}
  Vec4(Vec3 a, float w) : v(a.v + set(0, 0, 0, w)) {}
  explicit Vec4(F4 xyzw) : v(xyzw) {}

  float x() const { return lane<0>(v); }
  float y() const { return lane<1>(v); }
  float z() const { return lane<2>(v); }
  float w() const { return lane<3>(v); }
};

inline Vec4 operator+(Vec4 a, Vec4 b) { return Vec4(a.v + b.v); }
inline Vec4 operator-(Vec4 a, Vec4 b) { return Vec4(a.v - b.v); }
inline Vec4 operator*(Vec4 a, float s) { return Vec4(a.v * set(s)); }
inline float dot(Vec4 a, Vec4 b) { return sum(a.v * b.v); }

}  // namespace particle
