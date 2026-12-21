# MiniOS Native C++20 Algorithm Engine

All core Operating System algorithms in MiniOS are implemented in native C++20 and compiled into a standalone binary (`cpp-engine/bin/minios_engine` on Linux/macOS or `cpp-engine/bin/minios_engine.exe` on Windows).

## Architecture

`React Frontend -> Express REST API -> Node child_process.spawn -> minios_engine (C++20) -> JSON -> React Visualization`

## Compilation Instructions

### Linux / macOS (GCC 10+ or Clang 14+)
```bash
make -C cpp-engine
# or
bash cpp-engine/build.sh
```

### Windows (MinGW-w64 g++ 10+)
```cmd
cpp-engine\build.bat
```

## Supported Actions (JSON over stdin/stdout)
- `process_lifecycle`
- `schedule_run` (`FCFS`, `SJF`, `SRTF`, `PRIORITY_NP`, `PRIORITY_P`, `RR`)
- `schedule_compare`
- `memory_contiguous` (`FIRST_FIT`, `BEST_FIT`, `WORST_FIT`)
- `memory_contiguous_compare`
- `memory_paging` (`FIFO`, `LRU`, `OPTIMAL`)
- `memory_paging_compare`
- `deadlock_bankers`
- `deadlock_detection`
- `fs_allocate` (`CONTIGUOUS`, `LINKED`, `INDEXED`)
- `thread_race` (real `std::thread` + `std::mutex`)
- `thread_producer_consumer` (real `std::thread` + `std::mutex` + `std::condition_variable`)
- `thread_semaphore` (real C++20 `std::counting_semaphore`)
