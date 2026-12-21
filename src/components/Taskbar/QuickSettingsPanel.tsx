import React from 'react';
import {
  Bell,
  BellOff,
  LayoutGrid,
  Moon,
  Settings,
  Sun,
  Volume2,
  VolumeX,
  Gauge,
} from 'lucide-react';
import { type AccentColor, useOS } from '../../context/OSContext';

const ACCENT_OPTIONS: { id: AccentColor; label: string; swatch: string }[] = [
  { id: 'blue', label: 'Fluent Blue', swatch: '#0078D4' },
  { id: 'emerald', label: 'Emerald', swatch: '#168B55' },
  { id: 'indigo', label: 'Indigo', swatch: '#4F46E5' },
  { id: 'amber', label: 'Amber', swatch: '#C27803' },
  { id: 'rose', label: 'Crimson', swatch: '#D83B3B' },
];

export function QuickSettingsPanel() {
  const {
    theme,
    accentColor,
    showDesktopIcons,
    simulatedVolume,
    simulatedBrightness,
    notificationsEnabled,
    simulationSpeed,
    setTheme,
    setAccentColor,
    setShowDesktopIcons,
    setSimulatedVolume,
    setSimulatedBrightness,
    setNotificationsEnabled,
    setSimulationSpeed,
    openModule,
  } = useOS();

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      role="dialog"
      aria-label="Quick Settings"
      className="fixed right-3 bottom-14 w-[340px] max-w-[calc(100vw-24px)] z-50 rounded-2xl border border-[var(--win-border)] win-flyout overflow-hidden animate-win-flyout"
    >
      <div className="p-4 space-y-4">
        {/* Quick Toggle Tiles */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className={`p-2.5 rounded-xl border text-left transition-colors ${
              theme === 'dark'
                ? 'win-accent-bg border-transparent'
                : 'bg-[var(--win-surface)] border-[var(--win-border)] text-[var(--win-text-primary)] hover:bg-[var(--win-surface-hover)]'
            }`}
          >
            <div className="mb-2">{theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}</div>
            <div className="text-[11px] font-semibold leading-tight">{theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</div>
          </button>

          <button
            type="button"
            onClick={() => setShowDesktopIcons(!showDesktopIcons)}
            className={`p-2.5 rounded-xl border text-left transition-colors ${
              showDesktopIcons
                ? 'win-accent-bg border-transparent'
                : 'bg-[var(--win-surface)] border-[var(--win-border)] text-[var(--win-text-primary)] hover:bg-[var(--win-surface-hover)]'
            }`}
          >
            <div className="mb-2">
              <LayoutGrid className="w-4 h-4" />
            </div>
            <div className="text-[11px] font-semibold leading-tight">Desktop Icons</div>
          </button>

          <button
            type="button"
            onClick={() => setNotificationsEnabled(!notificationsEnabled)}
            className={`p-2.5 rounded-xl border text-left transition-colors ${
              notificationsEnabled
                ? 'win-accent-bg border-transparent'
                : 'bg-[var(--win-surface)] border-[var(--win-border)] text-[var(--win-text-primary)] hover:bg-[var(--win-surface-hover)]'
            }`}
          >
            <div className="mb-2">
              {notificationsEnabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
            </div>
            <div className="text-[11px] font-semibold leading-tight">Notifications</div>
          </button>
        </div>

        {/* Simulated Brightness & Volume Sliders */}
        <div className="space-y-3 pt-1">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1.5 font-medium text-[var(--win-text-primary)]">
                <Sun className="w-3.5 h-3.5 text-[var(--win-accent)]" />
                Display Brightness (Simulated)
              </span>
              <span className="tabular-nums text-[var(--win-text-secondary)]">{simulatedBrightness}%</span>
            </div>
            <input
              type="range"
              min={65}
              max={105}
              value={simulatedBrightness}
              onChange={(e) => setSimulatedBrightness(Number(e.target.value))}
              aria-label="Simulated Display Brightness"
              className="w-full accent-[var(--win-accent)] h-1.5 rounded-lg cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <button
                type="button"
                onClick={() => setSimulatedVolume(simulatedVolume === 0 ? 68 : 0)}
                className="flex items-center gap-1.5 font-medium text-[var(--win-text-primary)] hover:text-[var(--win-accent)]"
              >
                {simulatedVolume === 0 ? (
                  <VolumeX className="w-3.5 h-3.5 text-[var(--win-text-secondary)]" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-[var(--win-accent)]" />
                )}
                Audio Volume (Simulated)
              </button>
              <span className="tabular-nums text-[var(--win-text-secondary)]">{simulatedVolume}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={simulatedVolume}
              onChange={(e) => setSimulatedVolume(Number(e.target.value))}
              aria-label="Simulated Audio Volume"
              className="w-full accent-[var(--win-accent)] h-1.5 rounded-lg cursor-pointer"
            />
          </div>
        </div>

        {/* Simulation Playback Speed */}
        <div className="pt-1 border-t border-[var(--win-border)]">
          <div className="flex items-center justify-between mb-2 text-[11px]">
            <span className="flex items-center gap-1.5 font-medium text-[var(--win-text-primary)]">
              <Gauge className="w-3.5 h-3.5 text-[var(--win-accent)]" />
              Playback Speed
            </span>
            <span className="tabular-nums font-semibold text-[var(--win-text-primary)]">{simulationSpeed}x</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {[0.5, 1, 1.5, 2].map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => setSimulationSpeed(spd)}
                className={`py-1.5 rounded-lg text-xs font-medium border tabular-nums transition-colors ${
                  simulationSpeed === spd
                    ? 'win-accent-bg border-transparent'
                    : 'bg-[var(--win-surface)] border-[var(--win-border)] text-[var(--win-text-primary)] hover:bg-[var(--win-surface-hover)]'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>

        {/* Accent Swatches */}
        <div className="pt-1 border-t border-[var(--win-border)] flex items-center justify-between">
          <span className="text-[11px] font-medium text-[var(--win-text-secondary)]">Accent color</span>
          <div className="flex items-center gap-1.5">
            {ACCENT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAccentColor(opt.id)}
                title={opt.label}
                aria-label={`Set accent color to ${opt.label}`}
                style={{ backgroundColor: opt.swatch }}
                className={`w-4 h-4 rounded-full transition-transform ${
                  accentColor === opt.id ? 'ring-2 ring-offset-2 ring-[var(--win-text-primary)] scale-110' : 'opacity-80 hover:opacity-100'
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="px-4 py-2.5 border-t border-[var(--win-border)] bg-[var(--win-surface-secondary)] flex items-center justify-between">
        <span className="text-[11px] text-[var(--win-text-secondary)]">
          Theme: {theme === 'dark' ? 'Dark Fluent' : 'Light Fluent'}
        </span>
        <button
          type="button"
          onClick={() => openModule('settings')}
          className="flex items-center gap-1.5 text-xs font-medium text-[var(--win-accent)] hover:underline"
        >
          <Settings className="w-3.5 h-3.5" />
          All Settings
        </button>
      </div>
    </div>
  );
}
