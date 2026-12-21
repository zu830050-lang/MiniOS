import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Cpu,
  HardDrive,
  Layers,
  RefreshCw,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MODULE_CATALOG, useOS } from '../../context/OSContext';
import { api } from '../../services/api';
import type { DashboardResponse, ModuleId } from '../../types/minios';
import { getModuleIconAccent, renderModuleIcon } from '../../components/Desktop/moduleIcons';

export function SystemMonitorModule() {
  const { openModule, cppEngineAvailable, theme } = useOS();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.getDashboard();
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load system monitor');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading && !data) {
    return <div className="py-16 text-center text-xs text-[var(--win-text-secondary)]">Loading MiniOS System Monitor...</div>;
  }

  if (error || !data) {
    return (
      <div className="p-4 rounded-xl border border-[var(--win-error)]/40 bg-[var(--win-error)]/10 text-xs text-[var(--win-error)]">
        {error || 'Unable to fetch dashboard metrics.'}
      </div>
    );
  }

  const m = data.metrics;
  const processChartData = [
    { state: 'New', count: m.newProcesses, color: '#0078D4' },
    { state: 'Ready', count: m.readyProcesses, color: '#D97706' },
    { state: 'Running', count: m.runningProcesses, color: '#168B55' },
    { state: 'Waiting', count: m.waitingProcesses, color: '#4F46E5' },
    { state: 'Terminated', count: m.terminatedProcesses, color: '#D83B3B' },
  ];

  const schedChartData = [...data.recentScheduling]
    .reverse()
    .map((s, idx) => ({
      run: `${s.algorithm} #${idx + 1}`,
      avgWait: Number(s.avg_waiting_time.toFixed(2)),
      avgTat: Number(s.avg_turnaround_time.toFixed(2)),
      cpuPct: Number(s.cpu_utilization.toFixed(1)),
    }));

  const quickLaunchIds: ModuleId[] = [
    'process',
    'scheduling',
    'memory',
    'deadlock',
    'filesystem',
    'multithreading',
    'comparison',
    'learning',
  ];

  const tooltipStyle = {
    backgroundColor: 'var(--win-surface)',
    borderColor: 'var(--win-border)',
    borderRadius: '10px',
    fontSize: '12px',
    color: 'var(--win-text-primary)',
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--win-border)]">
        <div>
          <h3 className="text-base font-semibold text-[var(--win-text-primary)]">
            Performance &amp; System Monitor
          </h3>
          <p className="text-xs text-[var(--win-text-secondary)]">
            Simulated Kernel Telemetry · C++20 Engine:{' '}
            <span
              className="font-semibold"
              style={{ color: cppEngineAvailable ? 'var(--win-success)' : 'var(--win-error)' }}
            >
              {cppEngineAvailable ? 'Compiled & Ready' : 'Not Compiled'}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={loadDashboard}
          className="px-3 py-1.5 rounded-lg border border-[var(--win-border)] bg-[var(--win-surface)] hover:bg-[var(--win-surface-hover)] text-xs font-medium flex items-center gap-1.5 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh Telemetry
        </button>
      </div>

      {/* Top Performance KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)]">
          <div className="flex items-center justify-between text-xs text-[var(--win-text-secondary)]">
            <span>Simulated CPU Load</span>
            <Cpu className="w-4 h-4 text-[var(--win-accent)]" />
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums mt-1 text-[var(--win-text-primary)]">
            {m.simulatedCpuPct}%
          </div>
          <div className="text-[11px] text-[var(--win-text-secondary)] mt-1 tabular-nums">
            {m.runningProcesses} running · {m.readyProcesses} ready · {m.waitingProcesses} waiting
          </div>
        </div>

        <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)]">
          <div className="flex items-center justify-between text-xs text-[var(--win-text-secondary)]">
            <span>Simulated Memory</span>
            <Layers className="w-4 h-4 text-[var(--win-success)]" />
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums mt-1 text-[var(--win-text-primary)]">
            {m.usedMemoryMB} / {m.totalMemoryMB} MB
          </div>
          <div className="text-[11px] text-[var(--win-text-secondary)] mt-1 tabular-nums">
            {m.availableMemoryMB} MB available for processes
          </div>
        </div>

        <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)]">
          <div className="flex items-center justify-between text-xs text-[var(--win-text-secondary)]">
            <span>Process &amp; Thread Pool</span>
            <Activity className="w-4 h-4 text-[var(--win-warning)]" />
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums mt-1 text-[var(--win-text-primary)]">
            {m.totalProcesses} Procs · {m.activeThreads} Thr
          </div>
          <div className="text-[11px] text-[var(--win-text-secondary)] mt-1 tabular-nums">
            {m.terminatedProcesses} terminated · {m.totalThreadsSpawned} threads run
          </div>
        </div>

        <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)]">
          <div className="flex items-center justify-between text-xs text-[var(--win-text-secondary)]">
            <span>Virtual Disk Usage</span>
            <HardDrive className="w-4 h-4 text-[var(--win-accent)]" />
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums mt-1 text-[var(--win-text-primary)]">
            {(m.virtualDiskUsedBytes / 1024).toFixed(1)} KB
          </div>
          <div className="text-[11px] text-[var(--win-text-secondary)] mt-1 tabular-nums">
            {m.virtualFileCount} files across {m.virtualDirCount} directories
          </div>
        </div>
      </div>

      {/* Quick Module Launcher Tiles */}
      <div>
        <h4 className="text-xs font-semibold text-[var(--win-text-secondary)] mb-2.5">
          OS Simulator Applications
        </h4>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {quickLaunchIds.map((id) => {
            const mod = MODULE_CATALOG.find((x) => x.id === id);
            if (!mod) return null;
            return (
              <button
                key={id}
                type="button"
                onClick={() => openModule(id)}
                className="p-3 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] hover:bg-[var(--win-surface-hover)] hover:border-[var(--win-accent)]/60 text-left transition-colors flex items-start gap-2.5"
              >
                <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${getModuleIconAccent(id)}`}>
                  {renderModuleIcon(id, 'w-4 h-4')}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--win-text-primary)] truncate">{mod.title}</div>
                  <div className="text-[11px] text-[var(--win-text-secondary)] mt-0.5 line-clamp-1">
                    {mod.description}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)]">
          <h4 className="text-xs font-semibold mb-3 text-[var(--win-text-primary)]">Process State Distribution</h4>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={processChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--win-chart-grid)" />
                <XAxis dataKey="state" tick={{ fontSize: 11, fill: 'var(--win-chart-axis)' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--win-chart-axis)' }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {processChartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)]">
          <h4 className="text-xs font-semibold mb-3 text-[var(--win-text-primary)]">
            Recent CPU Scheduler Runs (WT vs TAT)
          </h4>
          {schedChartData.length === 0 ? (
            <div className="h-52 flex flex-col items-center justify-center text-xs text-[var(--win-text-secondary)] gap-2">
              <span>No scheduling runs recorded yet.</span>
              <button
                type="button"
                onClick={() => openModule('scheduling')}
                className="px-3 py-1.5 rounded-lg win-accent-bg text-xs font-medium"
              >
                Open CPU Scheduler
              </button>
            </div>
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={schedChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--win-chart-grid)" />
                  <XAxis dataKey="run" tick={{ fontSize: 10, fill: 'var(--win-chart-axis)' }} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--win-chart-axis)' }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar
                    dataKey="avgWait"
                    name="Avg WT"
                    fill={theme === 'dark' ? '#2997E8' : '#0078D4'}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="avgTat"
                    name="Avg TAT"
                    fill={theme === 'dark' ? '#35B779' : '#168B55'}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* System Specs & Chronological Activity Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-2.5 text-xs">
          <h4 className="font-semibold text-[var(--win-text-primary)]">Environment Specification</h4>
          <div className="divide-y divide-[var(--win-border)]">
            <div className="py-1.5 flex justify-between">
              <span className="text-[var(--win-text-secondary)]">OS Build</span>
              <span className="font-mono font-medium">MiniOS 24H2</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-[var(--win-text-secondary)]">Compute Core</span>
              <span className="font-mono font-medium">Native C++20</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-[var(--win-text-secondary)]">Persistence</span>
              <span className="font-mono font-medium">SQLite WAL</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-[var(--win-text-secondary)]">UI Theme</span>
              <span className="font-medium capitalize">{theme} Fluent</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[var(--win-border)] bg-[var(--win-surface-secondary)] flex items-center justify-between">
            <h4 className="text-xs font-semibold text-[var(--win-text-primary)]">Chronological System Activity Logs</h4>
            <span className="text-[11px] text-[var(--win-text-secondary)] tabular-nums">
              {data.activityLogs.length} events
            </span>
          </div>
          <div className="max-h-52 overflow-y-auto divide-y divide-[var(--win-border)] text-xs">
            {data.activityLogs.map((log) => (
              <div key={log.id} className="px-4 py-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-semibold text-[var(--win-accent)] shrink-0">{log.module}</span>
                  <span className="text-[var(--win-text-secondary)]">·</span>
                  <span className="text-[var(--win-text-primary)] truncate">{log.message}</span>
                </div>
                <span className="font-mono text-[11px] tabular-nums text-[var(--win-text-secondary)] shrink-0">
                  {log.created_at}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
