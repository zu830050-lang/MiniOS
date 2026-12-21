#include "MemoryAllocators.h"
#include <algorithm>
#include <limits>

namespace minios::mem {

static void coalesceForBest(std::vector<MemoryBlock>& blocks) {
    std::vector<MemoryBlock> merged;
    for (const auto& b : blocks) {
        if (!merged.empty() && merged.back().free && b.free) {
            merged.back().size += b.size;
        } else {
            merged.push_back(b);
        }
    }
    for (size_t i = 0; i < merged.size(); ++i) merged[i].blockId = static_cast<int>(i) + 1;
    blocks = std::move(merged);
}

// Best Fit: Selects the smallest free block that is large enough to satisfy the request
ContiguousResult runBestFit(const std::vector<int>& initialBlocks, const std::vector<AllocOp>& ops, const std::string& partitionMode) {
    ContiguousResult res;
    res.algorithm = "BEST_FIT";
    res.partitionMode = partitionMode;

    int addr = 0;
    for (size_t i = 0; i < initialBlocks.size(); ++i) {
        int sz = std::max(1, initialBlocks[i]);
        res.blocks.push_back({static_cast<int>(i) + 1, addr, sz, true, 0, "", 0, 0});
        addr += sz;
        res.totalMemory += sz;
    }

    for (const auto& op : ops) {
        if (op.type == "DEALLOCATE") {
            bool found = false;
            for (auto& b : res.blocks) {
                if (!b.free && b.pid == op.pid) {
                    b.free = true;
                    b.pid = 0;
                    b.processName.clear();
                    b.requestedSize = 0;
                    b.internalFrag = 0;
                    found = true;
                }
            }
            if (found && partitionMode == "dynamic") coalesceForBest(res.blocks);
            res.logs.push_back(found ? ("Deallocated PID " + std::to_string(op.pid)) : ("PID " + std::to_string(op.pid) + " not found"));
            continue;
        }

        int bestIdx = -1;
        int bestSize = std::numeric_limits<int>::max();
        for (size_t i = 0; i < res.blocks.size(); ++i) {
            if (res.blocks[i].free && res.blocks[i].size >= op.size && res.blocks[i].size < bestSize) {
                bestSize = res.blocks[i].size;
                bestIdx = static_cast<int>(i);
            }
        }

        if (bestIdx == -1) {
            res.allocationFailures++;
            res.failedProcesses.push_back(op.processName + " (" + std::to_string(op.size) + " MB)");
            res.logs.push_back("FAILED to allocate " + std::to_string(op.size) + " MB for " + op.processName);
            continue;
        }

        res.allocationSuccesses++;
        if (partitionMode == "dynamic" && res.blocks[bestIdx].size > op.size) {
            MemoryBlock orig = res.blocks[bestIdx];
            MemoryBlock alloc{orig.blockId, orig.startAddr, op.size, false, op.pid, op.processName, op.size, 0};
            MemoryBlock rem{orig.blockId + 1, orig.startAddr + op.size, orig.size - op.size, true, 0, "", 0, 0};
            res.blocks[bestIdx] = std::move(alloc);
            res.blocks.insert(res.blocks.begin() + bestIdx + 1, std::move(rem));
            for (size_t i = 0; i < res.blocks.size(); ++i) res.blocks[i].blockId = static_cast<int>(i) + 1;
        } else {
            auto& b = res.blocks[bestIdx];
            b.free = false;
            b.pid = op.pid;
            b.processName = op.processName;
            b.requestedSize = op.size;
            b.internalFrag = std::max(0, b.size - op.size);
        }
        res.logs.push_back("Allocated " + std::to_string(op.size) + " MB for " + op.processName + " in Block #" + std::to_string(bestIdx + 1));
    }

    int freeTotal = 0, largestFree = 0, freeCount = 0;
    for (const auto& b : res.blocks) {
        if (b.free) {
            freeTotal += b.size;
            largestFree = std::max(largestFree, b.size);
            ++freeCount;
        } else {
            res.usedMemory += b.size;
            res.allocatedPayload += b.requestedSize;
            res.internalFragmentation += b.internalFrag;
        }
    }
    res.availableMemory = freeTotal;
    res.externalFragmentation = (freeCount > 1) ? (freeTotal - largestFree) : 0;
    return res;
}

}  // namespace minios::mem
