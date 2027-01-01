import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Upload, 
  Archive, 
  Download, 
  Trash2, 
  RotateCcw, 
  Star, 
  CheckSquare, 
  Square, 
  AlertCircle,
  FilePlus,
  FolderPlus,
  Files,
  ChevronLeft,
  ChevronRight,
  Folder,
  Search,
  Clock,
  ArrowUp,
  ArrowDown,
  X
} from 'lucide-react';
import { VFile, ViewMode, SortOption, SortField, FileCategory } from '../types';
import { isFolder } from '../utils/fileUtils';
import { FileItemCard } from './FileItemCard';
import { InlineNewItemCard } from './InlineNewItemCard';

interface FileListProps {
  files: VFile[];
  allFiles: VFile[];
  viewMode: ViewMode;
  sortOption: SortOption;
  onSortChange?: (sort: SortOption) => void;
  selectedIds: Set<string>;
  isSelectMode: boolean;
  onToggleSelectMode: () => void;
  renamingItemId: string | null;
  inlineCreatingType?: 'file' | 'folder' | null;
  onInlineCreateCommit?: (name: string, type: 'file' | 'folder') => void;
  onInlineCreateCancel?: () => void;
  isTrashView: boolean;
  isStarredView?: boolean;
  isRecentView?: boolean;
  selectedCategory?: FileCategory;
  searchQuery?: string;
  onClearSearch?: () => void;
  onClearSelection?: () => void;
  currentFolderId?: string | null;
  folderBreadcrumbs?: VFile[];
  onNavigateFolder?: (folderId: string | null) => void;
  onNavigateBack?: () => void;
  onSelect: (item: VFile, e: React.MouseEvent | React.TouchEvent) => void;
  onToggleSelect: (item: VFile, e: React.MouseEvent | React.TouchEvent) => void;
  onSelectAll: (select: boolean) => void;
  onDoubleClick: (item: VFile) => void;
  onOpenInTab: (item: VFile) => void;
  onContextMenu: (item: VFile, e: React.MouseEvent) => void;
  onBlankContextMenu: (e: React.MouseEvent) => void;
  onToggleFavorite: (items: VFile[]) => void;
  onRenameSubmit: (item: VFile, newName: string) => void;
  onRenameCancel: () => void;
  onBatchDownload: (items: VFile[]) => void;
  onBatchZip: (items: VFile[]) => void;
  onBatchDelete: (items: VFile[], permanent?: boolean) => void;
  onBatchRestore: (items: VFile[]) => void;
  onNewFile: () => void;
  onNewFolder?: () => void;
  onTriggerUpload: () => void;
  onUploadFilesWithPaths?: (items: { file: File; path: string }[]) => void;
  onUploadFiles?: (files: FileList | File[]) => void;
  onEmptyTrash: () => void;
  onMoveItemToFolder?: (draggedItemId: string, targetFolderId: string) => void;
}

const CATEGORY_LABELS: Record<FileCategory, string> = {
  all: 'Drive',
  documents: 'Documents',
  images: 'Images',
  audio: 'Audio',
  video: 'Video',
  code: 'Code & HTML',
  archives: 'ZIP Archives',
  other: 'Other',
};

export const FileList: React.FC<FileListProps> = ({
  files,
  allFiles,
  viewMode,
  sortOption,
  onSortChange,
  selectedIds,
  isSelectMode,
  onToggleSelectMode,
  renamingItemId,
  inlineCreatingType = null,
  onInlineCreateCommit,
  onInlineCreateCancel,
  isTrashView,
  isStarredView = false,
  isRecentView = false,
  selectedCategory = 'all',
  searchQuery = '',
  onClearSearch,
  onClearSelection,
  currentFolderId = null,
  folderBreadcrumbs = [],
  onNavigateFolder,
  onNavigateBack,
  onSelect,
  onToggleSelect,
  onSelectAll,
  onDoubleClick,
  onOpenInTab,
  onContextMenu,
  onBlankContextMenu,
  onToggleFavorite,
  onRenameSubmit,
  onRenameCancel,
  onBatchDownload,
  onBatchZip,
  onBatchDelete,
  onBatchRestore,
  onNewFile,
  onNewFolder,
  onTriggerUpload,
  onUploadFilesWithPaths,
  onUploadFiles,
  onEmptyTrash,
  onMoveItemToFolder,
}) => {
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const selectedItems = files.filter(f => selectedIds.has(f.id));
  const isAllSelected = files.length > 0 && selectedIds.size === files.length;
  const fileCount = files.filter(f => !isFolder(f)).length;
  const folderCount = files.filter(f => isFolder(f)).length;
  const hasSearch = searchQuery.trim().length > 0;

  const handleHeaderSort = (field: SortField) => {
    if (!onSortChange) return;
    if (sortOption.field === field) {
      onSortChange({
        field,
        order: sortOption.order === 'asc' ? 'desc' : 'asc',
      });
    } else {
      onSortChange({
        field,
        order: field === 'updatedAt' ? 'desc' : 'asc',
      });
    }
  };

  const renderSortIndicator = (field: SortField) => {
    if (sortOption.field !== field) return null;
    return sortOption.order === 'asc'
      ? <ArrowUp className="w-3 h-3 text-sky-400 shrink-0" />
      : <ArrowDown className="w-3 h-3 text-sky-400 shrink-0" />;
  };

  const scanFilesAndFolders = async (dataTransfer: DataTransfer): Promise<{ file: File; path: string }[]> => {
    const results: { file: File; path: string }[] = [];
    const items = dataTransfer.items;
    if (!items || items.length === 0) return results;

    const readEntry = async (entry: any, path: string): Promise<void> => {
      if (entry.isFile) {
        const file: File = await new Promise((resolve, reject) => {
          entry.file(resolve, reject);
        });
        results.push({ file, path: path ? `${path}/${file.name}` : file.name });
      } else if (entry.isDirectory) {
        const dirReader = entry.createReader();
        const entries: any[] = await new Promise((resolve, reject) => {
          dirReader.readEntries(resolve, reject);
        });
        const newPath = path ? `${path}/${entry.name}` : entry.name;
        for (const subEntry of entries) {
          await readEntry(subEntry, newPath);
        }
      }
    };

    const promises: Promise<void>[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.webkitGetAsEntry) {
        const entry = item.webkitGetAsEntry();
        if (entry) {
          promises.push(readEntry(entry, ''));
        }
      } else {
        const file = item.getAsFile();
        if (file) {
          results.push({ file, path: file.name });
        }
      }
    }

    await Promise.all(promises);
    return results;
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isTrashView) {
      setIsDragOver(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    if (isTrashView) return;
    if (e.dataTransfer.types.includes('application/x-localcloud-item')) return;

    try {
      const scanned = await scanFilesAndFolders(e.dataTransfer);
      if (scanned.length > 0 && onUploadFilesWithPaths) {
        onUploadFilesWithPaths(scanned);
      } else if (e.dataTransfer.files && e.dataTransfer.files.length > 0 && onUploadFiles) {
        onUploadFiles(e.dataTransfer.files);
      }
    } catch (err) {
      console.error('Failed to parse drag and drop entries:', err);
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0 && onUploadFiles) {
        onUploadFiles(e.dataTransfer.files);
      }
    }
  };

  // Context-aware empty state copy
  const getEmptyState = () => {
    if (hasSearch) {
      return {
        icon: <Search className="w-7 h-7 text-zinc-400" />,
        title: `No matches for "${searchQuery.trim()}"`,
        description: 'Try a different file name, extension, tag, or clear your search filter.',
        showActions: false,
        showClearSearch: true,
      };
    }
    if (isTrashView) {
      return {
        icon: <Trash2 className="w-7 h-7 text-zinc-400" />,
        title: 'Trash is empty',
        description: 'Deleted files and folders appear here and can be restored anytime.',
        showActions: false,
        showClearSearch: false,
      };
    }
    if (isStarredView) {
      return {
        icon: <Star className="w-7 h-7 text-amber-400" />,
        title: 'No starred items yet',
        description: 'Star important files or folders for quick access here.',
        showActions: false,
        showClearSearch: false,
      };
    }
    if (isRecentView) {
      return {
        icon: <Clock className="w-7 h-7 text-zinc-400" />,
        title: 'No recent files',
        description: 'Files you upload or create will show up here sorted by modification time.',
        showActions: true,
        showClearSearch: false,
      };
    }
    if (selectedCategory !== 'all') {
      return {
        icon: <Files className="w-7 h-7 text-zinc-400" />,
        title: `No ${CATEGORY_LABELS[selectedCategory].toLowerCase()} yet`,
        description: `Upload ${CATEGORY_LABELS[selectedCategory].toLowerCase()} files or drop them anywhere to store them offline.`,
        showActions: true,
        showClearSearch: false,
      };
    }
    if (currentFolderId) {
      return {
        icon: <Folder className="w-7 h-7 text-amber-400" />,
        title: 'This folder is empty',
        description: 'Drop files here, upload from your device, or create a new file or subfolder.',
        showActions: true,
        showClearSearch: false,
      };
    }
    return {
      icon: <Files className="w-7 h-7 text-zinc-300" />,
      title: 'Your drive is empty',
      description: 'Upload files from your device, drop them anywhere, or create a new file.',
      showActions: true,
      showClearSearch: false,
    };
  };

  const emptyState = getEmptyState();

  const renderHeaderTitle = () => {
    if (hasSearch) {
      return (
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm font-semibold text-zinc-100 truncate">
            Results for &ldquo;{searchQuery.trim()}&rdquo;
          </span>
          {onClearSearch && (
            <button
              onClick={onClearSearch}
              className="text-xs text-sky-400 hover:text-sky-300 whitespace-nowrap shrink-0"
            >
              Clear
            </button>
          )}
        </div>
      );
    }

    if (isTrashView) {
      return <span className="text-sm font-semibold text-zinc-100">Trash</span>;
    }
    if (isStarredView) {
      return <span className="text-sm font-semibold text-zinc-100">Starred</span>;
    }
    if (isRecentView) {
      return <span className="text-sm font-semibold text-zinc-100">Recent</span>;
    }
    if (selectedCategory !== 'all' && folderBreadcrumbs.length === 0) {
      return (
        <span className="text-sm font-semibold text-zinc-100">
          {CATEGORY_LABELS[selectedCategory]}
        </span>
      );
    }

    return (
      <div className="flex items-center gap-1 min-w-0 overflow-x-auto no-scrollbar">
        {folderBreadcrumbs.length > 0 && onNavigateBack && (
          <button
            onClick={onNavigateBack}
            className="p-1 rounded-md hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors mr-0.5 shrink-0"
            title="Go back"
            aria-label="Go back"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}

        <button
          onClick={() => onNavigateFolder && onNavigateFolder(null)}
          className={`px-1.5 py-0.5 rounded-md hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 ${
            folderBreadcrumbs.length === 0
              ? 'text-sm font-semibold text-zinc-100'
              : 'text-xs font-medium text-zinc-400 hover:text-zinc-100'
          }`}
        >
          Drive
        </button>

        {folderBreadcrumbs.map((folder, index) => {
          const isLast = index === folderBreadcrumbs.length - 1;
          return (
            <React.Fragment key={folder.id}>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
              <button
                onClick={() => onNavigateFolder && onNavigateFolder(folder.id)}
                className={`px-1.5 py-0.5 rounded-md hover:bg-zinc-800 transition-colors truncate max-w-[160px] sm:max-w-[220px] flex items-center gap-1.5 ${
                  isLast
                    ? 'text-sm font-semibold text-zinc-100'
                    : 'text-xs font-medium text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <span className="truncate">{folder.name}</span>
              </button>
            </React.Fragment>
          );
        })}
      </div>
    );
  };

  return (
    <div
      id="file-list-container"
      className={`flex-1 flex flex-col min-w-0 bg-zinc-950 overflow-hidden relative select-none ${
        isDragOver ? 'ring-2 ring-sky-500/80' : ''
      }`}
      onContextMenu={onBlankContextMenu}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Drag & Drop Overlay */}
      <AnimatePresence>
        {isDragOver && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="absolute inset-0 z-30 bg-zinc-950/90 backdrop-blur-sm border-2 border-dashed border-sky-500/70 flex flex-col items-center justify-center pointer-events-none"
          >
            <motion.div
              initial={{ scale: 0.94, y: 6 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              className="flex flex-col items-center"
            >
              <Upload className="w-10 h-10 text-sky-400 mb-3" />
              <h3 className="text-base font-semibold text-white mb-1">Drop files or folders here</h3>
              <p className="text-xs text-zinc-400">Saved locally into the current directory</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Contextual View Header / Breadcrumb + Single Selection Toolbar */}
      <div className="px-3 sm:px-5 py-2.5 border-b border-zinc-800/80 bg-zinc-950 flex items-center justify-between gap-3 shrink-0 min-h-[50px] overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
        {selectedIds.size > 0 ? (
          <motion.div
            key="selection-bar"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
            className="flex-1 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar"
          >
            <div className="flex items-center gap-2.5 shrink-0">
              <span className="text-xs font-semibold text-sky-400 tabular-nums whitespace-nowrap">
                {selectedIds.size} selected
              </span>
              <span className="text-zinc-700" aria-hidden="true">·</span>
              <button
                id="btn-select-all"
                onClick={() => onSelectAll(!isAllSelected)}
                className="text-xs text-zinc-300 hover:text-white flex items-center gap-1.5 whitespace-nowrap"
              >
                {isAllSelected ? <CheckSquare className="w-3.5 h-3.5 text-sky-400" /> : <Square className="w-3.5 h-3.5 text-zinc-500" />}
                <span>{isAllSelected ? 'Deselect all' : 'Select all'}</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {isTrashView ? (
                <>
                  <button
                    onClick={() => onBatchRestore(selectedItems)}
                    className="px-3 py-2 min-h-[40px] rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 hover:text-white text-xs flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    title="Restore selected"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span className="hidden sm:inline">Restore</span>
                  </button>
                  <button
                    onClick={() => onBatchDelete(selectedItems, true)}
                    className="px-3 py-2 min-h-[40px] rounded-lg bg-rose-950/70 hover:bg-rose-900/80 border border-rose-800/80 text-rose-200 text-xs flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    title="Delete permanently"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span className="hidden sm:inline">Delete permanently</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => onToggleFavorite(selectedItems)}
                    className="px-3 py-2 min-h-[40px] rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 hover:text-white text-xs flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    title="Toggle star"
                  >
                    <Star className="w-4 h-4 text-amber-400" />
                    <span className="hidden sm:inline">Star</span>
                  </button>
                  <button
                    onClick={() => onBatchDownload(selectedItems)}
                    className="px-3 py-2 min-h-[40px] rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 hover:text-white text-xs flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    title="Download selected"
                  >
                    <Download className="w-4 h-4 text-sky-400" />
                    <span className="hidden sm:inline">Download</span>
                  </button>
                  <button
                    onClick={() => onBatchZip(selectedItems)}
                    className="px-3 py-2 min-h-[40px] rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 hover:text-white text-xs flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    title="Compress to ZIP"
                  >
                    <Archive className="w-4 h-4 text-amber-400" />
                    <span className="hidden sm:inline">Zip</span>
                  </button>
                  <button
                    onClick={() => onBatchDelete(selectedItems, false)}
                    className="px-3 py-2 min-h-[40px] rounded-lg bg-rose-950/60 hover:bg-rose-900/70 border border-rose-800/70 text-rose-200 text-xs flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    title="Move to Trash"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span className="hidden sm:inline">Trash</span>
                  </button>
                </>
              )}

              {(onClearSelection || isSelectMode) && (
                <button
                  onClick={() => {
                    onClearSelection?.();
                    if (isSelectMode) onToggleSelectMode();
                  }}
                  className="p-2 min-w-[40px] min-h-[40px] rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 flex items-center justify-center transition-colors"
                  title="Clear selection (Esc)"
                  aria-label="Clear selection"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="header-bar"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
            className="flex-1 flex items-center justify-between gap-3 min-w-0"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {renderHeaderTitle()}
              {files.length > 0 && (
                <span className="hidden sm:inline text-xs text-zinc-500 font-mono tabular-nums whitespace-nowrap shrink-0">
                  {folderCount > 0 && `${folderCount} ${folderCount === 1 ? 'folder' : 'folders'}`}
                  {folderCount > 0 && fileCount > 0 && ' · '}
                  {fileCount > 0 && `${fileCount} ${fileCount === 1 ? 'file' : 'files'}`}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {files.length > 0 && (
                <button
                  id="btn-toggle-select-mode"
                  onClick={onToggleSelectMode}
                  className={`flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
                    isSelectMode
                      ? 'bg-sky-500/20 border-sky-500/60 text-sky-300'
                      : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-300 hover:text-white'
                  }`}
                  title={isSelectMode ? 'Exit select mode' : 'Select multiple items'}
                >
                  <CheckSquare className={`w-4 h-4 ${isSelectMode ? 'text-sky-400' : 'text-zinc-400'}`} />
                  <span className="hidden sm:inline">{isSelectMode ? 'Done' : 'Select'}</span>
                </button>
              )}
              {!isTrashView && (
                <>
                  <button
                    onClick={onNewFile}
                    className="flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white text-xs whitespace-nowrap transition-colors"
                    title="New file"
                  >
                    <FilePlus className="w-4 h-4 text-sky-400" />
                    <span className="hidden sm:inline">New file</span>
                  </button>
                  {onNewFolder && (
                    <button
                      onClick={onNewFolder}
                      className="flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white text-xs whitespace-nowrap transition-colors"
                      title="New folder"
                    >
                      <FolderPlus className="w-4 h-4 text-amber-400" />
                      <span className="hidden sm:inline">New folder</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </motion.div>
        )}
        </AnimatePresence>
      </div>

      {/* Trash Banner */}
      <AnimatePresence>
        {isTrashView && files.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="mx-3 sm:mx-5 mt-3 px-3.5 py-2.5 rounded-lg bg-rose-950/35 border border-rose-800/50 flex items-center justify-between gap-3 text-xs text-rose-200"
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span className="truncate">Items in Trash can be restored until permanently deleted.</span>
            </div>
            <button
              onClick={onEmptyTrash}
              className="px-3 py-1 rounded-md bg-rose-900/90 hover:bg-rose-800 text-white text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
            >
              Empty Trash
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Files Area */}
      <div
        id="file-list-scrollable"
        className="flex-1 min-h-0 overflow-y-auto touch-scroll safe-pb px-3 sm:px-5 py-4 pb-28 sm:pb-20"
      >
        {files.length === 0 && !inlineCreatingType ? (
          <div className="h-full min-h-[280px] sm:min-h-[360px] flex flex-col items-center justify-center text-center p-6 sm:p-8 border border-dashed border-zinc-800 rounded-2xl">
            <div className="w-14 h-14 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mb-4">
              {emptyState.icon}
            </div>

            <h3 className="text-sm sm:text-base font-semibold text-zinc-100 mb-1.5">
              {emptyState.title}
            </h3>

            <p className="text-xs text-zinc-400 max-w-sm mb-6 leading-relaxed">
              {emptyState.description}
            </p>

            {emptyState.showClearSearch && onClearSearch && (
              <button
                onClick={onClearSearch}
                className="px-4 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold min-h-[40px] transition-colors"
              >
                Clear search
              </button>
            )}

            {emptyState.showActions && (
              <div className="flex items-center gap-2.5 flex-wrap justify-center">
                <button
                  id="empty-state-upload"
                  onClick={onTriggerUpload}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold min-h-[40px] transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  <span>Upload files</span>
                </button>
                <button
                  id="empty-state-new-file"
                  onClick={onNewFile}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-medium min-h-[40px] transition-colors"
                >
                  <FilePlus className="w-4 h-4 text-sky-400" />
                  <span>New file</span>
                </button>
                {onNewFolder && (
                  <button
                    id="empty-state-new-folder"
                    onClick={onNewFolder}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-medium min-h-[40px] transition-colors"
                  >
                    <FolderPlus className="w-4 h-4 text-amber-400" />
                    <span>New folder</span>
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <>
            {/* LIST VIEW */}
            {viewMode === 'list' && (
              <div className="space-y-1">
                {/* Clickable Sortable List Header */}
                <div className="flex items-center justify-between px-3 py-2 text-xs font-medium text-zinc-500 border-b border-zinc-800/80 mb-1.5 select-none">
                  <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
                    <button
                      onClick={() => onSelectAll(!isAllSelected)}
                      className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center hover:text-white hover:bg-zinc-800/60 shrink-0 transition-colors"
                      title={isAllSelected ? 'Deselect all' : 'Select all'}
                      aria-label={isAllSelected ? 'Deselect all' : 'Select all'}
                    >
                      {isAllSelected ? <CheckSquare className="w-4 h-4 text-sky-400" /> : <Square className="w-4 h-4 text-zinc-600" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleHeaderSort('name')}
                      className={`flex items-center gap-1 min-h-[36px] hover:text-zinc-200 transition-colors ${sortOption.field === 'name' ? 'text-zinc-200' : ''}`}
                    >
                      <span>Name</span>
                      {renderSortIndicator('name')}
                    </button>
                  </div>
                  <div className="flex items-center gap-2 sm:gap-4 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleHeaderSort('updatedAt')}
                      className={`hidden md:flex items-center justify-end gap-1 w-28 min-h-[36px] hover:text-zinc-200 transition-colors ${sortOption.field === 'updatedAt' ? 'text-zinc-200' : ''}`}
                    >
                      <span>Modified</span>
                      {renderSortIndicator('updatedAt')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleHeaderSort('size')}
                      className={`flex items-center justify-end gap-1 w-16 sm:w-20 min-h-[36px] hover:text-zinc-200 transition-colors ${sortOption.field === 'size' ? 'text-zinc-200' : ''}`}
                    >
                      <span>Size</span>
                      {renderSortIndicator('size')}
                    </button>
                    <span className="w-[76px] sm:w-[116px] md:w-[156px] text-right">Actions</span>
                  </div>
                </div>

                {inlineCreatingType && (
                  <InlineNewItemCard
                    type={inlineCreatingType}
                    viewMode="list"
                    onCommit={(name, type) => onInlineCreateCommit && onInlineCreateCommit(name, type)}
                    onCancel={() => onInlineCreateCancel && onInlineCreateCancel()}
                  />
                )}

                {files.map((item, idx) => (
                  <div
                    key={item.id}
                    className="animate-card-enter"
                    style={{ animationDelay: `${Math.min(idx, 12) * 18}ms` }}
                  >
                  <FileItemCard
                    item={item}
                    allFiles={allFiles}
                    viewMode="list"
                    isSelected={selectedIds.has(item.id)}
                    isSelectMode={isSelectMode}
                    isRenaming={renamingItemId === item.id}
                    onSelect={onSelect}
                    onToggleSelect={onToggleSelect}
                    onDoubleClick={onDoubleClick}
                    onOpenInTab={onOpenInTab}
                    onContextMenu={onContextMenu}
                    onToggleFavorite={(item) => onToggleFavorite([item])}
                    onDelete={(item, e) => {
                      e.stopPropagation();
                      onBatchDelete([item], isTrashView);
                    }}
                    onRenameSubmit={onRenameSubmit}
                    onRenameCancel={onRenameCancel}
                    onMoveItemToFolder={onMoveItemToFolder}
                  />
                  </div>
                ))}
              </div>
            )}

            {/* GRID VIEW */}
            {viewMode === 'grid' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3 sm:gap-4">
                {inlineCreatingType && (
                  <InlineNewItemCard
                    type={inlineCreatingType}
                    viewMode="grid"
                    onCommit={(name, type) => onInlineCreateCommit && onInlineCreateCommit(name, type)}
                    onCancel={() => onInlineCreateCancel && onInlineCreateCancel()}
                  />
                )}

                {files.map((item, idx) => (
                  <div
                    key={item.id}
                    className="animate-card-enter"
                    style={{ animationDelay: `${Math.min(idx, 16) * 20}ms` }}
                  >
                  <FileItemCard
                    item={item}
                    allFiles={allFiles}
                    viewMode="grid"
                    isSelected={selectedIds.has(item.id)}
                    isSelectMode={isSelectMode}
                    isRenaming={renamingItemId === item.id}
                    onSelect={onSelect}
                    onToggleSelect={onToggleSelect}
                    onDoubleClick={onDoubleClick}
                    onOpenInTab={onOpenInTab}
                    onContextMenu={onContextMenu}
                    onToggleFavorite={(item) => onToggleFavorite([item])}
                    onDelete={(item, e) => {
                      e.stopPropagation();
                      onBatchDelete([item], isTrashView);
                    }}
                    onRenameSubmit={onRenameSubmit}
                    onRenameCancel={onRenameCancel}
                    onMoveItemToFolder={onMoveItemToFolder}
                  />
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
