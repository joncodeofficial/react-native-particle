#include "ThreadPool.hpp"

#include <algorithm>

namespace particle {

ThreadPool& ThreadPool::shared() {
  static ThreadPool pool(std::clamp(static_cast<int>(std::thread::hardware_concurrency()) - 1, 0, 3));
  return pool;
}

ThreadPool::ThreadPool(int workers) {
  for (int i = 0; i < workers; i++) {
    _threads.emplace_back([this] { work(); });
  }
}

ThreadPool::~ThreadPool() {
  {
    std::lock_guard<std::mutex> lock(_mutex);
    _end = true;
  }
  _wake.notify_all();
  for (auto& thread : _threads) {
    thread.join();
  }
}

void ThreadPool::take() {
  for (int i; (i = _next.fetch_add(1, std::memory_order_relaxed)) < _count;) {
    _job(_context, i);
  }
}

void ThreadPool::work() {
  std::unique_lock<std::mutex> lock(_mutex);
  for (;;) {
    _wake.wait(lock, [this] { return _end || _seats > 0; });
    if (_end) {
      return;
    }
    _seats--;
    _busy++;
    lock.unlock();
    take();
    lock.lock();
    if (--_busy == 0) {
      _done.notify_one();
    }
  }
}

void ThreadPool::run(int count, int threads, Job job, void* context) {
  const int helpers = std::min({threads - 1, count - 1, static_cast<int>(_threads.size())});
  if (helpers <= 0) {
    for (int i = 0; i < count; i++) {
      job(context, i);
    }
    return;
  }
  std::lock_guard<std::mutex> caller(_caller);
  {
    std::lock_guard<std::mutex> lock(_mutex);
    _job = job;
    _context = context;
    _count = count;
    _next.store(0, std::memory_order_relaxed);
    _seats = helpers;
  }
  for (int i = 0; i < helpers; i++) {
    _wake.notify_one();
  }
  take();
  std::unique_lock<std::mutex> lock(_mutex);
  _seats = 0;  // who has not woken yet is not needed
  _done.wait(lock, [this] { return _busy == 0; });
}

}  // namespace particle
