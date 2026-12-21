import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Pause,
  Play,
  ShieldAlert,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { api } from '../../services/api';
import type { BankersResult, DeadlockDetectionResult } from '../../types/minios';

const SAFE_PRESET = {
  numProcesses: 5,
  numResources: 3,
  available: [3, 3, 2],
  allocation: [
    [0, 1, 0],
    [2, 0, 0],
    [3, 0, 2],
    [2, 1, 1],
    [0, 0, 2],
  ],
  maximum: [
    [7, 5, 3],
    [3, 2, 2],
    [9, 0, 2],
    [2, 2, 2],
    [4, 3, 3],
  ],
  requestMatrix: [
    [0, 0, 0],
    [2, 0, 2],
    [0, 0, 0],
    [1, 0, 0],
    [0, 0, 2],
  ],
};

const DEADLOCK_PRESET = {
  numProcesses: 4,
  numResources: 3,
  available: [0, 0, 0],
  allocation: [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
    [0, 0, 0],
  ],
  maximum: [
    [1, 1, 0],
    [0, 1, 1],
    [1, 0, 1],
    [1, 1, 1],
  ],
  requestMatrix: [
    [0, 1, 0],
    [0, 0, 1],
    [1, 0, 0],
    [0, 0, 0],
  ],
};

export function DeadlockManagementModule() {
  const { simulationSpeed, refreshSystemPulse, reopenPayload, clearReopenPayload } = useOS();
  const [mode, setMode] = useState<'bankers' | 'detection' | 'prevention'>('bankers');
  const [numProcesses, setNumProcesses] = useState(SAFE_PRESET.numProcesses);
  const [numResources, setNumResources] = useState(SAFE_PRESET.numResources);
  const [available, setAvailable] = useState<number[]>(SAFE_PRESET.available);
  const [allocation, setAllocation] = useState<number[][]>(SAFE_PRESET.allocation);
  const [maximum, setMaximum] = useState<number[][]>(SAFE_PRESET.maximum);
  const [requestMatrix, setRequestMatrix] = useState<number[][]>(SAFE_PRESET.requestMatrix);

  const [enableReq, setEnableReq] = useState(false);
  const [reqProcessIdx, setReqProcessIdx] = useState(1);
  const [reqVector, setReqVector] = useState<number[]>([1, 0, 2]);

  const [bankerResult, setBankerResult] = useState<BankersResult | null>(null);
  const [detectResult, setDetectResult] = useState<DeadlockDetectionResult | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (reopenPayload && reopenPayload.moduleId === 'deadlock') {
      try {
        const p = JSON.parse(reopenPayload.inputJson) as {
          numProcesses?: number;
          numResources?: number;
          available?: number[];
          allocation?: number[][];
          maximum?: number[][];
          requestMatrix?: number[][];
        };
        if (p.numProcesses && p.numResources && p.available && p.allocation) {
          setNumProcesses(p.numProcesses);
          setNumResources(p.numResources);
          setAvailable(p.available);
          setAllocation(p.allocation);
          if (p.maximum) {
            setMode('bankers');
            setMaximum(p.maximum);
          } else if (p.requestMatrix) {
            setMode('detection');
            setRequestMatrix(p.requestMatrix);
          }
        }
      } catch {
        // Ignore invalid saved JSON
      }
      clearReopenPayload();
    }
  }, [reopenPayload, clearReopenPayload]);

  useEffect(() => {
    if (!isPlaying || !bankerResult || bankerResult.steps.length === 0) return;
    if (stepIdx >= bankerResult.steps.length - 1) {
      setIsPlaying(false);
      return;
    }
    const t = setTimeout(() => {
      setStepIdx((i) => Math.min(bankerResult.steps.length - 1, i + 1));
    }, Math.round(900 / simulationSpeed));
    return () => clearTimeout(t);
  }, [isPlaying, stepIdx, bankerResult, simulationSpeed]);

  const resizeMatrices = (nextP: number, nextR: number) => {
    const p = Math.max(2, Math.min(8, nextP));
    const r = Math.max(1, Math.min(6, nextR));
    setNumProcesses(p);
    setNumResources(r);
    setAvailable((prev) => Array.from({ length: r }, (_, j) => prev[j] ?? 2));
    setReqVector((prev) => Array.from({ length: r }, (_, j) => prev[j] ?? 0));
    setAllocation((prev) =>
      Array.from({ length: p }, (_, i) => Array.from({ length: r }, (_, j) => prev[i]?.[j] ?? 0))
    );
    setMaximum((prev) =>
      Array.from({ length: p }, (_, i) => Array.from({ length: r }, (_, j) => prev[i]?.[j] ?? 3))
    );
    setRequestMatrix((prev) =>
      Array.from({ length: p }, (_, i) => Array.from({ length: r }, (_, j) => prev[i]?.[j] ?? 0))
    );
    if (reqProcessIdx >= p) setReqProcessIdx(0);
  };

  const applyPreset = (preset: typeof SAFE_PRESET) => {
    setNumProcesses(preset.numProcesses);
    setNumResources(preset.numResources);
    setAvailable(preset.available.map((x) => x));
    setAllocation(preset.allocation.map((row) => [...row]));
    setMaximum(preset.maximum.map((row) => [...row]));
    setRequestMatrix(preset.requestMatrix.map((row) => [...row]));
    setReqVector(Array(preset.numResources).fill(0));
    setBankerResult(null);
    setDetectResult(null);
    setError(null);
  };

  const handleRunBankers = async () => {
    try {
      setError(null);
      const res = await api.runBankers({
        numProcesses,
        numResources,
        available,
        allocation,
        maximum,
        request: enableReq ? { processIndex: reqProcessIdx, vector: reqVector } : null,
      });
      setBankerResult(res.result);
      setStepIdx(0);
      setIsPlaying(true);
      await refreshSystemPulse();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Banker check failed');
    }
  };

  const handleRunDetection = async () => {
    try {
      setError(null);
      const res = await api.runDeadlockDetection({
        numProcesses,
        numResources,
        available,
        allocation,
        requestMatrix,
      });
      setDetectResult(res.result);
      await refreshSystemPulse();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Deadlock detection failed');
    }
  };

  const computedNeed = allocation.map((row, i) =>
    row.map((val, j) => Math.max(0, (maximum[i]?.[j] ?? 0) - val))
  );

  const graphEdges =
    mode === 'detection' && detectResult
      ? detectResult.edges
      : (() => {
          const edges: Array<{ from: string; to: string; type: 'ALLOCATION' | 'REQUEST'; count: number; deadlocked: boolean }> = [];
          for (let i = 0; i < numProcesses; i++) {
            for (let j = 0; j < numResources; j++) {
              if ((allocation[i]?.[j] ?? 0) > 0) {
                edges.push({
                  from: `R${j}`,
                  to: `P${i}`,
                  type: 'ALLOCATION',
                  count: allocation[i][j],
                  deadlocked: bankerResult ? !bankerResult.safe : false,
                });
              }
              const pending = mode === 'bankers' ? computedNeed[i]?.[j] ?? 0 : requestMatrix[i]?.[j] ?? 0;
              if (pending > 0) {
                edges.push({
                  from: `P${i}`,
                  to: `R${j}`,
                  type: 'REQUEST',
                  count: pending,
                  deadlocked: bankerResult ? !bankerResult.safe : false,
                });
              }
            }
          }
          return edges;
        })();

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--win-border)]">
        <div>
          <h3 className="text-base font-semibold text-[var(--win-text-primary)]">
            Deadlock Manager (C++ Engine)
          </h3>
          <p className="text-xs text-[var(--win-text-secondary)]">
            Banker&apos;s Safety Algorithm, Deadlock Detection, Resource Allocation Graph &amp; Prevention
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)]">
          {[
            { id: 'bankers', label: "Banker's Algorithm" },
            { id: 'detection', label: 'Deadlock Detection' },
            { id: 'prevention', label: 'Prevention Concepts' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id as 'bankers' | 'detection' | 'prevention')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                mode === tab.id
                  ? 'bg-[var(--win-surface)] text-[var(--win-text-primary)] shadow-xs'
                  : 'text-[var(--win-text-secondary)] hover:text-[var(--win-text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="px-3.5 py-2.5 rounded-lg border border-[var(--win-error)]/40 bg-[var(--win-error)]/10 text-xs text-[var(--win-error)]">
          {error}
        </div>
      )}

      {mode === 'prevention' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            {
              condition: '1. Mutual Exclusion',
              strategy: 'Eliminate exclusive locks where possible',
              detail:
                'Use spooling or read-only shared access (e.g., read-only files) so multiple processes can share resources concurrently without blocking.',
            },
            {
              condition: '2. Hold and Wait',
              strategy: 'All-or-nothing resource acquisition',
              detail:
                'Require processes to request all needed resources atomically before execution, or release all currently held resources before making a new request.',
            },
            {
              condition: '3. No Preemption',
              strategy: 'Allow kernel preemption of held resources',
              detail:
                'If a process holding resources requests another unavailable resource, its held resources are implicitly released and re-requested later.',
            },
            {
              condition: '4. Circular Wait',
              strategy: 'Impose a strict total ordering on resource types',
              detail:
                'Assign each resource type R_i a unique rank and require every process to request resources strictly in increasing order of rank.',
            },
          ].map((card) => (
            <div
              key={card.condition}
              className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-1.5"
            >
              <h4 className="text-sm font-semibold text-[var(--win-accent)]">{card.condition}</h4>
              <div className="text-xs font-medium text-[var(--win-text-primary)]">{card.strategy}</div>
              <p className="text-xs text-[var(--win-text-secondary)] leading-relaxed">{card.detail}</p>
            </div>
          ))}
        </div>
      ) : (
        <>
          {/* Dimensions & Presets */}
          <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-xs text-[var(--win-text-secondary)] mb-1">Processes</label>
                <input
                  type="number"
                  min={2}
                  max={8}
                  value={numProcesses}
                  onChange={(e) => resizeMatrices(Number(e.target.value), numResources)}
                  className="w-20 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--win-text-secondary)] mb-1">Resource Types</label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={numResources}
                  onChange={(e) => resizeMatrices(numProcesses, Number(e.target.value))}
                  className="w-20 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--win-text-secondary)] mb-1">Available Vector</label>
                <div className="flex gap-1.5">
                  {available.map((val, j) => (
                    <input
                      key={j}
                      type="number"
                      min={0}
                      value={val}
                      onChange={(e) =>
                        setAvailable((prev) =>
                          prev.map((x, idx) => (idx === j ? Math.max(0, Number(e.target.value)) : x))
                        )
                      }
                      aria-label={`Available R${j}`}
                      className="w-12 px-2 py-1.5 text-xs text-center rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono tabular-nums"
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => applyPreset(SAFE_PRESET)}
                className="px-3 py-1.5 rounded-lg border border-[var(--win-border)] bg-[var(--win-surface)] hover:bg-[var(--win-surface-hover)] text-xs font-medium"
              >
                Load Safe Preset
              </button>
              <button
                type="button"
                onClick={() => applyPreset(DEADLOCK_PRESET)}
                className="px-3 py-1.5 rounded-lg border border-[var(--win-border)] bg-[var(--win-surface)] hover:bg-[var(--win-surface-hover)] text-xs font-medium"
              >
                Load Deadlock Preset
              </button>
              <button
                type="button"
                onClick={mode === 'bankers' ? handleRunBankers : handleRunDetection}
                className="px-4 py-1.5 rounded-lg win-accent-bg text-xs font-semibold flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" />
                {mode === 'bankers' ? "Run Banker's Check" : 'Detect Deadlock'}
              </button>
            </div>
          </div>

          {/* Matrix Configuration */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)]">
              <h4 className="text-xs font-semibold mb-2">Allocation Matrix</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-xs font-mono tabular-nums">
                  <thead>
                    <tr className="text-[var(--win-text-secondary)]">
                      <th className="py-1 text-left font-sans">Proc</th>
                      {Array.from({ length: numResources }).map((_, j) => (
                        <th key={j} className="py-1 text-center">
                          R{j}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {allocation.map((row, i) => (
                      <tr key={i}>
                        <td className="py-1 font-semibold">P{i}</td>
                        {row.map((val, j) => (
                          <td key={j} className="p-1 text-center">
                            <input
                              type="number"
                              min={0}
                              value={val}
                              onChange={(e) =>
                                setAllocation((prev) =>
                                  prev.map((r, ri) =>
                                    ri === i
                                      ? r.map((c, ci) => (ci === j ? Math.max(0, Number(e.target.value)) : c))
                                      : r
                                  )
                                )
                              }
                              className="w-12 px-1.5 py-1 text-center rounded border border-[var(--win-border)] bg-[var(--win-surface-secondary)]"
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)]">
              <h4 className="text-xs font-semibold mb-2">
                {mode === 'bankers' ? 'Maximum Demand Matrix (Max)' : 'Pending Request Matrix'}
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-xs font-mono tabular-nums">
                  <thead>
                    <tr className="text-[var(--win-text-secondary)]">
                      <th className="py-1 text-left font-sans">Proc</th>
                      {Array.from({ length: numResources }).map((_, j) => (
                        <th key={j} className="py-1 text-center">
                          R{j}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(mode === 'bankers' ? maximum : requestMatrix).map((row, i) => (
                      <tr key={i}>
                        <td className="py-1 font-semibold">P{i}</td>
                        {row.map((val, j) => (
                          <td key={j} className="p-1 text-center">
                            <input
                              type="number"
                              min={0}
                              value={val}
                              onChange={(e) => {
                                const setter = mode === 'bankers' ? setMaximum : setRequestMatrix;
                                setter((prev) =>
                                  prev.map((r, ri) =>
                                    ri === i
                                      ? r.map((c, ci) => (ci === j ? Math.max(0, Number(e.target.value)) : c))
                                      : r
                                  )
                                );
                              }}
                              className="w-12 px-1.5 py-1 text-center rounded border border-[var(--win-border)] bg-[var(--win-surface-secondary)]"
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {mode === 'bankers' && (
            <div className="p-3.5 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableReq}
                  onChange={(e) => setEnableReq(e.target.checked)}
                  className="rounded border-[var(--win-border)]"
                />
                Evaluate Additional Resource Request
              </label>
              {enableReq && (
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={reqProcessIdx}
                    onChange={(e) => setReqProcessIdx(Number(e.target.value))}
                    className="px-2.5 py-1 text-xs rounded border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono"
                  >
                    {Array.from({ length: numProcesses }).map((_, i) => (
                      <option key={i} value={i}>
                        P{i}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1.5">
                    {reqVector.map((v, j) => (
                      <input
                        key={j}
                        type="number"
                        min={0}
                        value={v}
                        onChange={(e) =>
                          setReqVector((prev) =>
                            prev.map((x, idx) => (idx === j ? Math.max(0, Number(e.target.value)) : x))
                          )
                        }
                        className="w-12 px-2 py-1 text-xs text-center rounded border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono tabular-nums"
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Interactive Resource Allocation Graph */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)]">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-semibold">Resource Allocation Graph (RAG)</h4>
                <span className="text-[11px] text-[var(--win-text-secondary)]">
                  Solid: Allocation · Dashed: {mode === 'bankers' ? 'Need' : 'Request'}
                </span>
              </div>
              <svg viewBox="0 0 460 260" className="w-full h-56 select-none">
                <defs>
                  <marker id="rag-alloc" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                    <path d="M 0 1 L 10 5 L 0 9 z" className="fill-emerald-500" />
                  </marker>
                  <marker id="rag-req" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                    <path d="M 0 1 L 10 5 L 0 9 z" className="fill-amber-500" />
                  </marker>
                  <marker id="rag-dead" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                    <path d="M 0 1 L 10 5 L 0 9 z" className="fill-rose-500" />
                  </marker>
                </defs>

                {(() => {
                  const procPos = new Map<string, { x: number; y: number }>();
                  const resPos = new Map<string, { x: number; y: number }>();
                  for (let i = 0; i < numProcesses; i++) {
                    const x = 65 + (i * 330) / Math.max(1, numProcesses - 1);
                    procPos.set(`P${i}`, { x: numProcesses === 1 ? 230 : x, y: 52 });
                  }
                  for (let j = 0; j < numResources; j++) {
                    const x = 95 + (j * 270) / Math.max(1, numResources - 1);
                    resPos.set(`R${j}`, { x: numResources === 1 ? 230 : x, y: 205 });
                  }

                  return (
                    <>
                      {graphEdges.map((e, idx) => {
                        const p1 = procPos.get(e.from) || resPos.get(e.from);
                        const p2 = procPos.get(e.to) || resPos.get(e.to);
                        if (!p1 || !p2) return null;
                        const offset = e.type === 'ALLOCATION' ? -5 : 5;
                        const stroke = e.deadlocked
                          ? 'stroke-rose-500'
                          : e.type === 'ALLOCATION'
                          ? 'stroke-emerald-500'
                          : 'stroke-amber-500';
                        const marker = e.deadlocked
                          ? 'url(#rag-dead)'
                          : e.type === 'ALLOCATION'
                          ? 'url(#rag-alloc)'
                          : 'url(#rag-req)';

                        return (
                          <line
                            key={idx}
                            x1={p1.x + offset}
                            y1={p1.y + (e.type === 'ALLOCATION' ? -18 : 20)}
                            x2={p2.x + offset}
                            y2={p2.y + (e.type === 'ALLOCATION' ? 20 : -18)}
                            strokeWidth={1.6}
                            strokeDasharray={e.type === 'REQUEST' ? '4 3' : undefined}
                            markerEnd={marker}
                            className={stroke}
                          />
                        );
                      })}

                      {Array.from(procPos.entries()).map(([id, pos]) => {
                        const isDead = detectResult?.deadlockedProcesses.includes(id);
                        return (
                          <g key={id}>
                            <circle
                              cx={pos.x}
                              cy={pos.y}
                              r={19}
                              style={{
                                fill: isDead ? 'var(--win-error)' : 'var(--win-accent)',
                                stroke: isDead ? 'var(--win-error)' : 'var(--win-accent)',
                              }}
                              strokeWidth={2}
                            />
                            <text
                              x={pos.x}
                              y={pos.y + 4}
                              textAnchor="middle"
                              className="fill-white text-xs font-mono font-semibold"
                            >
                              {id}
                            </text>
                          </g>
                        );
                      })}

                      {Array.from(resPos.entries()).map(([id, pos]) => (
                        <g key={id}>
                          <rect
                            x={pos.x - 22}
                            y={pos.y - 16}
                            width={44}
                            height={32}
                            rx={6}
                            className="fill-slate-700 stroke-slate-500"
                            strokeWidth={1.5}
                          />
                          <text
                            x={pos.x}
                            y={pos.y + 4}
                            textAnchor="middle"
                            className="fill-white text-xs font-mono font-semibold"
                          >
                            {id}
                          </text>
                        </g>
                      ))}
                    </>
                  );
                })()}
              </svg>
            </div>

            {/* Results & Step-by-Step Analysis */}
            <div className="lg:col-span-6 p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-3">
              {mode === 'bankers' && bankerResult ? (
                <>
                  <div
                    className={`p-3 rounded-lg border flex items-start gap-2.5 text-xs ${
                      bankerResult.safe
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {bankerResult.safe ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-semibold">
                        {bankerResult.safe
                          ? `SAFE STATE · Sequence: ${bankerResult.safeSequence.join(' -> ')}`
                          : 'UNSAFE STATE · No safe execution sequence exists'}
                      </div>
                      {bankerResult.requestMessage && <div className="mt-1">{bankerResult.requestMessage}</div>}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold mb-1">Computed Need Matrix (Max − Allocation)</div>
                    <div className="grid grid-cols-1 gap-1 font-mono text-[11px] tabular-nums">
                      {bankerResult.need.map((row, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <span className="w-8 font-semibold">P{i}:</span>
                          <span>[{row.join(', ')}]</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {bankerResult.steps.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-[var(--win-border)]">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold">
                          Safety Step {stepIdx + 1}/{bankerResult.steps.length}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setIsPlaying(false);
                              setStepIdx((i) => Math.max(0, i - 1));
                            }}
                            className="p-1 rounded border border-[var(--win-border)] hover:bg-[var(--win-surface-hover)]"
                          >
                            <SkipBack className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsPlaying((p) => !p)}
                            className="p-1 rounded win-accent-bg"
                          >
                            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIsPlaying(false);
                              setStepIdx((i) => Math.min(bankerResult.steps.length - 1, i + 1));
                            }}
                            className="p-1 rounded border border-[var(--win-border)] hover:bg-[var(--win-surface-hover)]"
                          >
                            <SkipForward className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-[var(--win-text-primary)] bg-[var(--win-surface-secondary)] p-2.5 rounded-lg border border-[var(--win-border)]">
                        {bankerResult.steps[stepIdx]?.explanation}
                      </p>
                    </div>
                  )}
                </>
              ) : mode === 'detection' && detectResult ? (
                <div
                  className={`p-3 rounded-lg border flex items-start gap-2.5 text-xs ${
                    detectResult.deadlockDetected
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                      : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {detectResult.deadlockDetected ? (
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    <div className="font-semibold">
                      {detectResult.deadlockDetected
                        ? `DEADLOCK DETECTED involving: ${detectResult.deadlockedProcesses.join(', ')}`
                        : 'NO DEADLOCK DETECTED'}
                    </div>
                    <div>
                      Completed processes: {detectResult.completedOrder.length > 0 ? detectResult.completedOrder.join(' -> ') : 'None'}
                    </div>
                    <div className="font-mono tabular-nums">Final Work Vector: [{detectResult.finalWork.join(', ')}]</div>
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-[var(--win-text-secondary)]">
                  Configure Allocation &amp; {mode === 'bankers' ? 'Maximum' : 'Request'} matrices and click Run to execute the C++ deadlock engine.
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
