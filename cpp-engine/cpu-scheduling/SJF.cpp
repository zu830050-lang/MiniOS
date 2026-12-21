#include "Schedulers.h"
#include <algorithm>
#include <limits>

namespace minios::sched {

// Shortest Job First (SJF - Non-preemptive): Picks the arrived job with smallest burst time
ScheduleResult runSJF(const std::vector<ProcessInput>& procs) {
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
                    procs[i].burstTime < procs[bestIdx].burstTime ||
                    (procs[i].burstTime == procs[bestIdx].burstTime && procs[i].arrivalTime < procs[bestIdx].arrivalTime) ||
                    (procs[i].burstTime == procs[bestIdx].burstTime && procs[i].arrivalTime == procs[bestIdx].arrivalTime && procs[i].pid < procs[bestIdx].pid)) {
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

    return finalizeSchedule("SJF", 0, std::move(gantt), std::move(metrics));
}

}  // namespace minios::sched
