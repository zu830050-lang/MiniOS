import React, { useRef } from 'react';
import { Copy, Minus, Square, X } from 'lucide-react';
import { useOS } from '../../context/OSContext';
import type { ModuleId } from '../../types/minios';

interface DesktopWindowProps {
  id: ModuleId;
  icon: React.ReactNode;
  children: React.ReactNode;
}

const MIN_WIDTH = 540;
const MIN_HEIGHT = 380;
const TASKBAR_HEIGHT = 48;

export function DesktopWindow({ id, icon, children }: DesktopWindowProps) {
  const {
    windows,
    activeWindowId,
    closeModule,
    minimizeModule,
    toggleMaximizeModule,
    focusModule,
    updateWindowGeometry,
  } = useOS();

  const win = windows[id];
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const resizeRef = useRef<{
    dir: 'e' | 's' | 'se';
    startX: number;
    startY: number;
    origW: number;
    origH: number;
  } | null>(null);

  if (!win.isOpen || win.isMinimized) return null;

  const isActive = activeWindowId === id;

  const handleMouseDownHeader = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    focusModule(id);
    if (win.isMaximized) return;

    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
    };

    const handleMouseMove = (moveEv: MouseEvent) => {
      if (!dragRef.current) return;
      const dx = moveEv.clientX - dragRef.current.startX;
      const dy = moveEv.clientY - dragRef.current.startY;
      updateWindowGeometry(id, {
        x: Math.max(8, Math.min(window.innerWidth - 260, dragRef.current.origX + dx)),
        y: Math.max(8, Math.min(window.innerHeight - TASKBAR_HEIGHT - 44, dragRef.current.origY + dy)),
      });
    };

    const handleMouseUp = () => {
      dragRef.current = null;
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const handleMouseDownResize = (dir: 'e' | 's' | 'se') => (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    focusModule(id);
    if (win.isMaximized) return;

    resizeRef.current = {
      dir,
      startX: e.clientX,
      startY: e.clientY,
      origW: Math.min(win.width, window.innerWidth - win.x - 8),
      origH: Math.min(win.height, window.innerHeight - win.y - TASKBAR_HEIGHT - 8),
    };

    const handleMouseMove = (moveEv: MouseEvent) => {
      if (!resizeRef.current) return;
      const dx = moveEv.clientX - resizeRef.current.startX;
      const dy = moveEv.clientY - resizeRef.current.startY;
      const maxW = Math.max(MIN_WIDTH, window.innerWidth - win.x - 8);
      const maxH = Math.max(MIN_HEIGHT, window.innerHeight - win.y - TASKBAR_HEIGHT - 8);

      const patch: Partial<Pick<typeof win, 'width' | 'height'>> = {};
      if (resizeRef.current.dir === 'e' || resizeRef.current.dir === 'se') {
        patch.width = Math.max(MIN_WIDTH, Math.min(maxW, resizeRef.current.origW + dx));
      }
      if (resizeRef.current.dir === 's' || resizeRef.current.dir === 'se') {
        patch.height = Math.max(MIN_HEIGHT, Math.min(maxH, resizeRef.current.origH + dy));
      }
      updateWindowGeometry(id, patch);
    };

    const handleMouseUp = () => {
      resizeRef.current = null;
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const positionStyle: React.CSSProperties = win.isMaximized
    ? {
        left: '0px',
        top: '0px',
        right: '0px',
        bottom: `${TASKBAR_HEIGHT}px`,
        zIndex: win.zIndex,
      }
    : {
        left: `${Math.min(win.x, Math.max(8, window.innerWidth - 340))}px`,
        top: `${Math.min(win.y, Math.max(8, window.innerHeight - 240))}px`,
        width: `min(${win.width}px, calc(100vw - 24px))`,
        height: `min(${win.height}px, calc(100vh - ${TASKBAR_HEIGHT + 20}px))`,
        zIndex: win.zIndex,
      };

  return (
    <section
      aria-label={win.title}
      onMouseDown={() => focusModule(id)}
      style={positionStyle}
      className={`fixed flex flex-col overflow-hidden win-window animate-win-open transition-[box-shadow,border-color,opacity] duration-150 ${
        win.isMaximized ? 'rounded-none border-b' : 'rounded-xl border'
      } ${
        isActive
          ? 'border-[var(--win-border-strong)] opacity-100'
          : 'border-[var(--win-border)] opacity-95'
      }`}
    >
      {/* Fluent Window Title Bar */}
      <div
        onMouseDown={handleMouseDownHeader}
        onDoubleClick={() => toggleMaximizeModule(id)}
        style={{ backgroundColor: 'var(--win-titlebar-bg)' }}
        className="h-10 shrink-0 pl-3.5 pr-1.5 flex items-center justify-between border-b border-[var(--win-border)] select-none cursor-default"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-[var(--win-accent)] shrink-0">{icon}</span>
          <h2 className="text-xs font-semibold tracking-tight text-[var(--win-text-primary)] truncate">
            {win.title}
          </h2>
        </div>

        {/* Windows 11 Caption Controls */}
        <div className="flex items-center h-full shrink-0">
          <button
            type="button"
            onClick={() => minimizeModule(id)}
            title="Minimize"
            aria-label={`Minimize ${win.title}`}
            className="w-10 h-8 rounded-md flex items-center justify-center text-[var(--win-text-secondary)] hover:text-[var(--win-text-primary)] hover:bg-[var(--win-surface-hover)] transition-colors"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => toggleMaximizeModule(id)}
            title={win.isMaximized ? 'Restore Down' : 'Maximize'}
            aria-label={win.isMaximized ? `Restore ${win.title}` : `Maximize ${win.title}`}
            className="w-10 h-8 rounded-md flex items-center justify-center text-[var(--win-text-secondary)] hover:text-[var(--win-text-primary)] hover:bg-[var(--win-surface-hover)] transition-colors"
          >
            {win.isMaximized ? <Copy className="w-3 h-3" /> : <Square className="w-3 h-3" />}
          </button>
          <button
            type="button"
            onClick={() => closeModule(id)}
            title="Close"
            aria-label={`Close ${win.title}`}
            className="w-10 h-8 rounded-md flex items-center justify-center text-[var(--win-text-secondary)] hover:text-white hover:bg-[#c42b1c] transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Window Content Viewport */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden p-5 text-[var(--win-text-primary)] bg-[var(--win-surface)]/45">
        {children}
      </div>

      {/* Interactive Resize Handles (when not maximized) */}
      {!win.isMaximized && (
        <>
          <div
            onMouseDown={handleMouseDownResize('e')}
            aria-hidden="true"
            className="absolute top-10 right-0 bottom-3 w-1.5 cursor-ew-resize hover:bg-[var(--win-accent)]/25 transition-colors"
          />
          <div
            onMouseDown={handleMouseDownResize('s')}
            aria-hidden="true"
            className="absolute left-3 right-3 bottom-0 h-1.5 cursor-ns-resize hover:bg-[var(--win-accent)]/25 transition-colors"
          />
          <div
            onMouseDown={handleMouseDownResize('se')}
            aria-hidden="true"
            className="absolute right-0 bottom-0 w-3.5 h-3.5 cursor-nwse-resize"
          />
        </>
      )}
    </section>
  );
}
