import React, { useEffect, useState } from 'react';
import { Pause, Play, Plus, RotateCcw, SkipBack, SkipForward, Trash2 } from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { api } from '../../services/api';
import type { ContiguousResult, PageResult } from '../../types/minios';

interface MemOpRow {
  type: 'ALLOCATE' | 'DEALLOCATE';
  pid: number;
  processName: string;
  size: number;
}

const DEFAULT_BLOCKS = [100, 500, 200, 300, 600];
const DEFAULT_OPS: MemOpRow[] = [
  { type: 'ALLOCATE', pid: 1, processName: 'P1', size: 212 },
  { type: 'ALLOCATE', pid: 2, processName: 'P2', size: 417 },
  { type: 'ALLOCATE', pid: 3, processName: 'P3', size: 112 },
  { type: 'ALLOCATE', pid: 4, processName: 'P4', size: 426 },
];

export function MemoryManagementModule() {
  const { simulationSpeed, refreshSystemPulse, reopenPayload, clearReopenPayload } = useOS();
  const [activeTab, setActiveTab] = useState<'contiguous' | 'paging'>('contiguous');
  const [error, setError] = useState<string | null>(null);

  const [blocksInput, setBlocksInput] = useState(DEFAULT_BLOCKS.join(', '));
  const [algoContig, setAlgoContig] = useState('FIRST_FIT');
  const [partitionMode, setPartitionMode] = useState<'fixed' | 'dynamic'>('fixed');
  const [ops, setOps] = useState<MemOpRow[]>(DEFAULT_OPS);
  const [contigResult, setContigResult] = useState<ContiguousResult | null>(null);
  const [contigCompare, setContigCompare] = useState<ContiguousResult[] | null>(null);

  const [refInput, setRefInput] = useState('7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1');
  const [frameCount, setFrameCount] = useState(3);
  const [algoPaging, setAlgoPaging] = useState('LRU');
  const [pageResult, setPageResult] = useState<PageResult | null>(null);
  const [pageCompare, setPageCompare] = useState<PageResult[] | null>(null);
  const [stepCursor, setStepCursor] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (reopenPayload && reopenPayload.moduleId === 'memory') {
      try {
        const parsed = JSON.parse(reopenPayload.inputJson) as {
          blocks?: number[];
          operations?: MemOpRow[];
          algorithm?: string;
          partitionMode?: 'fixed' | 'dynamic';
          frames?: number;
          referenceString?: number[];
        };
        if (parsed.blocks && parsed.operations) {
          setActiveTab('contiguous');
          setBlocksInput(parsed.blocks.join(', '));
          setOps(parsed.operations);
          if (parsed.algorithm) setAlgoContig(parsed.algorithm);
          if (parsed.partitionMode) setPartitionMode(parsed.partitionMode);
        } else if (parsed.referenceString) {
          setActiveTab('paging');
          setRefInput(parsed.referenceString.join(', '));
          if (parsed.frames) setFrameCount(parsed.frames);
          if (parsed.algorithm) setAlgoPaging(parsed.algorithm);
        }
      } catch {
        // Ignore invalid JSON
      }
      clearReopenPayload();
    }
  }, [reopenPayload, clearReopenPayload]);

  useEffect(() => {
    if (!isPlaying || !pageResult) return;
    if (stepCursor >= pageResult.steps.length - 1) {
      setIsPlaying(false);
      return;
    }
    const t = setTimeout(() => {
      setStepCursor((s) => Math.min(pageResult.steps.length - 1, s + 1));
    }, Math.round(700 / simulationSpeed));
    return () => clearTimeout(t);
  }, [isPlaying, stepCursor, pageResult, simulationSpeed]);

  const parseNumberList = (raw: string): number[] =>
    raw
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map(Number)
      .filter((n) => Number.isFinite(n) && n >= 0);

  const handleRunContiguous = async () => {
    const blocks = parseNumberList(blocksInput).filter((n) => n > 0);
    if (blocks.length === 0) {
      setError('Enter positive comma-separated memory block sizes (e.g. 100, 500, 200).');
      return;
    }
    try {
      setError(null);
      const res = await api.runContiguousMemory({
        algorithm: algoContig,
        partitionMode,
        blocks,
        operations: ops,
      });
      setContigResult(res.result);
      await refreshSystemPulse();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Contiguous allocation failed');
    }
  };

  const handleCompareContiguous = async () => {
    const blocks = parseNumberList(blocksInput).filter((n) => n > 0);
    if (blocks.length === 0) {
      setError('Enter valid memory block sizes.');
      return;
    }
    try {
      setError(null);
      const res = await api.compareContiguousMemory({ partitionMode, blocks, operations: ops });
      setContigCompare(res.comparison.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Comparison failed');
    }
  };

  const handleRunPaging = async () => {
    const refs = parseNumberList(refInput);
    if (refs.length === 0) {
      setError('Enter a valid page reference string (e.g. 7, 0, 1, 2, 0, 3).');
      return;
    }
    try {
      setError(null);
      const res = await api.runPaging({
        algorithm: algoPaging,
        frames: frameCount,
        referenceString: refs,
      });
      setPageResult(res.result);
      setStepCursor(res.result.steps.length - 1);
      setIsPlaying(false);
      await refreshSystemPulse();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Page replacement failed');
    }
  };

  const handleComparePaging = async () => {
    const refs = parseNumberList(refInput);
    if (refs.length === 0) {
      setError('Enter a valid reference string.');
      return;
    }
    try {
      setError(null);
      const res = await api.comparePaging({ frames: frameCount, referenceString: refs });
      setPageCompare(res.comparison.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Paging comparison failed');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header + Segmented Tab */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--win-border)]">
        <div>
          <h3 className="text-base font-semibold text-[var(--win-text-primary)]">
            Memory Manager (C++ Engine)
          </h3>
          <p className="text-xs text-[var(--win-text-secondary)]">
            Contiguous partition allocation (First/Best/Worst Fit) and Virtual Memory paging (FIFO/LRU/Optimal)
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)]">
          <button
            type="button"
            onClick={() => setActiveTab('contiguous')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'contiguous'
                ? 'bg-[var(--win-surface)] text-[var(--win-text-primary)] shadow-xs'
                : 'text-[var(--win-text-secondary)] hover:text-[var(--win-text-primary)]'
            }`}
          >
            Contiguous Allocation
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('paging')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'paging'
                ? 'bg-[var(--win-surface)] text-[var(--win-text-primary)] shadow-xs'
                : 'text-[var(--win-text-secondary)] hover:text-[var(--win-text-primary)]'
            }`}
          >
            Virtual Memory &amp; Paging
          </button>
        </div>
      </div>

      {error && (
        <div className="px-3.5 py-2.5 rounded-lg border border-[var(--win-error)]/40 bg-[var(--win-error)]/10 text-xs text-[var(--win-error)]">
          {error}
        </div>
      )}

      {activeTab === 'contiguous' ? (
        <div className="space-y-5">
          {/* Config Panel */}
          <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-5">
              <label className="block text-xs font-medium text-[var(--win-text-secondary)] mb-1">
                Memory Block Sizes (MB, comma-separated)
              </label>
              <input
                type="text"
                value={blocksInput}
                onChange={(e) => setBlocksInput(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[var(--win-text-secondary)] mb-1">Algorithm</label>
              <select
                value={algoContig}
                onChange={(e) => setAlgoContig(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)]"
              >
                <option value="FIRST_FIT">First Fit</option>
                <option value="BEST_FIT">Best Fit</option>
                <option value="WORST_FIT">Worst Fit</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[var(--win-text-secondary)] mb-1">Partitioning</label>
              <select
                value={partitionMode}
                onChange={(e) => setPartitionMode(e.target.value as 'fixed' | 'dynamic')}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)]"
              >
                <option value="fixed">Fixed Partitions</option>
                <option value="dynamic">Dynamic Split</option>
              </select>
            </div>

            <div className="md:col-span-2 flex gap-2">
              <button
                type="button"
                onClick={handleRunContiguous}
                className="flex-1 py-2 px-3 rounded-lg win-accent-bg text-xs font-semibold whitespace-nowrap"
              >
                Allocate
              </button>
              <button
                type="button"
                onClick={handleCompareContiguous}
                className="py-2 px-3 rounded-lg border border-[var(--win-border)] bg-[var(--win-surface)] hover:bg-[var(--win-surface-hover)] text-xs font-medium whitespace-nowrap"
              >
                Compare
              </button>
            </div>
          </div>

          {/* Allocation Operations List */}
          <div className="rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[var(--win-border)] bg-[var(--win-surface-secondary)] flex items-center justify-between">
              <h4 className="text-xs font-semibold">Allocation / Deallocation Sequence</h4>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const nextPid = ops.reduce((m, o) => Math.max(m, o.pid), 0) + 1;
                    setOps((prev) => [
                      ...prev,
                      { type: 'ALLOCATE', pid: nextPid, processName: `P${nextPid}`, size: 128 },
                    ]);
                  }}
                  className="px-2.5 py-1 rounded-md border border-[var(--win-border)] bg-[var(--win-surface)] hover:bg-[var(--win-surface-hover)] text-xs font-medium flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Add Step
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBlocksInput(DEFAULT_BLOCKS.join(', '));
                    setOps(DEFAULT_OPS);
                    setContigResult(null);
                    setContigCompare(null);
                  }}
                  className="px-2.5 py-1 rounded-md border border-[var(--win-border)] text-xs flex items-center gap-1 hover:bg-[var(--win-surface-hover)]"
                >
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
              </div>
            </div>

            <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {ops.map((op, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-1">
                    <select
                      value={op.type}
                      onChange={(e) =>
                        setOps((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, type: e.target.value as 'ALLOCATE' | 'DEALLOCATE' } : row
                          )
                        )
                      }
                      className="px-2 py-1 rounded border border-[var(--win-border)] bg-[var(--win-surface)] text-[11px] font-medium"
                    >
                      <option value="ALLOCATE">ALLOCATE</option>
                      <option value="DEALLOCATE">DEALLOCATE</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setOps((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1 text-[var(--win-error)] hover:bg-[var(--win-error)]/15 rounded"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      value={op.pid}
                      onChange={(e) => {
                        const pid = Math.max(1, Number(e.target.value));
                        setOps((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, pid, processName: `P${pid}` } : row))
                        );
                      }}
                      className="w-16 px-2 py-1 rounded border border-[var(--win-border)] bg-[var(--win-surface)] font-mono tabular-nums"
                      title="PID"
                    />
                    {op.type === 'ALLOCATE' && (
                      <input
                        type="number"
                        min={1}
                        value={op.size}
                        onChange={(e) =>
                          setOps((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, size: Math.max(1, Number(e.target.value)) } : row
                            )
                          )
                        }
                        className="flex-1 px-2 py-1 rounded border border-[var(--win-border)] bg-[var(--win-surface)] font-mono tabular-nums"
                        placeholder="Size MB"
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Graphical Memory Map */}
          {contigResult && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  { label: 'Total Memory', value: `${contigResult.totalMemory} MB` },
                  { label: 'Used Memory', value: `${contigResult.usedMemory} MB` },
                  { label: 'Available Free', value: `${contigResult.availableMemory} MB` },
                  { label: 'Internal Frag', value: `${contigResult.internalFragmentation} MB` },
                  { label: 'External Frag', value: `${contigResult.externalFragmentation} MB` },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="p-3 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)]"
                  >
                    <div className="text-[11px] text-[var(--win-text-secondary)]">{stat.label}</div>
                    <div className="text-base font-semibold font-mono tabular-nums mt-0.5">{stat.value}</div>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold">Visual Physical Memory Map ({contigResult.algorithm})</h4>
                  <div className="flex items-center gap-4 text-[11px] text-[var(--win-text-secondary)]">
                    <span className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-sm bg-[var(--win-accent)] inline-block" /> Allocated Payload
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-sm bg-amber-500/80 inline-block" /> Internal Fragmentation
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-sm bg-slate-300 dark:bg-slate-700 inline-block" /> Free Block
                    </span>
                  </div>
                </div>

                <div className="flex h-16 rounded-lg overflow-hidden border border-[var(--win-border-strong)]">
                  {contigResult.blocks.map((b) => {
                    const widthPct = (b.size / Math.max(1, contigResult.totalMemory)) * 100;
                    const payloadPct = b.free ? 0 : (b.requestedSize / b.size) * 100;
                    const fragPct = b.free ? 0 : (b.internalFrag / b.size) * 100;

                    return (
                      <div
                        key={b.blockId}
                        style={{ width: `${widthPct}%` }}
                        title={
                          b.free
                            ? `Block #${b.blockId}: FREE (${b.size} MB)`
                            : `Block #${b.blockId}: ${b.processName} (${b.requestedSize} MB used, ${b.internalFrag} MB internal frag)`
                        }
                        className="relative flex border-r border-white/40 dark:border-black/40 last:border-r-0 overflow-hidden"
                      >
                        {b.free ? (
                          <div className="w-full h-full bg-[var(--win-surface-secondary)] flex flex-col items-center justify-center px-1 text-[10px]">
                            <span className="font-semibold text-[var(--win-text-primary)]">Free</span>
                            <span className="font-mono tabular-nums text-[var(--win-text-secondary)]">{b.size}MB</span>
                          </div>
                        ) : (
                          <>
                            <div
                              style={{ width: `${payloadPct}%`, backgroundColor: 'var(--win-accent)' }}
                              className="h-full text-white flex flex-col items-center justify-center px-1 text-[10px] overflow-hidden"
                            >
                              <span className="font-semibold truncate">{b.processName}</span>
                              <span className="font-mono tabular-nums opacity-90">{b.requestedSize}MB</span>
                            </div>
                            {fragPct > 0 && (
                              <div
                                style={{ width: `${fragPct}%` }}
                                className="h-full bg-amber-500/80 text-slate-950 flex flex-col items-center justify-center px-0.5 text-[9px] font-mono tabular-nums overflow-hidden"
                              >
                                {b.internalFrag}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                {contigResult.failedProcesses.length > 0 && (
                  <div className="px-3 py-2 rounded-lg border border-[var(--win-error)]/40 bg-[var(--win-error)]/10 text-xs text-[var(--win-error)]">
                    Allocation Failures ({contigResult.failedProcesses.length}): {contigResult.failedProcesses.join(', ')}
                  </div>
                )}

                <div className="space-y-1 text-xs font-mono text-[var(--win-text-secondary)]">
                  {contigResult.logs.map((l, i) => (
                    <div key={i}>• {l}</div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {contigCompare && (
            <div className="rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[var(--win-border)] bg-[var(--win-surface-secondary)]">
                <h4 className="text-xs font-semibold">First Fit vs Best Fit vs Worst Fit Comparison</h4>
              </div>
              <table className="w-full text-xs text-left">
                <thead className="border-b border-[var(--win-border)] text-[var(--win-text-secondary)]">
                  <tr>
                    <th className="py-2 px-3">Algorithm</th>
                    <th className="py-2 px-3 text-right">Used Memory</th>
                    <th className="py-2 px-3 text-right">Internal Frag</th>
                    <th className="py-2 px-3 text-right">External Frag</th>
                    <th className="py-2 px-3 text-right">Successes</th>
                    <th className="py-2 px-3 text-right">Failures</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--win-border)] font-mono tabular-nums">
                  {contigCompare.map((c) => (
                    <tr key={c.algorithm}>
                      <td className="py-2 px-3 font-sans font-semibold">{c.algorithm}</td>
                      <td className="py-2 px-3 text-right">{c.usedMemory} MB</td>
                      <td className="py-2 px-3 text-right">{c.internalFragmentation} MB</td>
                      <td className="py-2 px-3 text-right">{c.externalFragmentation} MB</td>
                      <td className="py-2 px-3 text-right text-[var(--win-success)]">{c.allocationSuccesses}</td>
                      <td className="py-2 px-3 text-right text-[var(--win-error)]">{c.allocationFailures}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-5">
              <label className="block text-xs font-medium text-[var(--win-text-secondary)] mb-1">
                Page Reference String (comma or space separated)
              </label>
              <input
                type="text"
                value={refInput}
                onChange={(e) => setRefInput(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[var(--win-text-secondary)] mb-1">Frames</label>
              <input
                type="number"
                min={1}
                max={12}
                value={frameCount}
                onChange={(e) => setFrameCount(Math.max(1, Math.min(12, Number(e.target.value))))}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono tabular-nums"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[var(--win-text-secondary)] mb-1">
                Replacement Policy
              </label>
              <select
                value={algoPaging}
                onChange={(e) => setAlgoPaging(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)]"
              >
                <option value="FIFO">FIFO (First-In First-Out)</option>
                <option value="LRU">LRU (Least Recently Used)</option>
                <option value="OPTIMAL">Optimal (Belady&apos;s)</option>
              </select>
            </div>

            <div className="md:col-span-2 flex gap-2">
              <button
                type="button"
                onClick={handleRunPaging}
                className="flex-1 py-2 px-3 rounded-lg win-accent-bg text-xs font-semibold whitespace-nowrap"
              >
                Run Paging
              </button>
              <button
                type="button"
                onClick={handleComparePaging}
                className="py-2 px-3 rounded-lg border border-[var(--win-border)] bg-[var(--win-surface)] hover:bg-[var(--win-surface-hover)] text-xs font-medium whitespace-nowrap"
              >
                Compare
              </button>
            </div>
          </div>

          {pageResult && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Total References', value: pageResult.totalReferences },
                  { label: 'Page Faults', value: pageResult.pageFaults },
                  { label: 'Page Hits', value: pageResult.pageHits },
                  { label: 'Fault Ratio', value: `${(pageResult.faultRatio * 100).toFixed(1)}%` },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="p-3 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)]"
                  >
                    <div className="text-[11px] text-[var(--win-text-secondary)]">{stat.label}</div>
                    <div className="text-lg font-semibold font-mono tabular-nums mt-0.5">{stat.value}</div>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold">
                      Page Frame Timeline ({pageResult.algorithm}) · Step {stepCursor + 1}/{pageResult.steps.length}
                    </h4>
                    <p className="text-xs text-[var(--win-text-secondary)]">
                      Page {pageResult.steps[stepCursor]?.page} →{' '}
                      {pageResult.steps[stepCursor]?.hit
                        ? 'HIT (already in physical frame)'
                        : `FAULT${
                            pageResult.steps[stepCursor]?.replacedPage !== -1
                              ? ` (evicted page ${pageResult.steps[stepCursor]?.replacedPage})`
                              : ' (loaded into free frame)'
                          }`}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setStepCursor(0);
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--win-border)] text-xs font-medium hover:bg-[var(--win-surface-hover)]"
                    >
                      Start
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setStepCursor((s) => Math.max(0, s - 1));
                      }}
                      className="p-1.5 rounded-lg border border-[var(--win-border)] hover:bg-[var(--win-surface-hover)]"
                    >
                      <SkipBack className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (stepCursor >= pageResult.steps.length - 1) setStepCursor(0);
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
                        setStepCursor((s) => Math.min(pageResult.steps.length - 1, s + 1));
                      }}
                      className="p-1.5 rounded-lg border border-[var(--win-border)] hover:bg-[var(--win-surface-hover)]"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto pb-1">
                  <table className="text-xs font-mono tabular-nums border-collapse">
                    <thead>
                      <tr>
                        <th className="py-1.5 px-2.5 text-left text-[var(--win-text-secondary)] font-sans">Ref</th>
                        {pageResult.steps.map((st, idx) => (
                          <th
                            key={st.step}
                            onClick={() => {
                              setIsPlaying(false);
                              setStepCursor(idx);
                            }}
                            className={`py-1.5 px-3 text-center cursor-pointer border-b border-[var(--win-border)] ${
                              idx === stepCursor
                                ? 'win-accent-bg rounded-t-md'
                                : idx <= stepCursor
                                ? 'text-[var(--win-text-primary)]'
                                : 'text-[var(--win-text-secondary)] opacity-40'
                            }`}
                          >
                            {st.page}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from({ length: pageResult.frameCount }).map((_, fIdx) => (
                        <tr key={fIdx}>
                          <td className="py-1.5 px-2.5 text-[var(--win-text-secondary)] font-sans whitespace-nowrap">
                            Frame {fIdx}
                          </td>
                          {pageResult.steps.map((st, idx) => {
                            const visible = idx <= stepCursor;
                            const val = st.frames[fIdx];
                            const isTarget = visible && val === st.page;
                            return (
                              <td
                                key={st.step}
                                className={`py-1.5 px-3 text-center border border-[var(--win-border)] ${
                                  !visible
                                    ? 'opacity-20'
                                    : isTarget
                                    ? st.hit
                                      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold'
                                      : 'bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold'
                                    : 'bg-[var(--win-surface-secondary)]'
                                }`}
                              >
                                {visible ? (val === -1 ? '–' : val) : ''}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                      <tr>
                        <td className="py-1.5 px-2.5 text-[var(--win-text-secondary)] font-sans">Status</td>
                        {pageResult.steps.map((st, idx) => (
                          <td
                            key={st.step}
                            className={`py-1.5 px-3 text-center font-sans font-semibold text-[11px] ${
                              idx > stepCursor
                                ? 'opacity-20'
                                : st.hit
                                ? 'text-[var(--win-success)]'
                                : 'text-[var(--win-error)]'
                            }`}
                          >
                            {idx <= stepCursor ? (st.hit ? 'HIT' : 'FAULT') : ''}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {pageCompare && (
            <div className="rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[var(--win-border)] bg-[var(--win-surface-secondary)]">
                <h4 className="text-xs font-semibold">FIFO vs LRU vs Optimal Page Replacement Comparison</h4>
              </div>
              <table className="w-full text-xs text-left">
                <thead className="border-b border-[var(--win-border)] text-[var(--win-text-secondary)]">
                  <tr>
                    <th className="py-2 px-3">Algorithm</th>
                    <th className="py-2 px-3 text-right">Page Faults</th>
                    <th className="py-2 px-3 text-right">Page Hits</th>
                    <th className="py-2 px-3 text-right">Fault Ratio</th>
                    <th className="py-2 px-3 text-right">Hit Ratio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--win-border)] font-mono tabular-nums">
                  {pageCompare.map((p) => (
                    <tr key={p.algorithm}>
                      <td className="py-2 px-3 font-sans font-semibold">{p.algorithm}</td>
                      <td className="py-2 px-3 text-right text-[var(--win-error)]">{p.pageFaults}</td>
                      <td className="py-2 px-3 text-right text-[var(--win-success)]">{p.pageHits}</td>
                      <td className="py-2 px-3 text-right">{(p.faultRatio * 100).toFixed(1)}%</td>
                      <td className="py-2 px-3 text-right">{(p.hitRatio * 100).toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
