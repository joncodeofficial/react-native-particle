#pragma once

#include <atomic>
#include <condition_variable>
#include <mutex>
#include <thread>
#include <vector>

namespace particle {

// A few threads that sleep until there is a loop to share. One loop at a time, whoever asks.
class ThreadPool {
 public:
  using Job = void (*)(void* context, int index);

  static ThreadPool& shared();

  explicit ThreadPool(int workers);
  ~ThreadPool();
  ThreadPool(const ThreadPool&) = delete;
  ThreadPool& operator=(const ThreadPool&) = delete;

  // Calls job(context, i) for each i under `count`, on `threads` threads at most (this one is one), and waits.
  // Each thread takes the next index when it is free, so a slow core does less.
  void run(int count, int threads, Job job, void* context);

  int threads() const { return static_cast<int>(_threads.size()) + 1; }

 private:
  void work();
  void take();

  std::vector<std::thread> _threads;
  std::mutex _caller, _mutex;
  std::condition_variable _wake, _done;
  int _seats = 0, _busy = 0;  // workers that may still join the loop, and those in it
  bool _end = false;
  Job _job = nullptr;
  void* _context = nullptr;
  int _count = 0;
  std::atomic<int> _next{0};
};

}  // namespace particle
