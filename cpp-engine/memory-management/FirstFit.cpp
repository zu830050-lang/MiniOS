#include "MemoryAllocators.h"
#include <algorithm>
#include <numeric>
#include <stdexcept>

namespace minios::mem {

static std::vector<MemoryBlock> buildInitialBlocks(const std::vector<int>& sizes) {
    std::vector<MemoryBlock> blocks;
    int addr = 0;
    for (size_t i = 0; i < sizes.size(); ++i) {
        int sz = std::max(1, sizes[i]);
        MemoryBlock b;
        b.blockId = static_cast<int>(i) + 1;
        b.startAddr = addr;
        b.size = sz;
        b.free = true;
        blocks.push_back(std::move(b));
        addr += sz;
    }
    return blocks;
}

static void coalesceFreeBlocks(std::vector<MemoryBlock>& blocks) {
    std::vector<MemoryBlock> merged;
    for (const auto& b : blocks) {
        if (!merged.empty() && merged.back().free && b.free) {
            merged.back().size += b.size;
        } else {
            merged.push_back(b);
        }
    }
    for (size_t i = 0; i < merged.size(); ++i) {
        merged[i].blockId = static_cast<int>(i) + 1;
    }
    blocks = std::move(merged);
}

static ContiguousResult simulateWithSelector(
    const std::string& algo,
    const std::vector<int>& initialSizes,
    const std::vector<AllocOp>& ops,
    const std::string& partitionMode,
    int (*selectBlock)(const std::vector<MemoryBlock>&, int reqSize)
) {
    ContiguousResult res;
    res.algorithm = algo;
    res.partitionMode = partitionMode;
    res.blocks = buildInitialBlocks(initialSizes);
    for (const auto& b : res.blocks) res.totalMemory += b.size;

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
            if (found && partitionMode == "dynamic") {
                coalesceFreeBlocks(res.blocks);
            }
            res.logs.push_back(found
                ? ("Deallocated PID " + std::to_string(op.pid) + " (" + op.processName + ")")
                : ("PID " + std::to_string(op.pid) + " not found in memory"));
            continue;
        }

        // ALLOCATE
        int idx = selectBlock(res.blocks, op.size);
        if (idx == -1) {
            res.allocationFailures++;
            res.failedProcesses.push_back(op.processName + " (" + std::to_string(op.size) + " MB)");
            res.logs.push_back("FAILED to allocate " + std::to_string(op.size) + " MB for " + op.processName + " (no sufficiently large free block)");
            continue;
        }

        res.allocationSuccesses++;
        if (partitionMode == "dynamic" && res.blocks[idx].size > op.size) {
            MemoryBlock orig = res.blocks[idx];
            MemoryBlock alloc;
            alloc.blockId = orig.blockId;
            alloc.startAddr = orig.startAddr;
            alloc.size = op.size;
            alloc.free = false;
            alloc.pid = op.pid;
            alloc.processName = op.processName;
            alloc.requestedSize = op.size;
            alloc.internalFrag = 0;

            MemoryBlock rem;
            rem.blockId = orig.blockId + 1;
            rem.startAddr = orig.startAddr + op.size;
            rem.size = orig.size - op.size;
            rem.free = true;

            res.blocks[idx] = std::move(alloc);
            res.blocks.insert(res.blocks.begin() + idx + 1, std::move(rem));
            for (size_t i = 0; i < res.blocks.size(); ++i) {
                res.blocks[i].blockId = static_cast<int>(i) + 1;
            }
        } else {
            auto& b = res.blocks[idx];
            b.free = false;
            b.pid = op.pid;
            b.processName = op.processName;
            b.requestedSize = op.size;
            b.internalFrag = std::max(0, b.size - op.size);
        }
        res.logs.push_back("Allocated " + std::to_string(op.size) + " MB for " + op.processName + " in Block #" + std::to_string(idx + 1));
    }

    int freeTotal = 0;
    int largestFree = 0;
    for (const auto& b : res.blocks) {
        if (b.free) {
            freeTotal += b.size;
            largestFree = std::max(largestFree, b.size);
        } else {
            res.usedMemory += b.size;
            res.allocatedPayload += b.requestedSize;
            res.internalFragmentation += b.internalFrag;
        }
    }
    res.availableMemory = freeTotal;
    // External fragmentation: total free memory split across non-contiguous holes other than the largest hole (when >1 free block)
    int freeCount = 0;
    for (const auto& b : res.blocks) if (b.free) ++freeCount;
    res.externalFragmentation = (freeCount > 1) ? (freeTotal - largestFree) : 0;

    return res;
}

static int selectFirstFit(const std::vector<MemoryBlock>& blocks, int reqSize) {
    for (size_t i = 0; i < blocks.size(); ++i) {
        if (blocks[i].free && blocks[i].size >= reqSize) {
            return static_cast<int>(i);
        }
    }
    return -1;
}

ContiguousResult runFirstFit(const std::vector<int>& initialBlocks, const std::vector<AllocOp>& ops, const std::string& partitionMode) {
    return simulateWithSelector("FIRST_FIT", initialBlocks, ops, partitionMode, selectFirstFit);
}

static json::Value contiguousToJson(const ContiguousResult& r) {
    json::Array blocksArr;
    for (const auto& b : r.blocks) {
        json::Object o;
        o["blockId"] = b.blockId;
        o["startAddr"] = b.startAddr;
        o["size"] = b.size;
        o["free"] = b.free;
        o["pid"] = b.pid;
        o["processName"] = b.processName;
        o["requestedSize"] = b.requestedSize;
        o["internalFrag"] = b.internalFrag;
        blocksArr.push_back(json::Value(std::move(o)));
    }
    json::Array logsArr;
    for (const auto& l : r.logs) logsArr.push_back(json::Value(l));
    json::Array failArr;
    for (const auto& f : r.failedProcesses) failArr.push_back(json::Value(f));

    json::Object out;
    out["algorithm"] = r.algorithm;
    out["partitionMode"] = r.partitionMode;
    out["totalMemory"] = r.totalMemory;
    out["usedMemory"] = r.usedMemory;
    out["allocatedPayload"] = r.allocatedPayload;
    out["availableMemory"] = r.availableMemory;
    out["internalFragmentation"] = r.internalFragmentation;
    out["externalFragmentation"] = r.externalFragmentation;
    out["allocationSuccesses"] = r.allocationSuccesses;
    out["allocationFailures"] = r.allocationFailures;
    out["blocks"] = json::Value(std::move(blocksArr));
    out["logs"] = json::Value(std::move(logsArr));
    out["failedProcesses"] = json::Value(std::move(failArr));
    return json::Value(std::move(out));
}

static void parseContiguousInputs(const json::Value& payload, std::vector<int>& blocks, std::vector<AllocOp>& ops, std::string& mode) {
    mode = payload.get("partitionMode").asString("fixed");
    const auto& bArr = payload.get("blocks").asArray();
    if (bArr.empty()) {
        int total = std::max(64, payload.get("totalMemory").asInt(1024));
        blocks.push_back(total);
    } else {
        for (const auto& b : bArr) {
            int sz = b.asInt(0);
            if (sz <= 0) throw std::runtime_error("Memory block size must be positive.");
            blocks.push_back(sz);
        }
    }

    const auto& oArr = payload.get("operations").asArray();
    for (const auto& item : oArr) {
        AllocOp op;
        op.type = item.get("type").asString("ALLOCATE");
        op.pid = item.get("pid").asInt(1);
        op.processName = item.get("processName").asString("P" + std::to_string(op.pid));
        op.size = item.get("size").asInt(0);
        if (op.type == "ALLOCATE" && op.size <= 0) {
            throw std::runtime_error("Process memory request must be positive for " + op.processName);
        }
        ops.push_back(std::move(op));
    }
}

json::Value handleContiguousRequest(const json::Value& payload) {
    std::vector<int> blocks;
    std::vector<AllocOp> ops;
    std::string mode;
    parseContiguousInputs(payload, blocks, ops, mode);

    std::string algo = payload.get("algorithm").asString("FIRST_FIT");
    if (algo == "FIRST_FIT") return contiguousToJson(runFirstFit(blocks, ops, mode));
    if (algo == "BEST_FIT") return contiguousToJson(runBestFit(blocks, ops, mode));
    if (algo == "WORST_FIT") return contiguousToJson(runWorstFit(blocks, ops, mode));
    throw std::runtime_error("Unsupported contiguous allocation algorithm: " + algo);
}

json::Value handleContiguousCompare(const json::Value& payload) {
    std::vector<int> blocks;
    std::vector<AllocOp> ops;
    std::string mode;
    parseContiguousInputs(payload, blocks, ops, mode);

    json::Array arr;
    arr.push_back(contiguousToJson(runFirstFit(blocks, ops, mode)));
    arr.push_back(contiguousToJson(runBestFit(blocks, ops, mode)));
    arr.push_back(contiguousToJson(runWorstFit(blocks, ops, mode)));

    json::Object out;
    out["partitionMode"] = mode;
    out["results"] = json::Value(std::move(arr));
    return json::Value(std::move(out));
}

}  // namespace minios::mem
