// What is left for the renderers: instances for a GPU, or triangles for a 2D canvas.
#include <algorithm>

#include "Frame.hpp"

namespace particle {

namespace {

// Where the light of the pieces that tumble comes from: above, to a side and before them. In 2D, Y goes down.
const Vec3 kLight = normalize(Vec3(0.3f, 0.6f, 0.8f)), kFlatLight = normalize(Vec3(-0.3f, -0.6f, 0.8f));

}  // namespace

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

void ParticleSystem::writePoses(Vec4* out, int from, int to) {
  const bool tumbled = _pose == Pose::Tumbled;
  const float *px = field(tumbled ? AxisX : VX), *py = field(tumbled ? AxisY : VY), *pz = field(tumbled ? AxisZ : VZ);
  const float* rotation = field(Rotation);
  const F4 half = set(0.5f), stretch = set(_effect.stretch * 0.5f);
  for (int i = from; i < to; i += 4) {
    F4 k = stretch, w = set(0.0f);
    if (tumbled) {
      sinCos(load(rotation + i) * half, k, w);
    }
    F4 x = load(px + i) * k, y = load(py + i) * k, z = load(pz + i) * k;
    transpose(x, y, z, w);
    const F4 all[4] = {x, y, z, w};
    for (int n = 0, live = std::min(4, to - i); n < live; n++) {
      out[i + n] = Vec4(all[n]);
    }
  }
}

template <ParticleSystem::Pose pose, bool Projected>
void ParticleSystem::writeTriangles(const Frame& frame, int from, int to) {
  const float *px = field(X), *py = field(Y), *pz = field(Z), *size = field(Size), *age = field(Age);
  const float *rotation = field(Rotation), *own = field(Random);
  const float *vx = field(VX), *vy = field(VY), *vz = field(VZ);
  const float *axisX = field(AxisX), *axisY = field(AxisY), *axisZ = field(AxisZ);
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
  const Vec3 light = (_effect.flat ? kFlatLight : kLight) * static_cast<float>(kLightLevels - 1);
  const F4 lx = splat<0>(light.v), ly = splat<1>(light.v), lz = splat<2>(light.v);
  const F4 variants = set(static_cast<float>(_effect.variants)), levels = set(static_cast<float>(kTableSize));
  // u, v of the corners of the two triangles: 0 1 2, 0 2 3.
  static const float kCorner[3][4] = {{0, 0, 1, 0}, {1, 1, 0, 0}, {1, 1, 0, 1}};
  const F4 corner[3] = {load(kCorner[0]), load(kCorner[1]), load(kCorner[2])};
  for (int i = from; i < to; i += 4) {
    const U4 at = toInt(min(load(age + i), one) * rows);
    const F4 chosen = load(own + i) * tints;
    F4 row = toFloat(at), tint = toFloat(toInt(chosen));
    if (_effect.variants > 1) {
      // What is left of its random number, once its tint is taken.
      tint = mulAdd(toFloat(toInt((chosen - tint) * variants)), set(static_cast<float>(kMaxTints)), tint);
    }
    F4 x = load(px + i), y = load(py + i), h = load(size + i) * scales(at) * half;
    // From the centre to the middle of two sides: `a`, where u goes, and `b`, where v goes.
    Arrow a{h, zero, zero}, b{zero, h, zero};
    // From the centre to the tip, besides the size.
    Arrow tip{zero, zero, zero};
    if (pose == Pose::Stretched) {
      tip = {load(vx + i) * stretch, load(vy + i) * stretch, load(vz + i) * stretch};
    } else if (pose == Pose::Turned) {
      F4 s, c;
      sinCos(load(rotation + i), s, c);
      a = {h * c, h * s, zero};
      b = {zero - a.y, a.x, zero};
    } else if (pose == Pose::Tumbled) {
      // The first two columns of the turn's matrix.
      F4 s, c;
      sinCos(load(rotation + i), s, c);
      const F4 nx = load(axisX + i), ny = load(axisY + i), nz = load(axisZ + i), t = one - c;
      a = {mulAdd(t * nx, nx, c) * h, mulAdd(t * nx, ny, s * nz) * h, (t * nx * nz - s * ny) * h};
      b = {(t * nx * ny - s * nz) * h, mulAdd(t * ny, ny, c) * h, mulAdd(t * ny, nz, s * nx) * h};
      const Arrow face = faceOf({nx, ny, nz}, s, c);
      const F4 lit = mulAdd(face.x, lx, mulAdd(face.y, ly, face.z * lz));
      row = mulAdd(toFloat(toInt(max(lit, zero - lit))), levels, row);  // the same on both sides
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
      if (pose == Pose::Stretched || pose == Pose::Tumbled) {
        // An arrow on the canvas: how the projection changes along it.
        const auto project = [&](const Arrow& v) -> Arrow {
          const F4 dx = mulAdd(m[0], v.x, mulAdd(m[4], v.y, m[8] * v.z));
          const F4 dy = mulAdd(m[1], v.x, mulAdd(m[5], v.y, m[9] * v.z));
          const F4 dw = mulAdd(m[3], v.x, mulAdd(m[7], v.y, m[11] * v.z));
          return {select(behind, zero, (dx - sx * dw) * inverse * toX), select(behind, zero, (dy - sy * dw) * inverse * toY),
                  zero};
        };
        if (pose == Pose::Stretched) {
          tip = project(tip);
        } else {
          a = project(a);
          b = project(b);
        }
      }
      x = select(behind, zero, mulAdd(sx, toX, toX));
      y = select(behind, zero, sy * toY - toY);
      if (pose != Pose::Tumbled) {
        // These face the camera: only their size changes.
        const F4 near = select(behind, zero, focal * inverse);
        h = h * near;
        a = {a.x * near, a.y * near, zero};
        b = {b.x * near, b.y * near, zero};
      }
    }
    if (pose == Pose::Stretched) {
      const F4 far = sqrt(mulAdd(tip.x, tip.x, tip.y * tip.y)), tiny = set(1.0e-6f);
      const U4 still = less(far, tiny);
      const F4 k = h / max(far, tiny), p = select(still, h, tip.x * k), q = select(still, zero, tip.y * k);
      a = {p + tip.x, q + tip.y, zero};
      b = {zero - q, p, zero};
    }
    const F4 sumX = a.x + b.x, sumY = a.y + b.y, lessX = a.x - b.x, lessY = a.y - b.y;
    F4 x0 = x - sumX, y0 = y - sumY, x1 = x + lessX, y1 = y + lessY;
    F4 x2 = x + sumX, y2 = y + sumY, x3 = x - lessX, y3 = y - lessY;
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

// The loop for this pose, with a camera or without.
void ParticleSystem::writeTriangles(const Frame& frame, int from, int to) {
  const auto write = [&]<Pose pose>() {
    frame.camera ? writeTriangles<pose, true>(frame, from, to) : writeTriangles<pose, false>(frame, from, to);
  };
  switch (_pose) {
    case Pose::Straight:
      return write.template operator()<Pose::Straight>();
    case Pose::Turned:
      return write.template operator()<Pose::Turned>();
    case Pose::Stretched:
      return write.template operator()<Pose::Stretched>();
    case Pose::Tumbled:
      return write.template operator()<Pose::Tumbled>();
  }
}

void ParticleSystem::write(const Frame& frame, int from, int to) {
  if (frame.instances) {
    writeInstances(frame.instances, from, to);
  } else {
    writeTriangles(frame, from, to);
  }
  if (frame.poses) {
    writePoses(frame.poses, from, to);
  }
}

}  // namespace particle
