#include "DeadlockEngine.h"
#include <stdexcept>
#include <string>
#include <vector>

namespace minios::deadlock {

static std::vector<int> parseVec(const json::Value& v, size_t expectedLen, const std::string& label) {
    const auto& arr = v.asArray();
    if (arr.size() != expectedLen) {
        throw std::runtime_error(label + " must have length " + std::to_string(expectedLen));
    }
    std::vector<int> out(expectedLen);
    for (size_t i = 0; i < expectedLen; ++i) {
        out[i] = arr[i].asInt(0);
        if (out[i] < 0) throw std::runtime_error(label + " cannot contain negative values.");
    }
    return out;
}

static std::vector<std::vector<int>> parseMatrix(const json::Value& v, size_t rows, size_t cols, const std::string& label) {
    const auto& arr = v.asArray();
    if (arr.size() != rows) {
        throw std::runtime_error(label + " must have " + std::to_string(rows) + " rows.");
    }
    std::vector<std::vector<int>> mat;
    mat.reserve(rows);
    for (size_t i = 0; i < rows; ++i) {
        mat.push_back(parseVec(arr[i], cols, label + " row " + std::to_string(i)));
    }
    return mat;
}

static json::Value vecToJson(const std::vector<int>& v) {
    json::Array arr;
    for (int x : v) arr.push_back(json::Value(x));
    return json::Value(std::move(arr));
}

static json::Value matToJson(const std::vector<std::vector<int>>& m) {
    json::Array rows;
    for (const auto& r : m) rows.push_back(vecToJson(r));
    return json::Value(std::move(rows));
}

static std::string vecStr(const std::vector<int>& v) {
    std::string s = "[";
    for (size_t i = 0; i < v.size(); ++i) {
        if (i > 0) s += ", ";
        s += std::to_string(v[i]);
    }
    s += "]";
    return s;
}

// Banker's Algorithm: Computes Need = Max - Allocation, runs Safety Check with step-by-step trace,
// and optionally evaluates a resource request for process requestPid.
json::Value runBankersAlgorithm(const json::Value& payload) {
    int n = payload.get("numProcesses").asInt(0);
    int m = payload.get("numResources").asInt(0);
    if (n <= 0 || m <= 0 || n > 12 || m > 10) {
        throw std::runtime_error("Processes must be 1..12 and Resources must be 1..10.");
    }

    auto available = parseVec(payload.get("available"), static_cast<size_t>(m), "Available");
    auto allocation = parseMatrix(payload.get("allocation"), static_cast<size_t>(n), static_cast<size_t>(m), "Allocation");
    auto maximum = parseMatrix(payload.get("maximum"), static_cast<size_t>(n), static_cast<size_t>(m), "Maximum");

    std::vector<std::vector<int>> need(n, std::vector<int>(m, 0));
    for (int i = 0; i < n; ++i) {
        for (int j = 0; j < m; ++j) {
            need[i][j] = maximum[i][j] - allocation[i][j];
            if (need[i][j] < 0) {
                throw std::runtime_error("Allocation exceeds Maximum for P" + std::to_string(i) + ", R" + std::to_string(j));
            }
        }
    }

    // Optional resource request evaluation
    bool hasRequest = payload.has("request") && payload.get("request").isObject() && !payload.get("request").get("vector").asArray().empty();
    std::string requestStatus = "NONE";
    std::string requestMessage;
    int reqPid = -1;
    std::vector<int> reqVec;

    if (hasRequest) {
        const auto& reqObj = payload.get("request");
        reqPid = reqObj.get("processIndex").asInt(0);
        if (reqPid < 0 || reqPid >= n) {
            throw std::runtime_error("Request process index out of range.");
        }
        reqVec = parseVec(reqObj.get("vector"), static_cast<size_t>(m), "Request vector");

        bool exceedsNeed = false;
        bool exceedsAvail = false;
        for (int j = 0; j < m; ++j) {
            if (reqVec[j] > need[reqPid][j]) exceedsNeed = true;
            if (reqVec[j] > available[j]) exceedsAvail = true;
        }

        if (exceedsNeed) {
            requestStatus = "DENIED_EXCEEDS_NEED";
            requestMessage = "Denied: Request " + vecStr(reqVec) + " exceeds P" + std::to_string(reqPid) + "'s declared Need " + vecStr(need[reqPid]) + ".";
        } else if (exceedsAvail) {
            requestStatus = "WAIT_INSUFFICIENT_AVAILABLE";
            requestMessage = "Must Wait: Request " + vecStr(reqVec) + " exceeds currently Available resources " + vecStr(available) + ".";
        } else {
            // Tentatively grant request
            for (int j = 0; j < m; ++j) {
                available[j] -= reqVec[j];
                allocation[reqPid][j] += reqVec[j];
                need[reqPid][j] -= reqVec[j];
            }
            requestStatus = "TENTATIVE_GRANTED";
            requestMessage = "Tentatively allocated " + vecStr(reqVec) + " to P" + std::to_string(reqPid) + "; running Safety Algorithm to verify safe state.";
        }
    }

    // Safety Algorithm
    std::vector<int> work = available;
    std::vector<bool> finish(n, false);
    std::vector<int> safeSequence;
    json::Array steps;

    bool progressed = true;
    int stepNum = 1;
    while (static_cast<int>(safeSequence.size()) < n && progressed) {
        progressed = false;
        for (int i = 0; i < n; ++i) {
            if (finish[i]) continue;
            bool canRun = true;
            for (int j = 0; j < m; ++j) {
                if (need[i][j] > work[j]) {
                    canRun = false;
                    break;
                }
            }
            json::Object stepObj;
            stepObj["step"] = stepNum++;
            stepObj["process"] = "P" + std::to_string(i);
            stepObj["processIndex"] = i;
            stepObj["workBefore"] = vecToJson(work);
            stepObj["need"] = vecToJson(need[i]);
            stepObj["canExecute"] = canRun;

            if (canRun) {
                for (int j = 0; j < m; ++j) {
                    work[j] += allocation[i][j];
                }
                finish[i] = true;
                safeSequence.push_back(i);
                progressed = true;
                stepObj["workAfter"] = vecToJson(work);
                stepObj["explanation"] = "P" + std::to_string(i) + " Need " + vecStr(need[i]) +
                    " <= Work; executed and released Allocation " + vecStr(allocation[i]) +
                    ", new Work = " + vecStr(work) + ".";
                steps.push_back(json::Value(std::move(stepObj)));
                break;
            } else {
                stepObj["workAfter"] = vecToJson(work);
                stepObj["explanation"] = "P" + std::to_string(i) + " Need " + vecStr(need[i]) +
                    " > Work " + vecStr(work) + "; skipped for now.";
                steps.push_back(json::Value(std::move(stepObj)));
            }
        }
    }

    bool isSafe = (static_cast<int>(safeSequence.size()) == n);
    if (hasRequest && requestStatus == "TENTATIVE_GRANTED") {
        if (isSafe) {
            requestStatus = "GRANTED_SAFE";
            requestMessage = "Request GRANTED safely! System remains in a SAFE state.";
        } else {
            requestStatus = "DENIED_UNSAFE";
            requestMessage = "Request DENIED: Granting it would push the system into an UNSAFE state (potential deadlock).";
        }
    }

    json::Array safeSeqJson;
    for (int pid : safeSequence) safeSeqJson.push_back(json::Value("P" + std::to_string(pid)));

    json::Object out;
    out["safe"] = isSafe;
    out["safeSequence"] = json::Value(std::move(safeSeqJson));
    out["available"] = vecToJson(available);
    out["allocation"] = matToJson(allocation);
    out["maximum"] = matToJson(maximum);
    out["need"] = matToJson(need);
    out["steps"] = json::Value(std::move(steps));
    out["requestStatus"] = requestStatus;
    out["requestMessage"] = requestMessage;
    return json::Value(std::move(out));
}

}  // namespace minios::deadlock
