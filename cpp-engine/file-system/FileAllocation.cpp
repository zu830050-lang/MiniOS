#include "FileAllocation.h"
#include <algorithm>
#include <cmath>
#include <stdexcept>
#include <string>
#include <vector>

namespace minios::fs {

json::Value simulateFileAllocation(const json::Value& payload) {
    int totalBlocks = std::clamp(payload.get("totalBlocks").asInt(64), 16, 256);
    int blockSizeKB = std::max(1, payload.get("blockSizeKB").asInt(4));
    std::string strategy = payload.get("strategy").asString("CONTIGUOUS");

    struct BlockMeta {
        int blockId = 0;
        bool used = false;
        int fileId = 0;
        std::string fileName;
        std::string role = "FREE";  // FREE, DATA, INDEX
        int nextBlock = -1;
    };

    std::vector<BlockMeta> disk(totalBlocks);
    for (int i = 0; i < totalBlocks; ++i) disk[i].blockId = i;

    const auto& filesArr = payload.get("files").asArray();
    json::Array fileAllocations;
    json::Array errors;

    int usedBlocks = 0;
    for (const auto& f : filesArr) {
        int fid = f.get("id").asInt(0);
        std::string name = f.get("name").asString("file");
        int sizeBytes = std::max(1, f.get("sizeBytes").asInt(blockSizeKB * 1024));
        int blocksNeeded = std::max(1, static_cast<int>(std::ceil(static_cast<double>(sizeBytes) / (blockSizeKB * 1024.0))));

        std::vector<int> allocatedData;
        int indexBlock = -1;
        bool ok = false;

        if (strategy == "CONTIGUOUS") {
            int runStart = -1;
            int runLen = 0;
            for (int i = 0; i < totalBlocks; ++i) {
                if (!disk[i].used) {
                    if (runStart == -1) runStart = i;
                    runLen++;
                    if (runLen == blocksNeeded) {
                        ok = true;
                        break;
                    }
                } else {
                    runStart = -1;
                    runLen = 0;
                }
            }
            if (ok) {
                for (int k = 0; k < blocksNeeded; ++k) {
                    int b = runStart + k;
                    disk[b].used = true;
                    disk[b].fileId = fid;
                    disk[b].fileName = name;
                    disk[b].role = "DATA";
                    allocatedData.push_back(b);
                    usedBlocks++;
                }
            }
        } else if (strategy == "LINKED") {
            std::vector<int> freeList;
            for (int i = 0; i < totalBlocks && static_cast<int>(freeList.size()) < blocksNeeded; ++i) {
                if (!disk[i].used) freeList.push_back(i);
            }
            if (static_cast<int>(freeList.size()) == blocksNeeded) {
                ok = true;
                for (size_t k = 0; k < freeList.size(); ++k) {
                    int b = freeList[k];
                    disk[b].used = true;
                    disk[b].fileId = fid;
                    disk[b].fileName = name;
                    disk[b].role = "DATA";
                    disk[b].nextBlock = (k + 1 < freeList.size()) ? freeList[k + 1] : -1;
                    allocatedData.push_back(b);
                    usedBlocks++;
                }
            }
        } else if (strategy == "INDEXED") {
            int totalNeeded = blocksNeeded + 1;  // 1 index block + N data blocks
            std::vector<int> freeList;
            for (int i = 0; i < totalBlocks && static_cast<int>(freeList.size()) < totalNeeded; ++i) {
                if (!disk[i].used) freeList.push_back(i);
            }
            if (static_cast<int>(freeList.size()) == totalNeeded) {
                ok = true;
                indexBlock = freeList[0];
                disk[indexBlock].used = true;
                disk[indexBlock].fileId = fid;
                disk[indexBlock].fileName = name;
                disk[indexBlock].role = "INDEX";
                usedBlocks++;

                for (size_t k = 1; k < freeList.size(); ++k) {
                    int b = freeList[k];
                    disk[b].used = true;
                    disk[b].fileId = fid;
                    disk[b].fileName = name;
                    disk[b].role = "DATA";
                    allocatedData.push_back(b);
                    usedBlocks++;
                }
            }
        } else {
            throw std::runtime_error("Unknown file allocation strategy: " + strategy);
        }

        if (!ok) {
            errors.push_back(json::Value("Insufficient disk space or contiguous run for " + name + " (" + std::to_string(blocksNeeded) + " blocks needed)"));
        }

        json::Array blkArr;
        for (int b : allocatedData) blkArr.push_back(json::Value(b));

        json::Object fa;
        fa["id"] = fid;
        fa["name"] = name;
        fa["blocksNeeded"] = blocksNeeded;
        fa["allocated"] = ok;
        fa["indexBlock"] = indexBlock;
        fa["dataBlocks"] = json::Value(std::move(blkArr));
        fileAllocations.push_back(json::Value(std::move(fa)));
    }

    json::Array diskArr;
    for (const auto& d : disk) {
        json::Object o;
        o["blockId"] = d.blockId;
        o["used"] = d.used;
        o["fileId"] = d.fileId;
        o["fileName"] = d.fileName;
        o["role"] = d.role;
        o["nextBlock"] = d.nextBlock;
        diskArr.push_back(json::Value(std::move(o)));
    }

    json::Object out;
    out["strategy"] = strategy;
    out["totalBlocks"] = totalBlocks;
    out["blockSizeKB"] = blockSizeKB;
    out["usedBlocks"] = usedBlocks;
    out["freeBlocks"] = totalBlocks - usedBlocks;
    out["utilizationPercent"] = (static_cast<double>(usedBlocks) / static_cast<double>(totalBlocks)) * 100.0;
    out["diskMap"] = json::Value(std::move(diskArr));
    out["fileAllocations"] = json::Value(std::move(fileAllocations));
    out["errors"] = json::Value(std::move(errors));
    return json::Value(std::move(out));
}

}  // namespace minios::fs
