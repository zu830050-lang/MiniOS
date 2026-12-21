@echo off
cd /d "%~dp0"
if not exist bin mkdir bin
g++ -std=c++20 -O2 -Wall -Wextra -pthread -I. ^
  main.cpp ^
  process-management/ProcessManager.cpp ^
  cpu-scheduling/FCFS.cpp ^
  cpu-scheduling/SJF.cpp ^
  cpu-scheduling/SRTF.cpp ^
  cpu-scheduling/Priority.cpp ^
  cpu-scheduling/RoundRobin.cpp ^
  memory-management/FirstFit.cpp ^
  memory-management/BestFit.cpp ^
  memory-management/WorstFit.cpp ^
  memory-management/FIFO.cpp ^
  memory-management/LRU.cpp ^
  memory-management/Optimal.cpp ^
  deadlock-management/BankersAlgorithm.cpp ^
  deadlock-management/DeadlockDetection.cpp ^
  file-system/FileAllocation.cpp ^
  multithreading/RaceConditionDemo.cpp ^
  multithreading/ProducerConsumer.cpp ^
  multithreading/SemaphoreDemo.cpp ^
  -o bin\minios_engine.exe
if %ERRORLEVEL% NEQ 0 exit /b %ERRORLEVEL%
echo Built cpp-engine\bin\minios_engine.exe successfully.
