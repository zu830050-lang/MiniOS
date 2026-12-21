#include "MemoryAllocators.h"
#include <algorithm>

namespace minios::mem {

// Optimal Page Replacement (Belady's Algorithm): Replaces the page that will not be used for the longest period in the future
PageResult runOptimal(const std::vector<int>& refs, int frameCount) {
    PageResult res;
    res.algorithm = "OPTIMAL";
    res.frameCount = std::max(1, frameCount);
    res.totalReferences = static_cast<int>(refs.size());

    std::vector<int> frames(res.frameCount, -1);

    for (size_t i = 0; i < refs.size(); ++i) {
        int page = refs[i];
        bool hit = std::find(frames.begin(), frames.end(), page) != frames.end();
        int replaced = -1;

        if (hit) {
            res.pageHits++;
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
                int farthestUse = -1;
                for (int f = 0; f < res.frameCount; ++f) {
                    int nextUse = static_cast<int>(refs.size()) + 1;
                    for (size_t k = i + 1; k < refs.size(); ++k) {
                        if (refs[k] == frames[f]) {
                            nextUse = static_cast<int>(k);
                            break;
                        }
                    }
                    if (nextUse > farthestUse) {
                        farthestUse = nextUse;
                        targetIdx = f;
                    }
                }
            }
            replaced = frames[targetIdx];
            frames[targetIdx] = page;
        }

        res.steps.push_back({static_cast<int>(i) + 1, page, hit, replaced, frames});
    }

    res.faultRatio = res.totalReferences > 0 ? static_cast<double>(res.pageFaults) / res.totalReferences : 0.0;
    res.hitRatio = res.totalReferences > 0 ? static_cast<double>(res.pageHits) / res.totalReferences : 0.0;
    return res;
}

}  // namespace minios::mem
