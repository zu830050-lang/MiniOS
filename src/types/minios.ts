export type ModuleId =
  | 'dashboard'
  | 'process'
  | 'scheduling'
  | 'memory'
  | 'deadlock'
  | 'filesystem'
  | 'multithreading'
  | 'comparison'
  | 'learning'
  | 'history'
  | 'settings';

export type ProcessState = 'New' | 'Ready' | 'Running' | 'Waiting' | 'Terminated';

export interface ProcessRecord {
  pid: number;
  name: string;
  state: ProcessState;
  arrival_time: number;
  burst_time: number;
  remaining_time: number;
  priority: number;
  memory_mb: number;
  program_counter: string;
  created_at?: string;
  updated_at?: string;
}

export interface GanttSegment {
  pid: number;
  name: string;
  start: number;
  end: number;
  isIdle: boolean;
}

export interface ScheduleMetric {
  pid: number;
  name: string;
  arrivalTime: number;
  burstTime: number;
  priority: number;
  firstStartTime: number;
  completionTime: number;
  turnaroundTime: number;
  waitingTime: number;
  responseTime: number;
}

export interface ScheduleResult {
  algorithm: string;
  timeQuantum: number;
  gantt: GanttSegment[];
  metrics: ScheduleMetric[];
  executionOrder: number[];
  avgTurnaroundTime: number;
  avgWaitingTime: number;
  avgResponseTime: number;
  cpuUtilization: number;
  throughput: number;
  totalTime: number;
  idleTime: number;
}

export interface MemoryBlock {
  blockId: number;
  startAddr: number;
  size: number;
  free: boolean;
  pid: number;
  processName: string;
  requestedSize: number;
  internalFrag: number;
}

export interface ContiguousResult {
  algorithm: string;
  partitionMode: string;
  totalMemory: number;
  usedMemory: number;
  allocatedPayload: number;
  availableMemory: number;
  internalFragmentation: number;
  externalFragmentation: number;
  allocationSuccesses: number;
  allocationFailures: number;
  blocks: MemoryBlock[];
  logs: string[];
  failedProcesses: string[];
}

export interface PageStep {
  step: number;
  page: number;
  hit: boolean;
  replacedPage: number;
  frames: number[];
}

export interface PageResult {
  algorithm: string;
  frameCount: number;
  totalReferences: number;
  pageFaults: number;
  pageHits: number;
  faultRatio: number;
  hitRatio: number;
  steps: PageStep[];
}

export interface BankerStep {
  step: number;
  process: string;
  processIndex: number;
  workBefore: number[];
  need: number[];
  canExecute: boolean;
  workAfter: number[];
  explanation: string;
}

export interface BankersResult {
  safe: boolean;
  safeSequence: string[];
  available: number[];
  allocation: number[][];
  maximum: number[][];
  need: number[][];
  steps: BankerStep[];
  requestStatus: string;
  requestMessage: string;
}

export interface DetectionEdge {
  from: string;
  to: string;
  type: 'ALLOCATION' | 'REQUEST';
  count: number;
  deadlocked: boolean;
}

export interface DeadlockDetectionResult {
  deadlockDetected: boolean;
  deadlockedProcesses: string[];
  completedOrder: string[];
  finalWork: number[];
  edges: DetectionEdge[];
}

export interface VirtualDirectory {
  id: number;
  name: string;
  parent_id: number | null;
  path: string;
  created_at: string;
}

export interface VirtualFile {
  id: number;
  directory_id: number;
  directory_path: string;
  name: string;
  file_type: string;
  content: string;
  size_bytes: number;
  created_at: string;
  updated_at: string;
}

export interface DiskBlockMeta {
  blockId: number;
  used: boolean;
  fileId: number;
  fileName: string;
  role: 'FREE' | 'DATA' | 'INDEX';
  nextBlock: number;
}

export interface FileAllocationEntry {
  id: number;
  name: string;
  blocksNeeded: number;
  allocated: boolean;
  indexBlock: number;
  dataBlocks: number[];
}

export interface FileAllocationMap {
  strategy: string;
  totalBlocks: number;
  blockSizeKB: number;
  usedBlocks: number;
  freeBlocks: number;
  utilizationPercent: number;
  diskMap: DiskBlockMeta[];
  fileAllocations: FileAllocationEntry[];
  errors: string[];
}

export interface ActivityLog {
  id: number;
  module: string;
  event_type: string;
  message: string;
  severity: 'info' | 'success' | 'warning' | 'error';
  created_at: string;
}

export interface HistoryItem {
  id: number;
  module: string;
  algorithm: string;
  title: string;
  input_json: string;
  output_json: string;
  summary: string;
  created_at: string;
}

export interface DashboardResponse {
  ok: boolean;
  cppEngine: { available: boolean; path: string };
  metrics: {
    totalProcesses: number;
    runningProcesses: number;
    readyProcesses: number;
    waitingProcesses: number;
    newProcesses: number;
    terminatedProcesses: number;
    simulatedCpuPct: number;
    totalMemoryMB: number;
    usedMemoryMB: number;
    availableMemoryMB: number;
    activeThreads: number;
    totalThreadsSpawned: number;
    virtualFileCount: number;
    virtualDirCount: number;
    virtualDiskUsedBytes: number;
  };
  recentScheduling: Array<{
    id: number;
    algorithm: string;
    cpu_utilization: number;
    avg_waiting_time: number;
    avg_turnaround_time: number;
    created_at: string;
  }>;
  recentMemory: Array<{
    id: number;
    mode: string;
    algorithm: string;
    total_memory: number;
    used_memory: number;
    internal_frag: number;
    external_frag: number;
    page_faults: number;
    page_hits: number;
    created_at: string;
  }>;
  recentThreads: Array<{
    mode: string;
    num_threads: number;
    synchronized: number;
    expected_value: number;
    actual_value: number;
    created_at: string;
  }>;
  activityLogs: ActivityLog[];
}

export interface WindowState {
  id: ModuleId;
  title: string;
  isOpen: boolean;
  isMinimized: boolean;
  isMaximized: boolean;
  zIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
}
