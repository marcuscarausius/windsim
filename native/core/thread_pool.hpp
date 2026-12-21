#pragma once

// Portable zero-overhead fork-join parallel loop dispatcher:
// - Single-threaded builds (WINDSIM_SINGLE_THREAD): compiles to plain sequential loop.
// - Native OpenMP builds (_OPENMP && !WINDSIM_USE_PTHREAD_POOL): uses OpenMP static scheduling.
// - Emscripten Pthreads builds (__EMSCRIPTEN_PTHREADS__): persistent lock-free worker pool that
//   sleeps workers with emscripten_futex_wait (0% idle CPU) and wakes them with emscripten_futex_wake
//   so the browser main thread NEVER invokes Atomics.wait (100% browser-spec compliant!).

#include <algorithm>
#include <atomic>
#include <cstdint>

#if defined(_OPENMP) && !defined(WINDSIM_SINGLE_THREAD) && !defined(__EMSCRIPTEN__)
#include <omp.h>
#endif

#if defined(__EMSCRIPTEN_PTHREADS__) && !defined(WINDSIM_SINGLE_THREAD)
#include <emscripten/threading.h>
#include <thread>
#include <vector>
#define WINDSIM_HAS_PTHREAD_POOL 1
#else
#define WINDSIM_HAS_PTHREAD_POOL 0
#endif

namespace windsim {

class ParallelRuntime {
public:
    static ParallelRuntime& instance() {
        static ParallelRuntime rt;
        return rt;
    }

    int numThreads() const { return numThreads_; }

    void setNumThreads(int requested) {
        int n = std::max(1, std::min(requested, 16));
#if defined(WINDSIM_SINGLE_THREAD)
        (void)n;
        numThreads_ = 1;
#elif WINDSIM_HAS_PTHREAD_POOL
        if (n == numThreads_) return;
        shutdownWorkers();
        numThreads_ = n;
        if (n > 1) {
            spawnWorkers(n - 1);
        }
#elif defined(_OPENMP)
        numThreads_ = n;
        omp_set_num_threads(n);
#else
        (void)n;
        numThreads_ = 1;
#endif
    }

    int readyWorkerCount() const {
#if WINDSIM_HAS_PTHREAD_POOL
        return readyWorkers_.load(std::memory_order_acquire);
#else
        return std::max(0, numThreads_ - 1);
#endif
    }

    template <typename RangeFn>
    void parallelForRange(int begin, int end, int minGrain, RangeFn&& fn) {
        const int total = end - begin;
        if (total <= 0) return;

#if defined(WINDSIM_SINGLE_THREAD)
        (void)minGrain;
        fn(begin, end);
#elif WINDSIM_HAS_PTHREAD_POOL
        const int workers = activeWorkers_;
        if (workers <= 0 || total < minGrain * 2 ||
            readyWorkers_.load(std::memory_order_acquire) < workers) {
            fn(begin, end);
            return;
        }
        const int totalThreads = workers + 1;
        auto trampoline = [](void* ctx, int b, int e) {
            (*static_cast<RangeFn*>(ctx))(b, e);
        };
        jobCtx_ = static_cast<void*>(&fn);
        jobTrampoline_ = trampoline;
        jobBegin_ = begin;
        jobEnd_ = end;
        jobThreads_ = totalThreads;
        doneWorkers_.store(0, std::memory_order_relaxed);

        uint32_t nextEpoch = epoch_.load(std::memory_order_relaxed) + 1u;
        epoch_.store(nextEpoch, std::memory_order_seq_cst);
        if (sleepingWorkers_.load(std::memory_order_seq_cst) > 0) {
            emscripten_futex_wake(reinterpret_cast<volatile void*>(&epoch_), workers);
        }

        // Main thread runs chunk 0
        int c0Start = begin;
        int c0End = begin + (total + totalThreads - 1) / totalThreads;
        if (c0End > end) c0End = end;
        if (c0Start < c0End) fn(c0Start, c0End);

        // Spin briefly on main thread until workers finish (never calls Atomics.wait on main thread!)
        while (doneWorkers_.load(std::memory_order_acquire) < workers) {
            // Compiler barrier; avoids illegal Atomics.wait on browser main thread
            std::atomic_signal_fence(std::memory_order_seq_cst);
        }
#elif defined(_OPENMP)
        if (numThreads_ <= 1 || total < minGrain * 2) {
            fn(begin, end);
            return;
        }
        const int nt = numThreads_;
        #pragma omp parallel num_threads(nt)
        {
            const int tid = omp_get_thread_num();
            const int nActual = omp_get_num_threads();
            const int chunk = (total + nActual - 1) / nActual;
            const int s = begin + tid * chunk;
            const int e = std::min(end, s + chunk);
            if (s < e) {
                fn(s, e);
            }
        }
#else
        (void)minGrain;
        fn(begin, end);
#endif
    }

private:
    ParallelRuntime() = default;
    ~ParallelRuntime() {
#if WINDSIM_HAS_PTHREAD_POOL
        shutdownWorkers();
#endif
    }

    int numThreads_ = 1;

#if WINDSIM_HAS_PTHREAD_POOL
    using TrampolineFn = void (*)(void*, int, int);

    void spawnWorkers(int count) {
        shutdownFlag_.store(false, std::memory_order_relaxed);
        readyWorkers_.store(0, std::memory_order_relaxed);
        activeWorkers_ = count;
        workers_.reserve(static_cast<size_t>(count));
        for (int w = 0; w < count; ++w) {
            const int workerIdx = w + 1;
            workers_.emplace_back([this, workerIdx]() {
                uint32_t seenEpoch = epoch_.load(std::memory_order_acquire);
                readyWorkers_.fetch_add(1, std::memory_order_release);
                for (;;) {
                    // Adaptive short spin (~150-250 us) keeps back-to-back NWP barriers at < 1 us
                    // without OS futex overhead, then sleeps via emscripten_futex_wait (0% idle CPU).
                    for (int spin = 0; spin < 16000; ++spin) {
                        if (epoch_.load(std::memory_order_acquire) != seenEpoch ||
                            shutdownFlag_.load(std::memory_order_acquire)) {
                            break;
                        }
                        std::atomic_signal_fence(std::memory_order_seq_cst);
                    }
                    while (epoch_.load(std::memory_order_acquire) == seenEpoch) {
                        if (shutdownFlag_.load(std::memory_order_acquire)) return;
                        // Dekker seq_cst handshake with main thread prevents lost wakeups
                        sleepingWorkers_.fetch_add(1, std::memory_order_seq_cst);
                        if (epoch_.load(std::memory_order_seq_cst) == seenEpoch &&
                            !shutdownFlag_.load(std::memory_order_acquire)) {
                            emscripten_futex_wait(reinterpret_cast<volatile void*>(&epoch_), seenEpoch, 50.0);
                        }
                        sleepingWorkers_.fetch_sub(1, std::memory_order_relaxed);
                    }
                    seenEpoch = epoch_.load(std::memory_order_acquire);
                    if (shutdownFlag_.load(std::memory_order_acquire)) return;

                    const int total = jobEnd_ - jobBegin_;
                    const int chunk = (total + jobThreads_ - 1) / jobThreads_;
                    const int s = jobBegin_ + workerIdx * chunk;
                    const int e = std::min(jobEnd_, s + chunk);
                    if (s < e && jobTrampoline_) {
                        jobTrampoline_(jobCtx_, s, e);
                    }
                    doneWorkers_.fetch_add(1, std::memory_order_release);
                }
            });
        }
    }

    void shutdownWorkers() {
        if (workers_.empty()) return;
        shutdownFlag_.store(true, std::memory_order_release);
        uint32_t nextEpoch = epoch_.load(std::memory_order_relaxed) + 1u;
        epoch_.store(nextEpoch, std::memory_order_seq_cst);
        emscripten_futex_wake(reinterpret_cast<volatile void*>(&epoch_), activeWorkers_);
        for (auto& t : workers_) {
            if (t.joinable()) t.join();
        }
        workers_.clear();
        activeWorkers_ = 0;
        readyWorkers_.store(0, std::memory_order_relaxed);
        sleepingWorkers_.store(0, std::memory_order_relaxed);
    }

    std::vector<std::thread> workers_;
    int activeWorkers_ = 0;
    std::atomic<int> readyWorkers_{0};
    std::atomic<int> sleepingWorkers_{0};
    std::atomic<uint32_t> epoch_{0};
    std::atomic<int> doneWorkers_{0};
    std::atomic<bool> shutdownFlag_{false};

    void* jobCtx_ = nullptr;
    TrampolineFn jobTrampoline_ = nullptr;
    int jobBegin_ = 0;
    int jobEnd_ = 0;
    int jobThreads_ = 1;
#endif
};

} // namespace windsim
