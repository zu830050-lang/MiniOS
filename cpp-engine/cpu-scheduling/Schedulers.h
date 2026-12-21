#pragma once
#include "../common/JsonMini.h"
#include "../common/Models.h"
#include <vector>

namespace minios::sched {

std::vector<ProcessInput> parseProcesses(const json::Value& payload);
void appendGanttSegment(std::vector<GanttSegment>& gantt, int pid, const std::string& name, int start, int end, bool isIdle);
ScheduleResult finalizeSchedule(const std::string& algo, int quantum, std::vector<GanttSegment> gantt, std::vector<ProcessMetric> metrics);
json::Value scheduleResultToJson(const ScheduleResult& res);

ScheduleResult runFCFS(const std::vector<ProcessInput>& procs);
ScheduleResult runSJF(const std::vector<ProcessInput>& procs);
ScheduleResult runSRTF(const std::vector<ProcessInput>& procs);
ScheduleResult runPriorityNP(const std::vector<ProcessInput>& procs);
ScheduleResult runPriorityP(const std::vector<ProcessInput>& procs);
ScheduleResult runRoundRobin(const std::vector<ProcessInput>& procs, int quantum);

json::Value handleScheduleRequest(const json::Value& payload);
json::Value handleCompareRequest(const json::Value& payload);

}  // namespace minios::sched
