#include "Schedulers.h"
#include <algorithm>
#include <limits>

namespace minios::sched {

// Shortest Remaining Time First (SRTF - Preemptive SJF):
// At every time unit (or event), runs the arrived process with minimum remaining burst time.
ScheduleResult runSRTF(const std::vector<ProcessInput>& procs) {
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
                    remaining[i] < remaining[bestIdx] ||
                    (remaining[i] == remaining[bestIdx] && procs[i].arrivalTime < procs[bestIdx].arrivalTime) ||
                    (remaining[i] == remaining[bestIdx] && procs[i].arrivalTime == procs[bestIdx].arrivalTime && procs[i].pid < procs[bestIdx].pid)) {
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

        // Advance to next arrival or completion of current process (event-driven step)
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

    return finalizeSchedule("SRTF", 0, std::move(gantt), std::move(metrics));
}

}  // namespace minios::sched
