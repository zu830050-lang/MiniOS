import React, { useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Cpu,
  Info,
  LayoutGrid,
  Monitor,
  Moon,
  Palette,
  Save,
  Sliders,
  Sun,
  Terminal,
  Trash2,
} from 'lucide-react';
import { type AccentColor, useOS } from '../../context/OSContext';
import { api } from '../../services/api';

type SettingsSection =
  | 'personalization'
  | 'appearance'
  | 'desktop'
  | 'notifications'
  | 'preferences'
  | 'about';

const ACCENT_SWATCHES: { id: AccentColor; label: string; color: string }[] = [
  { id: 'blue', label: 'Fluent Blue', color: '#0078D4' },
  { id: 'emerald', label: 'Emerald', color: '#168B55' },
  { id: 'indigo', label: 'Indigo', color: '#4F46E5' },
  { id: 'amber', label: 'Amber', color: '#C27803' },
  { id: 'rose', label: 'Crimson', color: '#D83B3B' },
];

const SECTIONS: { id: SettingsSection; label: string; icon: React.ReactNode }[] = [
  { id: 'personalization', label: 'Personalization', icon: <Palette className="w-4 h-4" /> },
  { id: 'appearance', label: 'Appearance', icon: <Sun className="w-4 h-4" /> },
  { id: 'desktop', label: 'Desktop', icon: <Monitor className="w-4 h-4" /> },
  { id: 'notifications', label: 'Notifications', icon: <Bell className="w-4 h-4" /> },
  { id: 'preferences', label: 'App Preferences', icon: <Sliders className="w-4 h-4" /> },
  { id: 'about', label: 'About MiniOS', icon: <Info className="w-4 h-4" /> },
];

export function SettingsModule() {
  const {
    theme,
    accentColor,
    showDesktopIcons,
    notificationsEnabled,
    simulatedBrightness,
    simulatedVolume,
    simulationSpeed,
    cppEngineAvailable,
    recentLogs,
    setTheme,
    setAccentColor,
    setShowDesktopIcons,
    setNotificationsEnabled,
    setSimulatedBrightness,
    setSimulatedVolume,
    setSimulationSpeed,
    clearNotifications,
    minimizeAllModules,
    refreshSystemPulse,
  } = useOS();

  const [activeSection, setActiveSection] = useState<SettingsSection>('personalization');
  const [totalSimMemoryMB, setTotalSimMemoryMB] = useState(1024);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    api.getSettings()
      .then((res) => {
        if (res.settings.totalSimMemoryMB) {
          setTotalSimMemoryMB(Number(res.settings.totalSimMemoryMB) || 1024);
        }
      })
      .catch(() => {});
  }, []);

  const flashNotice = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 2500);
  };

  const handleSaveHardware = async () => {
    await api.saveSettings({
      theme,
      simulationSpeed: String(simulationSpeed),
      totalSimMemoryMB: String(totalSimMemoryMB),
    });
    await refreshSystemPulse();
    flashNotice('Preferences saved to SQLite');
  };

  const handleClearHistory = async () => {
    await api.clearHistory();
    await refreshSystemPulse();
    flashNotice('Simulation history cleared');
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-5 min-h-[460px]">
      {/* Left Windows 11 Settings Navigation Rail */}
      <aside className="md:col-span-4 lg:col-span-3 space-y-1 pr-2 md:border-r border-[var(--win-border)]">
        <div className="px-3 py-2 mb-2">
          <h3 className="text-sm font-semibold text-[var(--win-text-primary)]">Settings</h3>
          <p className="text-[11px] text-[var(--win-text-secondary)]">MiniOS Desktop &amp; Engine</p>
        </div>

        {SECTIONS.map((sec) => {
          const active = activeSection === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveSection(sec.id)}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors relative ${
                active
                  ? 'bg-[var(--win-surface-secondary)] text-[var(--win-text-primary)] font-semibold'
                  : 'text-[var(--win-text-secondary)] hover:bg-[var(--win-surface-hover)] hover:text-[var(--win-text-primary)]'
              }`}
            >
              {active && (
                <span
                  style={{ backgroundColor: 'var(--win-accent)' }}
                  className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full"
                />
              )}
              <span className={active ? 'text-[var(--win-accent)]' : ''}>{sec.icon}</span>
              <span>{sec.label}</span>
            </button>
          );
        })}
      </aside>

      {/* Right Settings Content Pane */}
      <div className="md:col-span-8 lg:col-span-9 space-y-4">
        {savedNotice && (
          <div className="px-3.5 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{savedNotice}</span>
          </div>
        )}

        {activeSection === 'personalization' && (
          <div className="space-y-4">
            <div>
              <h4 className="text-base font-semibold text-[var(--win-text-primary)]">Personalization</h4>
              <p className="text-xs text-[var(--win-text-secondary)]">
                Preview your desktop theme and choose a Fluent accent color
              </p>
            </div>

            {/* Live Mini Desktop Preview */}
            <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)]">
              <div className="relative h-36 rounded-lg overflow-hidden border border-[var(--win-border)] bg-[var(--win-desktop)]">
                <img
                  src={
                    theme === 'dark'
                      ? '/src/assets/images/desktop_wallpaper_dark_1796924181268.jpg'
                      : '/src/assets/images/desktop_wallpaper_light_1796924181796.jpg'
                  }
                  alt="Theme preview"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-4 rounded-lg border border-[var(--win-border)] win-window p-3 flex flex-col justify-between max-w-[260px]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold">MiniOS Window</span>
                    <span
                      style={{ backgroundColor: 'var(--win-accent)' }}
                      className="px-2 py-0.5 rounded text-[10px] text-white font-medium"
                    >
                      Active
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--win-text-secondary)]">
                    {theme === 'dark' ? 'Dark Fluent' : 'Light Fluent'} · {accentColor} accent
                  </div>
                </div>
              </div>
            </div>

            {/* Accent Color Swatches */}
            <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-3">
              <div>
                <div className="text-xs font-semibold">Accent color</div>
                <div className="text-[11px] text-[var(--win-text-secondary)]">
                  Applies to active indicators, Start accents, and primary actions
                </div>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {ACCENT_SWATCHES.map((sw) => {
                  const selected = accentColor === sw.id;
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      onClick={() => setAccentColor(sw.id)}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-2 transition-colors ${
                        selected
                          ? 'border-[var(--win-accent)] bg-[var(--win-accent-soft)]'
                          : 'border-[var(--win-border)] bg-[var(--win-surface-secondary)] hover:bg-[var(--win-surface-hover)]'
                      }`}
                    >
                      <span style={{ backgroundColor: sw.color }} className="w-3.5 h-3.5 rounded-full" />
                      <span>{sw.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeSection === 'appearance' && (
          <div className="space-y-4">
            <div>
              <h4 className="text-base font-semibold text-[var(--win-text-primary)]">Appearance</h4>
              <p className="text-xs text-[var(--win-text-secondary)]">
                Switch smoothly between Light Mode and Dark Mode across all windows and charts
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`p-4 rounded-xl border text-left space-y-2 transition-colors ${
                  theme === 'light'
                    ? 'border-[var(--win-accent)] bg-[var(--win-accent-soft)]'
                    : 'border-[var(--win-border)] bg-[var(--win-surface)] hover:bg-[var(--win-surface-hover)]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Sun className="w-5 h-5 text-amber-500" />
                  {theme === 'light' && (
                    <span className="text-[11px] font-semibold text-[var(--win-accent)]">Active</span>
                  )}
                </div>
                <div className="text-sm font-semibold">Light Mode</div>
                <div className="text-xs text-[var(--win-text-secondary)]">
                  Clean alabaster surfaces (#FFFFFF), subtle frost, and high-contrast slate ink.
                </div>
              </button>

              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`p-4 rounded-xl border text-left space-y-2 transition-colors ${
                  theme === 'dark'
                    ? 'border-[var(--win-accent)] bg-[var(--win-accent-soft)]'
                    : 'border-[var(--win-border)] bg-[var(--win-surface)] hover:bg-[var(--win-surface-hover)]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Moon className="w-5 h-5 text-[#2997E8]" />
                  {theme === 'dark' && (
                    <span className="text-[11px] font-semibold text-[var(--win-accent)]">Active</span>
                  )}
                </div>
                <div className="text-sm font-semibold">Dark Mode</div>
                <div className="text-xs text-[var(--win-text-secondary)]">
                  Elevated charcoal Mica surfaces (#1B1F27) with subtle blue accents.
                </div>
              </button>
            </div>
          </div>
        )}

        {activeSection === 'desktop' && (
          <div className="space-y-4">
            <div>
              <h4 className="text-base font-semibold text-[var(--win-text-primary)]">Desktop &amp; Display</h4>
              <p className="text-xs text-[var(--win-text-secondary)]">
                Control desktop icons, simulated display brightness, and open windows
              </p>
            </div>

            <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold flex items-center gap-1.5">
                    <LayoutGrid className="w-3.5 h-3.5 text-[var(--win-accent)]" />
                    Show Desktop Icons
                  </div>
                  <div className="text-xs text-[var(--win-text-secondary)]">
                    Display OS application shortcuts directly on the wallpaper
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDesktopIcons(!showDesktopIcons)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    showDesktopIcons
                      ? 'win-accent-bg'
                      : 'border border-[var(--win-border)] bg-[var(--win-surface-secondary)]'
                  }`}
                >
                  {showDesktopIcons ? 'Visible' : 'Hidden'}
                </button>
              </div>

              <div className="pt-3 border-t border-[var(--win-border)] space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">Display Brightness (Simulated)</span>
                  <span className="font-mono tabular-nums text-[var(--win-text-secondary)]">
                    {simulatedBrightness}%
                  </span>
                </div>
                <input
                  type="range"
                  min={65}
                  max={105}
                  value={simulatedBrightness}
                  onChange={(e) => setSimulatedBrightness(Number(e.target.value))}
                  className="w-full accent-[var(--win-accent)] h-1.5 rounded-lg cursor-pointer"
                />
              </div>

              <div className="pt-3 border-t border-[var(--win-border)] flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold">Workspace Windows</div>
                  <div className="text-xs text-[var(--win-text-secondary)]">Minimize all currently open windows</div>
                </div>
                <button
                  type="button"
                  onClick={minimizeAllModules}
                  className="px-3 py-1.5 rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] hover:bg-[var(--win-surface-hover)] text-xs font-medium"
                >
                  Show Desktop
                </button>
              </div>
            </div>
          </div>
        )}

        {activeSection === 'notifications' && (
          <div className="space-y-4">
            <div>
              <h4 className="text-base font-semibold text-[var(--win-text-primary)]">Notifications &amp; Logs</h4>
              <p className="text-xs text-[var(--win-text-secondary)]">
                Manage Notification Center alerts and saved simulation records
              </p>
            </div>

            <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold">System Notifications</div>
                  <div className="text-xs text-[var(--win-text-secondary)]">
                    Show simulation alerts and unread count in the taskbar Notification Center
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setNotificationsEnabled(!notificationsEnabled)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    notificationsEnabled
                      ? 'win-accent-bg'
                      : 'border border-[var(--win-border)] bg-[var(--win-surface-secondary)]'
                  }`}
                >
                  {notificationsEnabled ? 'Enabled' : 'Muted'}
                </button>
              </div>

              <div className="pt-3 border-t border-[var(--win-border)] flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold">Clear Notification Feed ({recentLogs.length})</div>
                  <div className="text-xs text-[var(--win-text-secondary)]">
                    Remove recorded activity log entries from the notification drawer
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void clearNotifications().then(() => flashNotice('Notifications cleared'))}
                  className="px-3 py-1.5 rounded-lg border border-[var(--win-border)] hover:bg-[var(--win-surface-hover)] text-xs font-medium flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5 text-[var(--win-error)]" /> Clear Notifications
                </button>
              </div>

              <div className="pt-3 border-t border-[var(--win-border)] flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold">Clear Saved Simulation History</div>
                  <div className="text-xs text-[var(--win-text-secondary)]">
                    Delete saved CPU, Memory, and Deadlock experiments from SQLite
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="px-3 py-1.5 rounded-lg border border-[var(--win-error)]/40 text-[var(--win-error)] hover:bg-[var(--win-error)]/10 text-xs font-medium"
                >
                  Clear History
                </button>
              </div>
            </div>
          </div>
        )}

        {activeSection === 'preferences' && (
          <div className="space-y-4">
            <div>
              <h4 className="text-base font-semibold text-[var(--win-text-primary)]">Application Preferences</h4>
              <p className="text-xs text-[var(--win-text-secondary)]">
                Configure playback timing, simulated audio, and virtual hardware capacity
              </p>
            </div>

            <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold">Animation Playback Speed</div>
                  <div className="text-xs text-[var(--win-text-secondary)]">
                    Controls step-by-step playback across Gantt charts and state diagrams
                  </div>
                </div>
                <div className="flex gap-1.5">
                  {[0.5, 1, 1.5, 2].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSimulationSpeed(s)}
                      className={`px-2.5 py-1 rounded-md text-xs font-mono border ${
                        simulationSpeed === s
                          ? 'win-accent-bg border-transparent'
                          : 'border-[var(--win-border)] bg-[var(--win-surface-secondary)]'
                      }`}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--win-border)] space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">System Audio Volume (Simulated)</span>
                  <span className="font-mono tabular-nums text-[var(--win-text-secondary)]">{simulatedVolume}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={simulatedVolume}
                  onChange={(e) => setSimulatedVolume(Number(e.target.value))}
                  className="w-full accent-[var(--win-accent)] h-1.5 rounded-lg cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between gap-4 pt-3 border-t border-[var(--win-border)]">
                <div>
                  <div className="text-xs font-semibold">Simulated Physical RAM Capacity (MB)</div>
                  <div className="text-xs text-[var(--win-text-secondary)]">
                    Displayed in System Monitor and Process allocations
                  </div>
                </div>
                <input
                  type="number"
                  min={256}
                  max={16384}
                  step={256}
                  value={totalSimMemoryMB}
                  onChange={(e) => setTotalSimMemoryMB(Math.max(256, Number(e.target.value)))}
                  className="w-28 px-3 py-1.5 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono tabular-nums"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={handleSaveHardware}
                  className="px-4 py-2 rounded-lg win-accent-bg text-xs font-semibold flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" /> Save Preferences
                </button>
              </div>
            </div>
          </div>
        )}

        {activeSection === 'about' && (
          <div className="space-y-4">
            <div>
              <h4 className="text-base font-semibold text-[var(--win-text-primary)]">About MiniOS</h4>
              <p className="text-xs text-[var(--win-text-secondary)]">
                Interactive Operating System Simulator · BSCS Semester 5 Project
              </p>
            </div>

            <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-3 text-xs">
              <div className="flex items-center gap-2.5 pb-3 border-b border-[var(--win-border)]">
                <span className="w-9 h-9 rounded-xl win-accent-bg flex items-center justify-center">
                  <Cpu className="w-4.5 h-4.5" />
                </span>
                <div>
                  <div className="text-sm font-semibold">MiniOS Desktop Environment</div>
                  <div className="text-[11px] text-[var(--win-text-secondary)]">
                    React + Tailwind Fluent UI · Express API · SQLite WAL · Native C++20 Engine
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 font-semibold">
                <Terminal className="w-4 h-4 text-[var(--win-accent)]" />
                <span>Native C++20 Engine Architecture</span>
              </div>
              <p className="text-[var(--win-text-secondary)]">
                Binary status:{' '}
                <strong style={{ color: cppEngineAvailable ? 'var(--win-success)' : 'var(--win-error)' }}>
                  {cppEngineAvailable ? 'Compiled binary active (cpp-engine/bin/minios_engine)' : 'Binary not found'}
                </strong>
              </p>
              <div className="p-3 rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono text-[11px] space-y-1">
                <div># Compile locally on Linux / macOS:</div>
                <div>make -C cpp-engine</div>
                <div className="pt-1"># Compile locally on Windows (MinGW g++):</div>
                <div>cpp-engine\build.bat</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
