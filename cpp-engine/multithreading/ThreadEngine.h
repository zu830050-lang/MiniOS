#pragma once
#include "../common/JsonMini.h"

namespace minios::mt {

json::Value runRaceConditionDemo(const json::Value& payload);
json::Value runProducerConsumer(const json::Value& payload);
json::Value runSemaphoreDemo(const json::Value& payload);

}  // namespace minios::mt
