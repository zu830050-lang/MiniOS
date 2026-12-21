import React, { useState } from 'react';
import { ArrowUpRight, BookOpen } from 'lucide-react';
import { useOS } from '../../context/OSContext';
import type { ModuleId } from '../../types/minios';

interface LessonTopic {
  id: string;
  title: string;
  targetModule: ModuleId;
  complexity: string;
  introduction: {
    what: string;
    why: string;
  };
  explanation: {
    howItWorks: string[];
    pros: string[];
    cons: string[];
  };
  interactivePrompt: string;
  example: {
    input: string;
    stepByStep: string[];
    output: string;
  };
}

const LESSONS: LessonTopic[] = [
  {
    id: 'process-pcb',
    title: 'Process Management & 5-State PCB Model',
    targetModule: 'process',
    complexity: 'O(1) queue dispatch / state transition',
    introduction: {
      what: 'A process is a program in execution. The OS tracks every process using a Process Control Block (PCB) storing PID, state, Program Counter, CPU registers, priority, and memory limits.',
      why: 'Without PCBs and well-defined states (New, Ready, Running, Waiting, Terminated), the kernel could not pause a process during an I/O wait or switch the CPU cleanly between programs.',
    },
    explanation: {
      howItWorks: [
        'New -> Ready: Long-term scheduler admits the program and places its PCB in the Ready Queue.',
        'Ready -> Running: Short-term scheduler (Dispatcher) assigns a CPU core to the process.',
        'Running -> Waiting: Process issues a blocking I/O request and yields the CPU.',
        'Waiting -> Ready: Hardware interrupt signals I/O completion.',
        'Running -> Terminated: Process finishes execution or is aborted, freeing memory.',
      ],
      pros: ['Clean isolation between concurrent programs', 'Enables preemptive multitasking'],
      cons: ['Context switching PCBs incurs register save/restore overhead'],
    },
    interactivePrompt: 'Open Task Manager, spawn a process, and click "Animate Lifecycle" to watch transitions.',
    example: {
      input: 'PID 105 (compiler_job), Burst = 4, I/O interrupt at t=2',
      stepByStep: [
        't=0: Created in New state -> Admitted to Ready Queue.',
        't=1: Dispatched to Running; Program Counter advances.',
        't=2: Requests disk read -> transitions to Waiting.',
        't=4: Disk interrupt arrives -> returns to Ready, then Running -> Terminated.',
      ],
      output: 'PCB cleanly transitions through all 5 states and releases allocated memory.',
    },
  },
  {
    id: 'cpu-rr',
    title: 'CPU Scheduling: FCFS, SJF, SRTF, Priority & Round Robin',
    targetModule: 'scheduling',
    complexity: 'FCFS O(n log n) · SJF/SRTF O(n²) or O(n log n) heap · RR O(n + total_slices)',
    introduction: {
      what: 'CPU Scheduling selects which Ready process runs next on the CPU core to maximize utilization and minimize waiting/response times.',
      why: 'Interactive workloads require fast Response Time (Round Robin), while batch workloads minimize average Waiting Time (SJF/SRTF).',
    },
    explanation: {
      howItWorks: [
        'Compute Completion Time (CT) from the Gantt timeline.',
        'Turnaround Time (TAT) = CT − Arrival Time (AT).',
        'Waiting Time (WT) = TAT − Burst Time (BT).',
        'Response Time (RT) = First CPU Start Time − AT.',
        'Round Robin runs each process for at most Time Quantum q before rotating it to the back of the Ready Queue.',
      ],
      pros: ['SJF/SRTF provably minimize average waiting time', 'Round Robin guarantees starvation-free fair sharing'],
      cons: ['FCFS suffers from the Convoy Effect', 'Priority scheduling can starve low-priority tasks without aging'],
    },
    interactivePrompt: 'Open CPU Scheduler or Comparison Engine to benchmark all 6 C++ schedulers on identical inputs.',
    example: {
      input: 'P1(AT=0, BT=5), P2(AT=1, BT=3), Round Robin Quantum q=2',
      stepByStep: [
        't=0..2: P1 runs for 2 units (remaining=3). P2 arrives at t=1.',
        't=2..4: P2 runs for 2 units (remaining=1). P1 re-enters Ready Queue.',
        't=4..6: P1 runs for 2 units (remaining=1).',
        't=6..7: P2 finishes (CT=7, TAT=6, WT=3).',
        't=7..8: P1 finishes (CT=8, TAT=8, WT=3).',
      ],
      output: 'Avg WT = 3.00, Avg TAT = 7.00, Avg RT = 0.50.',
    },
  },
  {
    id: 'memory-fit-paging',
    title: 'Memory Management: Contiguous Allocation & Page Replacement',
    targetModule: 'memory',
    complexity: 'Fit Algorithms O(blocks) · LRU/FIFO O(refs × frames)',
    introduction: {
      what: 'Memory Management partitions RAM for processes (First/Best/Worst Fit) and manages Virtual Memory frames when physical RAM fills up (FIFO, LRU, Optimal).',
      why: 'Efficient placement prevents premature allocation failures and reduces internal/external fragmentation and costly disk page faults.',
    },
    explanation: {
      howItWorks: [
        'First Fit picks the first free block >= request; Best Fit picks the smallest sufficient block; Worst Fit picks the largest block.',
        'Internal Fragmentation = wasted space inside an allocated fixed partition (BlockSize − RequestedSize).',
        'External Fragmentation = total free space is enough, but scattered in non-contiguous holes.',
        'LRU evicts the page unused for the longest time; Optimal evicts the page needed farthest in the future.',
      ],
      pros: ['Paging eliminates external fragmentation completely', 'LRU closely approximates Optimal in practice'],
      cons: ["FIFO can suffer from Belady's Anomaly", 'Optimal requires future reference knowledge'],
    },
    interactivePrompt: 'Open Memory Manager to test both the Physical Memory Map and step-by-step Page Frames.',
    example: {
      input: 'Reference string: 7, 0, 1, 2, 0, 3, 0, 4 with 3 frames',
      stepByStep: [
        'Load 7 -> Fault [7, -, -]',
        'Load 0 -> Fault [7, 0, -]',
        'Load 1 -> Fault [7, 0, 1]',
        'Load 2 (evicts 7 in FIFO/LRU) -> Fault [2, 0, 1]',
        'Access 0 -> Hit! No eviction.',
      ],
      output: 'LRU & Optimal achieve significantly fewer faults than FIFO as string length grows.',
    },
  },
  {
    id: 'deadlock-bankers',
    title: "Deadlock Avoidance: Banker's Algorithm Step-by-Step",
    targetModule: 'deadlock',
    complexity: 'O(m × n²) where n = processes, m = resource types',
    introduction: {
      what: "Banker's Algorithm tests whether granting a resource request leaves the OS in a Safe State where every process can still finish without deadlock.",
      why: 'Rather than discovering deadlocks after processes freeze, the OS refuses unsafe allocations proactively.',
    },
    explanation: {
      howItWorks: [
        'Step 1: Compute Need[i][j] = Maximum[i][j] − Allocation[i][j].',
        'Step 2: Initialize Work = Available and Finish[i] = false.',
        'Step 3: Find an unfinished process P_i whose Need[i] <= Work.',
        'Step 4: Simulate P_i completing and releasing its resources: Work = Work + Allocation[i], Finish[i] = true.',
        'Step 5: Repeat until all processes finish (SAFE) or none can proceed (UNSAFE).',
      ],
      pros: ['Prevents deadlock dynamically before allocation', 'Handles multi-instance resources cleanly'],
      cons: ['Requires processes to declare Maximum demand upfront'],
    },
    interactivePrompt: "Open Deadlock Manager, load the Safe Preset, and step through Banker's Safety Trace.",
    example: {
      input: 'Available=[3,3,2], P1 Alloc=[2,0,0], Max=[3,2,2]',
      stepByStep: [
        'Compute P1 Need = Max − Alloc = [3-2, 2-0, 2-0] = [1, 2, 2].',
        'Check Need [1,2,2] <= Work [3,3,2] -> True! P1 can execute.',
        'P1 finishes and releases [2,0,0] -> new Work = [5,3,2].',
        'Continue checking P3, P4, P0, P2 until all 5 finish.',
      ],
      output: 'Safe Sequence: P1 -> P3 -> P4 -> P0 -> P2 (System is SAFE).',
    },
  },
  {
    id: 'vfs-allocation',
    title: 'Virtual File System & Disk Block Allocation',
    targetModule: 'filesystem',
    complexity: 'Contiguous O(1) random access · Linked O(n) · Indexed O(1) via index block',
    introduction: {
      what: 'A File System organizes bytes into named files and hierarchical directories mapped onto fixed-size disk blocks.',
      why: 'Choosing between Contiguous, Linked, and Indexed allocation balances sequential speed, random-access speed, and external fragmentation.',
    },
    explanation: {
      howItWorks: [
        'Contiguous: Stores file blocks consecutively; fast sequential/random reads, but suffers external fragmentation.',
        'Linked: Each block stores a pointer to the next block; zero external fragmentation, but slow random seeks.',
        'Indexed: Allocates one Index Block holding pointers to all data blocks; fast random access without contiguous constraint.',
      ],
      pros: ['Indexed allocation supports direct access without external fragmentation'],
      cons: ['Indexed allocation consumes an extra metadata block even for tiny files'],
    },
    interactivePrompt: 'Open File Explorer and toggle between CONTIGUOUS, LINKED, and INDEXED to watch blocks reorganize.',
    example: {
      input: '12 KB file on a 4 KB block disk (needs 3 data blocks)',
      stepByStep: [
        'Contiguous: Finds 3 adjacent free blocks [0, 1, 2].',
        'Linked: Picks any 3 free blocks where block 0 points -> 1 -> 2 -> -1.',
        'Indexed: Reserves 1 Index Block (e.g. block 0) storing [1, 2, 3].',
      ],
      output: 'Indexed uses 4 total blocks (1 index + 3 data) vs 3 blocks in Contiguous/Linked.',
    },
  },
  {
    id: 'multithreading-sync',
    title: 'Multithreading, Race Conditions, Mutexes & Semaphores',
    targetModule: 'multithreading',
    complexity: 'Critical Section serialization O(1) lock acquire/release',
    introduction: {
      what: 'Threads within a process share memory. Without synchronization, interleaved read-modify-write instructions corrupt shared data (Race Condition).',
      why: 'Mutexes, condition variables, and counting semaphores enforce mutual exclusion and coordinate Producer-Consumer pipelines safely.',
    },
    explanation: {
      howItWorks: [
        'Race Condition: Thread A reads counter=5, yields, Thread B reads counter=5, both write 6 — one update is lost!',
        'std::mutex: Ensures only one thread enters the critical section at a time.',
        'std::condition_variable: Puts producers to sleep when buffer is full and consumers to sleep when empty without busy-waiting.',
        'std::counting_semaphore(N): Permits up to N concurrent threads inside a resource pool.',
      ],
      pros: ['Zero lost updates', 'CPU-efficient blocking via condition variables'],
      cons: ['Improper lock ordering can cause deadlocks'],
    },
    interactivePrompt: 'Open Multithreading Lab and run "Without Mutex" vs "With std::mutex" on live C++ threads.',
    example: {
      input: '4 C++ std::thread workers × 300 increments = 1200 expected',
      stepByStep: [
        'Unsynchronized mode: Multiple threads read stale sharedCounter before writing -> actual counter < 1200.',
        'Synchronized mode: std::lock_guard<std::mutex> serializes increments -> actual counter == 1200 every time.',
      ],
      output: 'Mutex eliminates lost updates completely across concurrent threads.',
    },
  },
];

export function LearningModeModule() {
  const { openModule } = useOS();
  const [selectedId, setSelectedId] = useState(LESSONS[0].id);
  const lesson = LESSONS.find((l) => l.id === selectedId) ?? LESSONS[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-4 space-y-2">
        <div className="pb-2 border-b border-[var(--win-border)]">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[var(--win-accent)]" /> OS Learning Curriculum
          </h3>
          <p className="text-[11px] text-[var(--win-text-secondary)]">Select an OS concept to study and simulate</p>
        </div>
        <div className="space-y-1.5">
          {LESSONS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
              className={`w-full text-left p-3 rounded-xl border text-xs transition-colors ${
                item.id === lesson.id
                  ? 'border-[var(--win-accent)] bg-[var(--win-accent-soft)] text-[var(--win-text-primary)]'
                  : 'border-[var(--win-border)] bg-[var(--win-surface)] hover:bg-[var(--win-surface-hover)] text-[var(--win-text-primary)]'
              }`}
            >
              <div className="font-semibold">
                {String(idx + 1).padStart(2, '0')}. {item.title}
              </div>
              <div className="text-[11px] text-[var(--win-text-secondary)] mt-0.5 font-mono">{item.complexity}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="lg:col-span-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--win-border)]">
          <div>
            <h3 className="text-base font-semibold text-[var(--win-text-primary)]">{lesson.title}</h3>
            <div className="text-xs text-[var(--win-text-secondary)] font-mono">Time Complexity: {lesson.complexity}</div>
          </div>
          <button
            type="button"
            onClick={() => openModule(lesson.targetModule)}
            className="px-3.5 py-2 rounded-lg win-accent-bg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
          >
            Launch Simulator <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-2">
          <h4 className="text-xs font-semibold text-[var(--win-accent)]">1. Concept Introduction</h4>
          <p className="text-xs text-[var(--win-text-primary)] leading-relaxed">
            <strong>What it does:</strong> {lesson.introduction.what}
          </p>
          <p className="text-xs text-[var(--win-text-secondary)] leading-relaxed">
            <strong>Why it is needed:</strong> {lesson.introduction.why}
          </p>
        </div>

        <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-3">
          <h4 className="text-xs font-semibold text-[var(--win-accent)]">2. Algorithm Explanation</h4>
          <ol className="list-decimal list-inside space-y-1 text-xs text-[var(--win-text-primary)]">
            {lesson.explanation.howItWorks.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--win-border)] text-xs">
            <div>
              <span className="font-semibold text-[var(--win-success)] block mb-1">Advantages</span>
              <ul className="space-y-0.5 text-[var(--win-text-secondary)]">
                {lesson.explanation.pros.map((p, i) => (
                  <li key={i}>• {p}</li>
                ))}
              </ul>
            </div>
            <div>
              <span className="font-semibold text-[var(--win-warning)] block mb-1">Disadvantages</span>
              <ul className="space-y-0.5 text-[var(--win-text-secondary)]">
                {lesson.explanation.cons.map((c, i) => (
                  <li key={i}>• {c}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-[var(--win-accent)]/35 bg-[var(--win-accent-soft)] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h4 className="text-xs font-semibold text-[var(--win-accent)]">3. Interactive Simulation</h4>
            <p className="text-xs text-[var(--win-text-primary)]">{lesson.interactivePrompt}</p>
          </div>
          <button
            type="button"
            onClick={() => openModule(lesson.targetModule)}
            className="px-3 py-1.5 rounded-lg win-accent-bg text-xs font-medium"
          >
            Open Interactive Lab
          </button>
        </div>

        <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-2">
          <h4 className="text-xs font-semibold text-[var(--win-accent)]">4. Worked Example &amp; Analysis</h4>
          <div className="text-xs font-mono bg-[var(--win-surface-secondary)] p-2.5 rounded-lg border border-[var(--win-border)]">
            Input: {lesson.example.input}
          </div>
          <div className="space-y-1 text-xs text-[var(--win-text-secondary)]">
            {lesson.example.stepByStep.map((s, i) => (
              <div key={i}>• {s}</div>
            ))}
          </div>
          <div className="text-xs font-semibold text-[var(--win-success)] pt-1">
            Output: {lesson.example.output}
          </div>
        </div>
      </div>
    </div>
  );
}
