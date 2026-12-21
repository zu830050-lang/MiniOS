#include "MemoryAllocators.h"
#include <algorithm>
#include <stdexcept>

namespace minios::mem {

// First-In First-Out (FIFO) Page Replacement: Replaces the oldest page loaded into frames
PageResult runFIFO(const std::vector<int>& refs, int frameCount) {
    PageResult res;
    res.algorithm = "FIFO";
    res.frameCount = std::max(1, frameCount);
    res.totalReferences = static_cast<int>(refs.size());

    std::vector<int> frames(res.frameCount, -1);
    int pointer = 0;

    for (size_t i = 0; i < refs.size(); ++i) {
        int page = refs[i];
        bool hit = std::find(frames.begin(), frames.end(), page) != frames.end();
        int replaced = -1;

        if (hit) {
            res.pageHits++;
        } else {
            res.pageFaults++;
            replaced = frames[pointer];
            frames[pointer] = page;
            pointer = (pointer + 1) % res.frameCount;
        }

        res.steps.push_back({static_cast<int>(i) + 1, page, hit, replaced, frames});
    }

    res.faultRatio = res.totalReferences > 0 ? static_cast<double>(res.pageFaults) / res.totalReferences : 0.0;
    res.hitRatio = res.totalReferences > 0 ? static_cast<double>(res.pageHits) / res.totalReferences : 0.0;
    return res;
}

static json::Value pageResultToJson(const PageResult& r) {
    json::Array stepsArr;
    for (const auto& s : r.steps) {
        json::Array frArr;
        for (int f : s.frames) frArr.push_back(json::Value(f));
        json::Object o;
        o["step"] = s.step;
        o["page"] = s.page;
        o["hit"] = s.hit;
        o["replacedPage"] = s.replacedPage;
        o["frames"] = json::Value(std::move(frArr));
        stepsArr.push_back(json::Value(std::move(o)));
    }
    json::Object out;
    out["algorithm"] = r.algorithm;
    out["frameCount"] = r.frameCount;
    out["totalReferences"] = r.totalReferences;
    out["pageFaults"] = r.pageFaults;
    out["pageHits"] = r.pageHits;
    out["faultRatio"] = r.faultRatio;
    out["hitRatio"] = r.hitRatio;
    out["steps"] = json::Value(std::move(stepsArr));
    return json::Value(std::move(out));
}

static void parsePagingInputs(const json::Value& payload, std::vector<int>& refs, int& frames) {
    frames = payload.get("frames").asInt(3);
    if (frames < 1 || frames > 16) {
        throw std::runtime_error("Number of frames must be between 1 and 16.");
    }
    const auto& rArr = payload.get("referenceString").asArray();
    if (rArr.empty()) {
        throw std::runtime_error("Reference string cannot be empty.");
    }
    for (const auto& v : rArr) {
        int pg = v.asInt(-1);
        if (pg < 0) throw std::runtime_error("Page numbers must be non-negative integers.");
        refs.push_back(pg);
    }
}

json::Value handlePagingRequest(const json::Value& payload) {
    std::vector<int> refs;
    int frames = 3;
    parsePagingInputs(payload, refs, frames);

    std::string algo = payload.get("algorithm").asString("FIFO");
    if (algo == "FIFO") return pageResultToJson(runFIFO(refs, frames));
    if (algo == "LRU") return pageResultToJson(runLRU(refs, frames));
    if (algo == "OPTIMAL") return pageResultToJson(runOptimal(refs, frames));
    throw std::runtime_error("Unsupported page replacement algorithm: " + algo);
}

json::Value handlePagingCompare(const json::Value& payload) {
    std::vector<int> refs;
    int frames = 3;
    parsePagingInputs(payload, refs, frames);

    json::Array arr;
    arr.push_back(pageResultToJson(runFIFO(refs, frames)));
    arr.push_back(pageResultToJson(runLRU(refs, frames)));
    arr.push_back(pageResultToJson(runOptimal(refs, frames)));

    json::Object out;
    out["frameCount"] = frames;
    out["results"] = json::Value(std::move(arr));
    return json::Value(std::move(out));
}

}  // namespace minios::mem
