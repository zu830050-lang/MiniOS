#include "MemoryAllocators.h"
#include <algorithm>
#include <limits>

namespace minios::mem {

// Least Recently Used (LRU) Page Replacement: Replaces the page that has not been accessed for the longest time
PageResult runLRU(const std::vector<int>& refs, int frameCount) {
    PageResult res;
    res.algorithm = "LRU";
    res.frameCount = std::max(1, frameCount);
    res.totalReferences = static_cast<int>(refs.size());

    std::vector<int> frames(res.frameCount, -1);
    std::vector<int> lastUsed(res.frameCount, -1);

    for (size_t i = 0; i < refs.size(); ++i) {
        int page = refs[i];
        int foundIdx = -1;
        for (int f = 0; f < res.frameCount; ++f) {
            if (frames[f] == page) {
                foundIdx = f;
                break;
            }
        }

        int replaced = -1;
        bool hit = (foundIdx != -1);

        if (hit) {
            res.pageHits++;
            lastUsed[foundIdx] = static_cast<int>(i);
        } else {
            res.pageFaults++;
            int targetIdx = -1;
            for (int f = 0; f < res.frameCount; ++f) {
                if (frames[f] == -1) {
                    targetIdx = f;
                    break;
                }
            }
            if (targetIdx == -1) {
                int oldestTime = std::numeric_limits<int>::max();
                for (int f = 0; f < res.frameCount; ++f) {
                    if (lastUsed[f] < oldestTime) {
                        oldestTime = lastUsed[f];
                        targetIdx = f;
                    }
                }
            }
            replaced = frames[targetIdx];
            frames[targetIdx] = page;
            lastUsed[targetIdx] = static_cast<int>(i);
        }

        res.steps.push_back({static_cast<int>(i) + 1, page, hit, replaced, frames});
    }

    res.faultRatio = res.totalReferences > 0 ? static_cast<double>(res.pageFaults) / res.totalReferences : 0.0;
    res.hitRatio = res.totalReferences > 0 ? static_cast<double>(res.pageHits) / res.totalReferences : 0.0;
    return res;
}

}  // namespace minios::mem
