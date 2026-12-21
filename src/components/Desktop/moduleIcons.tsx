import React from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Cpu,
  FolderTree,
  GitBranch,
  HardDrive,
  History,
  Layers,
  Lock,
  Settings,
} from 'lucide-react';
import type { ModuleId } from '../../types/minios';

export function renderModuleIcon(id: ModuleId, className = 'w-4 h-4'): React.ReactNode {
  switch (id) {
    case 'dashboard':
      return <Activity className={className} />;
    case 'process':
      return <Layers className={className} />;
    case 'scheduling':
      return <Cpu className={className} />;
    case 'memory':
      return <HardDrive className={className} />;
    case 'deadlock':
      return <GitBranch className={className} />;
    case 'filesystem':
      return <FolderTree className={className} />;
    case 'multithreading':
      return <Lock className={className} />;
    case 'comparison':
      return <BarChart3 className={className} />;
    case 'learning':
      return <BookOpen className={className} />;
    case 'history':
      return <History className={className} />;
    case 'settings':
      return <Settings className={className} />;
  }
}

export function getModuleIconAccent(id: ModuleId): string {
  switch (id) {
    case 'dashboard':
      return 'bg-sky-500/12 text-sky-600 dark:text-sky-400';
    case 'process':
      return 'bg-blue-500/12 text-blue-600 dark:text-blue-400';
    case 'scheduling':
      return 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400';
    case 'memory':
      return 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400';
    case 'deadlock':
      return 'bg-amber-500/12 text-amber-600 dark:text-amber-400';
    case 'filesystem':
      return 'bg-yellow-500/14 text-yellow-700 dark:text-yellow-400';
    case 'multithreading':
      return 'bg-violet-500/12 text-violet-600 dark:text-violet-400';
    case 'comparison':
      return 'bg-cyan-500/12 text-cyan-600 dark:text-cyan-400';
    case 'learning':
      return 'bg-teal-500/12 text-teal-600 dark:text-teal-400';
    case 'history':
      return 'bg-slate-500/12 text-slate-600 dark:text-slate-300';
    case 'settings':
      return 'bg-zinc-500/12 text-zinc-700 dark:text-zinc-300';
  }
}
