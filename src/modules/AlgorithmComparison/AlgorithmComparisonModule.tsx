import React, { useState } from 'react';
import { Award, Play } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useOS } from '../../context/OSContext';
import { api } from '../../services/api';
import type { ContiguousResult, PageResult, ScheduleResult } from '../../types/minios';

const SAMPLE_PROCS = [
  { pid: 1, name: 'P1', arrivalTime: 0, burstTime: 7, priority: 2 },
  { pid: 2, name: 'P2', arrivalTime: 2, burstTime: 4, priority: 1 },
  { pid: 3, name: 'P3', arrivalTime: 4, burstTime: 1, priority: 3 },
  { pid: 4, name: 'P4', arrivalTime: 5, burstTime: 4, priority: 2 },
];

export function AlgorithmComparisonModule() {
  const { theme } = useOS();
  const [domain, setDomain] = useState<'cpu' | 'memory' | 'paging'>('cpu');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [cpuQuantum, setCpuQuantum] = useState(2);
  const [cpuProcsText, setCpuProcsText] = useState(
    SAMPLE_PROCS.map((p) => `${p.name},${p.arrivalTime},${p.burstTime},${p.priority}`).join('\n')
  );
  const [cpuResults, setCpuResults] = useState<ScheduleResult[] | null>(null);

  const [memBlocksText, setMemBlocksText] = useState('100, 500, 200, 300, 600');
  const [memRequestsText, setMemRequestsText] = useState('212, 417, 112, 426');
  const [memMode, setMemMode] = useState<'fixed' | 'dynamic'>('fixed');
  const [memResults, setMemResults] = useState<ContiguousResult[] | null>(null);

  const [pageFrames, setPageFrames] = useState(3);
  const [pageRefsText, setPageRefsText] = useState('7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1');
  const [pageResults, setPageResults] = useState<PageResult[] | null>(null);

  const runCpuComparison = async () => {
    try {
      setLoading(true);
      setError(null);
      const lines = cpuProcsText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const procs = lines.map((line, idx) => {
        const parts = line.split(',').map((s) => s.trim());
        return {
          pid: idx + 1,
          name: parts[0] || `P${idx + 1}`,
          arrivalTime: Math.max(0, Number(parts[1] ?? 0)),
          burstTime: Math.max(1, Number(parts[2] ?? 1)),
          priority: Math.max(1, Number(parts[3] ?? 1)),
        };
      });
      if (procs.length === 0) throw new Error('Enter at least one process row.');
      const res = await api.compareScheduling({ timeQuantum: cpuQuantum, processes: procs });
      setCpuResults(res.comparison.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CPU comparison failed');
    } finally {
      setLoading(false);
    }
  };

  const runMemComparison = async () => {
    try {
      setLoading(true);
      setError(null);
      const blocks = memBlocksText
        .split(/[\s,]+/)
        .map(Number)
        .filter((n) => Number.isFinite(n) && n > 0);
      const reqs = memRequestsText
        .split(/[\s,]+/)
        .map(Number)
        .filter((n) => Number.isFinite(n) && n > 0);
      if (blocks.length === 0 || reqs.length === 0) {
        throw new Error('Provide valid positive block sizes and process requests.');
      }
      const ops = reqs.map((size, idx) => ({
        type: 'ALLOCATE' as const,
        pid: idx + 1,
        processName: `P${idx + 1}`,
        size,
      }));
      const res = await api.compareContiguousMemory({ partitionMode: memMode, blocks, operations: ops });
      setMemResults(res.comparison.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Memory comparison failed');
    } finally {
      setLoading(false);
    }
  };

  const runPagingComparison = async () => {
    try {
      setLoading(true);
      setError(null);
      const refs = pageRefsText
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map(Number)
        .filter((n) => Number.isFinite(n) && n >= 0);
      if (refs.length === 0) throw new Error('Provide a valid reference string.');
      const res = await api.comparePaging({ frames: pageFrames, referenceString: refs });
      setPageResults(res.comparison.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Paging comparison failed');
    } finally {
      setLoading(false);
    }
  };

  const bestCpu = cpuResults ? [...cpuResults].sort((a, b) => a.avgWaitingTime - b.avgWaitingTime)[0] : null;
  const bestMem = memResults
    ? [...memResults].sort((a, b) => a.allocationFailures - b.allocationFailures || b.usedMemory - a.usedMemory)[0]
    : null;
  const bestPage = pageResults ? [...pageResults].sort((a, b) => a.pageFaults - b.pageFaults)[0] : null;

  const tooltipStyle = {
    backgroundColor: 'var(--win-surface)',
    borderColor: 'var(--win-border)',
    borderRadius: '10px',
    fontSize: '12px',
    color: 'var(--win-text-primary)',
  };

  const primaryBar = theme === 'dark' ? '#2997E8' : '#0078D4';
  const successBar = theme === 'dark' ? '#35B779' : '#168B55';
  const warnBar = theme === 'dark' ? '#E8AE45' : '#C27803';
  const errorBar = theme === 'dark' ? '#E45D63' : '#D83B3B';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--win-border)]">
        <div>
          <h3 className="text-base font-semibold text-[var(--win-text-primary)]">
            Algorithm Comparison Engine (C++ Benchmark)
          </h3>
          <p className="text-xs text-[var(--win-text-secondary)]">
            Execute identical workloads across competing algorithms and visualize performance metrics
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)]">
          {[
            { id: 'cpu', label: 'CPU Scheduling' },
            { id: 'memory', label: 'Memory Allocation' },
            { id: 'paging', label: 'Page Replacement' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setDomain(t.id as 'cpu' | 'memory' | 'paging')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                domain === t.id
                  ? 'bg-[var(--win-surface)] text-[var(--win-text-primary)] shadow-xs'
                  : 'text-[var(--win-text-secondary)] hover:text-[var(--win-text-primary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="px-3.5 py-2.5 rounded-lg border border-[var(--win-error)]/40 bg-[var(--win-error)]/10 text-xs text-[var(--win-error)]">
          {error}
        </div>
      )}

      {domain === 'cpu' && (
        <div className="space-y-5">
          <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-7">
              <label className="block text-xs font-medium text-[var(--win-text-secondary)] mb-1">
                Processes (Name, ArrivalTime, BurstTime, Priority — one per line)
              </label>
              <textarea
                rows={4}
                value={cpuProcsText}
                onChange={(e) => setCpuProcsText(e.target.value)}
                className="w-full p-2.5 text-xs font-mono rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[var(--win-text-secondary)] mb-1">
                RR Quantum
              </label>
              <input
                type="number"
                min={1}
                value={cpuQuantum}
                onChange={(e) => setCpuQuantum(Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono tabular-nums"
              />
            </div>
            <div className="md:col-span-3">
              <button
                type="button"
                onClick={runCpuComparison}
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg win-accent-bg text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" /> {loading ? 'Benchmarking...' : 'Compare All 6 Algorithms'}
              </button>
            </div>
          </div>

          {cpuResults && (
            <div className="space-y-4">
              {bestCpu && (
                <div className="p-3.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  <Award className="w-4 h-4 shrink-0" />
                  <span>
                    <strong>Lowest Average Waiting Time:</strong> {bestCpu.algorithm} with Avg WT{' '}
                    <span className="font-mono font-bold">{bestCpu.avgWaitingTime.toFixed(2)}</span> and Avg TAT{' '}
                    <span className="font-mono font-bold">{bestCpu.avgTurnaroundTime.toFixed(2)}</span>.
                  </span>
                </div>
              )}

              <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)]">
                <h4 className="text-xs font-semibold mb-3">Average Waiting, Turnaround &amp; Response Time</h4>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={cpuResults.map((r) => ({
                        algorithm: r.algorithm,
                        avgWaiting: Number(r.avgWaitingTime.toFixed(2)),
                        avgTurnaround: Number(r.avgTurnaroundTime.toFixed(2)),
                        avgResponse: Number(r.avgResponseTime.toFixed(2)),
                      }))}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--win-chart-grid)" />
                      <XAxis dataKey="algorithm" tick={{ fontSize: 11, fill: 'var(--win-chart-axis)' }} />
                      <YAxis tick={{ fontSize: 11, fill: 'var(--win-chart-axis)' }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey="avgWaiting" name="Avg Waiting" fill={primaryBar} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="avgTurnaround" name="Avg Turnaround" fill={successBar} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="avgResponse" name="Avg Response" fill={warnBar} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-[var(--win-border)] text-[var(--win-text-secondary)] bg-[var(--win-surface-secondary)]">
                    <tr>
                      <th className="py-2 px-3">Algorithm</th>
                      <th className="py-2 px-3 text-right">Avg WT</th>
                      <th className="py-2 px-3 text-right">Avg TAT</th>
                      <th className="py-2 px-3 text-right">Avg RT</th>
                      <th className="py-2 px-3 text-right">CPU Util</th>
                      <th className="py-2 px-3">Execution Sequence</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--win-border)] font-mono tabular-nums">
                    {cpuResults.map((r) => (
                      <tr key={r.algorithm}>
                        <td className="py-2 px-3 font-sans font-semibold">{r.algorithm}</td>
                        <td className="py-2 px-3 text-right">{r.avgWaitingTime.toFixed(2)}</td>
                        <td className="py-2 px-3 text-right">{r.avgTurnaroundTime.toFixed(2)}</td>
                        <td className="py-2 px-3 text-right">{r.avgResponseTime.toFixed(2)}</td>
                        <td className="py-2 px-3 text-right">{r.cpuUtilization.toFixed(1)}%</td>
                        <td className="py-2 px-3 text-[var(--win-text-secondary)]">
                          {r.executionOrder.map((p) => `P${p}`).join(' -> ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {domain === 'memory' && (
        <div className="space-y-5">
          <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-4">
              <label className="block text-xs text-[var(--win-text-secondary)] mb-1">Partition Sizes (MB)</label>
              <input
                type="text"
                value={memBlocksText}
                onChange={(e) => setMemBlocksText(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono"
              />
            </div>
            <div className="md:col-span-4">
              <label className="block text-xs text-[var(--win-text-secondary)] mb-1">Process Requests (MB)</label>
              <input
                type="text"
                value={memRequestsText}
                onChange={(e) => setMemRequestsText(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-[var(--win-text-secondary)] mb-1">Mode</label>
              <select
                value={memMode}
                onChange={(e) => setMemMode(e.target.value as 'fixed' | 'dynamic')}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)]"
              >
                <option value="fixed">Fixed</option>
                <option value="dynamic">Dynamic</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <button
                type="button"
                onClick={runMemComparison}
                disabled={loading}
                className="w-full py-2 px-3 rounded-lg win-accent-bg text-xs font-semibold"
              >
                Compare Fit
              </button>
            </div>
          </div>

          {memResults && (
            <div className="space-y-4">
              {bestMem && (
                <div className="p-3.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  <Award className="w-4 h-4 shrink-0" />
                  <span>
                    <strong>Top Performer:</strong> {bestMem.algorithm} ({bestMem.allocationSuccesses} allocated,{' '}
                    {bestMem.allocationFailures} failures, {bestMem.internalFragmentation} MB internal frag).
                  </span>
                </div>
              )}

              <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={memResults.map((r) => ({
                      algorithm: r.algorithm,
                      usedMemory: r.usedMemory,
                      internalFrag: r.internalFragmentation,
                      externalFrag: r.externalFragmentation,
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--win-chart-grid)" />
                    <XAxis dataKey="algorithm" tick={{ fontSize: 11, fill: 'var(--win-chart-axis)' }} />
                    <YAxis tick={{ fontSize: 11, fill: 'var(--win-chart-axis)' }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="usedMemory" name="Used MB" fill={primaryBar} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="internalFrag" name="Internal Frag MB" fill={warnBar} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="externalFrag" name="External Frag MB" fill={errorBar} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      {domain === 'paging' && (
        <div className="space-y-5">
          <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-7">
              <label className="block text-xs text-[var(--win-text-secondary)] mb-1">Reference String</label>
              <input
                type="text"
                value={pageRefsText}
                onChange={(e) => setPageRefsText(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-[var(--win-text-secondary)] mb-1">Frames</label>
              <input
                type="number"
                min={1}
                max={12}
                value={pageFrames}
                onChange={(e) => setPageFrames(Math.max(1, Math.min(12, Number(e.target.value))))}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono tabular-nums"
              />
            </div>
            <div className="md:col-span-3">
              <button
                type="button"
                onClick={runPagingComparison}
                disabled={loading}
                className="w-full py-2 px-3 rounded-lg win-accent-bg text-xs font-semibold"
              >
                Compare FIFO / LRU / Optimal
              </button>
            </div>
          </div>

          {pageResults && (
            <div className="space-y-4">
              {bestPage && (
                <div className="p-3.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  <Award className="w-4 h-4 shrink-0" />
                  <span>
                    <strong>Fewest Page Faults:</strong> {bestPage.algorithm} with{' '}
                    <span className="font-mono font-bold">{bestPage.pageFaults}</span> faults (
                    {(bestPage.hitRatio * 100).toFixed(1)}% hit ratio).
                  </span>
                </div>
              )}

              <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={pageResults.map((r) => ({
                      algorithm: r.algorithm,
                      pageFaults: r.pageFaults,
                      pageHits: r.pageHits,
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--win-chart-grid)" />
                    <XAxis dataKey="algorithm" tick={{ fontSize: 11, fill: 'var(--win-chart-axis)' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--win-chart-axis)' }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="pageFaults" name="Page Faults" fill={errorBar} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="pageHits" name="Page Hits" fill={successBar} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
