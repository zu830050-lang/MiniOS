#include "ProcessManager.h"
#include <sstream>
#include <stdexcept>
#include <vector>

namespace minios::pm {

static bool isValidTransition(const std::string& from, const std::string& to) {
    if (from == "New" && to == "Ready") return true;
    if (from == "Ready" && (to == "Running" || to == "Terminated")) return true;
    if (from == "Running" && (to == "Ready" || to == "Waiting" || to == "Terminated")) return true;
    if (from == "Waiting" && (to == "Ready" || to == "Terminated")) return true;
    return false;
}

json::Value runLifecycle(const json::Value& payload) {
    const std::string action = payload.get("mode").asString("transition");

    if (action == "transition") {
        int pid = payload.get("pid").asInt(1);
        std::string currentState = payload.get("currentState").asString("New");
        std::string targetState = payload.get("targetState").asString("Ready");
        int remainingTime = payload.get("remainingTime").asInt(0);

        if (!isValidTransition(currentState, targetState)) {
            json::Object err;
            err["valid"] = false;
            err["error"] = "Invalid OS state transition from " + currentState + " to " + targetState;
            return json::Value(std::move(err));
        }

        int nextRemaining = remainingTime;
        if (targetState == "Terminated") nextRemaining = 0;

        std::ostringstream pcHex;
        pcHex << "0x" << std::hex << (0x1000 + pid * 64 + (targetState == "Running" ? 16 : 4));

        json::Object res;
        res["valid"] = true;
        res["pid"] = pid;
        res["previousState"] = currentState;
        res["newState"] = targetState;
        res["remainingTime"] = nextRemaining;
        res["programCounter"] = pcHex.str();
        return json::Value(std::move(res));
    }

    // Full step-by-step lifecycle trace for a single process
    int pid = payload.get("pid").asInt(1);
    std::string name = payload.get("name").asString("Process");
    int burstTime = std::max(1, payload.get("burstTime").asInt(4));
    bool ioWait = payload.get("simulateIO").asBool(true);

    json::Array steps;
    int time = 0;
    auto pushStep = [&](const std::string& from, const std::string& to, const std::string& reason, int rem) {
        json::Object st;
        st["step"] = static_cast<int>(steps.size()) + 1;
        st["time"] = time;
        st["fromState"] = from;
        st["toState"] = to;
        st["reason"] = reason;
        st["remainingTime"] = rem;
        steps.push_back(json::Value(std::move(st)));
    };

    pushStep("Created", "New", "Process admitted to PCB table", burstTime);
    time += 1;
    pushStep("New", "Ready", "Long-term scheduler loaded PCB into Ready Queue", burstTime);
    time += 1;
    pushStep("Ready", "Running", "CPU Dispatcher assigned core to " + name, burstTime);

    if (ioWait && burstTime >= 2) {
        int slice = burstTime / 2;
        time += slice;
        int rem = burstTime - slice;
        pushStep("Running", "Waiting", "Process issued I/O system call; moved to Waiting Queue", rem);
        time += 2;
        pushStep("Waiting", "Ready", "I/O interrupt completed; moved back to Ready Queue", rem);
        time += 1;
        pushStep("Ready", "Running", "Dispatcher resumed execution on CPU", rem);
        time += rem;
        pushStep("Running", "Terminated", "Execution completed; exit() released PCB resources", 0);
    } else {
        time += burstTime;
        pushStep("Running", "Terminated", "CPU burst finished; process exited cleanly", 0);
    }

    json::Object res;
    res["pid"] = pid;
    res["name"] = name;
    res["steps"] = json::Value(std::move(steps));
    return json::Value(std::move(res));
}

}  // namespace minios::pm
