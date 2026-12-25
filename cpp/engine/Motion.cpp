// How particles move: forces, currents and turbulence change their speed, and their speed, their place.
#include "Frame.hpp"

namespace particle {

namespace {

constexpr float kTau = 6.28318530718f;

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

void ParticleSystem::applyForce(const Force& force, float dt, int from, int to) {
  const float *px = field(X), *py = field(Y), *pz = field(Z);
  float *vx = field(VX), *vy = field(VY), *vz = field(VZ), *age = field(Age);
  const F4 cx = splat<0>(force.position.v), cy = splat<1>(force.position.v), cz = splat<2>(force.position.v);
  const F4 nx = splat<0>(force.axis.v), ny = splat<1>(force.axis.v), nz = splat<2>(force.axis.v);
  const F4 pull = set(force.pull * dt), swirl = set(force.swirl * dt), absorb = set(force.absorb);
  const F4 fade = set(force.radius > 0 ? 1 / force.radius : 0);
  const F4 zero = set(0.0f), one = set(1.0f), tiny = set(1.0e-6f), line = set(force.line ? -1.0f : 0.0f);
  for (int i = from; i < to; i += 4) {
    F4 x = cx - load(px + i), y = cy - load(py + i), z = cz - load(pz + i);
    // From a line, what goes along it does not count.
    const F4 along = mulAdd(x, nx, mulAdd(y, ny, z * nz)) * line;
    x = mulAdd(nx, along, x);
    y = mulAdd(ny, along, y);
    z = mulAdd(nz, along, z);
    const F4 far = sqrt(mulAdd(x, x, mulAdd(y, y, z * z)));
    const F4 near = max(one - far * fade, zero);
    const F4 towards = near * pull / max(far, tiny);
    // Round the axis: across both it and the way to the centre.
    const F4 rx = y * nz - z * ny, ry = z * nx - x * nz, rz = x * ny - y * nx;
    const F4 round = near * swirl / max(sqrt(mulAdd(rx, rx, mulAdd(ry, ry, rz * rz))), tiny);
    store(vx + i, mulAdd(x, towards, mulAdd(rx, round, load(vx + i))));
    store(vy + i, mulAdd(y, towards, mulAdd(ry, round, load(vy + i))));
    store(vz + i, mulAdd(z, towards, mulAdd(rz, round, load(vz + i))));
    store(age + i, select(less(far, absorb), one, load(age + i)));
  }
}

// Two sums of waves, the small one bent by the large. Each axis moves by the waves of the other two, so particles go
// round and do not pile up.
void ParticleSystem::applyFlow(float dt, int from, int to) {
  const float *px = field(X), *py = field(Y), *pz = field(Z);
  float *vx = field(VX), *vy = field(VY), *vz = field(VZ);
  const Flow& flow = _effect.flow;
  const F4 scale = set(kTau / flow.size), strength = set(flow.strength * dt * 0.5f), half = set(0.5f), two = set(2.0f);
  const F4 now = set(_flowTurn * kTau), later = set(_flowTurn * kTau * 2);
  const F4 apartY = set(2.0f), apartZ = set(4.0f), slant = set(0.7f);
  for (int i = from; i < to; i += 4) {
    const F4 x = load(px + i) * scale, y = load(py + i) * scale;
    const F4 z = _effect.flat ? (x + y) * slant : load(pz + i) * scale;
    F4 sx, sy, sz, cx, cy, cz;
    sinCos(x + now, sx, cx);
    sinCos(y - now + apartY, sy, cy);
    sinCos(z + now + apartZ, sz, cz);
    const F4 ax = sz + cy, ay = sx + cz, az = sy + cx;
    sinCos(mulAdd(x, two, ay - later), sx, cx);
    sinCos(mulAdd(y, two, az + later), sy, cy);
    sinCos(mulAdd(z, two, ax - later), sz, cz);
    store(vx + i, mulAdd(mulAdd(sz + cy, half, ax), strength, load(vx + i)));
    store(vy + i, mulAdd(mulAdd(sx + cz, half, ay), strength, load(vy + i)));
    if (!_effect.flat) {
      store(vz + i, mulAdd(mulAdd(sy + cx, half, az), strength, load(vz + i)));
    }
  }
}

template <bool Turbulent> void ParticleSystem::integrate(const Frame& frame, int chunk, int from, int to) {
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
  if (_pose == Pose::Turned || _pose == Pose::Tumbled) {
    float *rotation = field(Rotation), *spin = field(Spin);
    for (int i = from; i < to; i += 4) {
      store(rotation + i, mulAdd(load(spin + i), dt, load(rotation + i)));
    }
  }
}

// Paper: the air brakes it more across its face, so it slides to wherever it leans.
void ParticleSystem::glide(float dt, int from, int to) {
  const float *axisX = field(AxisX), *axisY = field(AxisY), *axisZ = field(AxisZ), *rotation = field(Rotation);
  float *vx = field(VX), *vy = field(VY), *vz = field(VZ);
  const F4 lost = set(std::exp(-_effect.drag * _effect.glide * dt) - 1), depth = set(_effect.flat ? 0.0f : 1.0f);
  for (int i = from; i < to; i += 4) {
    F4 s, c;
    sinCos(load(rotation + i), s, c);
    const Arrow face = faceOf({load(axisX + i), load(axisY + i), load(axisZ + i)}, s, c);
    const F4 x = load(vx + i), y = load(vy + i), z = load(vz + i);
    const F4 change = mulAdd(x, face.x, mulAdd(y, face.y, z * face.z)) * lost;
    store(vx + i, mulAdd(face.x, change, x));
    store(vy + i, mulAdd(face.y, change, y));
    store(vz + i, mulAdd(face.z * depth, change, z));
  }
}

// Those that have just gone through it come back.
void ParticleSystem::collide(const Ground& ground, float dt, int from, int to) {
  float *px = field(X), *py = field(Y), *pz = field(Z), *vx = field(VX), *vy = field(VY), *vz = field(VZ);
  float *spin = field(Spin), *age = field(Age);
  const float* size = field(Size);
  const Vec3 across = cross(ground.normal, ground.along);
  const auto reach = [](float whole) { return set(whole > 0 ? whole * 0.5f : 1.0e30f); };
  const F4 width = reach(ground.width), length = reach(ground.length);
  const F4 cx = splat<0>(ground.position.v), cy = splat<1>(ground.position.v), cz = splat<2>(ground.position.v);
  const F4 nx = splat<0>(ground.normal.v), ny = splat<1>(ground.normal.v), nz = splat<2>(ground.normal.v);
  const F4 ax = splat<0>(ground.along.v), ay = splat<1>(ground.along.v), az = splat<2>(ground.along.v);
  const F4 bx = splat<0>(across.v), by = splat<1>(across.v), bz = splat<2>(across.v);
  const F4 back = set(1 + ground.bounce), friction = set(ground.friction), step = set(dt);
  const F4 zero = set(0.0f), one = set(1.0f), half = set(0.5f), tiny = set(1.0e-6f);
  const F4 killed = set(ground.kills ? 1.0f : 0.0f);
  // Resting on it, gravity alone makes them touch it each frame: that is not landing.
  const F4 resting = set(-2 * dt * std::max(-dot(_effect.gravity, ground.normal), 0.0f) - 1.0e-6f);
  Event landed;
  for (int i = from; i < to; i += 4) {
    const F4 x = load(px + i), y = load(py + i), z = load(pz + i);
    const F4 dx = x - cx, dy = y - cy, dz = z - cz;
    const F4 height = mulAdd(dx, nx, mulAdd(dy, ny, dz * nz));
    const F4 u = load(vx + i), v = load(vy + i), w = load(vz + i);
    const F4 up = mulAdd(u, nx, mulAdd(v, ny, w * nz));
    // They touch it with half their size. Before this frame they were over it, or as much as resting on it.
    const F4 rest = mulAdd(load(size + i), half, tiny);
    const F4 l = mulAdd(dx, ax, mulAdd(dy, ay, dz * az)), a = mulAdd(dx, bx, mulAdd(dy, by, dz * bz));
    const U4 touches = less(height, rest) & less(up, zero) & less(zero - rest, height - up * step) &
                       less(max(l, zero - l), length) & less(max(a, zero - a), width);
    // What it takes from the speed along it is in proportion to the blow, and at most all.
    const F4 blow = zero - up * back;
    const F4 tx = u - nx * up, ty = v - ny * up, tz = w - nz * up;
    const F4 speed = sqrt(mulAdd(tx, tx, mulAdd(ty, ty, tz * tz)));
    const F4 kept = max(one - friction * blow / max(speed, tiny), zero);
    const F4 away = up + blow;
    store(vx + i, select(touches, mulAdd(tx, kept, nx * away), u));
    store(vy + i, select(touches, mulAdd(ty, kept, ny * away), v));
    store(vz + i, select(touches, mulAdd(tz, kept, nz * away), w));
    store(spin + i, load(spin + i) * select(touches, kept, one));
    // On it, and without what it slid too far in this frame, or the stopped ones would creep down a slope.
    const F4 lift = select(touches, rest - height, zero), excess = select(touches, (kept - one) * step, zero);
    store(px + i, mulAdd(tx, excess, mulAdd(nx, lift, x)));
    store(py + i, mulAdd(ty, excess, mulAdd(ny, lift, y)));
    store(pz + i, mulAdd(tz, excess, mulAdd(nz, lift, z)));
    store(age + i, max(load(age + i), select(touches, killed, zero)));

    float speeds[4];
    store(speeds, select(touches & less(up, resting), zero - up, zero));
    for (int k = 0; k < std::min(4, to - i); k++) {
      if (speeds[k] > 0) {
        landed.add({1, place(i + k), speeds[k]});
      }
    }
  }
  if (landed.count > 0) {
    std::lock_guard lock(_touching);
    _events.touches.add(landed);
  }
}

void ParticleSystem::move(const Frame& frame, int chunk, int from, int to) {
  for (const Force& force : _effect.forces) {
    applyForce(force, frame.dt, from, to);
  }
  if (_effect.flow.strength != 0) {
    applyFlow(frame.dt, from, to);
  }
  if (gliding()) {
    glide(frame.dt, from, to);
  }
  if (dot(_effect.turbulence, _effect.turbulence) > 0) {
    integrate<true>(frame, chunk, from, to);
  } else {
    integrate<false>(frame, chunk, from, to);
  }
  for (const Ground& ground : _effect.grounds) {
    collide(ground, frame.dt, from, to);
  }
}

}  // namespace particle
