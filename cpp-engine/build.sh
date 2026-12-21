#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p bin
g++ -std=c++20 -O2 -Wall -Wextra -pthread -I. \
  main.cpp \
  process-management/ProcessManager.cpp \
  cpu-scheduling/FCFS.cpp \
  cpu-scheduling/SJF.cpp \
  cpu-scheduling/SRTF.cpp \
  cpu-scheduling/Priority.cpp \
  cpu-scheduling/RoundRobin.cpp \
  memory-management/FirstFit.cpp \
  memory-management/BestFit.cpp \
  memory-management/WorstFit.cpp \
  memory-management/FIFO.cpp \
  memory-management/LRU.cpp \
  memory-management/Optimal.cpp \
  deadlock-management/BankersAlgorithm.cpp \
  deadlock-management/DeadlockDetection.cpp \
  file-system/FileAllocation.cpp \
  multithreading/RaceConditionDemo.cpp \
  multithreading/ProducerConsumer.cpp \
  multithreading/SemaphoreDemo.cpp \
  -o bin/minios_engine
echo "Built cpp-engine/bin/minios_engine successfully."
