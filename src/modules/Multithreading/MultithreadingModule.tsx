import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Lock,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Unlock,
} from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { api } from '../../services/api';

interface RaceResult {
  mode: 'RACE_CONDITION';
  synchronized: boolean;
  numThreads: number;
  iterationsPerThread: number;
  expectedCounter: number;
  actualCounter: number;
  lostUpdates: number;
  raceDetected: boolean;
  threads: Array<{ threadIndex: number; label: string; nativeTid: string; state: string }>;
  events: Array<{
    timeUs: number;
    threadIndex: number;
    nativeTid: string;
    action: string;
    observedBefore: number;
    writtenAfter: number;
  }>;
}

interface ProducerConsumerResult {
  mode: 'PRODUCER_CONSUMER';
  bufferCapacity: number;
  numProducers: number;
  numConsumers: number;
  totalProduced: number;
  totalConsumed: number;
  waitFullCount: number;
  waitEmptyCount: number;
  events: Array<{
    step: number;
    timeUs: number;
    actor: string;
    role: string;
    nativeTid: string;
    eventType: string;
    item: number;
    bufferState: number[];
    lockStatus: string;
  }>;
}

interface SemaphoreResult {
  mode: 'SEMAPHORE';
  numThreads: number;
  permits: number;
  maxObservedConcurrent: number;
  invariantHeld: boolean;
  events: Array<{
    step: number;
    timeUs: number;
    actor: string;
    nativeTid: string;
    action: string;
    activeCount: number;
  }>;
}

export function MultithreadingModule() {
  const { simulationSpeed, refreshSystemPulse } = useOS();
  const [activeTab, setActiveTab] = useState<'race' | 'prodcons' | 'semaphore'>('prodcons');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [raceThreads, setRaceThreads] = useState(4);
  const [raceIterations, setRaceIterations] = useState(300);
  const [raceSynced, setRaceSynced] = useState(false);
  const [raceResult, setRaceResult] = useState<RaceResult | null>(null);

  const [bufferCapacity, setBufferCapacity] = useState(4);
  const [numProducers, setNumProducers] = useState(2);
  const [numConsumers, setNumConsumers] = useState(2);
  const [itemsPerProducer, setItemsPerProducer] = useState(4);
  const [pcResult, setPcResult] = useState<ProducerConsumerResult | null>(null);
  const [pcStepIdx, setPcStepIdx] = useState(0);
  const [pcPlaying, setPcPlaying] = useState(false);

  const [semThreads, setSemThreads] = useState(6);
  const [semPermits, setSemPermits] = useState(2);
  const [semResult, setSemResult] = useState<SemaphoreResult | null>(null);

  useEffect(() => {
    if (!pcPlaying || !pcResult || pcResult.events.length === 0) return;
    if (pcStepIdx >= pcResult.events.length - 1) {
      setPcPlaying(false);
      return;
    }
    const t = setTimeout(() => {
      setPcStepIdx((i) => Math.min(pcResult.events.length - 1, i + 1));
    }, Math.round(550 / simulationSpeed));
    return () => clearTimeout(t);
  }, [pcPlaying, pcStepIdx, pcResult, simulationSpeed]);

  const runRaceDemo = async (syncedOverride?: boolean) => {
    const syncFlag = syncedOverride !== undefined ? syncedOverride : raceSynced;
    if (syncedOverride !== undefined) setRaceSynced(syncedOverride);
    try {
      setRunning(true);
      setError(null);
      const res = await api.runThreads({
        mode: 'RACE_CONDITION',
        synchronized: syncFlag,
        numThreads: raceThreads,
        iterations: raceIterations,
      });
      setRaceResult(res.result as unknown as RaceResult);
      await refreshSystemPulse();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'C++ race demo failed');
    } finally {
      setRunning(false);
    }
  };

  const runProducerConsumer = async () => {
    try {
      setRunning(true);
      setError(null);
      const res = await api.runThreads({
        mode: 'PRODUCER_CONSUMER',
        bufferCapacity,
        numProducers,
        numConsumers,
        itemsPerProducer,
      });
      const parsed = res.result as unknown as ProducerConsumerResult;
      setPcResult(parsed);
      setPcStepIdx(0);
      setPcPlaying(true);
      await refreshSystemPulse();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Producer-Consumer failed');
    } finally {
      setRunning(false);
    }
  };

  const runSemaphore = async () => {
    try {
      setRunning(true);
      setError(null);
      const res = await api.runThreads({
        mode: 'SEMAPHORE',
        numThreads: semThreads,
        permits: semPermits,
      });
      setSemResult(res.result as unknown as SemaphoreResult);
      await refreshSystemPulse();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Semaphore demo failed');
    } finally {
      setRunning(false);
    }
  };

  const currentPcEvent = pcResult?.events[pcStepIdx];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--win-border)]">
        <div>
          <h3 className="text-base font-semibold text-[var(--win-text-primary)]">
            Concurrency &amp; Multithreading Lab (Native C++20)
          </h3>
          <p className="text-xs text-[var(--win-text-secondary)]">
            Executes genuine C++ std::thread, std::mutex, std::condition_variable, and std::counting_semaphore
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)]">
          {[
            { id: 'prodcons', label: 'Producer-Consumer' },
            { id: 'race', label: 'Race Condition vs Mutex' },
            { id: 'semaphore', label: 'Counting Semaphore' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as 'race' | 'prodcons' | 'semaphore')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === tab.id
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

      {activeTab === 'prodcons' && (
        <div className="space-y-5">
          <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] grid grid-cols-2 sm:grid-cols-5 gap-3 items-end">
            <div>
              <label className="block text-xs text-[var(--win-text-secondary)] mb-1">Buffer Capacity</label>
              <input
                type="number"
                min={2}
                max={12}
                value={bufferCapacity}
                onChange={(e) => setBufferCapacity(Math.max(2, Math.min(12, Number(e.target.value))))}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--win-text-secondary)] mb-1">Producers</label>
              <input
                type="number"
                min={1}
                max={4}
                value={numProducers}
                onChange={(e) => setNumProducers(Math.max(1, Math.min(4, Number(e.target.value))))}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--win-text-secondary)] mb-1">Consumers</label>
              <input
                type="number"
                min={1}
                max={4}
                value={numConsumers}
                onChange={(e) => setNumConsumers(Math.max(1, Math.min(4, Number(e.target.value))))}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--win-text-secondary)] mb-1">Items / Producer</label>
              <input
                type="number"
                min={1}
                max={10}
                value={itemsPerProducer}
                onChange={(e) => setItemsPerProducer(Math.max(1, Math.min(10, Number(e.target.value))))}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono tabular-nums"
              />
            </div>
            <button
              type="button"
              onClick={runProducerConsumer}
              disabled={running}
              className="py-2 px-4 rounded-lg win-accent-bg text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" /> {running ? 'Running...' : 'Start Threads'}
            </button>
          </div>

          {pcResult && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Total Produced', value: pcResult.totalProduced },
                  { label: 'Total Consumed', value: pcResult.totalConsumed },
                  { label: 'Buffer Full Waits', value: pcResult.waitFullCount },
                  { label: 'Buffer Empty Waits', value: pcResult.waitEmptyCount },
                ].map((k) => (
                  <div
                    key={k.label}
                    className="p-3 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)]"
                  >
                    <div className="text-[11px] text-[var(--win-text-secondary)]">{k.label}</div>
                    <div className="text-lg font-semibold font-mono tabular-nums">{k.value}</div>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold">
                      Bounded Buffer Visualization · Event {pcStepIdx + 1}/{pcResult.events.length}
                    </h4>
                    <p className="text-xs text-[var(--win-text-secondary)]">
                      {currentPcEvent
                        ? `${currentPcEvent.actor} (TID ${currentPcEvent.nativeTid}) · ${currentPcEvent.eventType} · Lock: ${currentPcEvent.lockStatus}`
                        : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPcPlaying(false);
                        setPcStepIdx((i) => Math.max(0, i - 1));
                      }}
                      className="p-1.5 rounded-lg border border-[var(--win-border)] hover:bg-[var(--win-surface-hover)]"
                    >
                      <SkipBack className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (pcStepIdx >= pcResult.events.length - 1) setPcStepIdx(0);
                        setPcPlaying((p) => !p);
                      }}
                      className="p-1.5 rounded-lg win-accent-bg"
                    >
                      {pcPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPcPlaying(false);
                        setPcStepIdx((i) => Math.min(pcResult.events.length - 1, i + 1));
                      }}
                      className="p-1.5 rounded-lg border border-[var(--win-border)] hover:bg-[var(--win-surface-hover)]"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-12 gap-2">
                  {Array.from({ length: pcResult.bufferCapacity }).map((_, slotIdx) => {
                    const itemVal = currentPcEvent?.bufferState[slotIdx];
                    const occupied = itemVal !== undefined;
                    return (
                      <div
                        key={slotIdx}
                        style={occupied ? { backgroundColor: 'var(--win-accent)', borderColor: 'var(--win-accent)' } : undefined}
                        className={`p-3 rounded-lg border text-center font-mono tabular-nums ${
                          occupied
                            ? 'text-white'
                            : 'bg-[var(--win-surface-secondary)] border-[var(--win-border)] text-[var(--win-text-secondary)]'
                        }`}
                      >
                        <div className="text-[10px] opacity-80">Slot {slotIdx}</div>
                        <div className="text-sm font-semibold mt-0.5">{occupied ? itemVal : '—'}</div>
                      </div>
                    );
                  })}
                </div>

                <div className="max-h-48 overflow-y-auto border border-[var(--win-border)] rounded-lg">
                  <table className="w-full text-xs text-left font-mono tabular-nums">
                    <thead className="border-b border-[var(--win-border)] text-[var(--win-text-secondary)] bg-[var(--win-surface-secondary)]">
                      <tr>
                        <th className="py-1.5 px-2.5">Step</th>
                        <th className="py-1.5 px-2.5">Time (us)</th>
                        <th className="py-1.5 px-2.5 font-sans">Thread</th>
                        <th className="py-1.5 px-2.5 font-sans">Event</th>
                        <th className="py-1.5 px-2.5">Item</th>
                        <th className="py-1.5 px-2.5">Buffer Size</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--win-border)]">
                      {pcResult.events.map((ev, idx) => (
                        <tr
                          key={ev.step}
                          onClick={() => {
                            setPcPlaying(false);
                            setPcStepIdx(idx);
                          }}
                          className={`cursor-pointer ${
                            idx === pcStepIdx ? 'bg-[var(--win-accent-soft)]' : 'hover:bg-[var(--win-surface-hover)]'
                          }`}
                        >
                          <td className="py-1.5 px-2.5">{ev.step}</td>
                          <td className="py-1.5 px-2.5">{ev.timeUs}</td>
                          <td className="py-1.5 px-2.5 font-sans font-medium">{ev.actor}</td>
                          <td className="py-1.5 px-2.5 font-sans">{ev.eventType}</td>
                          <td className="py-1.5 px-2.5">{ev.item === -1 ? '—' : ev.item}</td>
                          <td className="py-1.5 px-2.5">
                            {ev.bufferState.length}/{pcResult.bufferCapacity}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'race' && (
        <div className="space-y-5">
          <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] flex flex-wrap items-end gap-4">
            <div>
              <label className="block text-xs text-[var(--win-text-secondary)] mb-1">Worker Threads</label>
              <input
                type="number"
                min={2}
                max={12}
                value={raceThreads}
                onChange={(e) => setRaceThreads(Math.max(2, Math.min(12, Number(e.target.value))))}
                className="w-28 px-3 py-1.5 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--win-text-secondary)] mb-1">Increments / Thread</label>
              <input
                type="number"
                min={50}
                max={2000}
                step={50}
                value={raceIterations}
                onChange={(e) => setRaceIterations(Math.max(50, Math.min(2000, Number(e.target.value))))}
                className="w-36 px-3 py-1.5 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono tabular-nums"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => runRaceDemo(false)}
                disabled={running}
                className="px-3.5 py-2 rounded-lg border border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs font-semibold flex items-center gap-1.5"
              >
                <Unlock className="w-3.5 h-3.5" /> Run Without Mutex
              </button>
              <button
                type="button"
                onClick={() => runRaceDemo(true)}
                disabled={running}
                className="px-3.5 py-2 rounded-lg win-accent-bg text-xs font-semibold flex items-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5" /> Run With std::mutex
              </button>
            </div>
          </div>

          {raceResult && (
            <div className="space-y-4">
              <div
                className={`p-4 rounded-xl border flex items-start gap-3 text-xs ${
                  raceResult.raceDetected
                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                    : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {raceResult.raceDetected ? (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <div className="font-semibold">
                    {raceResult.raceDetected
                      ? `RACE CONDITION OBSERVED: Lost ${raceResult.lostUpdates} updates!`
                      : 'SYNCHRONIZED: Mutual exclusion preserved exact counter invariant.'}
                  </div>
                  <div className="font-mono tabular-nums">
                    Expected: {raceResult.expectedCounter} · Actual: {raceResult.actualCounter} · Mode:{' '}
                    {raceResult.synchronized ? 'std::mutex protected' : 'Unsynchronized critical section'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)]">
                  <h4 className="text-xs font-semibold mb-2">Native C++ Thread Pool ({raceResult.threads.length})</h4>
                  <div className="space-y-1.5 text-xs font-mono">
                    {raceResult.threads.map((t) => (
                      <div
                        key={t.threadIndex}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[var(--win-surface-secondary)] border border-[var(--win-border)]"
                      >
                        <span className="flex items-center gap-1.5 font-sans font-medium">
                          <Cpu className="w-3.5 h-3.5 text-[var(--win-accent)]" /> {t.label}
                        </span>
                        <span className="text-[var(--win-text-secondary)]">TID: {t.nativeTid}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)]">
                  <h4 className="text-xs font-semibold mb-2">Sampled Critical Section Trace</h4>
                  <div className="max-h-48 overflow-y-auto space-y-1 text-[11px] font-mono tabular-nums">
                    {raceResult.events.map((ev, i) => (
                      <div key={i} className="flex justify-between px-2 py-1 rounded bg-[var(--win-surface-secondary)]">
                        <span>
                          t={ev.timeUs}us · Worker-{ev.threadIndex + 1}
                        </span>
                        <span>
                          {ev.observedBefore} -&gt; {ev.writtenAfter}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'semaphore' && (
        <div className="space-y-5">
          <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] flex flex-wrap items-end gap-4">
            <div>
              <label className="block text-xs text-[var(--win-text-secondary)] mb-1">Worker Threads</label>
              <input
                type="number"
                min={2}
                max={12}
                value={semThreads}
                onChange={(e) => setSemThreads(Math.max(2, Math.min(12, Number(e.target.value))))}
                className="w-28 px-3 py-1.5 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--win-text-secondary)] mb-1">Semaphore Permits</label>
              <input
                type="number"
                min={1}
                max={6}
                value={semPermits}
                onChange={(e) => setSemPermits(Math.max(1, Math.min(6, Number(e.target.value))))}
                className="w-28 px-3 py-1.5 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono tabular-nums"
              />
            </div>
            <button
              type="button"
              onClick={runSemaphore}
              disabled={running}
              className="px-4 py-2 rounded-lg win-accent-bg text-xs font-semibold flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" /> Run std::counting_semaphore
            </button>
          </div>

          {semResult && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300">
                <strong>C++20 std::counting_semaphore verified:</strong> Max observed concurrent threads in critical
                section was <span className="font-mono font-bold">{semResult.maxObservedConcurrent}</span> (Permit limit:{' '}
                <span className="font-mono font-bold">{semResult.permits}</span>).
              </div>

              <div className="rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] overflow-hidden max-h-64 overflow-y-auto">
                <table className="w-full text-xs text-left font-mono tabular-nums">
                  <thead className="border-b border-[var(--win-border)] text-[var(--win-text-secondary)] bg-[var(--win-surface-secondary)]">
                    <tr>
                      <th className="py-2 px-3">Step</th>
                      <th className="py-2 px-3">Time (us)</th>
                      <th className="py-2 px-3 font-sans">Thread</th>
                      <th className="py-2 px-3 font-sans">Action</th>
                      <th className="py-2 px-3 text-right">Active Slots</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--win-border)]">
                    {semResult.events.map((ev) => (
                      <tr key={ev.step}>
                        <td className="py-1.5 px-3">{ev.step}</td>
                        <td className="py-1.5 px-3">{ev.timeUs}</td>
                        <td className="py-1.5 px-3 font-sans font-medium">{ev.actor}</td>
                        <td className="py-1.5 px-3 font-sans">{ev.action}</td>
                        <td className="py-1.5 px-3 text-right">
                          {ev.activeCount}/{semResult.permits}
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
    </div>
  );
}
