import { Router, type Request, type Response } from 'express';
import { db, logActivity } from './db.ts';
import { getCppEngineStatus, runCppEngine } from './cppRunner.ts';

export const apiRouter = Router();

function sendError(res: Response, status: number, message: string): void {
  res.status(status).json({ ok: false, error: message });
}

function asPositiveInt(val: unknown, fallback: number, min = 0, max = 100000): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  const rounded = Math.round(num);
  return Math.max(min, Math.min(max, rounded));
}

// Health check
apiRouter.get('/health', (_req: Request, res: Response) => {
  const cpp = getCppEngineStatus();
  res.json({
    ok: true,
    cppEngine: cpp,
    database: 'sqlite',
  });
});

// Settings
apiRouter.get('/settings', (_req: Request, res: Response) => {
  const rows = db.prepare('SELECT key, value FROM user_settings').all() as Array<{ key: string; value: string }>;
  const settings: Record<string, string> = {};
  for (const r of rows) settings[r.key] = r.value;
  res.json({ ok: true, settings });
});

apiRouter.put('/settings', (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown>;
  const allowed = ['theme', 'simulationSpeed', 'fsStrategy', 'totalSimMemoryMB'];
  const upsert = db.prepare('INSERT INTO user_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  for (const key of allowed) {
    if (body[key] !== undefined) {
      upsert.run(key, String(body[key]));
    }
  }
  logActivity('Settings', 'SETTINGS_UPDATED', 'Updated MiniOS environment settings.', 'info');
  res.json({ ok: true });
});

// ---------------- MODULE 1: PROCESS MANAGEMENT ----------------
apiRouter.get('/processes', (_req: Request, res: Response) => {
  const rows = db.prepare('SELECT * FROM process_records ORDER BY pid ASC').all();
  res.json({ ok: true, processes: rows });
});

apiRouter.post('/processes', (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown>;
  const name = String(body.name ?? '').trim();
  if (!name || name.length > 40) {
    sendError(res, 400, 'Process name must be 1–40 characters.');
    return;
  }

  const arrivalTime = asPositiveInt(body.arrivalTime, 0, 0, 1000);
  const burstTime = asPositiveInt(body.burstTime, 4, 1, 200);
  const priority = asPositiveInt(body.priority, 1, 1, 20);
  const memoryMb = asPositiveInt(body.memoryMb, 64, 8, 2048);

  const maxRow = db.prepare('SELECT COALESCE(MAX(pid), 100) AS maxPid FROM process_records').get() as { maxPid: number };
  const pid = maxRow.maxPid + 1;
  const pc = `0x${(0x1000 + pid * 32).toString(16).toUpperCase()}`;

  db.prepare(
    'INSERT INTO process_records (pid, name, state, arrival_time, burst_time, remaining_time, priority, memory_mb, program_counter) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(pid, name, 'New', arrivalTime, burstTime, burstTime, priority, memoryMb, pc);

  logActivity('Process Manager', 'PROCESS_CREATED', `Created process ${name} (PID ${pid}, Burst ${burstTime}, ${memoryMb} MB).`, 'success');
  const created = db.prepare('SELECT * FROM process_records WHERE pid = ?').get(pid);
  res.status(201).json({ ok: true, process: created });
});

apiRouter.patch('/processes/:pid/state', async (req: Request, res: Response) => {
  try {
    const pid = Number(req.params.pid);
    const targetState = String((req.body as Record<string, unknown>).state ?? '');
    const proc = db.prepare('SELECT * FROM process_records WHERE pid = ?').get(pid) as
      | { pid: number; name: string; state: string; remaining_time: number }
      | undefined;

    if (!proc) {
      sendError(res, 404, `Process PID ${pid} not found.`);
      return;
    }

    const result = await runCppEngine<{ valid: boolean; newState?: string; remainingTime?: number; programCounter?: string; error?: string }>(
      'process_lifecycle',
      {
        mode: 'transition',
        pid: proc.pid,
        currentState: proc.state,
        targetState,
        remainingTime: proc.remaining_time,
      }
    );

    if (!result.valid) {
      sendError(res, 400, result.error || 'Invalid state transition.');
      return;
    }

    // Ensure only one Running process at a time in single-core simulation
    if (result.newState === 'Running') {
      db.prepare("UPDATE process_records SET state = 'Ready', updated_at = datetime('now') WHERE state = 'Running' AND pid != ?").run(pid);
    }

    db.prepare(
      "UPDATE process_records SET state = ?, remaining_time = ?, program_counter = ?, updated_at = datetime('now') WHERE pid = ?"
    ).run(result.newState, result.remainingTime ?? proc.remaining_time, result.programCounter ?? '0x1000', pid);

    const sev = result.newState === 'Terminated' ? 'warning' : 'info';
    const ev = result.newState === 'Terminated' ? 'PROCESS_TERMINATED' : 'PROCESS_STATE_CHANGED';
    logActivity('Process Manager', ev, `PID ${pid} (${proc.name}) transitioned ${proc.state} -> ${result.newState}.`, sev);

    const updated = db.prepare('SELECT * FROM process_records WHERE pid = ?').get(pid);
    res.json({ ok: true, process: updated });
  } catch (err) {
    sendError(res, 500, err instanceof Error ? err.message : 'Process transition failed');
  }
});

apiRouter.post('/processes/:pid/lifecycle', async (req: Request, res: Response) => {
  try {
    const pid = Number(req.params.pid);
    const proc = db.prepare('SELECT * FROM process_records WHERE pid = ?').get(pid) as
      | { pid: number; name: string; burst_time: number }
      | undefined;
    if (!proc) {
      sendError(res, 404, `Process PID ${pid} not found.`);
      return;
    }
    const simulateIO = Boolean((req.body as Record<string, unknown>)?.simulateIO ?? true);
    const trace = await runCppEngine('process_lifecycle', {
      mode: 'trace',
      pid: proc.pid,
      name: proc.name,
      burstTime: proc.burst_time,
      simulateIO,
    });
    res.json({ ok: true, trace });
  } catch (err) {
    sendError(res, 500, err instanceof Error ? err.message : 'Lifecycle trace failed');
  }
});

apiRouter.delete('/processes/:pid', (req: Request, res: Response) => {
  const pid = Number(req.params.pid);
  const existing = db.prepare('SELECT name FROM process_records WHERE pid = ?').get(pid) as { name: string } | undefined;
  if (!existing) {
    sendError(res, 404, `Process PID ${pid} not found.`);
    return;
  }
  db.prepare('DELETE FROM process_records WHERE pid = ?').run(pid);
  logActivity('Process Manager', 'PROCESS_REMOVED', `Removed process ${existing.name} (PID ${pid}) from PCB table.`, 'warning');
  res.json({ ok: true });
});

apiRouter.post('/processes/reset', (_req: Request, res: Response) => {
  db.prepare('DELETE FROM process_records').run();
  const insertProc = db.prepare(
    'INSERT INTO process_records (pid, name, state, arrival_time, burst_time, remaining_time, priority, memory_mb, program_counter) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  insertProc.run(101, 'systemd_init', 'Running', 0, 6, 4, 1, 128, '0x1040');
  insertProc.run(102, 'shell_bash', 'Ready', 1, 4, 4, 2, 96, '0x1080');
  insertProc.run(103, 'compiler_cpp', 'Ready', 2, 8, 8, 3, 256, '0x10C0');
  insertProc.run(104, 'disk_flushd', 'Waiting', 3, 3, 2, 2, 64, '0x1100');
  logActivity('Process Manager', 'PROCESS_RESET', 'Reset process table to default boot processes.', 'info');
  const rows = db.prepare('SELECT * FROM process_records ORDER BY pid ASC').all();
  res.json({ ok: true, processes: rows });
});

// ---------------- MODULE 2: CPU SCHEDULING ----------------
apiRouter.post('/scheduling/run', async (req: Request, res: Response) => {
  try {
    const body = req.body as { algorithm?: string; timeQuantum?: number; processes?: unknown[] };
    if (!Array.isArray(body.processes) || body.processes.length === 0) {
      sendError(res, 400, 'Please provide at least one process to schedule.');
      return;
    }

    const result = await runCppEngine<{
      algorithm: string;
      timeQuantum: number;
      avgWaitingTime: number;
      avgTurnaroundTime: number;
      avgResponseTime: number;
      cpuUtilization: number;
    }>('schedule_run', body);

    const hist = db.prepare(
      'INSERT INTO simulation_history (module, algorithm, title, input_json, output_json, summary) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      'CPU Scheduling',
      result.algorithm,
      `${result.algorithm} (${body.processes.length} processes)`,
      JSON.stringify(body),
      JSON.stringify(result),
      `Avg WT: ${result.avgWaitingTime.toFixed(2)}, Avg TAT: ${result.avgTurnaroundTime.toFixed(2)}`
    );

    db.prepare(
      'INSERT INTO scheduling_results (history_id, algorithm, time_quantum, avg_waiting_time, avg_turnaround_time, avg_response_time, cpu_utilization) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(
      hist.lastInsertRowid,
      result.algorithm,
      result.timeQuantum,
      result.avgWaitingTime,
      result.avgTurnaroundTime,
      result.avgResponseTime,
      result.cpuUtilization
    );

    logActivity(
      'CPU Scheduler',
      'SCHEDULING_COMPLETED',
      `Executed ${result.algorithm} across ${body.processes.length} processes (Avg WT ${result.avgWaitingTime.toFixed(2)}).`,
      'success'
    );

    res.json({ ok: true, result, historyId: hist.lastInsertRowid });
  } catch (err) {
    sendError(res, 400, err instanceof Error ? err.message : 'CPU scheduling failed');
  }
});

apiRouter.post('/scheduling/compare', async (req: Request, res: Response) => {
  try {
    const body = req.body as { timeQuantum?: number; processes?: unknown[] };
    if (!Array.isArray(body.processes) || body.processes.length === 0) {
      sendError(res, 400, 'Please provide at least one process to compare.');
      return;
    }
    const comparison = await runCppEngine('schedule_compare', body);
    logActivity('Comparison Engine', 'SCHEDULE_COMPARED', `Compared 6 CPU scheduling algorithms for ${body.processes.length} processes.`, 'info');
    res.json({ ok: true, comparison });
  } catch (err) {
    sendError(res, 400, err instanceof Error ? err.message : 'Scheduling comparison failed');
  }
});

// ---------------- MODULE 3: MEMORY MANAGEMENT ----------------
apiRouter.post('/memory/allocation', async (req: Request, res: Response) => {
  try {
    const body = req.body as { algorithm?: string; partitionMode?: string; blocks?: number[]; operations?: unknown[] };
    if (!Array.isArray(body.blocks) || body.blocks.length === 0) {
      sendError(res, 400, 'Please configure at least one memory block.');
      return;
    }

    const result = await runCppEngine<{
      algorithm: string;
      totalMemory: number;
      usedMemory: number;
      internalFragmentation: number;
      externalFragmentation: number;
      allocationFailures: number;
    }>('memory_contiguous', body);

    const hist = db.prepare(
      'INSERT INTO simulation_history (module, algorithm, title, input_json, output_json, summary) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      'Memory Management',
      result.algorithm,
      `${result.algorithm} (${result.usedMemory}/${result.totalMemory} MB)`,
      JSON.stringify(body),
      JSON.stringify(result),
      `Used ${result.usedMemory}/${result.totalMemory} MB, Failures: ${result.allocationFailures}`
    );

    db.prepare(
      'INSERT INTO memory_configurations (history_id, mode, algorithm, total_memory, used_memory, internal_frag, external_frag) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(
      hist.lastInsertRowid,
      'CONTIGUOUS',
      result.algorithm,
      result.totalMemory,
      result.usedMemory,
      result.internalFragmentation,
      result.externalFragmentation
    );

    logActivity(
      'Memory Manager',
      'MEMORY_ALLOCATED',
      `Ran ${result.algorithm}: ${result.usedMemory}/${result.totalMemory} MB used (${result.allocationFailures} failures).`,
      result.allocationFailures > 0 ? 'warning' : 'success'
    );

    res.json({ ok: true, result, historyId: hist.lastInsertRowid });
  } catch (err) {
    sendError(res, 400, err instanceof Error ? err.message : 'Memory allocation simulation failed');
  }
});

apiRouter.post('/memory/allocation/compare', async (req: Request, res: Response) => {
  try {
    const comparison = await runCppEngine('memory_contiguous_compare', req.body);
    logActivity('Comparison Engine', 'MEMORY_COMPARED', 'Compared First Fit, Best Fit, and Worst Fit allocation.', 'info');
    res.json({ ok: true, comparison });
  } catch (err) {
    sendError(res, 400, err instanceof Error ? err.message : 'Memory comparison failed');
  }
});

apiRouter.post('/memory/paging', async (req: Request, res: Response) => {
  try {
    const body = req.body as { algorithm?: string; frames?: number; referenceString?: number[] };
    if (!Array.isArray(body.referenceString) || body.referenceString.length === 0) {
      sendError(res, 400, 'Please provide a page reference string.');
      return;
    }

    const result = await runCppEngine<{
      algorithm: string;
      frameCount: number;
      pageFaults: number;
      pageHits: number;
      faultRatio: number;
    }>('memory_paging', body);

    const hist = db.prepare(
      'INSERT INTO simulation_history (module, algorithm, title, input_json, output_json, summary) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      'Virtual Memory',
      result.algorithm,
      `${result.algorithm} (${result.frameCount} frames)`,
      JSON.stringify(body),
      JSON.stringify(result),
      `Faults: ${result.pageFaults}, Hits: ${result.pageHits}`
    );

    db.prepare(
      'INSERT INTO memory_configurations (history_id, mode, algorithm, total_memory, used_memory, page_faults, page_hits) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(hist.lastInsertRowid, 'PAGING', result.algorithm, result.frameCount, result.frameCount, result.pageFaults, result.pageHits);

    logActivity(
      'Virtual Memory',
      'PAGE_FAULT_SIMULATED',
      `${result.algorithm} completed with ${result.pageFaults} page faults and ${result.pageHits} hits.`,
      'info'
    );

    res.json({ ok: true, result, historyId: hist.lastInsertRowid });
  } catch (err) {
    sendError(res, 400, err instanceof Error ? err.message : 'Paging simulation failed');
  }
});

apiRouter.post('/memory/paging/compare', async (req: Request, res: Response) => {
  try {
    const comparison = await runCppEngine('memory_paging_compare', req.body);
    logActivity('Comparison Engine', 'PAGING_COMPARED', 'Compared FIFO, LRU, and Optimal page replacement.', 'info');
    res.json({ ok: true, comparison });
  } catch (err) {
    sendError(res, 400, err instanceof Error ? err.message : 'Paging comparison failed');
  }
});

// ---------------- MODULE 4: DEADLOCK MANAGEMENT ----------------
apiRouter.post('/deadlock/bankers', async (req: Request, res: Response) => {
  try {
    const body = req.body as { numProcesses?: number; numResources?: number };
    const result = await runCppEngine<{
      safe: boolean;
      safeSequence: string[];
    }>('deadlock_bankers', body);

    const hist = db.prepare(
      'INSERT INTO simulation_history (module, algorithm, title, input_json, output_json, summary) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      'Deadlock Management',
      'BANKERS_ALGORITHM',
      `Banker's Check (${body.numProcesses ?? 0}P / ${body.numResources ?? 0}R)`,
      JSON.stringify(body),
      JSON.stringify(result),
      result.safe ? `Safe: ${result.safeSequence.join(' -> ')}` : 'Unsafe State Detected'
    );

    db.prepare(
      'INSERT INTO deadlock_scenarios (history_id, mode, num_processes, num_resources, is_safe, safe_sequence_json) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      hist.lastInsertRowid,
      'BANKERS',
      Number(body.numProcesses ?? 0),
      Number(body.numResources ?? 0),
      result.safe ? 1 : 0,
      JSON.stringify(result.safeSequence)
    );

    logActivity(
      'Deadlock Manager',
      result.safe ? 'BANKERS_SAFE' : 'DEADLOCK_UNSAFE',
      result.safe
        ? `Banker's Algorithm found safe sequence: ${result.safeSequence.join(' -> ')}.`
        : 'Banker\'s Algorithm detected an UNSAFE state.',
      result.safe ? 'success' : 'warning'
    );

    res.json({ ok: true, result, historyId: hist.lastInsertRowid });
  } catch (err) {
    sendError(res, 400, err instanceof Error ? err.message : 'Banker\'s Algorithm failed');
  }
});

apiRouter.post('/deadlock/detection', async (req: Request, res: Response) => {
  try {
    const body = req.body as { numProcesses?: number; numResources?: number };
    const result = await runCppEngine<{
      deadlockDetected: boolean;
      deadlockedProcesses: string[];
    }>('deadlock_detection', body);

    const hist = db.prepare(
      'INSERT INTO simulation_history (module, algorithm, title, input_json, output_json, summary) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      'Deadlock Management',
      'DEADLOCK_DETECTION',
      `Detection (${body.numProcesses ?? 0}P / ${body.numResources ?? 0}R)`,
      JSON.stringify(body),
      JSON.stringify(result),
      result.deadlockDetected ? `Deadlocked: ${result.deadlockedProcesses.join(', ')}` : 'No Deadlock'
    );

    db.prepare(
      'INSERT INTO deadlock_scenarios (history_id, mode, num_processes, num_resources, is_safe, safe_sequence_json) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      hist.lastInsertRowid,
      'DETECTION',
      Number(body.numProcesses ?? 0),
      Number(body.numResources ?? 0),
      result.deadlockDetected ? 0 : 1,
      JSON.stringify(result.deadlockedProcesses)
    );

    logActivity(
      'Deadlock Manager',
      result.deadlockDetected ? 'DEADLOCK_DETECTED' : 'DEADLOCK_CLEAR',
      result.deadlockDetected
        ? `Deadlock detected involving: ${result.deadlockedProcesses.join(', ')}.`
        : 'Deadlock detection found zero deadlocked processes.',
      result.deadlockDetected ? 'error' : 'success'
    );

    res.json({ ok: true, result, historyId: hist.lastInsertRowid });
  } catch (err) {
    sendError(res, 400, err instanceof Error ? err.message : 'Deadlock detection failed');
  }
});

// ---------------- MODULE 5: VIRTUAL FILE SYSTEM ----------------
apiRouter.get('/files/tree', async (req: Request, res: Response) => {
  try {
    const strategy = String(req.query.strategy ?? 'CONTIGUOUS');
    const directories = db.prepare('SELECT * FROM virtual_directories ORDER BY path ASC').all();
    const files = db.prepare(
      `SELECT f.*, d.path AS directory_path
       FROM virtual_files f
       JOIN virtual_directories d ON d.id = f.directory_id
       ORDER BY f.id ASC`
    ).all() as Array<{ id: number; name: string; size_bytes: number }>;

    const allocation = await runCppEngine('fs_allocate', {
      totalBlocks: 64,
      blockSizeKB: 4,
      strategy,
      files: files.map((f) => ({ id: f.id, name: f.name, sizeBytes: Math.max(1024, f.size_bytes) })),
    });

    res.json({ ok: true, directories, files, allocation });
  } catch (err) {
    sendError(res, 500, err instanceof Error ? err.message : 'Failed to load virtual file system');
  }
});

apiRouter.post('/files/directories', (req: Request, res: Response) => {
  const body = req.body as { name?: string; parentId?: number };
  const name = String(body.name ?? '').trim();
  if (!name || /[\\/]/.test(name) || name.length > 40) {
    sendError(res, 400, 'Directory name must be 1–40 characters and cannot contain slashes.');
    return;
  }
  const parent = db.prepare('SELECT * FROM virtual_directories WHERE id = ?').get(Number(body.parentId ?? 1)) as
    | { id: number; path: string }
    | undefined;
  if (!parent) {
    sendError(res, 404, 'Parent directory not found.');
    return;
  }
  const newPath = parent.path === '/' ? `/${name}` : `${parent.path}/${name}`;
  try {
    const result = db.prepare('INSERT INTO virtual_directories (name, parent_id, path) VALUES (?, ?, ?)').run(name, parent.id, newPath);
    logActivity('Virtual File System', 'DIR_CREATED', `Created directory ${newPath}.`, 'info');
    res.status(201).json({ ok: true, id: result.lastInsertRowid, path: newPath });
  } catch {
    sendError(res, 409, `Directory "${newPath}" already exists.`);
  }
});

apiRouter.delete('/files/directories/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const dir = db.prepare('SELECT * FROM virtual_directories WHERE id = ?').get(id) as { id: number; path: string; parent_id: number | null } | undefined;
  if (!dir) {
    sendError(res, 404, 'Directory not found.');
    return;
  }
  if (dir.parent_id === null || dir.path === '/') {
    sendError(res, 400, 'Cannot delete root directory.');
    return;
  }
  db.prepare('DELETE FROM virtual_directories WHERE id = ?').run(id);
  logActivity('Virtual File System', 'DIR_DELETED', `Deleted directory ${dir.path} and its contents.`, 'warning');
  res.json({ ok: true });
});

apiRouter.post('/files/create', (req: Request, res: Response) => {
  const body = req.body as { directoryId?: number; name?: string; fileType?: string; content?: string; simulatedBytes?: number };
  const name = String(body.name ?? '').trim();
  if (!name || /[\\/]/.test(name) || name.length > 60) {
    sendError(res, 400, 'File name must be 1–60 characters without slashes.');
    return;
  }
  const dirId = Number(body.directoryId ?? 1);
  const dir = db.prepare('SELECT path FROM virtual_directories WHERE id = ?').get(dirId) as { path: string } | undefined;
  if (!dir) {
    sendError(res, 404, 'Target directory not found.');
    return;
  }
  const content = String(body.content ?? '');
  const sizeBytes = body.simulatedBytes ? asPositiveInt(body.simulatedBytes, 4096, 256, 65536) : Math.max(256, Buffer.byteLength(content, 'utf8'));
  const fileType = String(body.fileType ?? 'text');

  try {
    const r = db
      .prepare('INSERT INTO virtual_files (directory_id, name, file_type, content, size_bytes) VALUES (?, ?, ?, ?, ?)')
      .run(dirId, name, fileType, content, sizeBytes);
    logActivity('Virtual File System', 'FILE_CREATED', `Created file ${dir.path === '/' ? '' : dir.path}/${name} (${sizeBytes} B).`, 'success');
    res.status(201).json({ ok: true, id: r.lastInsertRowid });
  } catch {
    sendError(res, 409, `File "${name}" already exists in this directory.`);
  }
});

apiRouter.get('/files/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const file = db
    .prepare(
      `SELECT f.*, d.path AS directory_path
       FROM virtual_files f
       JOIN virtual_directories d ON d.id = f.directory_id
       WHERE f.id = ?`
    )
    .get(id);
  if (!file) {
    sendError(res, 404, 'File not found.');
    return;
  }
  res.json({ ok: true, file });
});

apiRouter.put('/files/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const body = req.body as { content?: string; simulatedBytes?: number };
  const existing = db.prepare('SELECT name FROM virtual_files WHERE id = ?').get(id) as { name: string } | undefined;
  if (!existing) {
    sendError(res, 404, 'File not found.');
    return;
  }
  const content = String(body.content ?? '');
  const sizeBytes = body.simulatedBytes ? asPositiveInt(body.simulatedBytes, 4096, 256, 65536) : Math.max(256, Buffer.byteLength(content, 'utf8'));
  db.prepare("UPDATE virtual_files SET content = ?, size_bytes = ?, updated_at = datetime('now') WHERE id = ?").run(content, sizeBytes, id);
  logActivity('Virtual File System', 'FILE_UPDATED', `Modified contents of ${existing.name} (${sizeBytes} B).`, 'info');
  res.json({ ok: true });
});

apiRouter.patch('/files/:id/rename', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const newName = String((req.body as { name?: string }).name ?? '').trim();
  if (!newName || /[\\/]/.test(newName) || newName.length > 60) {
    sendError(res, 400, 'Invalid file name.');
    return;
  }
  const existing = db.prepare('SELECT name FROM virtual_files WHERE id = ?').get(id) as { name: string } | undefined;
  if (!existing) {
    sendError(res, 404, 'File not found.');
    return;
  }
  try {
    db.prepare("UPDATE virtual_files SET name = ?, updated_at = datetime('now') WHERE id = ?").run(newName, id);
    logActivity('Virtual File System', 'FILE_RENAMED', `Renamed ${existing.name} to ${newName}.`, 'info');
    res.json({ ok: true });
  } catch {
    sendError(res, 409, `A file named "${newName}" already exists in this folder.`);
  }
});

apiRouter.delete('/files/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT name FROM virtual_files WHERE id = ?').get(id) as { name: string } | undefined;
  if (!existing) {
    sendError(res, 404, 'File not found.');
    return;
  }
  db.prepare('DELETE FROM virtual_files WHERE id = ?').run(id);
  logActivity('Virtual File System', 'FILE_DELETED', `Deleted file ${existing.name}.`, 'warning');
  res.json({ ok: true });
});

// ---------------- MODULE 6: MULTITHREADING & SYNCHRONIZATION ----------------
apiRouter.post('/threads/run', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      mode?: string;
      synchronized?: boolean;
      numThreads?: number;
      iterations?: number;
      bufferCapacity?: number;
      numProducers?: number;
      numConsumers?: number;
      itemsPerProducer?: number;
      permits?: number;
    };

    const mode = String(body.mode ?? 'RACE_CONDITION');
    let action = 'thread_race';
    if (mode === 'PRODUCER_CONSUMER') action = 'thread_producer_consumer';
    else if (mode === 'SEMAPHORE') action = 'thread_semaphore';

    const result = await runCppEngine<Record<string, unknown>>(action, body);

    const expectedVal = Number(result.expectedCounter ?? result.totalProduced ?? result.permits ?? 0);
    const actualVal = Number(result.actualCounter ?? result.totalConsumed ?? result.maxObservedConcurrent ?? 0);
    const numThreads = Number(result.numThreads ?? (Number(body.numProducers ?? 2) + Number(body.numConsumers ?? 2)));

    const hist = db.prepare(
      'INSERT INTO simulation_history (module, algorithm, title, input_json, output_json, summary) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      'Multithreading',
      mode,
      `${mode} (${numThreads} threads)`,
      JSON.stringify(body),
      JSON.stringify(result),
      mode === 'RACE_CONDITION'
        ? `Counter ${actualVal}/${expectedVal} (${body.synchronized ? 'Mutex' : 'Unsynced'})`
        : mode === 'PRODUCER_CONSUMER'
        ? `Produced ${result.totalProduced}, Consumed ${result.totalConsumed}`
        : `Permits ${result.permits}, Max concurrent ${result.maxObservedConcurrent}`
    );

    db.prepare(
      'INSERT INTO thread_simulations (history_id, mode, synchronized, num_threads, expected_value, actual_value) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(hist.lastInsertRowid, mode, body.synchronized === false ? 0 : 1, numThreads, expectedVal, actualVal);

    logActivity(
      'Multithreading',
      'THREAD_SIM_COMPLETED',
      `Executed native C++ ${mode} across ${numThreads} std::thread workers.`,
      mode === 'RACE_CONDITION' && !body.synchronized && actualVal !== expectedVal ? 'warning' : 'success'
    );

    res.json({ ok: true, result, historyId: hist.lastInsertRowid });
  } catch (err) {
    sendError(res, 400, err instanceof Error ? err.message : 'Multithreading simulation failed');
  }
});

// ---------------- MODULE 7: SYSTEM MONITOR & HISTORY ----------------
apiRouter.get('/system/dashboard', (_req: Request, res: Response) => {
  const procRows = db.prepare('SELECT state, COUNT(*) AS cnt, COALESCE(SUM(memory_mb), 0) AS mem FROM process_records GROUP BY state').all() as Array<{
    state: string;
    cnt: number;
    mem: number;
  }>;

  let totalProcesses = 0;
  let runningProcesses = 0;
  let waitingProcesses = 0;
  let readyProcesses = 0;
  let newProcesses = 0;
  let terminatedProcesses = 0;
  let usedProcessMemoryMB = 0;

  for (const r of procRows) {
    totalProcesses += r.cnt;
    if (r.state !== 'Terminated') usedProcessMemoryMB += r.mem;
    if (r.state === 'Running') runningProcesses = r.cnt;
    else if (r.state === 'Waiting') waitingProcesses = r.cnt;
    else if (r.state === 'Ready') readyProcesses = r.cnt;
    else if (r.state === 'New') newProcesses = r.cnt;
    else if (r.state === 'Terminated') terminatedProcesses = r.cnt;
  }

  const totalMemSetting = db.prepare("SELECT value FROM user_settings WHERE key = 'totalSimMemoryMB'").get() as { value: string } | undefined;
  const totalMemoryMB = Number(totalMemSetting?.value ?? 1024);
  const availableMemoryMB = Math.max(0, totalMemoryMB - usedProcessMemoryMB);

  const latestSched = db.prepare('SELECT * FROM scheduling_results ORDER BY id DESC LIMIT 6').all() as Array<{
    id: number;
    algorithm: string;
    cpu_utilization: number;
    avg_waiting_time: number;
    avg_turnaround_time: number;
    created_at: string;
  }>;

  const latestMem = db.prepare('SELECT * FROM memory_configurations ORDER BY id DESC LIMIT 6').all();
  const threadRuns = db.prepare('SELECT * FROM thread_simulations ORDER BY id DESC LIMIT 6').all() as Array<{
    mode: string;
    num_threads: number;
    synchronized: number;
    expected_value: number;
    actual_value: number;
    created_at: string;
  }>;

  const fileStats = db.prepare('SELECT COUNT(*) AS fileCount, COALESCE(SUM(size_bytes), 0) AS totalBytes FROM virtual_files').get() as {
    fileCount: number;
    totalBytes: number;
  };
  const dirStats = db.prepare('SELECT COUNT(*) AS dirCount FROM virtual_directories').get() as { dirCount: number };
  const logs = db.prepare('SELECT * FROM activity_logs ORDER BY id DESC LIMIT 30').all();

  const activeThreads = threadRuns.length > 0 ? threadRuns[0].num_threads : 0;
  const totalThreadRuns = db.prepare('SELECT COALESCE(SUM(num_threads), 0) AS total FROM thread_simulations').get() as { total: number };

  // Simulated CPU utilization derived directly from simulated active/ready/running processes and recent scheduler runs
  const activeWorkProcesses = runningProcesses + readyProcesses;
  const simulatedCpuPct =
    totalProcesses === 0
      ? 0
      : Math.min(100, Math.round(((runningProcesses * 55 + readyProcesses * 20 + waitingProcesses * 8) / Math.max(1, totalProcesses)) + (runningProcesses > 0 ? 15 : 0)));

  res.json({
    ok: true,
    cppEngine: getCppEngineStatus(),
    metrics: {
      totalProcesses,
      runningProcesses,
      readyProcesses,
      waitingProcesses,
      newProcesses,
      terminatedProcesses,
      simulatedCpuPct,
      totalMemoryMB,
      usedMemoryMB: usedProcessMemoryMB,
      availableMemoryMB,
      activeThreads,
      totalThreadsSpawned: totalThreadRuns.total,
      virtualFileCount: fileStats.fileCount,
      virtualDirCount: dirStats.dirCount,
      virtualDiskUsedBytes: fileStats.totalBytes,
    },
    recentScheduling: latestSched,
    recentMemory: latestMem,
    recentThreads: threadRuns,
    activityLogs: logs,
  });
});

apiRouter.get('/history', (req: Request, res: Response) => {
  const moduleFilter = String(req.query.module ?? '').trim();
  const rows = moduleFilter
    ? db.prepare('SELECT * FROM simulation_history WHERE module = ? ORDER BY id DESC LIMIT 100').all(moduleFilter)
    : db.prepare('SELECT * FROM simulation_history ORDER BY id DESC LIMIT 100').all();
  res.json({ ok: true, history: rows });
});

apiRouter.delete('/history/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM simulation_history WHERE id = ?').run(id);
  res.json({ ok: true });
});

apiRouter.delete('/history', (_req: Request, res: Response) => {
  db.prepare('DELETE FROM simulation_history').run();
  logActivity('System', 'HISTORY_CLEARED', 'Cleared all saved simulation history records.', 'warning');
  res.json({ ok: true });
});

apiRouter.delete('/logs', (_req: Request, res: Response) => {
  db.prepare('DELETE FROM activity_logs').run();
  res.json({ ok: true });
});
