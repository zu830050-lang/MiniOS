#include "Schedulers.h"
#include <algorithm>
#include <numeric>
#include <queue>

namespace minios::sched {

// Round Robin (RR): Preemptive FIFO ready queue with fixed time quantum
ScheduleResult runRoundRobin(const std::vector<ProcessInput>& procs, int quantum) {
    int q = std::max(1, quantum);
    size_t n = procs.size();

    // Order indices by arrival time, then PID for deterministic ready queue insertion
    std::vector<size_t> order(n);
    std::iota(order.begin(), order.end(), 0);
    std::sort(order.begin(), order.end(), [&](size_t a, size_t b) {
        if (procs[a].arrivalTime != procs[b].arrivalTime) {
            return procs[a].arrivalTime < procs[b].arrivalTime;
        }
        return procs[a].pid < procs[b].pid;
    });

    std::vector<int> remaining(n);
    std::vector<int> firstStart(n, -1);
    std::vector<int> completion(n, 0);
    for (size_t i = 0; i < n; ++i) {
        remaining[i] = procs[i].burstTime;
    }

    std::queue<size_t> readyQueue;
    size_t nextArrivalPtr = 0;
    int currentTime = 0;
    int completed = 0;
    std::vector<GanttSegment> gantt;

    auto enqueueArrived = [&](int upToTime) {
        while (nextArrivalPtr < n && procs[order[nextArrivalPtr]].arrivalTime <= upToTime) {
            readyQueue.push(order[nextArrivalPtr]);
            ++nextArrivalPtr;
        }
    };

    enqueueArrived(currentTime);

    while (completed < static_cast<int>(n)) {
        if (readyQueue.empty()) {
            int nextArr = procs[order[nextArrivalPtr]].arrivalTime;
            appendGanttSegment(gantt, 0, "IDLE", currentTime, nextArr, true);
            currentTime = nextArr;
            enqueueArrived(currentTime);
            continue;
        }

        size_t idx = readyQueue.front();
        readyQueue.pop();

        if (firstStart[idx] == -1) {
            firstStart[idx] = currentTime;
        }

        int slice = std::min(q, remaining[idx]);
        int end = currentTime + slice;
        appendGanttSegment(gantt, procs[idx].pid, procs[idx].name, currentTime, end, false);
        remaining[idx] -= slice;
        currentTime = end;

        // Newly arrived processes enter ready queue before the preempted process re-enters
        enqueueArrived(currentTime);

        if (remaining[idx] == 0) {
            completion[idx] = currentTime;
            ++completed;
        } else {
            readyQueue.push(idx);
        }
    }

    std::vector<ProcessMetric> metrics;
    metrics.reserve(n);
    for (size_t i = 0; i < n; ++i) {
        ProcessMetric m;
        m.pid = procs[i].pid;
        m.name = procs[i].name;
        m.arrivalTime = procs[i].arrivalTime;
        m.burstTime = procs[i].burstTime;
        m.priority = procs[i].priority;
        m.firstStartTime = firstStart[i];
        m.completionTime = completion[i];
        metrics.push_back(std::move(m));
    }

    return finalizeSchedule("RR", q, std::move(gantt), std::move(metrics));
}

}  // namespace minios::sched
