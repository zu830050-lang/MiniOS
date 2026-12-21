#pragma once
#include "../common/JsonMini.h"
#include <string>
#include <vector>

namespace minios::mem {

struct MemoryBlock {
    int blockId = 0;
    int startAddr = 0;
    int size = 0;
    bool free = true;
    int pid = 0;
    std::string processName;
    int requestedSize = 0;
    int internalFrag = 0;
};

struct AllocOp {
    std::string type;  // "ALLOCATE" or "DEALLOCATE"
    int pid = 0;
    std::string processName;
    int size = 0;
};

struct ContiguousResult {
    std::string algorithm;
    std::string partitionMode;
    int totalMemory = 0;
    int usedMemory = 0;
    int allocatedPayload = 0;
    int availableMemory = 0;
    int internalFragmentation = 0;
    int externalFragmentation = 0;
    int allocationSuccesses = 0;
    int allocationFailures = 0;
    std::vector<MemoryBlock> blocks;
    std::vector<std::string> logs;
    std::vector<std::string> failedProcesses;
};

ContiguousResult runFirstFit(const std::vector<int>& initialBlocks, const std::vector<AllocOp>& ops, const std::string& partitionMode);
ContiguousResult runBestFit(const std::vector<int>& initialBlocks, const std::vector<AllocOp>& ops, const std::string& partitionMode);
ContiguousResult runWorstFit(const std::vector<int>& initialBlocks, const std::vector<AllocOp>& ops, const std::string& partitionMode);

json::Value handleContiguousRequest(const json::Value& payload);
json::Value handleContiguousCompare(const json::Value& payload);

struct PageStep {
    int step = 0;
    int page = 0;
    bool hit = false;
    int replacedPage = -1;
    std::vector<int> frames;  // -1 represents empty frame
};

struct PageResult {
    std::string algorithm;
    int frameCount = 3;
    int totalReferences = 0;
    int pageFaults = 0;
    int pageHits = 0;
    double faultRatio = 0.0;
    double hitRatio = 0.0;
    std::vector<PageStep> steps;
};

PageResult runFIFO(const std::vector<int>& refs, int frameCount);
PageResult runLRU(const std::vector<int>& refs, int frameCount);
PageResult runOptimal(const std::vector<int>& refs, int frameCount);

json::Value handlePagingRequest(const json::Value& payload);
json::Value handlePagingCompare(const json::Value& payload);

}  // namespace minios::mem
