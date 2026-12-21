#pragma once
#include "../common/JsonMini.h"
#include <string>

namespace minios::pm {

// Validates and simulates a process state transition lifecycle (New -> Ready -> Running -> Waiting -> Terminated)
json::Value runLifecycle(const json::Value& payload);

}  // namespace minios::pm
