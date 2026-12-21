import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { api } from '../../services/api';
import type { HistoryItem, ModuleId } from '../../types/minios';

function mapModuleNameToId(mod: string): ModuleId | null {
  if (mod === 'CPU Scheduling') return 'scheduling';
  if (mod === 'Memory Management' || mod === 'Virtual Memory') return 'memory';
  if (mod === 'Deadlock Management') return 'deadlock';
  if (mod === 'Multithreading') return 'multithreading';
  return null;
}

export function SimulationHistoryModule() {
  const { reopenSimulation } = useOS();
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const loadHistory = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.getHistory(filter || undefined);
      setItems(res.history);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleDelete = async (id: number) => {
    await api.deleteHistoryItem(id);
    await loadHistory();
  };

  const handleClearAll = async () => {
    await api.clearHistory();
    await loadHistory();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--win-border)]">
        <div>
          <h3 className="text-base font-semibold">Saved Simulation History (SQLite)</h3>
          <p className="text-xs text-[var(--win-text-secondary)]">
            Reopen saved configurations or manage recorded experiments
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)]"
          >
            <option value="">All Modules</option>
            <option value="CPU Scheduling">CPU Scheduling</option>
            <option value="Memory Management">Memory Management</option>
            <option value="Virtual Memory">Virtual Memory</option>
            <option value="Deadlock Management">Deadlock Management</option>
            <option value="Multithreading">Multithreading</option>
          </select>
          <button
            type="button"
            onClick={loadHistory}
            className="p-1.5 rounded-lg border border-[var(--win-border)] bg-[var(--win-surface)] hover:bg-[var(--win-surface-hover)]"
            title="Refresh"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleClearAll}
            className="px-3 py-1.5 rounded-lg border border-[var(--win-error)]/40 text-[var(--win-error)] text-xs font-medium hover:bg-[var(--win-error)]/10"
          >
            Clear All
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-[var(--win-text-secondary)]">Loading saved history...</div>
      ) : items.length === 0 ? (
        <div className="py-12 text-center text-xs text-[var(--win-text-secondary)]">
          No simulation runs recorded yet. Execute algorithms in CPU Scheduler, Memory, Deadlock, or Multithreading to save history here.
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item) => {
            const targetModule = mapModuleNameToId(item.module);
            return (
              <div
                key={item.id}
                className="p-3.5 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-[var(--win-accent)]">{item.module}</span>
                    <span className="text-[var(--win-text-secondary)]">·</span>
                    <span className="font-medium text-[var(--win-text-primary)]">{item.title}</span>
                  </div>
                  <div className="text-xs text-[var(--win-text-secondary)]">{item.summary}</div>
                  <div className="text-[11px] font-mono tabular-nums text-[var(--win-text-secondary)]">
                    {item.created_at}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {targetModule && (
                    <button
                      type="button"
                      onClick={() => reopenSimulation(targetModule, item.input_json)}
                      className="px-3 py-1.5 rounded-lg win-accent-bg text-xs font-medium flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" /> Reopen
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="p-1.5 rounded-lg text-[var(--win-error)] hover:bg-[var(--win-error)]/15"
                    title="Delete Entry"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
