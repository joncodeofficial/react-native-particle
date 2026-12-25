// What a frame costs, a particle: cycles of this core where the kernel counts them (adb shell), else nanoseconds.
//   bench [core]
#include <algorithm>
#include <chrono>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <vector>

#include "ParticleSystem.hpp"
#include "ThreadPool.hpp"

#if defined(__linux__)
#include <linux/perf_event.h>
#include <sched.h>
#include <sys/syscall.h>
#include <unistd.h>
#endif

using namespace particle;

static int meter = -1;

static uint64_t nanoseconds() {
  return static_cast<uint64_t>(
      std::chrono::duration_cast<std::chrono::nanoseconds>(std::chrono::steady_clock::now().time_since_epoch()).count());
}

static uint64_t cost() {
#if defined(__linux__)
  uint64_t cycles;
  if (meter >= 0 && read(meter, &cycles, sizeof cycles) == sizeof cycles) return cycles;
#endif
  return nanoseconds();
}

static void openMeter(int core) {
#if defined(__linux__)
  cpu_set_t set;
  CPU_ZERO(&set);
  CPU_SET(core, &set);
  sched_setaffinity(0, sizeof set, &set);
  perf_event_attr a{};
  a.type = PERF_TYPE_HARDWARE;
  a.size = sizeof a;
  a.config = PERF_COUNT_HW_CPU_CYCLES;
  a.exclude_kernel = 1;
  a.exclude_hv = 1;
  meter = static_cast<int>(syscall(__NR_perf_event_open, &a, 0, -1, -1, 0));
#endif
  std::printf("core %d, %s\n", core, meter >= 0 ? "cycles" : "nanoseconds");
}

template <class Clock, class F> static double median(Clock clock, F f) {
  std::vector<uint64_t> all;
  for (int i = 0; i < 151; i++) {
    const uint64_t before = clock();
    f();
    all.push_back(clock() - before);
  }
  std::nth_element(all.begin(), all.begin() + 75, all.end());
  return static_cast<double>(all[75]);
}

static Effect fountain() {
  Effect e;
  e.flat = false;
  e.life = {1000, 1000};
  e.speed = {1, 5};
  e.gravity = {0, 0, -10};
  e.drag = 0.5f;
  e.sizeOverLife = {{0, 1}, {1, 0}};
  e.colorOverLife = {{0, 1, 1, 1, 1}, {0.5f, 1, 0.5f, 0, 1}, {1, 1, 0, 0, 0}};
  return e;
}

struct Kind {
  const char* name;
  void (*change)(Effect&);
};

static const Kind kKinds[] = {
    {"plain", [](Effect&) {}},
    {"turbulence", [](Effect& e) { e.turbulence = {5, 5, 5}; }},
    {"flow", [](Effect& e) { e.flow = {5, 3, 0.1f}; }},
    {"one force", [](Effect& e) { e.forces = {Force{{0, 0, -20}, 5, 5}}; }},
    {"one ground", [](Effect& e) { e.grounds = {Ground{{0, -30, 0}}}; }},
    {"turning", [](Effect& e) { e.spin = {-5, 5}; }},
    {"stretched", [](Effect& e) { e.stretch = 0.1f; }},
    {"tumbling", [](Effect& e) { e.spin = {-5, 5}, e.tumble = true; }},
    {"gliding", [](Effect& e) { e.spin = {-5, 5}, e.tumble = true, e.glide = 0.8f; }},
    {"sorted", [](Effect& e) { e.sorted = true; }},
};

int main(int count, char** args) {
  // The pool first, or its threads would be born tied to this core.
  const int threads = ThreadPool::shared().threads();
  openMeter(count > 1 ? std::atoi(args[1]) : 0);
  const Camera camera{Mat4::perspective(1.5707963f, 0.5f, 0.1f, 100), 1000, 2000};
  const float dt = 1 / 60.0f;

  std::printf("%8s %-22s %9s %9s %9s\n", "", "a particle, one thread", "instances", "triangles", "3D triang");
  for (int n : {100, 1000, 10000, 50000}) {
    std::vector<Instance> out(n);
    std::vector<Vec4> poses(n);
    std::vector<float> p(static_cast<size_t>(n) * kTriangleFloats), c(p);
    for (const Kind& kind : kKinds) {
      Effect e = fountain();
      kind.change(e);
      ParticleSystem s(n);
      s.setThreads(1);
      s.setEffect(e);
      s.burst(n, {0, 0, -20});
      const double a = median(cost, [&] { s.update(dt, out.data(), s.posed() ? poses.data() : nullptr, &camera); });
      const double b = median(cost, [&] { s.update(dt, p.data(), c.data(), nullptr); });
      const double d = median(cost, [&] { s.update(dt, p.data(), c.data(), &camera); });
      std::printf("%8d %-22s %9.1f %9.1f %9.1f\n", n, kind.name, a / n, b / n, d / n);
    }
  }

  std::printf("\n%8s  microseconds a frame, instances, a frame every 16 ms (the threads asleep between)\n", "");
  for (int n : {1000, 2000, 4000, 8000, 16000, 50000, 100000}) {
    std::vector<Instance> out(n);
    std::printf("%8d", n);
    for (int k = 1; k <= threads; k++) {
      ParticleSystem s(n);
      s.setThreads(k);
      Effect e = fountain();
      e.turbulence = {5, 5, 5};
      s.setEffect(e);
      s.burst(n, {});
      std::vector<double> all;
      for (int i = 0; i < 60; i++) {
        std::this_thread::sleep_for(std::chrono::milliseconds(16));
        const uint64_t before = nanoseconds();
        s.update(dt, out.data());
        all.push_back(static_cast<double>(nanoseconds() - before) / 1000);
      }
      std::sort(all.begin(), all.end());
      std::printf("   %d: %6.0f (worst %6.0f)", k, all[30], all[57]);
    }
    std::printf("\n");
  }
}
