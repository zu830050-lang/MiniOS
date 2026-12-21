#include "ThreadEngine.h"
#include <algorithm>
#include <chrono>
#include <condition_variable>
#include <mutex>
#include <queue>
#include <sstream>
#include <thread>
#include <vector>

namespace minios::mt {

// Real C++ Producer-Consumer simulation using std::thread, std::mutex, and std::condition_variable
json::Value runProducerConsumer(const json::Value& payload) {
    int bufferCapacity = std::clamp(payload.get("bufferCapacity").asInt(5), 2, 12);
    int numProducers = std::clamp(payload.get("numProducers").asInt(2), 1, 4);
    int numConsumers = std::clamp(payload.get("numConsumers").asInt(2), 1, 4);
    int itemsPerProducer = std::clamp(payload.get("itemsPerProducer").asInt(4), 1, 10);

    int totalItems = numProducers * itemsPerProducer;
    std::queue<int> buffer;
    std::vector<int> bufferSnapshot;
    std::mutex mtx;
    std::condition_variable notFull;
    std::condition_variable notEmpty;

    int producedCount = 0;
    int consumedCount = 0;
    int waitFullCount = 0;
    int waitEmptyCount = 0;

    struct EventRecord {
        int step;
        long long timeUs;
        std::string actor;
        std::string role;
        std::string nativeTid;
        std::string eventType;  // WAIT_FULL, WAIT_EMPTY, PRODUCED, CONSUMED
        int item;
        std::vector<int> bufferState;
        std::string lockStatus;
    };

    std::vector<EventRecord> events;
    auto t0 = std::chrono::steady_clock::now();

    auto recordEvent = [&](const std::string& actor, const std::string& role, const std::string& tid,
                           const std::string& evType, int item, const std::string& lockStatus) {
        auto now = std::chrono::duration_cast<std::chrono::microseconds>(
            std::chrono::steady_clock::now() - t0).count();
        events.push_back({static_cast<int>(events.size()) + 1, now, actor, role, tid, evType, item, bufferSnapshot, lockStatus});
    };

    auto producer = [&](int pid) {
        std::ostringstream oss;
        oss << std::this_thread::get_id();
        std::string tid = oss.str();
        std::string actor = "Producer-" + std::to_string(pid + 1);

        for (int i = 0; i < itemsPerProducer; ++i) {
            int item = (pid + 1) * 100 + (i + 1);
            std::unique_lock<std::mutex> lock(mtx);
            while (static_cast<int>(buffer.size()) >= bufferCapacity) {
                waitFullCount++;
                recordEvent(actor, "PRODUCER", tid, "WAIT_FULL", item, "BLOCKED_ON_CV");
                notFull.wait(lock);
            }
            buffer.push(item);
            bufferSnapshot.push_back(item);
            producedCount++;
            recordEvent(actor, "PRODUCER", tid, "PRODUCED", item, "MUTEX_HELD");
            lock.unlock();
            notEmpty.notify_one();
            std::this_thread::sleep_for(std::chrono::milliseconds(4));
        }
    };

    auto consumer = [&](int cid) {
        std::ostringstream oss;
        oss << std::this_thread::get_id();
        std::string tid = oss.str();
        std::string actor = "Consumer-" + std::to_string(cid + 1);

        while (true) {
            std::unique_lock<std::mutex> lock(mtx);
            while (buffer.empty()) {
                if (consumedCount >= totalItems && producedCount >= totalItems) {
                    return;
                }
                waitEmptyCount++;
                recordEvent(actor, "CONSUMER", tid, "WAIT_EMPTY", -1, "BLOCKED_ON_CV");
                notEmpty.wait(lock);
                if (buffer.empty() && consumedCount >= totalItems && producedCount >= totalItems) {
                    return;
                }
            }
            int item = buffer.front();
            buffer.pop();
            if (!bufferSnapshot.empty()) bufferSnapshot.erase(bufferSnapshot.begin());
            consumedCount++;
            recordEvent(actor, "CONSUMER", tid, "CONSUMED", item, "MUTEX_HELD");
            bool allDone = (consumedCount >= totalItems);
            lock.unlock();
            notFull.notify_one();
            if (allDone) notEmpty.notify_all();
            std::this_thread::sleep_for(std::chrono::milliseconds(5));
        }
    };

    std::vector<std::thread> prodThreads;
    std::vector<std::thread> consThreads;
    for (int i = 0; i < numProducers; ++i) prodThreads.emplace_back(producer, i);
    for (int i = 0; i < numConsumers; ++i) consThreads.emplace_back(consumer, i);

    for (auto& t : prodThreads) t.join();
    {
        std::lock_guard<std::mutex> lk(mtx);
        notEmpty.notify_all();
    }
    for (auto& t : consThreads) t.join();

    json::Array evArr;
    for (const auto& ev : events) {
        json::Array bufArr;
        for (int x : ev.bufferState) bufArr.push_back(json::Value(x));
        json::Object o;
        o["step"] = ev.step;
        o["timeUs"] = static_cast<double>(ev.timeUs);
        o["actor"] = ev.actor;
        o["role"] = ev.role;
        o["nativeTid"] = ev.nativeTid;
        o["eventType"] = ev.eventType;
        o["item"] = ev.item;
        o["bufferState"] = json::Value(std::move(bufArr));
        o["lockStatus"] = ev.lockStatus;
        evArr.push_back(json::Value(std::move(o)));
    }

    json::Object out;
    out["mode"] = "PRODUCER_CONSUMER";
    out["bufferCapacity"] = bufferCapacity;
    out["numProducers"] = numProducers;
    out["numConsumers"] = numConsumers;
    out["totalProduced"] = producedCount;
    out["totalConsumed"] = consumedCount;
    out["waitFullCount"] = waitFullCount;
    out["waitEmptyCount"] = waitEmptyCount;
    out["events"] = json::Value(std::move(evArr));
    return json::Value(std::move(out));
}

}  // namespace minios::mt
