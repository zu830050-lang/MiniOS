#pragma once
#include <string>
#include <vector>

namespace minios {

struct ProcessInput {
    int pid = 1;
    std::string name;
    int arrivalTime = 0;
    int burstTime = 1;
    int priority = 1;
    int memoryMB = 64;
};

struct GanttSegment {
    int pid = 0;  // 0 represents CPU IDLE
    std::string name;
    int start = 0;
    int end = 0;
    bool isIdle = false;
};

struct ProcessMetric {
    int pid = 0;
    std::string name;
    int arrivalTime = 0;
    int burstTime = 0;
    int priority = 0;
    int firstStartTime = -1;
    int completionTime = 0;
    int turnaroundTime = 0;
    int waitingTime = 0;
    int responseTime = 0;
};

struct ScheduleResult {
    std::string algorithm;
    int timeQuantum = 0;
    std::vector<GanttSegment> gantt;
    std::vector<ProcessMetric> metrics;
    std::vector<int> executionOrder;
    double avgTurnaroundTime = 0.0;
    double avgWaitingTime = 0.0;
    double avgResponseTime = 0.0;
    double cpuUtilization = 0.0;
    double throughput = 0.0;
    int totalTime = 0;
    int idleTime = 0;
};

}  // namespace minios
