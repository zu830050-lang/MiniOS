import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipBack,
  SkipForward,
  Square,
  Trash2,
} from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { api } from '../../services/api';
import type { ProcessRecord, ProcessState } from '../../types/minios';

const STATE_BADGE_TEXT: Record<ProcessState, string> = {
  New: 'text-[#0078D4] dark:text-[#2997E8]',
  Ready: 'text-[var(--win-warning)]',
  Running: 'text-[var(--win-success)]',
  Waiting: 'text-indigo-600 dark:text-indigo-400',
  Terminated: 'text-[var(--win-error)]',
};

const NEXT_TRANSITIONS: Record<ProcessState, ProcessState[]> = {
  New: ['Ready'],
  Ready: ['Running', 'Terminated'],
  Running: ['Ready', 'Waiting', 'Terminated'],
  Waiting: ['Ready', 'Terminated'],
  Terminated: [],
};

interface LifecycleStep {
  step: number;
  time: number;
  fromState: string;
  toState: string;
  reason: string;
  remainingTime: number;
}

export function ProcessManagementModule() {
  const { simulationSpeed, refreshSystemPulse } = useOS();
  const [processes, setProcesses] = useState<ProcessRecord[]>([]);
  const [selectedPid, setSelectedPid] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('worker_task');
  const [arrivalTime, setArrivalTime] = useState(0);
  const [burstTime, setBurstTime] = useState(5);
  const [priority, setPriority] = useState(2);
  const [memoryMb, setMemoryMb] = useState(128);

  const [traceSteps, setTraceSteps] = useState<LifecycleStep[]>([]);
  const [traceIndex, setTraceIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const loadProcesses = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.getProcesses();
      setProcesses(res.processes);
      if (res.processes.length > 0) {
        setSelectedPid((prev) =>
          prev && res.processes.some((p) => p.pid === prev) ? prev : res.processes[0].pid
        );
      } else {
        setSelectedPid(null);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load processes');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProcesses();
  }, [loadProcesses]);

  useEffect(() => {
    if (!isPlaying || traceSteps.length === 0) return;
    if (traceIndex >= traceSteps.length - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = setTimeout(() => {
      setTraceIndex((i) => Math.min(traceSteps.length - 1, i + 1));
    }, Math.round(1100 / simulationSpeed));
    return () => clearTimeout(timer);
  }, [isPlaying, traceIndex, traceSteps, simulationSpeed]);

  const selectedProcess = processes.find((p) => p.pid === selectedPid) ?? null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Process name is required.');
      return;
    }
    if (burstTime < 1 || memoryMb < 8) {
      setError('Burst time must be >= 1 and memory >= 8 MB.');
      return;
    }
    try {
      setError(null);
      const res = await api.createProcess({
        name: name.trim(),
        arrivalTime,
        burstTime,
        priority,
        memoryMb,
      });
      await loadProcesses();
      await refreshSystemPulse();
      setSelectedPid(res.process.pid);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create process');
    }
  };

  const handleTransition = async (pid: number, nextState: ProcessState) => {
    try {
      setError(null);
      await api.transitionProcess(pid, nextState);
      await loadProcesses();
      await refreshSystemPulse();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transition failed');
    }
  };

  const handleDelete = async (pid: number) => {
    try {
      setError(null);
      await api.deleteProcess(pid);
      await loadProcesses();
      await refreshSystemPulse();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete process');
    }
  };

  const handleReset = async () => {
    try {
      setError(null);
      setIsPlaying(false);
      setTraceSteps([]);
      await api.resetProcesses();
      await loadProcesses();
      await refreshSystemPulse();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset processes');
    }
  };

  const handleSimulateLifecycle = async (pid: number) => {
    try {
      setError(null);
      const res = await api.getProcessLifecycle(pid, true);
      setTraceSteps(res.trace.steps);
      setTraceIndex(0);
      setIsPlaying(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to simulate lifecycle');
    }
  };

  const activeDiagramState: string =
    traceSteps.length > 0 ? traceSteps[traceIndex]?.toState ?? 'New' : selectedProcess?.state ?? 'New';

  const activeTransitionEdge =
    traceSteps.length > 0
      ? `${traceSteps[traceIndex]?.fromState}->${traceSteps[traceIndex]?.toState}`
      : '';

  const runningCount = processes.filter((p) => p.state === 'Running').length;
  const readyCount = processes.filter((p) => p.state === 'Ready').length;
  const totalAllocatedMem = processes
    .filter((p) => p.state !== 'Terminated')
    .reduce((acc, p) => acc + p.memory_mb, 0);

  return (
    <div className="space-y-5">
      {/* Task Manager Header & Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-[var(--win-border)]">
        <div>
          <h3 className="text-base font-semibold text-[var(--win-text-primary)]">
            Task Manager &amp; PCB Inspector
          </h3>
          <p className="text-xs text-[var(--win-text-secondary)]">
            Create processes, inspect Process Control Blocks, and animate 5-state C++ lifecycle transitions
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="px-3 py-1.5 rounded-lg border border-[var(--win-border)] bg-[var(--win-surface)] hover:bg-[var(--win-surface-hover)] text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset Boot Processes
        </button>
      </div>

      {/* Live Task Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Processes', value: processes.length },
          { label: 'Running on CPU', value: runningCount },
          { label: 'Ready Queue', value: readyCount },
          { label: 'Active Footprint', value: `${totalAllocatedMem} MB` },
        ].map((card) => (
          <div
            key={card.label}
            className="px-3.5 py-2.5 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)]"
          >
            <div className="text-[11px] text-[var(--win-text-secondary)]">{card.label}</div>
            <div className="text-lg font-semibold font-mono tabular-nums text-[var(--win-text-primary)] mt-0.5">
              {card.value}
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="px-3.5 py-2.5 rounded-lg border border-[var(--win-error)]/40 bg-[var(--win-error)]/10 text-xs text-[var(--win-error)]">
          {error}
        </div>
      )}

      {/* Top Grid: Create Process Form + Interactive State Transition Diagram */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleCreate}
          className="lg:col-span-4 p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-3"
        >
          <h4 className="text-sm font-semibold text-[var(--win-text-primary)]">Run New Task (Spawn PCB)</h4>
          <div>
            <label className="block text-xs text-[var(--win-text-secondary)] mb-1">Process Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] text-[var(--win-text-primary)] focus:outline-none focus:border-[var(--win-accent)]"
              placeholder="e.g. compiler_job"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs text-[var(--win-text-secondary)] mb-1">Arrival Time</label>
              <input
                type="number"
                min={0}
                max={500}
                value={arrivalTime}
                onChange={(e) => setArrivalTime(Math.max(0, Number(e.target.value)))}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] tabular-nums focus:outline-none focus:border-[var(--win-accent)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--win-text-secondary)] mb-1">Burst Time</label>
              <input
                type="number"
                min={1}
                max={200}
                value={burstTime}
                onChange={(e) => setBurstTime(Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] tabular-nums focus:outline-none focus:border-[var(--win-accent)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--win-text-secondary)] mb-1">Priority (1=High)</label>
              <input
                type="number"
                min={1}
                max={20}
                value={priority}
                onChange={(e) => setPriority(Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] tabular-nums focus:outline-none focus:border-[var(--win-accent)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--win-text-secondary)] mb-1">Memory (MB)</label>
              <input
                type="number"
                min={8}
                max={2048}
                step={8}
                value={memoryMb}
                onChange={(e) => setMemoryMb(Math.max(8, Number(e.target.value)))}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] tabular-nums focus:outline-none focus:border-[var(--win-accent)]"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full py-2 px-4 rounded-lg win-accent-bg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Spawn Process
          </button>
        </form>

        {/* Interactive 5-State Transition Diagram */}
        <div className="lg:col-span-8 p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div>
              <h4 className="text-sm font-semibold text-[var(--win-text-primary)]">
                Process State Transition Diagram
              </h4>
              <p className="text-[11px] text-[var(--win-text-secondary)]">
                {selectedProcess
                  ? `Active PCB: PID ${selectedProcess.pid} (${selectedProcess.name}) · State: ${activeDiagramState}`
                  : 'Select a process row to inspect transitions'}
              </p>
            </div>

            {selectedProcess && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSimulateLifecycle(selectedProcess.pid)}
                  className="px-2.5 py-1.5 rounded-lg win-accent-bg text-xs font-medium flex items-center gap-1 whitespace-nowrap"
                >
                  <Play className="w-3 h-3" /> Animate Lifecycle
                </button>
                {traceSteps.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setTraceIndex((i) => Math.max(0, i - 1));
                      }}
                      title="Step Backward"
                      className="p-1.5 rounded-lg border border-[var(--win-border)] hover:bg-[var(--win-surface-hover)]"
                    >
                      <SkipBack className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsPlaying((p) => !p)}
                      title={isPlaying ? 'Pause' : 'Resume'}
                      className="p-1.5 rounded-lg border border-[var(--win-border)] hover:bg-[var(--win-surface-hover)]"
                    >
                      {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setTraceIndex((i) => Math.min(traceSteps.length - 1, i + 1));
                      }}
                      title="Step Forward"
                      className="p-1.5 rounded-lg border border-[var(--win-border)] hover:bg-[var(--win-surface-hover)]"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <svg viewBox="0 0 700 220" className="w-full h-44 select-none">
            <defs>
              <marker id="arrow-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" style={{ fill: 'var(--win-text-secondary)' }} />
              </marker>
              <marker id="arrow-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" style={{ fill: 'var(--win-accent)' }} />
              </marker>
            </defs>

            {[
              { id: 'New->Ready', d: 'M 118 64 L 200 64', lx: 159, ly: 54, label: 'admit' },
              { id: 'Ready->Running', d: 'M 304 54 L 392 54', lx: 348, ly: 44, label: 'dispatch' },
              { id: 'Running->Ready', d: 'M 392 74 L 304 74', lx: 348, ly: 88, label: 'preempt' },
              { id: 'Running->Terminated', d: 'M 498 64 L 580 64', lx: 539, ly: 54, label: 'exit' },
              { id: 'Running->Waiting', d: 'M 445 92 L 385 152', lx: 432, ly: 132, label: 'I/O wait' },
              { id: 'Waiting->Ready', d: 'M 295 152 L 252 92', lx: 254, ly: 132, label: 'I/O done' },
            ].map((edge) => {
              const active = activeTransitionEdge === edge.id;
              return (
                <g key={edge.id}>
                  <path
                    d={edge.d}
                    fill="none"
                    strokeWidth={active ? 2.8 : 1.6}
                    markerEnd={active ? 'url(#arrow-active)' : 'url(#arrow-muted)'}
                    style={{ stroke: active ? 'var(--win-accent)' : 'var(--win-border-strong)' }}
                  />
                  <text
                    x={edge.lx}
                    y={edge.ly}
                    textAnchor="middle"
                    className="text-[10px] font-medium"
                    style={{
                      fill: active ? 'var(--win-accent)' : 'var(--win-text-secondary)',
                      fontWeight: active ? 600 : 500,
                    }}
                  >
                    {edge.label}
                  </text>
                </g>
              );
            })}

            {[
              { state: 'New', x: 18, y: 38, w: 100, h: 52 },
              { state: 'Ready', x: 204, y: 38, w: 100, h: 52 },
              { state: 'Running', x: 396, y: 38, w: 100, h: 52 },
              { state: 'Waiting', x: 298, y: 148, w: 112, h: 52 },
              { state: 'Terminated', x: 584, y: 38, w: 100, h: 52 },
            ].map((node) => {
              const isCurr = activeDiagramState === node.state;
              return (
                <g key={node.state}>
                  <rect
                    x={node.x}
                    y={node.y}
                    width={node.w}
                    height={node.h}
                    rx={10}
                    style={{
                      fill: isCurr ? 'var(--win-accent)' : 'var(--win-surface-secondary)',
                      stroke: isCurr ? 'var(--win-accent)' : 'var(--win-border-strong)',
                    }}
                    strokeWidth={isCurr ? 2.5 : 1.5}
                  />
                  <text
                    x={node.x + node.w / 2}
                    y={node.y + 31}
                    textAnchor="middle"
                    className="text-xs font-semibold"
                    style={{ fill: isCurr ? '#ffffff' : 'var(--win-text-primary)' }}
                  >
                    {node.state}
                  </text>
                </g>
              );
            })}
          </svg>

          {traceSteps.length > 0 && (
            <div className="mt-2 px-3 py-2 rounded-lg border border-[var(--win-accent)]/30 bg-[var(--win-accent-soft)] text-xs flex items-center justify-between gap-2">
              <span className="text-[var(--win-text-primary)]">
                <strong className="tabular-nums">Step {traceIndex + 1}/{traceSteps.length}:</strong>{' '}
                {traceSteps[traceIndex]?.reason}
              </span>
              <span className="font-mono text-[11px] tabular-nums text-[var(--win-accent)] shrink-0">
                t={traceSteps[traceIndex]?.time} · rem={traceSteps[traceIndex]?.remainingTime}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Grid: Process Table + PCB Details Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[var(--win-border)] bg-[var(--win-surface-secondary)] flex items-center justify-between">
            <h4 className="text-xs font-semibold text-[var(--win-text-primary)]">
              Active Process Table ({processes.length})
            </h4>
            <span className="text-[11px] text-[var(--win-text-secondary)]">Click any row to inspect PCB</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-[var(--win-border)] text-[var(--win-text-secondary)] bg-[var(--win-surface-secondary)]/60">
                <tr>
                  <th className="py-2.5 px-3 font-medium">PID</th>
                  <th className="py-2.5 px-3 font-medium">Name</th>
                  <th className="py-2.5 px-3 font-medium">State</th>
                  <th className="py-2.5 px-3 font-medium text-right">AT</th>
                  <th className="py-2.5 px-3 font-medium text-right">BT</th>
                  <th className="py-2.5 px-3 font-medium text-right">Rem</th>
                  <th className="py-2.5 px-3 font-medium text-right">Pri</th>
                  <th className="py-2.5 px-3 font-medium text-right">Mem</th>
                  <th className="py-2.5 px-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--win-border)]">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="py-6 text-center text-[var(--win-text-secondary)]">
                      Loading process table...
                    </td>
                  </tr>
                ) : processes.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-6 text-center text-[var(--win-text-secondary)]">
                      No processes in table. Spawn a process using the form above.
                    </td>
                  </tr>
                ) : (
                  processes.map((p) => {
                    const isSelected = p.pid === selectedPid;
                    return (
                      <tr
                        key={p.pid}
                        onClick={() => {
                          setSelectedPid(p.pid);
                          setTraceSteps([]);
                          setIsPlaying(false);
                        }}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[var(--win-accent-soft)]'
                            : 'hover:bg-[var(--win-surface-hover)]'
                        }`}
                      >
                        <td className="py-2 px-3 font-mono tabular-nums font-semibold">{p.pid}</td>
                        <td className="py-2 px-3 font-medium">{p.name}</td>
                        <td className={`py-2 px-3 font-semibold ${STATE_BADGE_TEXT[p.state]}`}>{p.state}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{p.arrival_time}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{p.burst_time}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{p.remaining_time}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{p.priority}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{p.memory_mb} MB</td>
                        <td className="py-2 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-1">
                            {p.state !== 'Terminated' && (
                              <button
                                type="button"
                                onClick={() => handleTransition(p.pid, 'Terminated')}
                                title="End Task (Terminate)"
                                className="p-1 rounded text-[var(--win-warning)] hover:bg-[var(--win-warning)]/15"
                              >
                                <Square className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDelete(p.pid)}
                              title="Remove PCB"
                              className="p-1 rounded text-[var(--win-error)] hover:bg-[var(--win-error)]/15"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Process Control Block (PCB) Inspector */}
        <div className="lg:col-span-4 p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-3">
          <h4 className="text-sm font-semibold text-[var(--win-text-primary)]">
            Process Control Block (PCB)
          </h4>
          {selectedProcess ? (
            <>
              <div className="grid grid-cols-2 gap-2.5 text-xs border-y border-[var(--win-border)] py-3">
                <div>
                  <span className="text-[var(--win-text-secondary)] block">Process ID</span>
                  <span className="font-mono font-semibold tabular-nums">PID {selectedProcess.pid}</span>
                </div>
                <div>
                  <span className="text-[var(--win-text-secondary)] block">Current State</span>
                  <span className={`font-semibold ${STATE_BADGE_TEXT[selectedProcess.state]}`}>
                    {selectedProcess.state}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--win-text-secondary)] block">Program Counter</span>
                  <span className="font-mono tabular-nums">{selectedProcess.program_counter}</span>
                </div>
                <div>
                  <span className="text-[var(--win-text-secondary)] block">Memory Allocation</span>
                  <span className="font-mono tabular-nums">{selectedProcess.memory_mb} MB</span>
                </div>
                <div>
                  <span className="text-[var(--win-text-secondary)] block">CPU Burst / Rem</span>
                  <span className="font-mono tabular-nums">
                    {selectedProcess.burst_time} / {selectedProcess.remaining_time} units
                  </span>
                </div>
                <div>
                  <span className="text-[var(--win-text-secondary)] block">Priority / Arrival</span>
                  <span className="font-mono tabular-nums">
                    P{selectedProcess.priority} · AT {selectedProcess.arrival_time}
                  </span>
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[var(--win-text-secondary)] mb-2">
                  Execute State Transition
                </span>
                {NEXT_TRANSITIONS[selectedProcess.state].length === 0 ? (
                  <p className="text-xs text-[var(--win-text-secondary)]">
                    Process is Terminated. PCB resources released.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {NEXT_TRANSITIONS[selectedProcess.state].map((nextState) => (
                      <button
                        key={nextState}
                        type="button"
                        onClick={() => handleTransition(selectedProcess.pid, nextState)}
                        className="px-3 py-1.5 rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] hover:border-[var(--win-accent)] text-xs font-medium flex items-center gap-1 transition-colors"
                      >
                        <ArrowRight className="w-3 h-3 text-[var(--win-accent)]" /> {nextState}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <p className="text-xs text-[var(--win-text-secondary)] py-8 text-center">
              Select a process from the table to inspect its PCB structure.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
