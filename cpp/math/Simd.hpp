#pragma once

// Four floats or four integers at a time: NEON on arm64, SSE2 on x86-64 and plain loops anywhere else.
// The rest of the maths stands on it. sinCos follows Jolt Physics' Vec4::SinCos (MIT, Jorrit Rouwe; from cephes).

#include <cmath>
#include <cstdint>
#include <cstring>

#if defined(PARTICLE_NO_SIMD)
#elif defined(__aarch64__)
#define PARTICLE_NEON 1
#include <arm_neon.h>
#elif defined(__SSE2__)
#define PARTICLE_SSE 1
#include <emmintrin.h>
#endif

namespace particle {

#if PARTICLE_NEON

struct F4 { float32x4_t v; };
struct U4 { uint32x4_t v; };

inline F4 set(float a) { return {vdupq_n_f32(a)}; }
inline F4 load(const float* p) { return {vld1q_f32(p)}; }
inline void store(float* p, F4 a) { vst1q_f32(p, a.v); }
inline F4 operator+(F4 a, F4 b) { return {vaddq_f32(a.v, b.v)}; }
inline F4 operator-(F4 a, F4 b) { return {vsubq_f32(a.v, b.v)}; }
inline F4 operator*(F4 a, F4 b) { return {vmulq_f32(a.v, b.v)}; }
inline F4 operator/(F4 a, F4 b) { return {vdivq_f32(a.v, b.v)}; }
inline F4 mulAdd(F4 a, F4 b, F4 c) { return {vfmaq_f32(c.v, a.v, b.v)}; }  // a * b + c
inline F4 min(F4 a, F4 b) { return {vminq_f32(a.v, b.v)}; }
inline F4 max(F4 a, F4 b) { return {vmaxq_f32(a.v, b.v)}; }
inline F4 sqrt(F4 a) { return {vsqrtq_f32(a.v)}; }
inline U4 less(F4 a, F4 b) { return {vcltq_f32(a.v, b.v)}; }
inline F4 select(U4 mask, F4 yes, F4 no) { return {vbslq_f32(mask.v, yes.v, no.v)}; }
inline U4 set(uint32_t a) { return {vdupq_n_u32(a)}; }
inline U4 load(const uint32_t* p) { return {vld1q_u32(p)}; }
inline void store(uint32_t* p, U4 a) { vst1q_u32(p, a.v); }
inline U4 operator&(U4 a, U4 b) { return {vandq_u32(a.v, b.v)}; }
inline U4 operator|(U4 a, U4 b) { return {vorrq_u32(a.v, b.v)}; }
inline U4 operator^(U4 a, U4 b) { return {veorq_u32(a.v, b.v)}; }
template <int N> inline U4 shiftLeft(U4 a) { return {vshlq_n_u32(a.v, N)}; }
template <int N> inline U4 shiftRight(U4 a) { return {vshrq_n_u32(a.v, N)}; }
inline U4 toInt(F4 a) { return {vcvtq_u32_f32(a.v)}; }  // of positive numbers, towards zero
inline F4 toFloat(U4 a) { return {vcvtq_f32_u32(a.v)}; }  // of numbers under 2^31
inline F4 asFloat(U4 a) { return {vreinterpretq_f32_u32(a.v)}; }
inline U4 asInt(F4 a) { return {vreinterpretq_u32_f32(a.v)}; }
inline F4 lowLow(F4 a, F4 b) { return {vcombine_f32(vget_low_f32(a.v), vget_low_f32(b.v))}; }
template <int N> inline F4 splat(F4 a) { return {vdupq_laneq_f32(a.v, N)}; }
template <int N> inline float lane(F4 a) { return vgetq_lane_f32(a.v, N); }
inline F4 yzxw(F4 a) {
  const float32x2_t xy = vget_low_f32(a.v), zw = vget_high_f32(a.v);
  return {vcombine_f32(vext_f32(xy, zw, 1), vzip1_f32(xy, vrev64_f32(zw)))};
}
inline float sum(F4 a) { return vaddvq_f32(a.v); }
inline void transpose(F4& a, F4& b, F4& c, F4& d) {
  const float32x4_t p = vzip1q_f32(a.v, c.v), q = vzip2q_f32(a.v, c.v);
  const float32x4_t r = vzip1q_f32(b.v, d.v), s = vzip2q_f32(b.v, d.v);
  a.v = vzip1q_f32(p, r);
  b.v = vzip2q_f32(p, r);
  c.v = vzip1q_f32(q, s);
  d.v = vzip2q_f32(q, s);
}

#elif PARTICLE_SSE

struct F4 { __m128 v; };
struct U4 { __m128i v; };

inline F4 set(float a) { return {_mm_set1_ps(a)}; }
inline F4 load(const float* p) { return {_mm_loadu_ps(p)}; }
inline void store(float* p, F4 a) { _mm_storeu_ps(p, a.v); }
inline F4 operator+(F4 a, F4 b) { return {_mm_add_ps(a.v, b.v)}; }
inline F4 operator-(F4 a, F4 b) { return {_mm_sub_ps(a.v, b.v)}; }
inline F4 operator*(F4 a, F4 b) { return {_mm_mul_ps(a.v, b.v)}; }
inline F4 operator/(F4 a, F4 b) { return {_mm_div_ps(a.v, b.v)}; }
inline F4 mulAdd(F4 a, F4 b, F4 c) { return a * b + c; }
inline F4 min(F4 a, F4 b) { return {_mm_min_ps(a.v, b.v)}; }
inline F4 max(F4 a, F4 b) { return {_mm_max_ps(a.v, b.v)}; }
inline F4 sqrt(F4 a) { return {_mm_sqrt_ps(a.v)}; }
inline U4 less(F4 a, F4 b) { return {_mm_castps_si128(_mm_cmplt_ps(a.v, b.v))}; }
inline F4 select(U4 mask, F4 yes, F4 no) {
  const __m128 m = _mm_castsi128_ps(mask.v);
  return {_mm_or_ps(_mm_and_ps(m, yes.v), _mm_andnot_ps(m, no.v))};
}
inline U4 set(uint32_t a) { return {_mm_set1_epi32(static_cast<int>(a))}; }
inline U4 load(const uint32_t* p) { return {_mm_loadu_si128(reinterpret_cast<const __m128i*>(p))}; }
inline void store(uint32_t* p, U4 a) { _mm_storeu_si128(reinterpret_cast<__m128i*>(p), a.v); }
inline U4 operator&(U4 a, U4 b) { return {_mm_and_si128(a.v, b.v)}; }
inline U4 operator|(U4 a, U4 b) { return {_mm_or_si128(a.v, b.v)}; }
inline U4 operator^(U4 a, U4 b) { return {_mm_xor_si128(a.v, b.v)}; }
template <int N> inline U4 shiftLeft(U4 a) { return {_mm_slli_epi32(a.v, N)}; }
template <int N> inline U4 shiftRight(U4 a) { return {_mm_srli_epi32(a.v, N)}; }
inline U4 toInt(F4 a) { return {_mm_cvttps_epi32(a.v)}; }
inline F4 toFloat(U4 a) { return {_mm_cvtepi32_ps(a.v)}; }
inline F4 asFloat(U4 a) { return {_mm_castsi128_ps(a.v)}; }
inline U4 asInt(F4 a) { return {_mm_castps_si128(a.v)}; }
inline F4 lowLow(F4 a, F4 b) { return {_mm_movelh_ps(a.v, b.v)}; }
template <int N> inline F4 splat(F4 a) { return {_mm_shuffle_ps(a.v, a.v, _MM_SHUFFLE(N, N, N, N))}; }
template <int N> inline float lane(F4 a) { return _mm_cvtss_f32(splat<N>(a).v); }
inline F4 yzxw(F4 a) { return {_mm_shuffle_ps(a.v, a.v, _MM_SHUFFLE(3, 0, 2, 1))}; }
inline float sum(F4 a) {
  const __m128 pairs = _mm_add_ps(a.v, _mm_movehl_ps(a.v, a.v));
  return _mm_cvtss_f32(_mm_add_ss(pairs, _mm_shuffle_ps(pairs, pairs, 1)));
}
inline void transpose(F4& a, F4& b, F4& c, F4& d) { _MM_TRANSPOSE4_PS(a.v, b.v, c.v, d.v); }

#else

struct F4 { float v[4]; };
struct U4 { uint32_t v[4]; };

template <class R, class F> inline R lanes(F f) {
  R r;
  for (int i = 0; i < 4; i++) r.v[i] = f(i);
  return r;
}
inline F4 set(float a) { return {{a, a, a, a}}; }
inline F4 load(const float* p) { return {{p[0], p[1], p[2], p[3]}}; }
inline void store(float* p, F4 a) { std::memcpy(p, a.v, 16); }
inline F4 operator+(F4 a, F4 b) { return lanes<F4>([&](int i) { return a.v[i] + b.v[i]; }); }
inline F4 operator-(F4 a, F4 b) { return lanes<F4>([&](int i) { return a.v[i] - b.v[i]; }); }
inline F4 operator*(F4 a, F4 b) { return lanes<F4>([&](int i) { return a.v[i] * b.v[i]; }); }
inline F4 operator/(F4 a, F4 b) { return lanes<F4>([&](int i) { return a.v[i] / b.v[i]; }); }
inline F4 mulAdd(F4 a, F4 b, F4 c) { return a * b + c; }
inline F4 min(F4 a, F4 b) { return lanes<F4>([&](int i) { return a.v[i] < b.v[i] ? a.v[i] : b.v[i]; }); }
inline F4 max(F4 a, F4 b) { return lanes<F4>([&](int i) { return a.v[i] > b.v[i] ? a.v[i] : b.v[i]; }); }
inline F4 sqrt(F4 a) { return lanes<F4>([&](int i) { return std::sqrt(a.v[i]); }); }
inline U4 less(F4 a, F4 b) { return lanes<U4>([&](int i) { return a.v[i] < b.v[i] ? ~0u : 0u; }); }
inline F4 select(U4 mask, F4 yes, F4 no) { return lanes<F4>([&](int i) { return mask.v[i] ? yes.v[i] : no.v[i]; }); }
inline U4 set(uint32_t a) { return {{a, a, a, a}}; }
inline U4 load(const uint32_t* p) { return {{p[0], p[1], p[2], p[3]}}; }
inline void store(uint32_t* p, U4 a) { std::memcpy(p, a.v, 16); }
inline U4 operator&(U4 a, U4 b) { return lanes<U4>([&](int i) { return a.v[i] & b.v[i]; }); }
inline U4 operator|(U4 a, U4 b) { return lanes<U4>([&](int i) { return a.v[i] | b.v[i]; }); }
inline U4 operator^(U4 a, U4 b) { return lanes<U4>([&](int i) { return a.v[i] ^ b.v[i]; }); }
template <int N> inline U4 shiftLeft(U4 a) { return lanes<U4>([&](int i) { return a.v[i] << N; }); }
template <int N> inline U4 shiftRight(U4 a) { return lanes<U4>([&](int i) { return a.v[i] >> N; }); }
inline U4 toInt(F4 a) { return lanes<U4>([&](int i) { return static_cast<uint32_t>(a.v[i]); }); }
inline F4 toFloat(U4 a) { return lanes<F4>([&](int i) { return static_cast<float>(a.v[i]); }); }
inline F4 asFloat(U4 a) { F4 r; std::memcpy(r.v, a.v, 16); return r; }
inline U4 asInt(F4 a) { U4 r; std::memcpy(r.v, a.v, 16); return r; }
inline F4 lowLow(F4 a, F4 b) { return {{a.v[0], a.v[1], b.v[0], b.v[1]}}; }
template <int N> inline F4 splat(F4 a) { return set(a.v[N]); }
template <int N> inline float lane(F4 a) { return a.v[N]; }
inline F4 yzxw(F4 a) { return {{a.v[1], a.v[2], a.v[0], a.v[3]}}; }
inline float sum(F4 a) { return (a.v[0] + a.v[2]) + (a.v[1] + a.v[3]); }
inline void transpose(F4& a, F4& b, F4& c, F4& d) {
  const F4 r[4] = {a, b, c, d};
  F4* out[4] = {&a, &b, &c, &d};
  for (int i = 0; i < 4; i++)
    for (int j = 0; j < 4; j++) out[i]->v[j] = r[j].v[i];
}

#endif

inline F4 set(float x, float y, float z, float w) {
  const float v[4] = {x, y, z, w};
  return load(v);
}

// The sine and cosine of four angles, in radians.
inline void sinCos(F4 angle, F4& sine, F4& cosine) {
  U4 sineSign = asInt(angle) & set(0x80000000u);
  F4 x = asFloat(asInt(angle) ^ sineSign);
  // The quarter turn nearest, and the angle from it, in [-pi/4, pi/4].
  const U4 quadrant = toInt(mulAdd(x, set(0.6366197723675814f), set(0.5f)));
  const F4 q = toFloat(quadrant);
  x = ((x - q * set(1.5703125f)) - q * set(0.0004837512969970703125f)) - q * set(7.549789948768648e-8f);
  const F4 x2 = x * x;
  const F4 c = mulAdd(mulAdd(mulAdd(set(2.443315711809948e-5f), x2, set(-1.388731625493765e-3f)), x2, set(4.166664568298827e-2f)) * x2,
                      x2, mulAdd(set(-0.5f), x2, set(1.0f)));
  const F4 s = mulAdd(mulAdd(mulAdd(set(-1.9515295891e-4f), x2, set(8.3321608736e-3f)), x2, set(-1.6666654611e-1f)) * x2, x, x);
  const U4 odd = shiftLeft<31>(quadrant);
  const U4 half = shiftLeft<30>(quadrant) & set(0x80000000u);
  // In odd quarters the two swap.
  const U4 even = less(toFloat(quadrant & set(1u)), set(0.5f));
  sine = asFloat(asInt(select(even, s, c)) ^ (sineSign ^ half));
  cosine = asFloat(asInt(select(even, c, s)) ^ (odd ^ half));
}

}  // namespace particle
