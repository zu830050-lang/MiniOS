import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Download,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipBack,
  SkipForward,
  Trash2,
} from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { api } from '../../services/api';
import type { ScheduleResult } from '../../types/minios';

interface SchedulerProcessRow {
  pid: number;
  name: string;
  arrivalTime: number;
  burstTime: number;
  priority: number;
}

const DEFAULT_PROCESSES: SchedulerProcessRow[] = [
  { pid: 1, name: 'P1', arrivalTime: 0, burstTime: 6, priority: 2 },
  { pid: 2, name: 'P2', arrivalTime: 1, burstTime: 4, priority: 1 },
  { pid: 3, name: 'P3', arrivalTime: 2, burstTime: 8, priority: 4 },
  { pid: 4, name: 'P4', arrivalTime: 3, burstTime: 3, priority: 3 },
  { pid: 5, name: 'P5', arrivalTime: 5, burstTime: 2, priority: 2 },
];

const ALGORITHMS = [
  { id: 'FCFS', label: 'First Come First Serve (FCFS)' },
  { id: 'SJF', label: 'Shortest Job First (SJF)' },
  { id: 'SRTF', label: 'Shortest Remaining Time First (SRTF)' },
  { id: 'PRIORITY_NP', label: 'Priority (Non-Preemptive)' },
  { id: 'PRIORITY_P', label: 'Priority (Preemptive)' },
  { id: 'RR', label: 'Round Robin (RR)' },
];

const GANTT_PALETTE = [
  'bg-[#0078D4] text-white',
  'bg-[#168B55] text-white',
  'bg-[#C27803] text-white',
  'bg-[#4F46E5] text-white',
  'bg-[#D83B3B] text-white',
  'bg-teal-600 text-white',
  'bg-cyan-700 text-white',
  'bg-orange-600 text-white',
];

export function CPUSchedulingModule() {
  const { simulationSpeed, refreshSystemPulse, openModule, reopenPayload, clearReopenPayload } = useOS();
  const [processes, setProcesses] = useState<SchedulerProcessRow[]>(DEFAULT_PROCESSES);
  const [algorithm, setAlgorithm] = useState('RR');
  const [timeQuantum, setTimeQuantum] = useState(2);
  const [result, setResult] = useState<ScheduleResult | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [currentTimeStep, setCurrentTimeStep] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const runSimulation = async (procsToRun = processes, algoToRun = algorithm, quantumToRun = timeQuantum) => {
    if (procsToRun.length === 0) {
      setError('Add at least one process before running the scheduler.');
      return;
    }
    try {
      setRunning(true);
      setError(null);
      const res = await api.runScheduling({
        algorithm: algoToRun,
        timeQuantum: quantumToRun,
        processes: procsToRun,
      });
      setResult(res.result);
      setCurrentTimeStep(res.result.totalTime);
      setIsPlaying(false);
      await refreshSystemPulse();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CPU scheduling failed');
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    if (reopenPayload && reopenPayload.moduleId === 'scheduling') {
      try {
        const parsed = JSON.parse(reopenPayload.inputJson) as {
          algorithm?: string;
          timeQuantum?: number;
          processes?: SchedulerProcessRow[];
        };
        if (parsed.processes && parsed.processes.length > 0) {
          setProcesses(parsed.processes);
          const nextAlgo = parsed.algorithm || 'FCFS';
          const nextQ = parsed.timeQuantum || 2;
          setAlgorithm(nextAlgo);
          setTimeQuantum(nextQ);
          runSimulation(parsed.processes, nextAlgo, nextQ);
        }
      } catch {
        // Ignore malformed saved payload
      }
      clearReopenPayload();
    }
  }, [reopenPayload, clearReopenPayload]);

  useEffect(() => {
    if (!isPlaying || !result) return;
    if (currentTimeStep >= result.totalTime) {
      setIsPlaying(false);
      return;
    }
    const timer = setTimeout(() => {
      setCurrentTimeStep((t) => Math.min(result.totalTime, t + 1));
    }, Math.round(550 / simulationSpeed));
    return () => clearTimeout(timer);
  }, [isPlaying, currentTimeStep, result, simulationSpeed]);

  const handleImportFromProcessManager = async () => {
    try {
      setError(null);
      const res = await api.getProcesses();
      const active = res.processes.filter((p) => p.state !== 'Terminated');
      if (active.length === 0) {
        setError('No active processes found in Task Manager.');
        return;
      }
      setProcesses(
        active.map((p) => ({
          pid: p.pid,
          name: p.name,
          arrivalTime: p.arrival_time,
          burstTime: p.burst_time,
          priority: p.priority,
        }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import processes');
    }
  };

  const handleAddRow = () => {
    const nextPid = processes.reduce((max, p) => Math.max(max, p.pid), 0) + 1;
    setProcesses((prev) => [
      ...prev,
      { pid: nextPid, name: `P${nextPid}`, arrivalTime: 0, burstTime: 4, priority: 2 },
    ]);
  };

  const handleUpdateRow = (index: number, field: keyof SchedulerProcessRow, value: string | number) => {
    setProcesses((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        if (field === 'name') return { ...row, name: String(value) };
        const num = Number(value);
        if (field === 'burstTime') return { ...row, burstTime: Math.max(1, Number.isFinite(num) ? num : 1) };
        if (field === 'arrivalTime') return { ...row, arrivalTime: Math.max(0, Number.isFinite(num) ? num : 0) };
        return { ...row, [field]: Math.max(1, Number.isFinite(num) ? num : 1) };
      })
    );
  };

  const handleRemoveRow = (index: number) => {
    setProcesses((prev) => prev.filter((_, i) => i !== index));
  };

  const colorMap = new Map<number, string>();
  processes.forEach((p, idx) => {
    colorMap.set(p.pid, GANTT_PALETTE[idx % GANTT_PALETTE.length]);
  });

  const activeGanttSeg =
    result?.gantt.find((seg) => currentTimeStep > seg.start && currentTimeStep <= seg.end) ??
    result?.gantt.find((seg) => currentTimeStep === 0 && seg.start === 0) ??
    null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--win-border)]">
        <div>
          <h3 className="text-base font-semibold text-[var(--win-text-primary)]">
            CPU Scheduling Workstation (C++ Engine)
          </h3>
          <p className="text-xs text-[var(--win-text-secondary)]">
            Execute FCFS, SJF, SRTF, Priority, and Round Robin algorithms with Gantt visualization
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleImportFromProcessManager}
            className="px-3 py-1.5 rounded-lg border border-[var(--win-border)] bg-[var(--win-surface)] hover:bg-[var(--win-surface-hover)] text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" /> Import Process Table
          </button>
          <button
            type="button"
            onClick={() => openModule('comparison')}
            className="px-3 py-1.5 rounded-lg border border-[var(--win-border)] bg-[var(--win-surface)] hover:bg-[var(--win-surface-hover)] text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
          >
            <BarChart3 className="w-3.5 h-3.5 text-[var(--win-accent)]" /> Compare All Algorithms
          </button>
        </div>
      </div>

      {error && (
        <div className="px-3.5 py-2.5 rounded-lg border border-[var(--win-error)]/40 bg-[var(--win-error)]/10 text-xs text-[var(--win-error)]">
          {error}
        </div>
      )}

      {/* Algorithm Controls */}
      <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] flex flex-wrap items-end gap-4">
        <div className="flex-1 min-w-[230px]">
          <label className="block text-xs font-medium text-[var(--win-text-secondary)] mb-1">
            Scheduling Algorithm
          </label>
          <select
            value={algorithm}
            onChange={(e) => setAlgorithm(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] text-[var(--win-text-primary)]"
          >
            {ALGORITHMS.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
        </div>

        {algorithm === 'RR' && (
          <div className="w-36">
            <label className="block text-xs font-medium text-[var(--win-text-secondary)] mb-1">
              Time Quantum
            </label>
            <input
              type="number"
              min={1}
              max={50}
              value={timeQuantum}
              onChange={(e) => setTimeQuantum(Math.max(1, Number(e.target.value)))}
              className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] tabular-nums"
            />
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => runSimulation()}
            disabled={running}
            className="px-4 py-2 rounded-lg win-accent-bg disabled:opacity-60 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" /> {running ? 'Running C++...' : 'Run Simulation'}
          </button>
          <button
            type="button"
            onClick={() => {
              setProcesses(DEFAULT_PROCESSES);
              setResult(null);
              setIsPlaying(false);
            }}
            className="px-3 py-2 rounded-lg border border-[var(--win-border)] bg-[var(--win-surface)] hover:bg-[var(--win-surface-hover)] text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </div>

      {/* Process Input Table */}
      <div className="rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[var(--win-border)] bg-[var(--win-surface-secondary)] flex items-center justify-between">
          <h4 className="text-xs font-semibold text-[var(--win-text-primary)]">
            Workload Input ({processes.length} processes) · Lower Priority Number = Higher Priority
          </h4>
          <button
            type="button"
            onClick={handleAddRow}
            className="px-2.5 py-1 rounded-md border border-[var(--win-border)] bg-[var(--win-surface)] hover:bg-[var(--win-surface-hover)] text-xs font-medium flex items-center gap-1"
          >
            <Plus className="w-3 h-3" /> Add Process
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-[var(--win-border)] text-[var(--win-text-secondary)]">
              <tr>
                <th className="py-2 px-3">PID</th>
                <th className="py-2 px-3">Process Name</th>
                <th className="py-2 px-3">Arrival Time (AT)</th>
                <th className="py-2 px-3">Burst Time (BT)</th>
                <th className="py-2 px-3">Priority</th>
                <th className="py-2 px-3 text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--win-border)]">
              {processes.map((row, idx) => (
                <tr key={idx}>
                  <td className="py-1.5 px-3 font-mono tabular-nums font-semibold">{row.pid}</td>
                  <td className="py-1.5 px-3">
                    <input
                      type="text"
                      value={row.name}
                      onChange={(e) => handleUpdateRow(idx, 'name', e.target.value)}
                      className="w-28 px-2 py-1 rounded border border-[var(--win-border)] bg-[var(--win-surface-secondary)] text-xs"
                    />
                  </td>
                  <td className="py-1.5 px-3">
                    <input
                      type="number"
                      min={0}
                      value={row.arrivalTime}
                      onChange={(e) => handleUpdateRow(idx, 'arrivalTime', e.target.value)}
                      className="w-20 px-2 py-1 rounded border border-[var(--win-border)] bg-[var(--win-surface-secondary)] text-xs font-mono tabular-nums"
                    />
                  </td>
                  <td className="py-1.5 px-3">
                    <input
                      type="number"
                      min={1}
                      value={row.burstTime}
                      onChange={(e) => handleUpdateRow(idx, 'burstTime', e.target.value)}
                      className="w-20 px-2 py-1 rounded border border-[var(--win-border)] bg-[var(--win-surface-secondary)] text-xs font-mono tabular-nums"
                    />
                  </td>
                  <td className="py-1.5 px-3">
                    <input
                      type="number"
                      min={1}
                      value={row.priority}
                      onChange={(e) => handleUpdateRow(idx, 'priority', e.target.value)}
                      className="w-20 px-2 py-1 rounded border border-[var(--win-border)] bg-[var(--win-surface-secondary)] text-xs font-mono tabular-nums"
                    />
                  </td>
                  <td className="py-1.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(idx)}
                      className="p-1 text-[var(--win-error)] hover:bg-[var(--win-error)]/15 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Simulation Output */}
      {result && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: 'Avg Waiting Time', value: result.avgWaitingTime.toFixed(2) },
              { label: 'Avg Turnaround Time', value: result.avgTurnaroundTime.toFixed(2) },
              { label: 'Avg Response Time', value: result.avgResponseTime.toFixed(2) },
              { label: 'CPU Utilization', value: `${result.cpuUtilization.toFixed(1)}%` },
              { label: 'Throughput', value: `${result.throughput.toFixed(3)} /unit` },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="p-3 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)]"
              >
                <div className="text-[11px] text-[var(--win-text-secondary)]">{kpi.label}</div>
                <div className="text-lg font-semibold font-mono tabular-nums text-[var(--win-text-primary)] mt-0.5">
                  {kpi.value}
                </div>
              </div>
            ))}
          </div>

          <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-[var(--win-text-primary)]">
                  Interactive Gantt Chart ({result.algorithm})
                </h4>
                <p className="text-xs text-[var(--win-text-secondary)]">
                  Time <span className="font-mono tabular-nums font-semibold">{currentTimeStep}</span> /{' '}
                  <span className="font-mono tabular-nums">{result.totalTime}</span>
                  {activeGanttSeg ? ` · CPU: ${activeGanttSeg.name}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentTimeStep(0);
                    setIsPlaying(true);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--win-border)] text-xs font-medium hover:bg-[var(--win-surface-hover)]"
                >
                  Replay
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentTimeStep((t) => Math.max(0, t - 1));
                  }}
                  className="p-1.5 rounded-lg border border-[var(--win-border)] hover:bg-[var(--win-surface-hover)]"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (currentTimeStep >= result.totalTime) setCurrentTimeStep(0);
                    setIsPlaying((p) => !p);
                  }}
                  className="p-1.5 rounded-lg win-accent-bg"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentTimeStep((t) => Math.min(result.totalTime, t + 1));
                  }}
                  className="p-1.5 rounded-lg border border-[var(--win-border)] hover:bg-[var(--win-surface-hover)]"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="overflow-x-auto pb-2">
              <div className="min-w-[600px]">
                <div className="flex h-12 rounded-lg overflow-hidden border border-[var(--win-border-strong)] bg-[var(--win-surface-secondary)]">
                  {result.gantt.map((seg, idx) => {
                    const duration = seg.end - seg.start;
                    const widthPct = (duration / Math.max(1, result.totalTime)) * 100;
                    const visiblePortion = Math.max(0, Math.min(duration, currentTimeStep - seg.start));
                    const isVisible = visiblePortion > 0;
                    const colorClass = seg.isIdle
                      ? 'bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                      : colorMap.get(seg.pid) || 'bg-[#0078D4] text-white';

                    return (
                      <div
                        key={`${seg.pid}-${seg.start}-${idx}`}
                        style={{ width: `${widthPct}%` }}
                        title={`${seg.name} [${seg.start} - ${seg.end}]`}
                        className={`relative flex flex-col items-center justify-center border-r border-white/25 dark:border-black/30 last:border-r-0 transition-opacity ${
                          isVisible ? colorClass : 'bg-[var(--win-surface-secondary)] text-[var(--win-text-secondary)] opacity-40'
                        }`}
                      >
                        <span className="text-xs font-semibold truncate px-1">{seg.name}</span>
                        <span className="text-[10px] font-mono tabular-nums opacity-85">
                          {seg.start}–{seg.end}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-between text-[11px] font-mono tabular-nums text-[var(--win-text-secondary)] mt-1">
                  <span>0</span>
                  <span>Execution Order: {result.executionOrder.map((id) => `P${id}`).join(' -> ')}</span>
                  <span>{result.totalTime}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[var(--win-border)] bg-[var(--win-surface-secondary)]">
              <h4 className="text-xs font-semibold text-[var(--win-text-primary)]">
                Process Scheduling Metrics (TAT = CT − AT · WT = TAT − BT · RT = FirstStart − AT)
              </h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-[var(--win-border)] text-[var(--win-text-secondary)]">
                  <tr>
                    <th className="py-2 px-3">PID</th>
                    <th className="py-2 px-3">Name</th>
                    <th className="py-2 px-3 text-right">AT</th>
                    <th className="py-2 px-3 text-right">BT</th>
                    <th className="py-2 px-3 text-right">Pri</th>
                    <th className="py-2 px-3 text-right">CT</th>
                    <th className="py-2 px-3 text-right">TAT</th>
                    <th className="py-2 px-3 text-right">WT</th>
                    <th className="py-2 px-3 text-right">RT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--win-border)] font-mono tabular-nums">
                  {result.metrics.map((m) => (
                    <tr key={m.pid} className="hover:bg-[var(--win-surface-hover)]">
                      <td className="py-2 px-3 font-semibold">{m.pid}</td>
                      <td className="py-2 px-3 font-sans font-medium">{m.name}</td>
                      <td className="py-2 px-3 text-right">{m.arrivalTime}</td>
                      <td className="py-2 px-3 text-right">{m.burstTime}</td>
                      <td className="py-2 px-3 text-right">{m.priority}</td>
                      <td className="py-2 px-3 text-right">{m.completionTime}</td>
                      <td className="py-2 px-3 text-right font-semibold text-[var(--win-accent)]">{m.turnaroundTime}</td>
                      <td className="py-2 px-3 text-right font-semibold text-[var(--win-warning)]">{m.waitingTime}</td>
                      <td className="py-2 px-3 text-right">{m.responseTime}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
