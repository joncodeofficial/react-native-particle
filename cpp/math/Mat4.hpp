#pragma once

#include <cmath>

#include "Quat.hpp"

namespace particle {

// By columns, for column vectors, as GPUs have it: `a * b` does b first.
struct Mat4 {
  F4 column[4] = {set(1, 0, 0, 0), set(0, 1, 0, 0), set(0, 0, 1, 0), set(0, 0, 0, 1)};

  // From and to 16 floats.
  static Mat4 from(const float* m) {
    Mat4 r;
    for (int i = 0; i < 4; i++) r.column[i] = load(m + 4 * i);
    return r;
  }
  void to(float* m) const {
    for (int i = 0; i < 4; i++) store(m + 4 * i, column[i]);
  }

  // Scaled, then turned, then moved.
  static Mat4 compose(Vec3 position, Quat rotation, Vec3 scale) {
    Mat4 r;
    r.column[0] = rotate(Vec3(scale.x(), 0, 0), rotation).v;
    r.column[1] = rotate(Vec3(0, scale.y(), 0), rotation).v;
    r.column[2] = rotate(Vec3(0, 0, scale.z()), rotation).v;
    r.column[3] = Vec4(position, 1).v;
    return r;
  }

  // What a camera at `eye` sees: x right, y up, looking along -z.
  static Mat4 lookAt(Vec3 eye, Vec3 target, Vec3 up) {
    const Vec3 back = normalize(eye - target), right = normalize(cross(up, back)), top = cross(back, right);
    Mat4 r;
    r.column[0] = right.v;
    r.column[1] = top.v;
    r.column[2] = back.v;
    r.column[3] = set(0.0f);
    transpose(r.column[0], r.column[1], r.column[2], r.column[3]);
    r.column[3] = set(-dot(right, eye), -dot(top, eye), -dot(back, eye), 1);
    return r;
  }

  // `fov` from top to bottom, in radians; depth from 0 to 1, as in WebGPU, Metal and Vulkan.
  static Mat4 perspective(float fov, float aspect, float near, float far) {
    const float f = 1 / std::tan(fov * 0.5f), k = far / (near - far);
    Mat4 r;
    r.column[0] = set(f / aspect, 0, 0, 0);
    r.column[1] = set(0, f, 0, 0);
    r.column[2] = set(0, 0, k, -1);
    r.column[3] = set(0, 0, near * k, 0);
    return r;
  }
};

inline Vec4 operator*(const Mat4& m, Vec4 a) {
  return Vec4(mulAdd(m.column[0], splat<0>(a.v),
                     mulAdd(m.column[1], splat<1>(a.v), mulAdd(m.column[2], splat<2>(a.v), m.column[3] * splat<3>(a.v)))));
}

inline Mat4 operator*(const Mat4& a, const Mat4& b) {
  Mat4 r;
  for (int i = 0; i < 4; i++) r.column[i] = (a * Vec4(b.column[i])).v;
  return r;
}

inline Mat4 transpose(Mat4 m) {
  transpose(m.column[0], m.column[1], m.column[2], m.column[3]);
  return m;
}

}  // namespace particle
