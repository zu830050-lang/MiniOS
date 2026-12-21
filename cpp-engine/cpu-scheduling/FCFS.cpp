#include "Schedulers.h"
#include <algorithm>
#include <stdexcept>

namespace minios::sched {

std::vector<ProcessInput> parseProcesses(const json::Value& payload) {
    const auto& arr = payload.get("processes").asArray();
    if (arr.empty()) {
        throw std::runtime_error("At least one process is required for CPU scheduling.");
    }
    std::vector<ProcessInput> procs;
    procs.reserve(arr.size());
    for (const auto& item : arr) {
        ProcessInput p;
        p.pid = item.get("pid").asInt(static_cast<int>(procs.size()) + 1);
        p.name = item.get("name").asString("P" + std::to_string(p.pid));
        p.arrivalTime = std::max(0, item.get("arrivalTime").asInt(0));
        p.burstTime = item.get("burstTime").asInt(1);
        if (p.burstTime <= 0) {
            throw std::runtime_error("Burst time must be greater than 0 for PID " + std::to_string(p.pid));
        }
        p.priority = item.get("priority").asInt(1);
        p.memoryMB = std::max(1, item.get("memoryMB").asInt(64));
        procs.push_back(std::move(p));
    }
    return procs;
}

void appendGanttSegment(std::vector<GanttSegment>& gantt, int pid, const std::string& name, int start, int end, bool isIdle) {
    if (end <= start) return;
    if (!gantt.empty()) {
        auto& last = gantt.back();
        if (last.isIdle == isIdle && last.pid == pid && last.end == start) {
            last.end = end;
            return;
        }
    }
    gantt.push_back({pid, name, start, end, isIdle});
}

ScheduleResult finalizeSchedule(const std::string& algo, int quantum, std::vector<GanttSegment> gantt, std::vector<ProcessMetric> metrics) {
    ScheduleResult res;
    res.algorithm = algo;
    res.timeQuantum = quantum;
    res.gantt = std::move(gantt);

    std::sort(metrics.begin(), metrics.end(), [](const ProcessMetric& a, const ProcessMetric& b) {
        return a.pid < b.pid;
    });

    double sumTAT = 0.0, sumWT = 0.0, sumRT = 0.0;
    for (auto& m : metrics) {
        m.turnaroundTime = m.completionTime - m.arrivalTime;
        m.waitingTime = m.turnaroundTime - m.burstTime;
        m.responseTime = m.firstStartTime - m.arrivalTime;
        sumTAT += m.turnaroundTime;
        sumWT += m.waitingTime;
        sumRT += m.responseTime;
    }

    int startTime = res.gantt.empty() ? 0 : res.gantt.front().start;
    int endTime = res.gantt.empty() ? 0 : res.gantt.back().end;
    int totalSpan = std::max(1, endTime - startTime);
    int idle = 0;
    int busy = 0;
    for (const auto& seg : res.gantt) {
        if (seg.isIdle) {
            idle += (seg.end - seg.start);
        } else {
            busy += (seg.end - seg.start);
            res.executionOrder.push_back(seg.pid);
        }
    }

    double n = static_cast<double>(metrics.size());
    res.avgTurnaroundTime = n > 0 ? sumTAT / n : 0.0;
    res.avgWaitingTime = n > 0 ? sumWT / n : 0.0;
    res.avgResponseTime = n > 0 ? sumRT / n : 0.0;
    res.totalTime = endTime;
    res.idleTime = idle;
    res.cpuUtilization = (static_cast<double>(busy) / static_cast<double>(totalSpan)) * 100.0;
    res.throughput = endTime > 0 ? (n / static_cast<double>(endTime)) : 0.0;
    res.metrics = std::move(metrics);
    return res;
}

json::Value scheduleResultToJson(const ScheduleResult& res) {
    json::Array ganttArr;
    for (const auto& seg : res.gantt) {
        json::Object o;
        o["pid"] = seg.pid;
        o["name"] = seg.name;
        o["start"] = seg.start;
        o["end"] = seg.end;
        o["isIdle"] = seg.isIdle;
        ganttArr.push_back(json::Value(std::move(o)));
    }

    json::Array metricsArr;
    for (const auto& m : res.metrics) {
        json::Object o;
        o["pid"] = m.pid;
        o["name"] = m.name;
        o["arrivalTime"] = m.arrivalTime;
        o["burstTime"] = m.burstTime;
        o["priority"] = m.priority;
        o["firstStartTime"] = m.firstStartTime;
        o["completionTime"] = m.completionTime;
        o["turnaroundTime"] = m.turnaroundTime;
        o["waitingTime"] = m.waitingTime;
        o["responseTime"] = m.responseTime;
        metricsArr.push_back(json::Value(std::move(o)));
    }

    json::Array orderArr;
    for (int pid : res.executionOrder) {
        orderArr.push_back(json::Value(pid));
    }

    json::Object out;
    out["algorithm"] = res.algorithm;
    out["timeQuantum"] = res.timeQuantum;
    out["gantt"] = json::Value(std::move(ganttArr));
    out["metrics"] = json::Value(std::move(metricsArr));
    out["executionOrder"] = json::Value(std::move(orderArr));
    out["avgTurnaroundTime"] = res.avgTurnaroundTime;
    out["avgWaitingTime"] = res.avgWaitingTime;
    out["avgResponseTime"] = res.avgResponseTime;
    out["cpuUtilization"] = res.cpuUtilization;
    out["throughput"] = res.throughput;
    out["totalTime"] = res.totalTime;
    out["idleTime"] = res.idleTime;
    return json::Value(std::move(out));
}

// First Come First Serve (FCFS) - Non-preemptive scheduling ordered by arrival time, breaking ties by PID
ScheduleResult runFCFS(const std::vector<ProcessInput>& input) {
    std::vector<ProcessInput> procs = input;
    std::sort(procs.begin(), procs.end(), [](const ProcessInput& a, const ProcessInput& b) {
        if (a.arrivalTime != b.arrivalTime) return a.arrivalTime < b.arrivalTime;
        return a.pid < b.pid;
    });

    std::vector<GanttSegment> gantt;
    std::vector<ProcessMetric> metrics;
    int currentTime = 0;

    for (const auto& p : procs) {
        if (currentTime < p.arrivalTime) {
            appendGanttSegment(gantt, 0, "IDLE", currentTime, p.arrivalTime, true);
            currentTime = p.arrivalTime;
        }
        int start = currentTime;
        int end = start + p.burstTime;
        appendGanttSegment(gantt, p.pid, p.name, start, end, false);
        currentTime = end;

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

    return finalizeSchedule("FCFS", 0, std::move(gantt), std::move(metrics));
}

json::Value handleScheduleRequest(const json::Value& payload) {
    auto procs = parseProcesses(payload);
    std::string algo = payload.get("algorithm").asString("FCFS");
    int quantum = std::max(1, payload.get("timeQuantum").asInt(2));

    if (algo == "FCFS") return scheduleResultToJson(runFCFS(procs));
    if (algo == "SJF") return scheduleResultToJson(runSJF(procs));
    if (algo == "SRTF") return scheduleResultToJson(runSRTF(procs));
    if (algo == "PRIORITY_NP") return scheduleResultToJson(runPriorityNP(procs));
    if (algo == "PRIORITY_P") return scheduleResultToJson(runPriorityP(procs));
    if (algo == "RR") return scheduleResultToJson(runRoundRobin(procs, quantum));
    throw std::runtime_error("Unsupported scheduling algorithm: " + algo);
}

json::Value handleCompareRequest(const json::Value& payload) {
    auto procs = parseProcesses(payload);
    int quantum = std::max(1, payload.get("timeQuantum").asInt(2));

    std::vector<ScheduleResult> results;
    results.push_back(runFCFS(procs));
    results.push_back(runSJF(procs));
    results.push_back(runSRTF(procs));
    results.push_back(runPriorityNP(procs));
    results.push_back(runPriorityP(procs));
    results.push_back(runRoundRobin(procs, quantum));

    json::Array arr;
    for (const auto& r : results) {
        arr.push_back(scheduleResultToJson(r));
    }

    json::Object out;
    out["timeQuantum"] = quantum;
    out["results"] = json::Value(std::move(arr));
    return json::Value(std::move(out));
}

}  // namespace minios::sched
