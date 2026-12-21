import type {
  BankersResult,
  ContiguousResult,
  DashboardResponse,
  DeadlockDetectionResult,
  FileAllocationMap,
  HistoryItem,
  PageResult,
  ProcessRecord,
  ProcessState,
  ScheduleResult,
  VirtualDirectory,
  VirtualFile,
} from '../types/minios';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = (await res.json()) as T & { ok?: boolean; error?: string };
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export const api = {
  getHealth: () =>
    request<{ ok: boolean; cppEngine: { available: boolean; path: string }; database: string }>('/api/health'),

  getSettings: () => request<{ ok: boolean; settings: Record<string, string> }>('/api/settings'),
  saveSettings: (settings: Record<string, string>) =>
    request<{ ok: boolean }>('/api/settings', { method: 'PUT', body: JSON.stringify(settings) }),

  // Process Management
  getProcesses: () => request<{ ok: boolean; processes: ProcessRecord[] }>('/api/processes'),
  createProcess: (payload: { name: string; arrivalTime: number; burstTime: number; priority: number; memoryMb: number }) =>
    request<{ ok: boolean; process: ProcessRecord }>('/api/processes', { method: 'POST', body: JSON.stringify(payload) }),
  transitionProcess: (pid: number, state: ProcessState) =>
    request<{ ok: boolean; process: ProcessRecord }>(`/api/processes/${pid}/state`, {
      method: 'PATCH',
      body: JSON.stringify({ state }),
    }),
  getProcessLifecycle: (pid: number, simulateIO = true) =>
    request<{
      ok: boolean;
      trace: {
        pid: number;
        name: string;
        steps: Array<{ step: number; time: number; fromState: string; toState: string; reason: string; remainingTime: number }>;
      };
    }>(`/api/processes/${pid}/lifecycle`, { method: 'POST', body: JSON.stringify({ simulateIO }) }),
  deleteProcess: (pid: number) => request<{ ok: boolean }>(`/api/processes/${pid}`, { method: 'DELETE' }),
  resetProcesses: () => request<{ ok: boolean; processes: ProcessRecord[] }>('/api/processes/reset', { method: 'POST' }),

  // CPU Scheduling
  runScheduling: (payload: {
    algorithm: string;
    timeQuantum: number;
    processes: Array<{ pid: number; name: string; arrivalTime: number; burstTime: number; priority: number }>;
  }) =>
    request<{ ok: boolean; result: ScheduleResult; historyId: number }>('/api/scheduling/run', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  compareScheduling: (payload: {
    timeQuantum: number;
    processes: Array<{ pid: number; name: string; arrivalTime: number; burstTime: number; priority: number }>;
  }) =>
    request<{ ok: boolean; comparison: { timeQuantum: number; results: ScheduleResult[] } }>('/api/scheduling/compare', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Memory Management
  runContiguousMemory: (payload: {
    algorithm: string;
    partitionMode: string;
    blocks: number[];
    operations: Array<{ type: 'ALLOCATE' | 'DEALLOCATE'; pid: number; processName: string; size: number }>;
  }) =>
    request<{ ok: boolean; result: ContiguousResult; historyId: number }>('/api/memory/allocation', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  compareContiguousMemory: (payload: {
    partitionMode: string;
    blocks: number[];
    operations: Array<{ type: 'ALLOCATE' | 'DEALLOCATE'; pid: number; processName: string; size: number }>;
  }) =>
    request<{ ok: boolean; comparison: { partitionMode: string; results: ContiguousResult[] } }>(
      '/api/memory/allocation/compare',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  runPaging: (payload: { algorithm: string; frames: number; referenceString: number[] }) =>
    request<{ ok: boolean; result: PageResult; historyId: number }>('/api/memory/paging', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  comparePaging: (payload: { frames: number; referenceString: number[] }) =>
    request<{ ok: boolean; comparison: { frameCount: number; results: PageResult[] } }>('/api/memory/paging/compare', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Deadlock Management
  runBankers: (payload: {
    numProcesses: number;
    numResources: number;
    available: number[];
    allocation: number[][];
    maximum: number[][];
    request?: { processIndex: number; vector: number[] } | null;
  }) =>
    request<{ ok: boolean; result: BankersResult; historyId: number }>('/api/deadlock/bankers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  runDeadlockDetection: (payload: {
    numProcesses: number;
    numResources: number;
    available: number[];
    allocation: number[][];
    requestMatrix: number[][];
  }) =>
    request<{ ok: boolean; result: DeadlockDetectionResult; historyId: number }>('/api/deadlock/detection', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Virtual File System
  getFileTree: (strategy: string) =>
    request<{
      ok: boolean;
      directories: VirtualDirectory[];
      files: VirtualFile[];
      allocation: FileAllocationMap;
    }>(`/api/files/tree?strategy=${encodeURIComponent(strategy)}`),
  createDirectory: (parentId: number, name: string) =>
    request<{ ok: boolean; id: number; path: string }>('/api/files/directories', {
      method: 'POST',
      body: JSON.stringify({ parentId, name }),
    }),
  deleteDirectory: (id: number) => request<{ ok: boolean }>(`/api/files/directories/${id}`, { method: 'DELETE' }),
  createFile: (payload: { directoryId: number; name: string; fileType: string; content: string; simulatedBytes?: number }) =>
    request<{ ok: boolean; id: number }>('/api/files/create', { method: 'POST', body: JSON.stringify(payload) }),
  updateFile: (id: number, content: string, simulatedBytes?: number) =>
    request<{ ok: boolean }>(`/api/files/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ content, simulatedBytes }),
    }),
  renameFile: (id: number, name: string) =>
    request<{ ok: boolean }>(`/api/files/${id}/rename`, { method: 'PATCH', body: JSON.stringify({ name }) }),
  deleteFile: (id: number) => request<{ ok: boolean }>(`/api/files/${id}`, { method: 'DELETE' }),

  // Multithreading
  runThreads: (payload: Record<string, unknown>) =>
    request<{ ok: boolean; result: Record<string, unknown>; historyId: number }>('/api/threads/run', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // System Monitor & History
  getDashboard: () => request<DashboardResponse>('/api/system/dashboard'),
  getHistory: (module?: string) =>
    request<{ ok: boolean; history: HistoryItem[] }>(
      module ? `/api/history?module=${encodeURIComponent(module)}` : '/api/history'
    ),
  deleteHistoryItem: (id: number) => request<{ ok: boolean }>(`/api/history/${id}`, { method: 'DELETE' }),
  clearHistory: () => request<{ ok: boolean }>('/api/history', { method: 'DELETE' }),
  clearLogs: () => request<{ ok: boolean }>('/api/logs', { method: 'DELETE' }),
};
