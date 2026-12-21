#include "Schedulers.h"
#include <algorithm>
#include <limits>

namespace minios::sched {

// Priority Scheduling (Non-Preemptive): Lower numerical priority value = Higher scheduling priority (e.g. 1 > 2)
ScheduleResult runPriorityNP(const std::vector<ProcessInput>& procs) {
    size_t n = procs.size();
    std::vector<bool> done(n, false);
    std::vector<GanttSegment> gantt;
    std::vector<ProcessMetric> metrics;
    metrics.reserve(n);

    int completed = 0;
    int currentTime = 0;

    while (completed < static_cast<int>(n)) {
        int bestIdx = -1;
        for (size_t i = 0; i < n; ++i) {
            if (!done[i] && procs[i].arrivalTime <= currentTime) {
                if (bestIdx == -1 ||
                    procs[i].priority < procs[bestIdx].priority ||
                    (procs[i].priority == procs[bestIdx].priority && procs[i].arrivalTime < procs[bestIdx].arrivalTime) ||
                    (procs[i].priority == procs[bestIdx].priority && procs[i].arrivalTime == procs[bestIdx].arrivalTime && procs[i].pid < procs[bestIdx].pid)) {
                    bestIdx = static_cast<int>(i);
                }
            }
        }

        if (bestIdx == -1) {
            int nextArrival = std::numeric_limits<int>::max();
            for (size_t i = 0; i < n; ++i) {
                if (!done[i]) nextArrival = std::min(nextArrival, procs[i].arrivalTime);
            }
            appendGanttSegment(gantt, 0, "IDLE", currentTime, nextArrival, true);
            currentTime = nextArrival;
            continue;
        }

        const auto& p = procs[bestIdx];
        int start = currentTime;
        int end = start + p.burstTime;
        appendGanttSegment(gantt, p.pid, p.name, start, end, false);
        currentTime = end;
        done[bestIdx] = true;
        ++completed;

        ProcessMetric m;
        m.pid = p.pid;
        m.name = p.name;
        m.arrivalTime = p.arrivalTime;
        m.burstTime = p.burstTime;
        m.priority = p.priority;
        m.firstStartTime = start;
        m.completionTime = end;
        metrics.push_back(std::move(m));
    }

    return finalizeSchedule("PRIORITY_NP", 0, std::move(gantt), std::move(metrics));
}

// Priority Scheduling (Preemptive): Preempts running process if a higher-priority process (smaller number) arrives
ScheduleResult runPriorityP(const std::vector<ProcessInput>& procs) {
    size_t n = procs.size();
    std::vector<int> remaining(n);
    std::vector<int> firstStart(n, -1);
    std::vector<int> completion(n, 0);

    for (size_t i = 0; i < n; ++i) {
        remaining[i] = procs[i].burstTime;
    }

    std::vector<GanttSegment> gantt;
    int completed = 0;
    int currentTime = 0;

    while (completed < static_cast<int>(n)) {
        int bestIdx = -1;
        for (size_t i = 0; i < n; ++i) {
            if (remaining[i] > 0 && procs[i].arrivalTime <= currentTime) {
                if (bestIdx == -1 ||
                    procs[i].priority < procs[bestIdx].priority ||
                    (procs[i].priority == procs[bestIdx].priority && procs[i].arrivalTime < procs[bestIdx].arrivalTime) ||
                    (procs[i].priority == procs[bestIdx].priority && procs[i].arrivalTime == procs[bestIdx].arrivalTime && procs[i].pid < procs[bestIdx].pid)) {
                    bestIdx = static_cast<int>(i);
                }
            }
        }

        if (bestIdx == -1) {
            int nextArrival = std::numeric_limits<int>::max();
            for (size_t i = 0; i < n; ++i) {
                if (remaining[i] > 0) nextArrival = std::min(nextArrival, procs[i].arrivalTime);
            }
            appendGanttSegment(gantt, 0, "IDLE", currentTime, nextArrival, true);
            currentTime = nextArrival;
            continue;
        }

        if (firstStart[bestIdx] == -1) {
            firstStart[bestIdx] = currentTime;
        }

        int nextEvent = currentTime + remaining[bestIdx];
        for (size_t i = 0; i < n; ++i) {
            if (remaining[i] > 0 && procs[i].arrivalTime > currentTime) {
                nextEvent = std::min(nextEvent, procs[i].arrivalTime);
            }
        }

        int delta = nextEvent - currentTime;
        appendGanttSegment(gantt, procs[bestIdx].pid, procs[bestIdx].name, currentTime, nextEvent, false);
        remaining[bestIdx] -= delta;
        currentTime = nextEvent;

        if (remaining[bestIdx] == 0) {
            completion[bestIdx] = currentTime;
            ++completed;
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

    return finalizeSchedule("PRIORITY_P", 0, std::move(gantt), std::move(metrics));
}

}  // namespace minios::sched
