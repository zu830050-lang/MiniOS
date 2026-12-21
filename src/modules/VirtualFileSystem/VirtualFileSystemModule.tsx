import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronRight,
  Edit3,
  FileText,
  Folder,
  FolderPlus,
  HardDrive,
  Plus,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { api } from '../../services/api';
import type { FileAllocationMap, VirtualDirectory, VirtualFile } from '../../types/minios';

const BLOCK_COLORS = [
  'bg-[#0078D4] text-white',
  'bg-[#168B55] text-white',
  'bg-[#C27803] text-white',
  'bg-[#4F46E5] text-white',
  'bg-teal-600 text-white',
  'bg-[#D83B3B] text-white',
];

export function VirtualFileSystemModule() {
  const { refreshSystemPulse } = useOS();
  const [strategy, setStrategy] = useState<'CONTIGUOUS' | 'LINKED' | 'INDEXED'>('CONTIGUOUS');
  const [directories, setDirectories] = useState<VirtualDirectory[]>([]);
  const [files, setFiles] = useState<VirtualFile[]>([]);
  const [allocation, setAllocation] = useState<FileAllocationMap | null>(null);
  const [currentDirId, setCurrentDirId] = useState<number>(1);
  const [selectedFile, setSelectedFile] = useState<VirtualFile | null>(null);
  const [editorContent, setEditorContent] = useState('');
  const [simulatedSizeKB, setSimulatedSizeKB] = useState<number>(4);
  const [renameTargetId, setRenameTargetId] = useState<number | null>(null);
  const [renameText, setRenameText] = useState('');
  const [searchFilter, setSearchFilter] = useState('');

  const [newDirName, setNewDirName] = useState('');
  const [newFileName, setNewFileName] = useState('');
  const [newFileKB, setNewFileKB] = useState(8);
  const [error, setError] = useState<string | null>(null);

  const loadTree = useCallback(
    async (strat = strategy) => {
      try {
        setError(null);
        const res = await api.getFileTree(strat);
        setDirectories(res.directories);
        setFiles(res.files);
        setAllocation(res.allocation);
        if (res.directories.length > 0 && !res.directories.some((d) => d.id === currentDirId)) {
          setCurrentDirId(res.directories[0].id);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load virtual file system');
      }
    },
    [strategy, currentDirId]
  );

  useEffect(() => {
    loadTree(strategy);
  }, [strategy, loadTree]);

  const currentDir = directories.find((d) => d.id === currentDirId) ?? directories[0];
  const filterLower = searchFilter.trim().toLowerCase();
  const childDirs = directories
    .filter((d) => d.parent_id === currentDir?.id)
    .filter((d) => !filterLower || d.name.toLowerCase().includes(filterLower));
  const dirFiles = files
    .filter((f) => f.directory_id === currentDir?.id)
    .filter((f) => !filterLower || f.name.toLowerCase().includes(filterLower));

  const breadcrumbs: VirtualDirectory[] = [];
  let cursor: VirtualDirectory | undefined = currentDir;
  while (cursor) {
    breadcrumbs.unshift(cursor);
    cursor = directories.find((d) => d.id === cursor?.parent_id);
  }

  const handleCreateDir = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDirName.trim() || !currentDir) return;
    try {
      setError(null);
      await api.createDirectory(currentDir.id, newDirName.trim());
      setNewDirName('');
      await loadTree();
      await refreshSystemPulse();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create folder');
    }
  };

  const handleCreateFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFileName.trim() || !currentDir) return;
    try {
      setError(null);
      await api.createFile({
        directoryId: currentDir.id,
        name: newFileName.trim(),
        fileType: newFileName.endsWith('.md') ? 'markdown' : 'text',
        content: `// Created in MiniOS VFS\nFile: ${newFileName.trim()}\n`,
        simulatedBytes: Math.max(1, newFileKB) * 1024,
      });
      setNewFileName('');
      await loadTree();
      await refreshSystemPulse();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create file');
    }
  };

  const handleOpenFile = (file: VirtualFile) => {
    setSelectedFile(file);
    setEditorContent(file.content);
    setSimulatedSizeKB(Math.max(1, Math.ceil(file.size_bytes / 1024)));
  };

  const handleSaveFile = async () => {
    if (!selectedFile) return;
    try {
      setError(null);
      await api.updateFile(selectedFile.id, editorContent, Math.max(1, simulatedSizeKB) * 1024);
      await loadTree();
      await refreshSystemPulse();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save file');
    }
  };

  const handleRenameSubmit = async (fileId: number) => {
    if (!renameText.trim()) return;
    try {
      setError(null);
      await api.renameFile(fileId, renameText.trim());
      setRenameTargetId(null);
      await loadTree();
      await refreshSystemPulse();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rename failed');
    }
  };

  const handleDeleteFile = async (fileId: number) => {
    try {
      setError(null);
      await api.deleteFile(fileId);
      if (selectedFile?.id === fileId) setSelectedFile(null);
      await loadTree();
      await refreshSystemPulse();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete file failed');
    }
  };

  const handleDeleteDir = async (dirId: number) => {
    try {
      setError(null);
      await api.deleteDirectory(dirId);
      await loadTree();
      await refreshSystemPulse();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete folder failed');
    }
  };

  const selectedAlloc = allocation?.fileAllocations.find((a) => a.id === selectedFile?.id);

  return (
    <div className="space-y-5">
      {/* File Explorer Header & Allocation Technique Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--win-border)]">
        <div>
          <h3 className="text-base font-semibold text-[var(--win-text-primary)]">
            File Explorer &amp; Disk Allocation (SQLite + C++)
          </h3>
          <p className="text-xs text-[var(--win-text-secondary)]">
            Isolated sandbox directory tree, file editor, and C++ disk block allocation map (64 × 4 KB blocks)
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)]">
          {(['CONTIGUOUS', 'LINKED', 'INDEXED'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStrategy(st)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                strategy === st
                  ? 'bg-[var(--win-surface)] text-[var(--win-text-primary)] shadow-xs'
                  : 'text-[var(--win-text-secondary)] hover:text-[var(--win-text-primary)]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="px-3.5 py-2.5 rounded-lg border border-[var(--win-error)]/40 bg-[var(--win-error)]/10 text-xs text-[var(--win-error)]">
          {error}
        </div>
      )}

      {/* Storage Utilization Bar */}
      {allocation && (
        <div className="p-3.5 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-[var(--win-accent)]" /> Virtual Disk Utilization ({allocation.strategy})
            </span>
            <span className="font-mono tabular-nums text-[var(--win-text-secondary)]">
              {allocation.usedBlocks}/{allocation.totalBlocks} blocks used ({allocation.utilizationPercent.toFixed(1)}%) ·{' '}
              {allocation.freeBlocks * allocation.blockSizeKB} KB free
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-[var(--win-surface-secondary)] overflow-hidden border border-[var(--win-border)]">
            <div
              style={{ width: `${Math.min(100, allocation.utilizationPercent)}%`, backgroundColor: 'var(--win-accent)' }}
              className="h-full transition-all"
            />
          </div>
          {allocation.errors.length > 0 && (
            <div className="text-xs text-[var(--win-error)]">{allocation.errors.join(' · ')}</div>
          )}
        </div>
      )}

      {/* File Explorer Window Panes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Navigation Pane */}
        <div className="lg:col-span-3 p-3 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-2">
          <h4 className="text-xs font-semibold text-[var(--win-text-secondary)] px-1">Quick Access &amp; Tree</h4>
          <div className="space-y-1 max-h-72 overflow-y-auto">
            {directories.map((dir) => (
              <button
                key={dir.id}
                type="button"
                onClick={() => setCurrentDirId(dir.id)}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-2 transition-colors ${
                  dir.id === currentDir?.id
                    ? 'win-accent-bg'
                    : 'hover:bg-[var(--win-surface-hover)] text-[var(--win-text-primary)]'
                }`}
              >
                <Folder className="w-3.5 h-3.5 shrink-0" />
                <span className="font-mono truncate">{dir.path}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Center Explorer Viewport */}
        <div className="lg:col-span-5 p-3.5 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-3">
          {/* Windows 11 Address Bar + Live Filter */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--win-border)]">
            <div className="flex flex-wrap items-center gap-1 text-xs min-w-0">
              {breadcrumbs.map((b, idx) => (
                <React.Fragment key={b.id}>
                  {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-[var(--win-text-secondary)]" />}
                  <button
                    type="button"
                    onClick={() => setCurrentDirId(b.id)}
                    className="px-1.5 py-0.5 rounded hover:bg-[var(--win-surface-hover)] font-mono font-medium"
                  >
                    {b.name}
                  </button>
                </React.Fragment>
              ))}
            </div>

            <div className="relative w-36">
              <Search className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--win-text-secondary)]" />
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder="Filter folder..."
                className="w-full pl-7 pr-2 py-1 text-[11px] rounded-md border border-[var(--win-border)] bg-[var(--win-surface-secondary)]"
              />
            </div>
          </div>

          {/* Create Folder & File Command Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <form onSubmit={handleCreateDir} className="flex gap-1.5">
              <input
                type="text"
                value={newDirName}
                onChange={(e) => setNewDirName(e.target.value)}
                placeholder="New folder..."
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)]"
              />
              <button
                type="submit"
                title="Create Directory"
                className="px-2.5 py-1.5 rounded-lg border border-[var(--win-border)] bg-[var(--win-surface)] hover:bg-[var(--win-surface-hover)] text-xs"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            </form>

            <form onSubmit={handleCreateFile} className="flex gap-1.5">
              <input
                type="text"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                placeholder="New file.txt"
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)]"
              />
              <input
                type="number"
                min={1}
                max={64}
                value={newFileKB}
                onChange={(e) => setNewFileKB(Math.max(1, Number(e.target.value)))}
                title="Simulated Size (KB)"
                className="w-14 px-2 py-1.5 text-xs rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono tabular-nums"
              />
              <button
                type="submit"
                title="Create File"
                className="px-2.5 py-1.5 rounded-lg win-accent-bg text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>

          {/* Items List */}
          <div className="space-y-1.5 max-h-60 overflow-y-auto">
            {childDirs.length === 0 && dirFiles.length === 0 ? (
              <p className="text-xs text-[var(--win-text-secondary)] py-8 text-center">
                {filterLower ? 'No items match the current filter.' : 'This directory is empty.'}
              </p>
            ) : (
              <>
                {childDirs.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between px-2.5 py-2 rounded-lg border border-[var(--win-border)] hover:bg-[var(--win-surface-hover)] text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => setCurrentDirId(d.id)}
                      className="flex items-center gap-2 font-medium text-left flex-1"
                    >
                      <Folder className="w-4 h-4 text-amber-500" />
                      <span>{d.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDir(d.id)}
                      title="Delete Folder"
                      className="p-1 text-[var(--win-error)] hover:bg-[var(--win-error)]/15 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                {dirFiles.map((f) => (
                  <div
                    key={f.id}
                    className={`flex items-center justify-between px-2.5 py-2 rounded-lg border text-xs ${
                      selectedFile?.id === f.id
                        ? 'border-[var(--win-accent)] bg-[var(--win-accent-soft)]'
                        : 'border-[var(--win-border)] hover:bg-[var(--win-surface-hover)]'
                    }`}
                  >
                    {renameTargetId === f.id ? (
                      <div className="flex items-center gap-1.5 flex-1 mr-2">
                        <input
                          type="text"
                          value={renameText}
                          onChange={(e) => setRenameText(e.target.value)}
                          className="flex-1 px-2 py-0.5 text-xs rounded border border-[var(--win-accent)] bg-[var(--win-surface)]"
                        />
                        <button
                          type="button"
                          onClick={() => handleRenameSubmit(f.id)}
                          className="px-2 py-0.5 rounded win-accent-bg text-[11px]"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleOpenFile(f)}
                        className="flex items-center gap-2 text-left flex-1 min-w-0"
                      >
                        <FileText className="w-4 h-4 text-[var(--win-accent)] shrink-0" />
                        <span className="truncate font-medium">{f.name}</span>
                        <span className="text-[11px] font-mono tabular-nums text-[var(--win-text-secondary)] ml-auto pr-2">
                          {(f.size_bytes / 1024).toFixed(1)} KB
                        </span>
                      </button>
                    )}

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setRenameTargetId(f.id);
                          setRenameText(f.name);
                        }}
                        title="Rename File"
                        className="p-1 text-[var(--win-text-secondary)] hover:text-[var(--win-text-primary)] rounded"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteFile(f.id)}
                        title="Delete File"
                        className="p-1 text-[var(--win-error)] hover:bg-[var(--win-error)]/15 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>

        {/* Right File Editor & Properties Pane */}
        <div className="lg:col-span-4 p-3.5 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-3">
          {selectedFile ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold truncate">{selectedFile.name}</h4>
                <button
                  type="button"
                  onClick={handleSaveFile}
                  className="px-2.5 py-1 rounded-md win-accent-bg text-xs font-medium flex items-center gap-1"
                >
                  <Save className="w-3 h-3" /> Save
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[11px] text-[var(--win-text-secondary)] border-y border-[var(--win-border)] py-2">
                <div>Type: {selectedFile.file_type}</div>
                <div className="font-mono tabular-nums">Size: {(selectedFile.size_bytes / 1024).toFixed(1)} KB</div>
                <div className="col-span-2 font-mono truncate">Location: {selectedFile.directory_path}</div>
                <div className="col-span-2">Modified: {selectedFile.updated_at}</div>
                {selectedAlloc && (
                  <div className="col-span-2 font-mono text-[var(--win-accent)]">
                    Blocks: {selectedAlloc.indexBlock !== -1 ? `Idx[${selectedAlloc.indexBlock}] -> ` : ''}
                    [{selectedAlloc.dataBlocks.join(', ')}]
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 text-xs">
                <label className="text-[var(--win-text-secondary)]">Disk Size (KB):</label>
                <input
                  type="number"
                  min={1}
                  max={64}
                  value={simulatedSizeKB}
                  onChange={(e) => setSimulatedSizeKB(Math.max(1, Number(e.target.value)))}
                  className="w-16 px-2 py-1 rounded border border-[var(--win-border)] bg-[var(--win-surface-secondary)] font-mono tabular-nums"
                />
              </div>

              <textarea
                value={editorContent}
                onChange={(e) => setEditorContent(e.target.value)}
                rows={6}
                className="w-full p-2.5 text-xs font-mono rounded-lg border border-[var(--win-border)] bg-[var(--win-surface-secondary)]"
              />
            </>
          ) : (
            <p className="text-xs text-[var(--win-text-secondary)] py-16 text-center">
              Select a file to inspect properties, edit contents, and highlight its disk blocks.
            </p>
          )}
        </div>
      </div>

      {/* 64-Block Disk Allocation Map */}
      {allocation && (
        <div className="p-4 rounded-xl border border-[var(--win-border)] bg-[var(--win-surface)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-semibold">
              Disk Block Allocation Map ({allocation.strategy} · 64 Blocks × {allocation.blockSizeKB} KB)
            </h4>
            <div className="flex items-center gap-3 text-[11px] text-[var(--win-text-secondary)]">
              <span>INDEX = File Pointer Block</span>
              <span>·</span>
              <span>DATA = File Content Block</span>
              <span>·</span>
              <span>FREE = Unallocated</span>
            </div>
          </div>

          <div className="grid grid-cols-8 sm:grid-cols-16 gap-1.5">
            {allocation.diskMap.map((blk) => {
              const colorClass = !blk.used
                ? 'bg-[var(--win-surface-secondary)] text-[var(--win-text-secondary)] border border-[var(--win-border)]'
                : blk.role === 'INDEX'
                ? 'bg-purple-600 text-white'
                : BLOCK_COLORS[blk.fileId % BLOCK_COLORS.length];

              return (
                <div
                  key={blk.blockId}
                  title={
                    blk.used
                      ? `Block ${blk.blockId}: ${blk.fileName} (${blk.role})${
                          blk.nextBlock !== -1 ? ` -> next: ${blk.nextBlock}` : ''
                        }`
                      : `Block ${blk.blockId}: FREE`
                  }
                  className={`p-1.5 rounded-md text-center font-mono text-[10px] leading-tight transition-transform ${colorClass} ${
                    selectedFile?.id === blk.fileId ? 'ring-2 ring-[var(--win-text-primary)] scale-105' : ''
                  }`}
                >
                  <div className="font-semibold tabular-nums">{blk.blockId}</div>
                  <div className="truncate text-[9px] opacity-90">
                    {!blk.used ? 'free' : blk.role === 'INDEX' ? 'IDX' : blk.nextBlock !== -1 ? `->${blk.nextBlock}` : blk.fileName}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
