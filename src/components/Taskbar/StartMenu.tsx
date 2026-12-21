import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  Cpu,
  GitBranch,
  Lock,
  Minimize2,
  Moon,
  Power,
  Search,
  Settings,
  Sun,
  User,
} from 'lucide-react';
import { MODULE_CATALOG, useOS } from '../../context/OSContext';
import type { ModuleId } from '../../types/minios';
import { getModuleIconAccent, renderModuleIcon } from '../Desktop/moduleIcons';

const RECOMMENDED_ITEMS: {
  id: string;
  title: string;
  subtitle: string;
  moduleId: ModuleId;
  icon: React.ReactNode;
}[] = [
  {
    id: 'rec-rr',
    title: 'Round Robin Scheduler',
    subtitle: 'Preemptive time-quantum C++ simulation',
    moduleId: 'scheduling',
    icon: <Cpu className="w-4 h-4" />,
  },
  {
    id: 'rec-banker',
    title: "Banker's Safety Check",
    subtitle: 'Analyze deadlock avoidance matrices',
    moduleId: 'deadlock',
    icon: <GitBranch className="w-4 h-4" />,
  },
  {
    id: 'rec-prodcons',
    title: 'Producer-Consumer Lab',
    subtitle: 'std::mutex & condition_variable trace',
    moduleId: 'multithreading',
    icon: <Lock className="w-4 h-4" />,
  },
  {
    id: 'rec-learn',
    title: 'Interactive Learning Mode',
    subtitle: 'Guided OS concepts & architecture tour',
    moduleId: 'learning',
    icon: <BookOpen className="w-4 h-4" />,
  },
];

export function StartMenu() {
  const {
    theme,
    setTheme,
    openModule,
    minimizeAllModules,
    setStartMenuOpen,
  } = useOS();

  const [query, setQuery] = useState('');
  const [showAllApps, setShowAllApps] = useState(false);
  const [powerOpen, setPowerOpen] = useState(false);

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return MODULE_CATALOG;
    return MODULE_CATALOG.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.shortTitle.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      role="dialog"
      aria-label="MiniOS Start Menu"
      className="fixed left-1/2 -translate-x-1/2 bottom-14 w-[600px] max-w-[calc(100vw-24px)] z-50 rounded-2xl border border-[var(--win-border)] win-flyout overflow-hidden animate-win-flyout"
    >
      {/* Search Bar */}
      <div className="p-5 pb-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--win-text-secondary)]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search for OS modules, algorithms, or system tools..."
            className="w-full pl-10 pr-4 py-2.5 text-xs rounded-full border border-[var(--win-border)] bg-[var(--win-surface-secondary)] text-[var(--win-text-primary)] placeholder:text-[var(--win-text-secondary)] focus:outline-none focus:border-[var(--win-accent)] transition-colors"
          />
        </div>
      </div>

      {/* Pinned / All Apps Section */}
      <div className="px-6 py-2">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-[var(--win-text-primary)]">
            {query.trim() ? 'Search results' : showAllApps ? 'All applications' : 'Pinned'}
          </h3>
          {!query.trim() && (
            <button
              type="button"
              onClick={() => setShowAllApps((v) => !v)}
              className="px-2.5 py-1 rounded-md border border-[var(--win-border)] bg-[var(--win-surface)] hover:bg-[var(--win-surface-hover)] text-[11px] font-medium text-[var(--win-text-primary)] flex items-center gap-1 transition-colors"
            >
              <span>{showAllApps ? 'Pinned view' : 'All apps'}</span>
              <ChevronRight className="w-3 h-3" />
            </button>
          )}
        </div>

        {filteredApps.length === 0 ? (
          <div className="py-10 text-center text-xs text-[var(--win-text-secondary)]">
            No MiniOS modules match "{query}".
          </div>
        ) : showAllApps || query.trim() ? (
          <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
            {filteredApps.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => openModule(app.id)}
                className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg hover:bg-[var(--win-surface-hover)] text-left transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${getModuleIconAccent(app.id)}`}>
                    {renderModuleIcon(app.id, 'w-4 h-4')}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--win-text-primary)] truncate">{app.title}</div>
                    <div className="text-[11px] text-[var(--win-text-secondary)] truncate">{app.description}</div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--win-text-secondary)] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
              </button>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-6 gap-1.5">
            {MODULE_CATALOG.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => openModule(app.id)}
                className="flex flex-col items-center gap-1.5 py-2.5 px-1.5 rounded-lg hover:bg-[var(--win-surface-hover)] transition-colors text-center"
              >
                <span className={`w-9 h-9 rounded-xl flex items-center justify-center border border-[var(--win-border)] ${getModuleIconAccent(app.id)}`}>
                  {renderModuleIcon(app.id, 'w-4 h-4')}
                </span>
                <span className="text-[11px] font-medium text-[var(--win-text-primary)] leading-tight line-clamp-1">
                  {app.shortTitle}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Recommended Section */}
      {!showAllApps && !query.trim() && (
        <div className="px-6 pt-3 pb-4">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-semibold text-[var(--win-text-primary)]">Recommended</h3>
            <button
              type="button"
              onClick={() => openModule('history')}
              className="text-[11px] font-medium text-[var(--win-accent)] hover:underline"
            >
              View History
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {RECOMMENDED_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => openModule(item.moduleId)}
                className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-[var(--win-surface-hover)] text-left transition-colors"
              >
                <span className="w-8 h-8 rounded-lg bg-[var(--win-accent-soft)] text-[var(--win-accent)] flex items-center justify-center shrink-0">
                  {item.icon}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[var(--win-text-primary)] truncate">{item.title}</div>
                  <div className="text-[11px] text-[var(--win-text-secondary)] truncate">{item.subtitle}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* User & Power Footer */}
      <div className="px-6 py-3 border-t border-[var(--win-border)] bg-[var(--win-surface-secondary)] flex items-center justify-between relative">
        <button
          type="button"
          onClick={() => openModule('settings')}
          className="flex items-center gap-2.5 px-2 py-1 rounded-lg hover:bg-[var(--win-surface-hover)] transition-colors"
        >
          <span className="w-7 h-7 rounded-full bg-[var(--win-accent)] text-white flex items-center justify-center">
            <User className="w-3.5 h-3.5" />
          </span>
          <div className="text-left leading-tight">
            <div className="text-xs font-semibold text-[var(--win-text-primary)]">CS Student</div>
            <div className="text-[10px] text-[var(--win-text-secondary)]">MiniOS Workstation</div>
          </div>
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => openModule('settings')}
            title="Open Settings"
            aria-label="Open Settings"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--win-text-secondary)] hover:text-[var(--win-text-primary)] hover:bg-[var(--win-surface-hover)] transition-colors"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setPowerOpen((v) => !v)}
            title="Session Actions"
            aria-label="Session Actions"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--win-text-secondary)] hover:text-[var(--win-text-primary)] hover:bg-[var(--win-surface-hover)] transition-colors"
          >
            <Power className="w-4 h-4" />
          </button>
        </div>

        {powerOpen && (
          <div className="absolute right-5 bottom-13 w-48 rounded-xl border border-[var(--win-border)] win-flyout p-1.5 space-y-0.5 z-50 animate-win-flyout">
            <button
              type="button"
              onClick={() => {
                minimizeAllModules();
                setPowerOpen(false);
              }}
              className="w-full px-3 py-2 rounded-lg text-xs text-left text-[var(--win-text-primary)] hover:bg-[var(--win-surface-hover)] flex items-center gap-2"
            >
              <Minimize2 className="w-3.5 h-3.5" /> Minimize All Windows
            </button>
            <button
              type="button"
              onClick={() => {
                setTheme(theme === 'dark' ? 'light' : 'dark');
                setPowerOpen(false);
              }}
              className="w-full px-3 py-2 rounded-lg text-xs text-left text-[var(--win-text-primary)] hover:bg-[var(--win-surface-hover)] flex items-center gap-2"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              Switch to {theme === 'dark' ? 'Light' : 'Dark'} Mode
            </button>
            <button
              type="button"
              onClick={() => {
                setPowerOpen(false);
                setStartMenuOpen(false);
              }}
              className="w-full px-3 py-2 rounded-lg text-xs text-left text-[var(--win-text-secondary)] hover:bg-[var(--win-surface-hover)] flex items-center gap-2"
            >
              <Power className="w-3.5 h-3.5" /> Close Menu
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
