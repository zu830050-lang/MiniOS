import React, { useState } from 'react';
import {
  Activity,
  Eye,
  EyeOff,
  Minimize2,
  Moon,
  Palette,
  RefreshCw,
  Sun,
} from 'lucide-react';
import { MODULE_CATALOG, useOS } from '../../context/OSContext';
import { AlgorithmComparisonModule } from '../../modules/AlgorithmComparison/AlgorithmComparisonModule';
import { CPUSchedulingModule } from '../../modules/CPUScheduling/CPUSchedulingModule';
import { SystemMonitorModule } from '../../modules/Dashboard/SystemMonitorModule';
import { DeadlockManagementModule } from '../../modules/DeadlockManagement/DeadlockManagementModule';
import { SimulationHistoryModule } from '../../modules/History/SimulationHistoryModule';
import { LearningModeModule } from '../../modules/LearningMode/LearningModeModule';
import { MemoryManagementModule } from '../../modules/MemoryManagement/MemoryManagementModule';
import { MultithreadingModule } from '../../modules/Multithreading/MultithreadingModule';
import { ProcessManagementModule } from '../../modules/ProcessManagement/ProcessManagementModule';
import { SettingsModule } from '../../modules/Settings/SettingsModule';
import { VirtualFileSystemModule } from '../../modules/VirtualFileSystem/VirtualFileSystemModule';
import type { ModuleId } from '../../types/minios';
import { Taskbar } from '../Taskbar/Taskbar';
import { DesktopWindow } from '../Window/DesktopWindow';
import { getModuleIconAccent, renderModuleIcon } from './moduleIcons';

const DARK_WALLPAPER = '/src/assets/images/desktop_wallpaper_dark_1796924181268.jpg';
const LIGHT_WALLPAPER = '/src/assets/images/desktop_wallpaper_light_1796924181796.jpg';

export { renderModuleIcon };

function renderModuleContent(id: ModuleId): React.ReactNode {
  switch (id) {
    case 'dashboard':
      return <SystemMonitorModule />;
    case 'process':
      return <ProcessManagementModule />;
    case 'scheduling':
      return <CPUSchedulingModule />;
    case 'memory':
      return <MemoryManagementModule />;
    case 'deadlock':
      return <DeadlockManagementModule />;
    case 'filesystem':
      return <VirtualFileSystemModule />;
    case 'multithreading':
      return <MultithreadingModule />;
    case 'comparison':
      return <AlgorithmComparisonModule />;
    case 'learning':
      return <LearningModeModule />;
    case 'history':
      return <SimulationHistoryModule />;
    case 'settings':
      return <SettingsModule />;
  }
}

export function DesktopEnvironment() {
  const {
    theme,
    showDesktopIcons,
    simulatedBrightness,
    setTheme,
    setShowDesktopIcons,
    openModule,
    minimizeAllModules,
    refreshSystemPulse,
    setStartMenuOpen,
    setNotificationsOpen,
    setQuickSettingsOpen,
  } = useOS();

  const [selectedIconId, setSelectedIconId] = useState<ModuleId | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);

  const dismissAllOverlays = () => {
    setStartMenuOpen(false);
    setNotificationsOpen(false);
    setQuickSettingsOpen(false);
    setContextMenu(null);
    setSelectedIconId(null);
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLElement>) => {
    e.preventDefault();
    setStartMenuOpen(false);
    setNotificationsOpen(false);
    setQuickSettingsOpen(false);
    const maxX = Math.max(12, window.innerWidth - 230);
    const maxY = Math.max(12, window.innerHeight - 280);
    setContextMenu({
      x: Math.min(e.clientX, maxX),
      y: Math.min(e.clientY, maxY),
    });
  };

  return (
    <div
      style={{ filter: `brightness(${simulatedBrightness}%)` }}
      className="relative w-screen h-screen overflow-hidden bg-[var(--win-desktop)] select-none"
    >
      {/* Windows 11 Wallpaper Layer with subtle Fluent tint */}
      <div
        onClick={dismissAllOverlays}
        onContextMenu={handleContextMenu}
        className="absolute inset-0 bg-gradient-to-br from-[#dce6f2] via-[#e9eff6] to-[#cfdcf0] dark:from-[#0d1118] dark:via-[#101318] dark:to-[#131d2b]"
      >
        <img
          src={theme === 'dark' ? DARK_WALLPAPER : LIGHT_WALLPAPER}
          alt="MiniOS Desktop Wallpaper"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-95 dark:opacity-85 transition-opacity duration-300"
        />
        <div className="absolute inset-0 bg-white/15 dark:bg-[#101318]/30" />
      </div>

      {/* Desktop Shortcuts Grid */}
      {showDesktopIcons && (
        <div
          onClick={dismissAllOverlays}
          onContextMenu={handleContextMenu}
          className="relative z-10 pl-4 pt-4 pr-6 pb-16 grid grid-flow-col grid-rows-6 gap-1.5 w-fit"
        >
          {MODULE_CATALOG.map((mod) => {
            const isSelected = selectedIconId === mod.id;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setContextMenu(null);
                  setSelectedIconId(mod.id);
                  openModule(mod.id);
                }}
                onContextMenu={(e) => {
                  e.stopPropagation();
                  handleContextMenu(e);
                }}
                className={`w-[86px] py-2 px-1.5 rounded-lg flex flex-col items-center gap-1.5 text-center border transition-colors backdrop-blur-xs ${
                  isSelected
                    ? 'bg-[var(--win-accent-soft)] border-[var(--win-accent)]/60'
                    : 'border-transparent hover:bg-[var(--win-surface)]/45 hover:border-[var(--win-border)]/70'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)]/92 shadow-sm flex items-center justify-center ${getModuleIconAccent(
                    mod.id
                  )}`}
                >
                  {renderModuleIcon(mod.id, 'w-5 h-5')}
                </div>
                <span
                  className={`text-[11px] font-medium leading-tight line-clamp-2 px-1 rounded ${
                    theme === 'dark'
                      ? 'text-[#f3f5f8] drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]'
                      : 'text-[#1b1f24] bg-white/55'
                  }`}
                >
                  {mod.shortTitle}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Desktop Right-Click Context Menu */}
      {contextMenu && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }}
          className="fixed z-50 w-56 rounded-xl border border-[var(--win-border)] win-flyout p-1.5 space-y-0.5 animate-win-flyout"
        >
          <button
            type="button"
            onClick={() => {
              void refreshSystemPulse();
              setContextMenu(null);
            }}
            className="w-full px-3 py-2 rounded-lg text-xs text-left text-[var(--win-text-primary)] hover:bg-[var(--win-surface-hover)] flex items-center gap-2.5"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[var(--win-text-secondary)]" />
            Refresh workspace
          </button>

          <button
            type="button"
            onClick={() => {
              setTheme(theme === 'dark' ? 'light' : 'dark');
              setContextMenu(null);
            }}
            className="w-full px-3 py-2 rounded-lg text-xs text-left text-[var(--win-text-primary)] hover:bg-[var(--win-surface-hover)] flex items-center gap-2.5"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-[var(--win-warning)]" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-[var(--win-accent)]" />
            )}
            Switch to {theme === 'dark' ? 'Light' : 'Dark'} Mode
          </button>

          <button
            type="button"
            onClick={() => {
              setShowDesktopIcons(!showDesktopIcons);
              setContextMenu(null);
            }}
            className="w-full px-3 py-2 rounded-lg text-xs text-left text-[var(--win-text-primary)] hover:bg-[var(--win-surface-hover)] flex items-center gap-2.5"
          >
            {showDesktopIcons ? (
              <EyeOff className="w-3.5 h-3.5 text-[var(--win-text-secondary)]" />
            ) : (
              <Eye className="w-3.5 h-3.5 text-[var(--win-text-secondary)]" />
            )}
            {showDesktopIcons ? 'Hide desktop icons' : 'Show desktop icons'}
          </button>

          <div className="my-1 border-t border-[var(--win-border)]" />

          <button
            type="button"
            onClick={() => {
              minimizeAllModules();
              setContextMenu(null);
            }}
            className="w-full px-3 py-2 rounded-lg text-xs text-left text-[var(--win-text-primary)] hover:bg-[var(--win-surface-hover)] flex items-center gap-2.5"
          >
            <Minimize2 className="w-3.5 h-3.5 text-[var(--win-text-secondary)]" />
            Minimize all windows
          </button>

          <button
            type="button"
            onClick={() => {
              openModule('dashboard');
              setContextMenu(null);
            }}
            className="w-full px-3 py-2 rounded-lg text-xs text-left text-[var(--win-text-primary)] hover:bg-[var(--win-surface-hover)] flex items-center gap-2.5"
          >
            <Activity className="w-3.5 h-3.5 text-[var(--win-accent)]" />
            Open System Monitor
          </button>

          <button
            type="button"
            onClick={() => {
              openModule('settings');
              setContextMenu(null);
            }}
            className="w-full px-3 py-2 rounded-lg text-xs text-left text-[var(--win-text-primary)] hover:bg-[var(--win-surface-hover)] flex items-center gap-2.5"
          >
            <Palette className="w-3.5 h-3.5 text-[var(--win-accent)]" />
            Personalize MiniOS
          </button>
        </div>
      )}

      {/* Open Module Application Windows */}
      {MODULE_CATALOG.map((mod) => (
        <DesktopWindow key={mod.id} id={mod.id} icon={renderModuleIcon(mod.id, 'w-4 h-4')}>
          {renderModuleContent(mod.id)}
        </DesktopWindow>
      ))}

      {/* Windows 11 Centered Taskbar */}
      <Taskbar renderIcon={renderModuleIcon} />
    </div>
  );
}
