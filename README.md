# MiniOS — Interactive Operating System Simulator

MiniOS is a desktop-style Operating System simulator built with React, Tailwind CSS, Recharts, Express.js, SQLite, and a native C++20 algorithm engine.

## Architecture

`React Frontend -> Express REST API -> child_process.spawn (minios_engine C++20) -> JSON -> Recharts & Interactive Visualizers`

All persistent data (processes, simulation history, virtual file system, settings, and activity logs) is stored in SQLite (`minios.db`).

## Modules

1. **Process Management**: Process creation, PCB inspector, 5-state lifecycle diagram (`New`, `Ready`, `Running`, `Waiting`, `Terminated`).
2. **CPU Scheduling (C++)**: `FCFS`, `SJF`, `SRTF`, `Priority (NP & P)`, `Round Robin`, interactive Gantt chart.
3. **Memory Management (C++)**: Contiguous allocation (`First Fit`, `Best Fit`, `Worst Fit`) + Virtual Memory paging (`FIFO`, `LRU`, `Optimal`).
4. **Deadlock Management (C++)**: Banker's Algorithm with step-by-step trace, Deadlock Detection, Resource Allocation Graph, Prevention concepts.
5. **Virtual File System (SQLite + C++)**: Directory tree, file editor, `Contiguous`, `Linked`, and `Indexed` 64-block disk allocation.
6. **Multithreading & Synchronization (C++20)**: Real `std::thread`, `std::mutex` race condition demo, `std::condition_variable` Producer-Consumer, and `std::counting_semaphore`.
7. **System Monitor, Comparison Engine & Learning Mode**: Live simulated metrics, side-by-side Recharts benchmarks, saved history replay, and 4-stage student guides.

## Local Setup

```bash
npm install
make -C cpp-engine   # or cpp-engine\build.bat on Windows
npm run dev
```
