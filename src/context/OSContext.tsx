import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import type { ActivityLog, ModuleId, WindowState } from '../types/minios';

export type AccentColor = 'blue' | 'emerald' | 'indigo' | 'amber' | 'rose';

export interface ModuleCatalogItem {
  id: ModuleId;
  title: string;
  shortTitle: string;
  description: string;
  category: 'Core OS' | 'Analysis' | 'System';
  pinned?: boolean;
}

export const MODULE_CATALOG: ModuleCatalogItem[] = [
  { id: 'dashboard', title: 'System Monitor', shortTitle: 'Monitor', description: 'Live simulated CPU, memory & activity logs', category: 'System', pinned: true },
  { id: 'process', title: 'Task Manager', shortTitle: 'Processes', description: 'Process list, PCB inspector & state transitions', category: 'Core OS', pinned: true },
  { id: 'scheduling', title: 'CPU Scheduler', shortTitle: 'Scheduler', description: 'FCFS, SJF, SRTF, Priority & Round Robin', category: 'Core OS', pinned: true },
  { id: 'memory', title: 'Memory Manager', shortTitle: 'Memory', description: 'First/Best/Worst Fit & FIFO/LRU/Optimal', category: 'Core OS', pinned: true },
  { id: 'deadlock', title: 'Deadlock Manager', shortTitle: 'Deadlock', description: "Banker's Algorithm & Resource Graph", category: 'Core OS', pinned: true },
  { id: 'filesystem', title: 'File Explorer', shortTitle: 'Files', description: 'Virtual directories, editor & disk blocks', category: 'Core OS', pinned: true },
  { id: 'multithreading', title: 'Multithreading Lab', shortTitle: 'Threads', description: 'C++ std::thread, Mutex, Semaphores & Buffer', category: 'Core OS', pinned: true },
  { id: 'comparison', title: 'Algorithm Comparison', shortTitle: 'Compare', description: 'Side-by-side benchmarks via Recharts', category: 'Analysis', pinned: true },
  { id: 'learning', title: 'Interactive Learning Mode', shortTitle: 'Learn OS', description: 'Guided OS concepts, formulas & walkthroughs', category: 'Analysis', pinned: true },
  { id: 'history', title: 'Simulation History', shortTitle: 'History', description: 'Saved runs & configuration replay', category: 'System', pinned: true },
  { id: 'settings', title: 'Settings', shortTitle: 'Settings', description: 'Personalization, theme & hardware specs', category: 'System', pinned: true },
];

export interface ReopenPayload {
  moduleId: ModuleId;
  inputJson: string;
  timestamp: number;
}

const LS_THEME_KEY = 'minios-theme';
const LS_ACCENT_KEY = 'minios-accent';
const LS_ICONS_KEY = 'minios-desktop-icons';
const LS_VOLUME_KEY = 'minios-sim-volume';
const LS_BRIGHTNESS_KEY = 'minios-sim-brightness';
const LS_NOTIF_ENABLED_KEY = 'minios-notif-enabled';

interface OSContextValue {
  windows: Record<ModuleId, WindowState>;
  activeWindowId: ModuleId | null;
  theme: 'dark' | 'light';
  accentColor: AccentColor;
  showDesktopIcons: boolean;
  simulatedVolume: number;
  simulatedBrightness: number;
  notificationsEnabled: boolean;
  simulationSpeed: number;
  startMenuOpen: boolean;
  notificationsOpen: boolean;
  quickSettingsOpen: boolean;
  recentLogs: ActivityLog[];
  cppEngineAvailable: boolean;
  reopenPayload: ReopenPayload | null;
  setTheme: (theme: 'dark' | 'light') => void;
  setAccentColor: (accent: AccentColor) => void;
  setShowDesktopIcons: (show: boolean) => void;
  setSimulatedVolume: (vol: number) => void;
  setSimulatedBrightness: (brightness: number) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  setSimulationSpeed: (speed: number) => void;
  setStartMenuOpen: (v: boolean) => void;
  setNotificationsOpen: (v: boolean) => void;
  setQuickSettingsOpen: (v: boolean) => void;
  openModule: (id: ModuleId) => void;
  closeModule: (id: ModuleId) => void;
  minimizeModule: (id: ModuleId) => void;
  minimizeAllModules: () => void;
  toggleMaximizeModule: (id: ModuleId) => void;
  focusModule: (id: ModuleId) => void;
  updateWindowGeometry: (id: ModuleId, patch: Partial<Pick<WindowState, 'x' | 'y' | 'width' | 'height'>>) => void;
  refreshSystemPulse: () => Promise<void>;
  clearNotifications: () => Promise<void>;
  reopenSimulation: (moduleId: ModuleId, inputJson: string) => void;
  clearReopenPayload: () => void;
}

const OSContext = createContext<OSContextValue | null>(null);

function createInitialWindows(): Record<ModuleId, WindowState> {
  const base: Record<string, WindowState> = {};
  MODULE_CATALOG.forEach((m, idx) => {
    const isDashboard = m.id === 'dashboard';
    base[m.id] = {
      id: m.id,
      title: m.title,
      isOpen: isDashboard,
      isMinimized: false,
      isMaximized: false,
      zIndex: isDashboard ? 20 : 10 + idx,
      x: isDashboard ? 168 : 112 + (idx % 5) * 30,
      y: isDashboard ? 28 : 34 + (idx % 4) * 26,
      width: 1060,
      height: 620,
    };
  });
  return base as Record<ModuleId, WindowState>;
}

function getInitialTheme(): 'dark' | 'light' {
  try {
    const saved = localStorage.getItem(LS_THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'light';
}

function getInitialAccent(): AccentColor {
  try {
    const saved = localStorage.getItem(LS_ACCENT_KEY) as AccentColor | null;
    if (saved && ['blue', 'emerald', 'indigo', 'amber', 'rose'].includes(saved)) return saved;
  } catch {
    // Ignore
  }
  return 'blue';
}

export function OSProvider({ children }: { children: React.ReactNode }) {
  const [windows, setWindows] = useState<Record<ModuleId, WindowState>>(createInitialWindows);
  const [activeWindowId, setActiveWindowId] = useState<ModuleId | null>('dashboard');
  const [topZ, setTopZ] = useState(25);
  const [theme, setThemeState] = useState<'dark' | 'light'>(getInitialTheme);
  const [accentColor, setAccentColorState] = useState<AccentColor>(getInitialAccent);
  const [showDesktopIcons, setShowDesktopIconsState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LS_ICONS_KEY) !== 'false';
    } catch {
      return true;
    }
  });
  const [simulatedVolume, setSimulatedVolumeState] = useState<number>(() => {
    try {
      const v = Number(localStorage.getItem(LS_VOLUME_KEY));
      return Number.isFinite(v) && localStorage.getItem(LS_VOLUME_KEY) !== null ? v : 68;
    } catch {
      return 68;
    }
  });
  const [simulatedBrightness, setSimulatedBrightnessState] = useState<number>(() => {
    try {
      const v = Number(localStorage.getItem(LS_BRIGHTNESS_KEY));
      return Number.isFinite(v) && v >= 50 ? v : 100;
    } catch {
      return 100;
    }
  });
  const [notificationsEnabled, setNotificationsEnabledState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LS_NOTIF_ENABLED_KEY) !== 'false';
    } catch {
      return true;
    }
  });
  const [simulationSpeed, setSimulationSpeedState] = useState<number>(1);
  const [startMenuOpen, setStartMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [quickSettingsOpen, setQuickSettingsOpen] = useState(false);
  const [recentLogs, setRecentLogs] = useState<ActivityLog[]>([]);
  const [cppEngineAvailable, setCppEngineAvailable] = useState(true);
  const [reopenPayload, setReopenPayload] = useState<ReopenPayload | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(LS_THEME_KEY, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-accent', accentColor);
    try {
      localStorage.setItem(LS_ACCENT_KEY, accentColor);
    } catch {
      // Ignore
    }
  }, [accentColor]);

  const refreshSystemPulse = useCallback(async () => {
    try {
      const dash = await api.getDashboard();
      setRecentLogs(dash.activityLogs);
      setCppEngineAvailable(dash.cppEngine.available);
    } catch {
      // Ignore transient errors
    }
  }, []);

  useEffect(() => {
    api.getSettings()
      .then((res) => {
        const lsTheme = (() => {
          try {
            return localStorage.getItem(LS_THEME_KEY);
          } catch {
            return null;
          }
        })();
        if (!lsTheme && (res.settings.theme === 'light' || res.settings.theme === 'dark')) {
          setThemeState(res.settings.theme);
        }
        if (res.settings.simulationSpeed) {
          const spd = Number(res.settings.simulationSpeed);
          if (Number.isFinite(spd) && spd > 0) setSimulationSpeedState(spd);
        }
      })
      .catch(() => {});
    refreshSystemPulse();
  }, [refreshSystemPulse]);

  const setTheme = useCallback((next: 'dark' | 'light') => {
    setThemeState(next);
    try {
      localStorage.setItem(LS_THEME_KEY, next);
    } catch {
      // Ignore
    }
    api.saveSettings({ theme: next }).catch(() => {});
  }, []);

  const setAccentColor = useCallback((accent: AccentColor) => {
    setAccentColorState(accent);
  }, []);

  const setShowDesktopIcons = useCallback((show: boolean) => {
    setShowDesktopIconsState(show);
    try {
      localStorage.setItem(LS_ICONS_KEY, String(show));
    } catch {
      // Ignore
    }
  }, []);

  const setSimulatedVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(vol)));
    setSimulatedVolumeState(clamped);
    try {
      localStorage.setItem(LS_VOLUME_KEY, String(clamped));
    } catch {
      // Ignore
    }
  }, []);

  const setSimulatedBrightness = useCallback((brightness: number) => {
    const clamped = Math.max(60, Math.min(105, Math.round(brightness)));
    setSimulatedBrightnessState(clamped);
    try {
      localStorage.setItem(LS_BRIGHTNESS_KEY, String(clamped));
    } catch {
      // Ignore
    }
  }, []);

  const setNotificationsEnabled = useCallback((enabled: boolean) => {
    setNotificationsEnabledState(enabled);
    try {
      localStorage.setItem(LS_NOTIF_ENABLED_KEY, String(enabled));
    } catch {
      // Ignore
    }
  }, []);

  const setSimulationSpeed = useCallback((speed: number) => {
    setSimulationSpeedState(speed);
    api.saveSettings({ simulationSpeed: String(speed) }).catch(() => {});
  }, []);

  const focusModule = useCallback((id: ModuleId) => {
    setTopZ((prev) => {
      const nextZ = prev + 1;
      setWindows((curr) => ({
        ...curr,
        [id]: { ...curr[id], zIndex: nextZ, isMinimized: false },
      }));
      return nextZ;
    });
    setActiveWindowId(id);
    setStartMenuOpen(false);
    setNotificationsOpen(false);
    setQuickSettingsOpen(false);
  }, []);

  const openModule = useCallback((id: ModuleId) => {
    setTopZ((prev) => {
      const nextZ = prev + 1;
      setWindows((curr) => ({
        ...curr,
        [id]: { ...curr[id], isOpen: true, isMinimized: false, zIndex: nextZ },
      }));
      return nextZ;
    });
    setActiveWindowId(id);
    setStartMenuOpen(false);
    setNotificationsOpen(false);
    setQuickSettingsOpen(false);
  }, []);

  const closeModule = useCallback((id: ModuleId) => {
    setWindows((curr) => ({
      ...curr,
      [id]: { ...curr[id], isOpen: false, isMinimized: false },
    }));
    setActiveWindowId((currActive) => (currActive === id ? null : currActive));
  }, []);

  const minimizeModule = useCallback((id: ModuleId) => {
    setWindows((curr) => ({
      ...curr,
      [id]: { ...curr[id], isMinimized: true },
    }));
    setActiveWindowId((currActive) => (currActive === id ? null : currActive));
  }, []);

  const minimizeAllModules = useCallback(() => {
    setWindows((curr) => {
      const next = { ...curr };
      (Object.keys(next) as ModuleId[]).forEach((k) => {
        if (next[k].isOpen) next[k] = { ...next[k], isMinimized: true };
      });
      return next;
    });
    setActiveWindowId(null);
    setStartMenuOpen(false);
  }, []);

  const toggleMaximizeModule = useCallback((id: ModuleId) => {
    setWindows((curr) => ({
      ...curr,
      [id]: { ...curr[id], isMaximized: !curr[id].isMaximized },
    }));
    focusModule(id);
  }, [focusModule]);

  const updateWindowGeometry = useCallback(
    (id: ModuleId, patch: Partial<Pick<WindowState, 'x' | 'y' | 'width' | 'height'>>) => {
      setWindows((curr) => ({
        ...curr,
        [id]: { ...curr[id], ...patch },
      }));
    },
    []
  );

  const clearNotifications = useCallback(async () => {
    try {
      await api.clearLogs();
      setRecentLogs([]);
    } catch {
      // Ignore
    }
  }, []);

  const reopenSimulation = useCallback(
    (moduleId: ModuleId, inputJson: string) => {
      setReopenPayload({ moduleId, inputJson, timestamp: Date.now() });
      openModule(moduleId);
    },
    [openModule]
  );

  const clearReopenPayload = useCallback(() => {
    setReopenPayload(null);
  }, []);

  return (
    <OSContext.Provider
      value={{
        windows,
        activeWindowId,
        theme,
        accentColor,
        showDesktopIcons,
        simulatedVolume,
        simulatedBrightness,
        notificationsEnabled,
        simulationSpeed,
        startMenuOpen,
        notificationsOpen,
        quickSettingsOpen,
        recentLogs,
        cppEngineAvailable,
        reopenPayload,
        setTheme,
        setAccentColor,
        setShowDesktopIcons,
        setSimulatedVolume,
        setSimulatedBrightness,
        setNotificationsEnabled,
        setSimulationSpeed,
        setStartMenuOpen,
        setNotificationsOpen,
        setQuickSettingsOpen,
        openModule,
        closeModule,
        minimizeModule,
        minimizeAllModules,
        toggleMaximizeModule,
        focusModule,
        updateWindowGeometry,
        refreshSystemPulse,
        clearNotifications,
        reopenSimulation,
        clearReopenPayload,
      }}
    >
      {children}
    </OSContext.Provider>
  );
}

export function useOS(): OSContextValue {
  const ctx = useContext(OSContext);
  if (!ctx) throw new Error('useOS must be used inside OSProvider');
  return ctx;
}
