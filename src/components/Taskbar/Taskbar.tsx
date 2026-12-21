import React, { useEffect, useState } from 'react';
import { Bell, BellOff, Search, Volume1, Volume2, VolumeX, Wifi } from 'lucide-react';
import { MODULE_CATALOG, useOS } from '../../context/OSContext';
import type { ModuleId } from '../../types/minios';
import { NotificationCenter } from './NotificationCenter';
import { QuickSettingsPanel } from './QuickSettingsPanel';
import { StartMenu } from './StartMenu';

interface TaskbarProps {
  renderIcon: (id: ModuleId, className?: string) => React.ReactNode;
}

const PINNED_TASKBAR_IDS: ModuleId[] = [
  'dashboard',
  'process',
  'scheduling',
  'memory',
  'deadlock',
  'filesystem',
  'multithreading',
  'comparison',
  'learning',
  'settings',
];

function MiniOSStartEmblem() {
  return (
    <svg viewBox="0 0 20 20" className="w-4.5 h-4.5" aria-hidden="true">
      <rect x="2" y="2" width="7" height="7" rx="1.6" fill="currentColor" opacity="0.95" />
      <rect x="11" y="2" width="7" height="7" rx="1.6" fill="currentColor" opacity="0.72" />
      <rect x="2" y="11" width="7" height="7" rx="1.6" fill="currentColor" opacity="0.72" />
      <rect x="11" y="11" width="7" height="7" rx="1.6" fill="currentColor" opacity="0.95" />
    </svg>
  );
}

export function Taskbar({ renderIcon }: TaskbarProps) {
  const {
    windows,
    activeWindowId,
    simulatedVolume,
    notificationsEnabled,
    startMenuOpen,
    notificationsOpen,
    quickSettingsOpen,
    recentLogs,
    setStartMenuOpen,
    setNotificationsOpen,
    setQuickSettingsOpen,
    openModule,
    focusModule,
    minimizeModule,
    minimizeAllModules,
  } = useOS();

  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // Show all pinned taskbar apps plus any non-pinned currently open windows (e.g. history)
  const taskbarApps = MODULE_CATALOG.filter(
    (m) => PINNED_TASKBAR_IDS.includes(m.id) || windows[m.id].isOpen
  );

  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dateStr = now.toLocaleDateString([], { month: 'numeric', day: 'numeric', year: 'numeric' });

  const renderVolumeIcon = () => {
    if (simulatedVolume === 0) return <VolumeX className="w-3.5 h-3.5" />;
    if (simulatedVolume < 45) return <Volume1 className="w-3.5 h-3.5" />;
    return <Volume2 className="w-3.5 h-3.5" />;
  };

  return (
    <>
      {startMenuOpen && <StartMenu />}
      {quickSettingsOpen && <QuickSettingsPanel />}
      {notificationsOpen && <NotificationCenter />}

      {/* Windows 11 Centered Taskbar */}
      <footer
        onClick={(e) => e.stopPropagation()}
        className="fixed left-0 right-0 bottom-0 h-12 z-40 px-3 flex items-center justify-between border-t border-[var(--win-border)] win-acrylic select-none"
      >
        {/* Left System Indicator (subtle MiniOS build badge, keeps taskbar balanced) */}
        <div className="hidden lg:flex items-center gap-2 min-w-[140px]">
          <span className="text-[11px] font-semibold tracking-tight text-[var(--win-text-secondary)]">
            MiniOS Workspace
          </span>
        </div>

        {/* Center Dock: Start Emblem, Search, Pinned & Running Applications */}
        <div className="flex-1 flex items-center justify-center gap-1 px-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              setStartMenuOpen(!startMenuOpen);
              setNotificationsOpen(false);
              setQuickSettingsOpen(false);
            }}
            title="Start"
            aria-label="Open MiniOS Start Menu"
            className={`relative w-10 h-9 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
              startMenuOpen
                ? 'bg-[var(--win-accent-soft)] text-[var(--win-accent)]'
                : 'text-[var(--win-accent)] hover:bg-[var(--win-surface-hover)]'
            }`}
          >
            <MiniOSStartEmblem />
          </button>

          <button
            type="button"
            onClick={() => {
              setStartMenuOpen(true);
              setNotificationsOpen(false);
              setQuickSettingsOpen(false);
            }}
            title="Search MiniOS"
            aria-label="Search MiniOS"
            className="hidden sm:flex h-9 px-3 rounded-full border border-[var(--win-border)] bg-[var(--win-surface)]/80 hover:bg-[var(--win-surface)] items-center gap-2 text-xs text-[var(--win-text-secondary)] transition-colors shrink-0 mr-1"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Search</span>
          </button>

          {taskbarApps.map((mod) => {
            const win = windows[mod.id];
            const isOpen = win.isOpen;
            const isActive = activeWindowId === mod.id && isOpen && !win.isMinimized;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => {
                  if (!isOpen) {
                    openModule(mod.id);
                  } else if (isActive) {
                    minimizeModule(mod.id);
                  } else {
                    focusModule(mod.id);
                  }
                }}
                title={mod.title}
                aria-label={mod.title}
                className={`relative w-10 h-9 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                  isActive
                    ? 'bg-[var(--win-surface)] border border-[var(--win-border)] text-[var(--win-accent)] shadow-xs'
                    : isOpen
                    ? 'bg-[var(--win-surface)]/55 text-[var(--win-text-primary)] hover:bg-[var(--win-surface-hover)]'
                    : 'text-[var(--win-text-secondary)] hover:text-[var(--win-text-primary)] hover:bg-[var(--win-surface-hover)]'
                }`}
              >
                {renderIcon(mod.id, 'w-4.5 h-4.5')}
                {/* Windows 11 active / open taskbar indicator bar */}
                {isOpen && (
                  <span
                    className={`absolute bottom-0.5 rounded-full transition-all ${
                      isActive ? 'w-4 h-[3px] bg-[var(--win-accent)]' : 'w-1.5 h-[3px] bg-[var(--win-text-secondary)]'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Right System Tray: Quick Settings Cluster, Notifications, Clock & Show Desktop */}
        <div className="flex items-center gap-1 shrink-0 min-w-[140px] justify-end">
          <button
            type="button"
            onClick={() => {
              setQuickSettingsOpen(!quickSettingsOpen);
              setStartMenuOpen(false);
              setNotificationsOpen(false);
            }}
            title="Quick Settings"
            aria-label="Quick Settings"
            className={`h-9 px-2.5 rounded-lg flex items-center gap-2 transition-colors ${
              quickSettingsOpen
                ? 'bg-[var(--win-surface)] border border-[var(--win-border)] text-[var(--win-accent)]'
                : 'text-[var(--win-text-primary)] hover:bg-[var(--win-surface-hover)]'
            }`}
          >
            <Wifi className="w-3.5 h-3.5" />
            {renderVolumeIcon()}
          </button>

          <button
            type="button"
            onClick={() => {
              setNotificationsOpen(!notificationsOpen);
              setStartMenuOpen(false);
              setQuickSettingsOpen(false);
            }}
            title="Notifications & Date/Time"
            aria-label="Notifications and Clock"
            className={`h-9 px-2.5 rounded-lg flex items-center gap-2.5 transition-colors ${
              notificationsOpen
                ? 'bg-[var(--win-surface)] border border-[var(--win-border)]'
                : 'hover:bg-[var(--win-surface-hover)]'
            }`}
          >
            <div className="text-right leading-tight">
              <div className="text-[11px] font-semibold text-[var(--win-text-primary)] tabular-nums">{timeStr}</div>
              <div className="text-[10px] text-[var(--win-text-secondary)] tabular-nums">{dateStr}</div>
            </div>
            <div className="flex items-center gap-1 text-[var(--win-text-primary)]">
              {notificationsEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5 opacity-60" />}
              {notificationsEnabled && recentLogs.length > 0 && (
                <span className="text-[10px] font-semibold tabular-nums text-[var(--win-accent)]">
                  {recentLogs.length}
                </span>
              )}
            </div>
          </button>

          {/* Subtle Windows 11 Show Desktop Strip */}
          <button
            type="button"
            onClick={minimizeAllModules}
            title="Show desktop (Minimize all windows)"
            aria-label="Show desktop"
            className="w-2.5 h-7 ml-0.5 border-l border-[var(--win-border)] hover:bg-[var(--win-accent-soft)] rounded-r transition-colors"
          />
        </div>
      </footer>
    </>
  );
}
