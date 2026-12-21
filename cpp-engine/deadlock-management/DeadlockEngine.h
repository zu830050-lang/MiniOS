#pragma once
#include "../common/JsonMini.h"

namespace minios::deadlock {

json::Value runBankersAlgorithm(const json::Value& payload);
json::Value runDeadlockDetection(const json::Value& payload);

}  // namespace minios::deadlock
