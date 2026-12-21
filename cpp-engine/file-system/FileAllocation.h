#pragma once
#include "../common/JsonMini.h"

namespace minios::fs {

// Computes disk block allocation map across Contiguous, Linked, or Indexed allocation techniques
json::Value simulateFileAllocation(const json::Value& payload);

}  // namespace minios::fs
