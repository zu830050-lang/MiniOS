import React from 'react';
import { useOS, MODULE_CATALOG } from '../../context/OSContext';
import type { ModuleId } from '../../types/minios';

interface SidebarProps {
  renderIcon: (id: ModuleId, className?: string) => React.ReactNode;
}

export function Sidebar({ renderIcon }: SidebarProps) {
  const { windows, activeWindowId, openModule } = useOS();

  return (
    <aside
      aria-label="Module Navigation Rail"
      className="fixed left-0 top-0 bottom-12 w-14 z-30 flex flex-col items-center py-2.5 gap-1.5 border-r border-slate-200/70 dark:border-slate-800/80 bg-white/80 dark:bg-slate-950/85 backdrop-blur-xl"
    >
      {MODULE_CATALOG.map((mod) => {
        const win = windows[mod.id];
        const isActive = activeWindowId === mod.id && win.isOpen && !win.isMinimized;
        const isOpen = win.isOpen;

        return (
          <button
            key={mod.id}
            type="button"
            onClick={() => openModule(mod.id)}
            title={`${mod.title} — ${mod.description}`}
            aria-label={mod.title}
            className={`relative w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
              isActive
                ? 'bg-sky-600 text-white shadow-sm'
                : isOpen
                ? 'bg-slate-200/80 dark:bg-slate-800 text-sky-600 dark:text-sky-400 hover:bg-slate-300/70 dark:hover:bg-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            {renderIcon(mod.id, 'w-4 h-4')}
            {isOpen && !isActive && (
              <span className="absolute left-0.5 top-2.5 bottom-2.5 w-0.5 rounded-full bg-sky-500" aria-hidden="true" />
            )}
          </button>
        );
      })}
    </aside>
  );
}
