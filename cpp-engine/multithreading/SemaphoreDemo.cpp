#include "ThreadEngine.h"
#include <algorithm>
#include <chrono>
#include <mutex>
#include <semaphore>
#include <sstream>
#include <thread>
#include <vector>

namespace minios::mt {

// Real C++20 std::counting_semaphore demonstration
json::Value runSemaphoreDemo(const json::Value& payload) {
    int numThreads = std::clamp(payload.get("numThreads").asInt(5), 2, 12);
    int permits = std::clamp(payload.get("permits").asInt(2), 1, 6);

    std::counting_semaphore<16> sem(permits);
    std::mutex logMtx;
    int activeInCritical = 0;
    int maxObservedConcurrent = 0;

    struct SemEvent {
        int step;
        long long timeUs;
        std::string actor;
        std::string nativeTid;
        std::string action;  // WAITING, ACQUIRED, RELEASED
        int activeCount;
    };

    std::vector<SemEvent> events;
    auto t0 = std::chrono::steady_clock::now();

    auto worker = [&](int idx) {
        std::ostringstream oss;
        oss << std::this_thread::get_id();
        std::string tid = oss.str();
        std::string actor = "Thread-" + std::to_string(idx + 1);

        {
            std::lock_guard<std::mutex> lk(logMtx);
            auto now = std::chrono::duration_cast<std::chrono::microseconds>(
                std::chrono::steady_clock::now() - t0).count();
            events.push_back({static_cast<int>(events.size()) + 1, now, actor, tid, "WAITING", activeInCritical});
        }

        sem.acquire();

        {
            std::lock_guard<std::mutex> lk(logMtx);
            activeInCritical++;
            maxObservedConcurrent = std::max(maxObservedConcurrent, activeInCritical);
            auto now = std::chrono::duration_cast<std::chrono::microseconds>(
                std::chrono::steady_clock::now() - t0).count();
            events.push_back({static_cast<int>(events.size()) + 1, now, actor, tid, "ACQUIRED", activeInCritical});
        }

        std::this_thread::sleep_for(std::chrono::milliseconds(15));

        {
            std::lock_guard<std::mutex> lk(logMtx);
            activeInCritical--;
            auto now = std::chrono::duration_cast<std::chrono::microseconds>(
                std::chrono::steady_clock::now() - t0).count();
            events.push_back({static_cast<int>(events.size()) + 1, now, actor, tid, "RELEASED", activeInCritical});
        }

        sem.release();
    };

    std::vector<std::thread> threads;
    for (int i = 0; i < numThreads; ++i) threads.emplace_back(worker, i);
    for (auto& t : threads) t.join();

    json::Array evArr;
    for (const auto& ev : events) {
        json::Object o;
        o["step"] = ev.step;
        o["timeUs"] = static_cast<double>(ev.timeUs);
        o["actor"] = ev.actor;
        o["nativeTid"] = ev.nativeTid;
        o["action"] = ev.action;
        o["activeCount"] = ev.activeCount;
        evArr.push_back(json::Value(std::move(o)));
    }

    json::Object out;
    out["mode"] = "SEMAPHORE";
    out["numThreads"] = numThreads;
    out["permits"] = permits;
    out["maxObservedConcurrent"] = maxObservedConcurrent;
    out["invariantHeld"] = (maxObservedConcurrent <= permits);
    out["events"] = json::Value(std::move(evArr));
    return json::Value(std::move(out));
}

}  // namespace minios::mt
