#include "DeadlockEngine.h"
#include <stdexcept>
#include <string>
#include <vector>

namespace minios::deadlock {

static json::Value vecToJsonDet(const std::vector<int>& v) {
    json::Array arr;
    for (int x : v) arr.push_back(json::Value(x));
    return json::Value(std::move(arr));
}

// Multi-instance Deadlock Detection Algorithm + Resource Allocation Graph builder
json::Value runDeadlockDetection(const json::Value& payload) {
    int n = payload.get("numProcesses").asInt(0);
    int m = payload.get("numResources").asInt(0);
    if (n <= 0 || m <= 0 || n > 12 || m > 10) {
        throw std::runtime_error("Processes must be 1..12 and Resources must be 1..10.");
    }

    const auto& availArr = payload.get("available").asArray();
    const auto& allocArr = payload.get("allocation").asArray();
    const auto& reqArr = payload.get("requestMatrix").asArray();

    if (static_cast<int>(availArr.size()) != m ||
        static_cast<int>(allocArr.size()) != n ||
        static_cast<int>(reqArr.size()) != n) {
        throw std::runtime_error("Matrix dimensions do not match numProcesses and numResources.");
    }

    std::vector<int> available(m);
    for (int j = 0; j < m; ++j) available[j] = std::max(0, availArr[j].asInt(0));

    std::vector<std::vector<int>> allocation(n, std::vector<int>(m, 0));
    std::vector<std::vector<int>> request(n, std::vector<int>(m, 0));
    for (int i = 0; i < n; ++i) {
        const auto& aRow = allocArr[i].asArray();
        const auto& rRow = reqArr[i].asArray();
        for (int j = 0; j < m; ++j) {
            allocation[i][j] = (j < static_cast<int>(aRow.size())) ? std::max(0, aRow[j].asInt(0)) : 0;
            request[i][j] = (j < static_cast<int>(rRow.size())) ? std::max(0, rRow[j].asInt(0)) : 0;
        }
    }

    std::vector<int> work = available;
    std::vector<bool> finish(n, false);
    for (int i = 0; i < n; ++i) {
        bool allZero = true;
        for (int j = 0; j < m; ++j) {
            if (allocation[i][j] != 0) {
                allZero = false;
                break;
            }
        }
        if (allZero) finish[i] = true;
    }

    std::vector<std::string> executionOrder;
    bool progressed = true;
    while (progressed) {
        progressed = false;
        for (int i = 0; i < n; ++i) {
            if (finish[i]) continue;
            bool canSatisfy = true;
            for (int j = 0; j < m; ++j) {
                if (request[i][j] > work[j]) {
                    canSatisfy = false;
                    break;
                }
            }
            if (canSatisfy) {
                for (int j = 0; j < m; ++j) work[j] += allocation[i][j];
                finish[i] = true;
                executionOrder.push_back("P" + std::to_string(i));
                progressed = true;
            }
        }
    }

    json::Array deadlocked;
    std::vector<bool> isDeadlocked(n, false);
    for (int i = 0; i < n; ++i) {
        if (!finish[i]) {
            isDeadlocked[i] = true;
            deadlocked.push_back(json::Value("P" + std::to_string(i)));
        }
    }

    // Build Resource Allocation Graph edges for frontend SVG visualization
    json::Array edges;
    for (int i = 0; i < n; ++i) {
        for (int j = 0; j < m; ++j) {
            if (allocation[i][j] > 0) {
                json::Object e;
                e["from"] = "R" + std::to_string(j);
                e["to"] = "P" + std::to_string(i);
                e["type"] = "ALLOCATION";
                e["count"] = allocation[i][j];
                e["deadlocked"] = static_cast<bool>(isDeadlocked[i]);
                edges.push_back(json::Value(std::move(e)));
            }
            if (request[i][j] > 0) {
                json::Object e;
                e["from"] = "P" + std::to_string(i);
                e["to"] = "R" + std::to_string(j);
                e["type"] = "REQUEST";
                e["count"] = request[i][j];
                e["deadlocked"] = static_cast<bool>(isDeadlocked[i]);
                edges.push_back(json::Value(std::move(e)));
            }
        }
    }

    json::Array orderJson;
    for (const auto& p : executionOrder) orderJson.push_back(json::Value(p));

    json::Object out;
    out["deadlockDetected"] = !deadlocked.empty();
    out["deadlockedProcesses"] = json::Value(std::move(deadlocked));
    out["completedOrder"] = json::Value(std::move(orderJson));
    out["finalWork"] = vecToJsonDet(work);
    out["edges"] = json::Value(std::move(edges));
    return json::Value(std::move(out));
}

}  // namespace minios::deadlock
