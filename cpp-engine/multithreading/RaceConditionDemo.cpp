#include "ThreadEngine.h"
#include <algorithm>
#include <chrono>
#include <mutex>
#include <sstream>
#include <thread>
#include <vector>

namespace minios::mt {

// Real C++ std::thread Race Condition Demonstration
// Compares unsynchronized read-modify-write vs std::mutex protected critical section
json::Value runRaceConditionDemo(const json::Value& payload) {
    int numThreads = std::clamp(payload.get("numThreads").asInt(4), 2, 16);
    int iterations = std::clamp(payload.get("iterations").asInt(250), 10, 5000);
    bool useMutex = payload.get("synchronized").asBool(false);

    int sharedCounter = 0;
    std::mutex counterMutex;
    std::mutex logMutex;

    struct TimelineEvent {
        long long timeUs;
        int threadIndex;
        std::string nativeTid;
        std::string action;
        int observedBefore;
        int writtenAfter;
    };

    std::vector<TimelineEvent> events;
    std::vector<std::string> threadIds(numThreads);
    auto t0 = std::chrono::steady_clock::now();

    auto worker = [&](int idx) {
        std::ostringstream oss;
        oss << std::this_thread::get_id();
        threadIds[idx] = oss.str();

        // Sample up to 6 key checkpoints per thread for clear timeline visualization
        int sampleStride = std::max(1, iterations / 6);

        for (int i = 0; i < iterations; ++i) {
            int beforeVal = 0;
            int afterVal = 0;

            if (useMutex) {
                std::lock_guard<std::mutex> lock(counterMutex);
                beforeVal = sharedCounter;
                std::this_thread::yield();
                sharedCounter = beforeVal + 1;
                afterVal = sharedCounter;
            } else {
                // Intentional unsynchronized read-modify-write exposing race window
                beforeVal = sharedCounter;
                std::this_thread::yield();
                sharedCounter = beforeVal + 1;
                afterVal = sharedCounter;
            }

            if (i == 0 || i == iterations - 1 || (i % sampleStride == 0)) {
                auto now = std::chrono::duration_cast<std::chrono::microseconds>(
                    std::chrono::steady_clock::now() - t0).count();
                std::lock_guard<std::mutex> lck(logMutex);
                events.push_back({now, idx, threadIds[idx], useMutex ? "MUTEX_INC" : "RACE_INC", beforeVal, afterVal});
            }
        }
    };

    std::vector<std::thread> threads;
    threads.reserve(numThreads);
    for (int i = 0; i < numThreads; ++i) {
        threads.emplace_back(worker, i);
    }
    for (auto& t : threads) {
        t.join();
    }

    std::sort(events.begin(), events.end(), [](const TimelineEvent& a, const TimelineEvent& b) {
        return a.timeUs < b.timeUs;
    });

    int expected = numThreads * iterations;
    int lostUpdates = expected - sharedCounter;

    json::Array tidsArr;
    for (int i = 0; i < numThreads; ++i) {
        json::Object o;
        o["threadIndex"] = i;
        o["label"] = "Worker-" + std::to_string(i + 1);
        o["nativeTid"] = threadIds[i];
        o["state"] = "Terminated";
        tidsArr.push_back(json::Value(std::move(o)));
    }

    json::Array evArr;
    for (const auto& ev : events) {
        json::Object o;
        o["timeUs"] = static_cast<double>(ev.timeUs);
        o["threadIndex"] = ev.threadIndex;
        o["nativeTid"] = ev.nativeTid;
        o["action"] = ev.action;
        o["observedBefore"] = ev.observedBefore;
        o["writtenAfter"] = ev.writtenAfter;
        evArr.push_back(json::Value(std::move(o)));
    }

    json::Object out;
    out["mode"] = "RACE_CONDITION";
    out["synchronized"] = useMutex;
    out["numThreads"] = numThreads;
    out["iterationsPerThread"] = iterations;
    out["expectedCounter"] = expected;
    out["actualCounter"] = sharedCounter;
    out["lostUpdates"] = lostUpdates;
    out["raceDetected"] = (lostUpdates != 0);
    out["threads"] = json::Value(std::move(tidsArr));
    out["events"] = json::Value(std::move(evArr));
    return json::Value(std::move(out));
}

}  // namespace minios::mt
