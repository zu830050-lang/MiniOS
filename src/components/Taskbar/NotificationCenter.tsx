import React from 'react';
import { Activity, AlertTriangle, BellOff, CheckCircle2, Info, Trash2 } from 'lucide-react';
import { useOS } from '../../context/OSContext';

function renderSeverityIcon(severity: string) {
  const s = severity.toLowerCase();
  if (s === 'error' || s === 'critical') {
    return <AlertTriangle className="w-3.5 h-3.5 text-[var(--win-error)] shrink-0" />;
  }
  if (s === 'warning') {
    return <AlertTriangle className="w-3.5 h-3.5 text-[var(--win-warning)] shrink-0" />;
  }
  if (s === 'success') {
    return <CheckCircle2 className="w-3.5 h-3.5 text-[var(--win-success)] shrink-0" />;
  }
  return <Info className="w-3.5 h-3.5 text-[var(--win-accent)] shrink-0" />;
}

export function NotificationCenter() {
  const { recentLogs, notificationsEnabled, clearNotifications, openModule } = useOS();

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      role="dialog"
      aria-label="Notification Center"
      className="fixed right-3 bottom-14 w-[370px] max-w-[calc(100vw-24px)] z-50 rounded-2xl border border-[var(--win-border)] win-flyout overflow-hidden animate-win-flyout"
    >
      <div className="px-4 py-3 border-b border-[var(--win-border)] bg-[var(--win-surface-secondary)] flex items-center justify-between">
        <div>
          <h3 className="text-xs font-semibold text-[var(--win-text-primary)]">Notifications</h3>
          <p className="text-[11px] text-[var(--win-text-secondary)]">
            {recentLogs.length} system {recentLogs.length === 1 ? 'event' : 'events'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {recentLogs.length > 0 && (
            <button
              type="button"
              onClick={() => void clearNotifications()}
              className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-[var(--win-border)] bg-[var(--win-surface)] hover:bg-[var(--win-surface-hover)] text-[var(--win-text-primary)] flex items-center gap-1 transition-colors"
            >
              <Trash2 className="w-3 h-3" /> Clear all
            </button>
          )}
        </div>
      </div>

      <div className="p-3 space-y-2 max-h-80 overflow-y-auto">
        {!notificationsEnabled ? (
          <div className="py-10 text-center space-y-2">
            <BellOff className="w-6 h-6 mx-auto text-[var(--win-text-secondary)]" />
            <p className="text-xs font-medium text-[var(--win-text-primary)]">Notifications are muted</p>
            <p className="text-[11px] text-[var(--win-text-secondary)]">Re-enable them in Quick Settings or Settings.</p>
          </div>
        ) : recentLogs.length === 0 ? (
          <div className="py-10 text-center space-y-1.5">
            <p className="text-xs font-medium text-[var(--win-text-primary)]">No new notifications</p>
            <p className="text-[11px] text-[var(--win-text-secondary)]">Simulation events and alerts appear here.</p>
          </div>
        ) : (
          recentLogs.slice(0, 15).map((log) => (
            <div
              key={log.id}
              className="p-3 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-1"
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="flex items-center gap-1.5 font-semibold text-[var(--win-text-primary)]">
                  {renderSeverityIcon(log.severity)}
                  {log.module}
                </span>
                <span className="tabular-nums text-[var(--win-text-secondary)]">{log.created_at}</span>
              </div>
              <p className="text-xs text-[var(--win-text-secondary)] leading-relaxed">{log.message}</p>
            </div>
          ))
        )}
      </div>

      <div className="px-4 py-2.5 border-t border-[var(--win-border)] bg-[var(--win-surface-secondary)] flex items-center justify-between">
        <button
          type="button"
          onClick={() => openModule('dashboard')}
          className="text-xs font-medium text-[var(--win-accent)] hover:underline flex items-center gap-1.5"
        >
          <Activity className="w-3.5 h-3.5" /> Open System Monitor
        </button>
        <button
          type="button"
          onClick={() => openModule('settings')}
          className="text-[11px] text-[var(--win-text-secondary)] hover:text-[var(--win-text-primary)]"
        >
          Notification settings
        </button>
      </div>
    </div>
  );
}
