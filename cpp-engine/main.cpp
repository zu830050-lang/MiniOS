#include "common/JsonMini.h"
#include "process-management/ProcessManager.h"
#include "cpu-scheduling/Schedulers.h"
#include "memory-management/MemoryAllocators.h"
#include "deadlock-management/DeadlockEngine.h"
#include "file-system/FileAllocation.h"
#include "multithreading/ThreadEngine.h"

#include <iostream>
#include <iterator>
#include <string>

int main() {
    try {
        std::string input((std::istreambuf_iterator<char>(std::cin)), std::istreambuf_iterator<char>());
        if (input.empty()) {
            throw std::runtime_error("Empty stdin payload passed to minios_engine.");
        }

        minios::json::Value root = minios::json::parse(input);
        std::string action = root.get("action").asString();
        const auto& payload = root.get("payload");

        minios::json::Value result;

        if (action == "process_lifecycle") {
            result = minios::pm::runLifecycle(payload);
        } else if (action == "schedule_run") {
            result = minios::sched::handleScheduleRequest(payload);
        } else if (action == "schedule_compare") {
            result = minios::sched::handleCompareRequest(payload);
        } else if (action == "memory_contiguous") {
            result = minios::mem::handleContiguousRequest(payload);
        } else if (action == "memory_contiguous_compare") {
            result = minios::mem::handleContiguousCompare(payload);
        } else if (action == "memory_paging") {
            result = minios::mem::handlePagingRequest(payload);
        } else if (action == "memory_paging_compare") {
            result = minios::mem::handlePagingCompare(payload);
        } else if (action == "deadlock_bankers") {
            result = minios::deadlock::runBankersAlgorithm(payload);
        } else if (action == "deadlock_detection") {
            result = minios::deadlock::runDeadlockDetection(payload);
        } else if (action == "fs_allocate") {
            result = minios::fs::simulateFileAllocation(payload);
        } else if (action == "thread_race") {
            result = minios::mt::runRaceConditionDemo(payload);
        } else if (action == "thread_producer_consumer") {
            result = minios::mt::runProducerConsumer(payload);
        } else if (action == "thread_semaphore") {
            result = minios::mt::runSemaphoreDemo(payload);
        } else {
            throw std::runtime_error("Unknown engine action: " + action);
        }

        minios::json::Object wrapper;
        wrapper["ok"] = true;
        wrapper["engine"] = "MiniOS C++20 Native Core";
        wrapper["data"] = std::move(result);
        std::cout << minios::json::stringify(minios::json::Value(std::move(wrapper))) << std::endl;
        return 0;
    } catch (const std::exception& ex) {
        minios::json::Object err;
        err["ok"] = false;
        err["error"] = std::string(ex.what());
        std::cout << minios::json::stringify(minios::json::Value(std::move(err))) << std::endl;
        return 1;
    }
}
