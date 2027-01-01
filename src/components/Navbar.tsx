import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, 
  X, 
  Plus, 
  FilePlus, 
  FolderPlus,
  Upload, 
  FolderUp, 
  Archive, 
  Grid, 
  List, 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  ChevronDown, 
  PanelLeft, 
  ExternalLink, 
  WifiOff, 
  Image as ImageIcon, 
  Camera, 
  DownloadCloud, 
  Loader2,
} from 'lucide-react';
import { ViewMode, SortOption, SortField } from '../types';

interface NavbarProps {
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  sortOption: SortOption;
  onSortChange: (sort: SortOption) => void;
  onNewFile: () => void;
  onNewFolder?: () => void;
  onUploadFiles: (files: FileList | File[]) => void;
  onUploadFilesWithPaths?: (items: { file: File; path: string }[]) => void;
  onUploadZip: (file: File) => void;
  isOfflineLoaded?: boolean;
  isOfflineLoading?: boolean;
  onLoadOffline?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  isSidebarOpen,
  onToggleSidebar,
  searchQuery,
  onSearchChange,
  viewMode,
  onViewModeChange,
  sortOption,
  onSortChange,
  onNewFile,
  onNewFolder,
  onUploadFiles,
  onUploadFilesWithPaths,
  onUploadZip,
  isOfflineLoaded = false,
  isOfflineLoading = false,
  onLoadOffline,
}) => {
  const [isNewMenuOpen, setIsNewMenuOpen] = useState<boolean>(false);
  const [isSortMenuOpen, setIsSortMenuOpen] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);
  const newMenuRef = useRef<HTMLDivElement>(null);
  const sortMenuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (newMenuRef.current && !newMenuRef.current.contains(e.target as Node)) {
        setIsNewMenuOpen(false);
      }
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target as Node)) {
        setIsSortMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const targetTag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (
        e.key === '/' &&
        targetTag !== 'input' &&
        targetTag !== 'textarea' &&
        document.activeElement !== searchInputRef.current
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleFieldSort = (field: SortField) => {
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
    setIsSortMenuOpen(false);
  };

  return (
    <header
      id="app-navbar"
      className="relative min-h-[56px] sm:min-h-[64px] px-3 sm:px-4 safe-pt safe-pl safe-pr bg-zinc-950/95 backdrop-blur-md border-b border-zinc-800/80 flex items-center justify-between gap-2 sm:gap-3 shrink-0 z-30 select-none max-w-full"
    >
      {/* Hidden File Inputs */}
      <input
        type="file"
        multiple
        ref={fileInputRef}
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onUploadFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      <input
        type="file"
        multiple
        accept="image/*,video/*"
        ref={galleryInputRef}
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onUploadFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      <input
        type="file"
        accept="image/*,video/*"
        capture="environment"
        ref={cameraInputRef}
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onUploadFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      <input
        type="file"
        accept=".zip,application/zip,application/x-zip-compressed"
        ref={zipInputRef}
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onUploadZip(e.target.files[0]);
            e.target.value = '';
          }
        }}
      />

      <input
        type="file"
        webkitdirectory="true"
        // @ts-expect-error directory is a non-standard attribute for folder selection
        directory=""
        multiple
        ref={folderInputRef}
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            const fileList = Array.from(e.target.files);
            if (onUploadFilesWithPaths) {
              const items = fileList.map((f) => ({
                file: f,
                path: (f as unknown as { webkitRelativePath?: string }).webkitRelativePath || f.name,
              }));
              onUploadFilesWithPaths(items);
            } else {
              onUploadFiles(e.target.files);
            }
            e.target.value = '';
          }
        }}
      />

      {/* Left: Sidebar Toggle + New / Upload */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          id="sidebar-toggle-btn"
          onClick={onToggleSidebar}
          className={`p-2 rounded-lg hover:bg-zinc-900 min-w-[44px] min-h-[44px] flex items-center justify-center transition-colors ${
            isSidebarOpen ? 'text-zinc-100 bg-zinc-900/70' : 'text-zinc-400 hover:text-zinc-100'
          }`}
          title="Toggle Sidebar"
          aria-label="Toggle Sidebar"
        >
          <PanelLeft className="w-5 h-5" />
        </button>

        <div className="relative" ref={newMenuRef}>
          <button
            id="navbar-new-btn"
            onClick={() => setIsNewMenuOpen(!isNewMenuOpen)}
            className="flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold min-h-[44px] whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-4 h-4 text-zinc-950 shrink-0" />
            <span className="hidden sm:inline">Upload / New</span>
            <span className="sm:hidden">New</span>
            <ChevronDown className={`w-3.5 h-3.5 text-zinc-700 transition-transform duration-150 ${isNewMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          <AnimatePresence>
            {isNewMenuOpen && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: -6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: -4 }}
                transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
                className="absolute left-0 mt-2 w-64 origin-top-left bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl py-1.5 z-50 divide-y divide-zinc-800 text-xs"
              >
              <div className="py-1">
                <button
                  id="menu-item-new-file"
                  onClick={() => { setIsNewMenuOpen(false); onNewFile(); }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 text-zinc-200 hover:bg-zinc-800 text-left min-h-[44px] transition-colors"
                >
                  <FilePlus className="w-4 h-4 text-sky-400 shrink-0" />
                  <div>
                    <span className="font-medium text-zinc-100 block">New File</span>
                    <span className="text-[11px] text-zinc-500">Create inline file</span>
                  </div>
                </button>

                <button
                  id="menu-item-new-folder"
                  onClick={() => { setIsNewMenuOpen(false); if (onNewFolder) onNewFolder(); else onNewFile(); }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 text-zinc-200 hover:bg-zinc-800 text-left min-h-[44px] transition-colors"
                >
                  <FolderPlus className="w-4 h-4 text-amber-400 shrink-0" />
                  <div>
                    <span className="font-medium text-zinc-100 block">New Folder</span>
                    <span className="text-[11px] text-zinc-500">Create inline folder</span>
                  </div>
                </button>
              </div>

              <div className="py-1">
                <button
                  id="menu-item-upload-files"
                  onClick={() => { setIsNewMenuOpen(false); fileInputRef.current?.click(); }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 text-zinc-200 hover:bg-zinc-800 text-left min-h-[44px] transition-colors"
                >
                  <Upload className="w-4 h-4 text-zinc-400 shrink-0" />
                  <div>
                    <span className="font-medium block">Upload Files</span>
                    <span className="text-[11px] text-zinc-500">Documents, code, or any files</span>
                  </div>
                </button>

                <button
                  id="menu-item-upload-folder"
                  onClick={() => { setIsNewMenuOpen(false); folderInputRef.current?.click(); }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 text-zinc-200 hover:bg-zinc-800 text-left min-h-[44px] transition-colors"
                >
                  <FolderUp className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div>
                    <span className="font-medium block">Upload Folder</span>
                    <span className="text-[11px] text-zinc-500">Preserve nested directory structure</span>
                  </div>
                </button>

                <button
                  id="menu-item-upload-gallery"
                  onClick={() => { setIsNewMenuOpen(false); galleryInputRef.current?.click(); }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 text-zinc-200 hover:bg-zinc-800 text-left min-h-[44px] transition-colors"
                >
                  <ImageIcon className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div>
                    <span className="font-medium block">Photos &amp; Videos</span>
                    <span className="text-[11px] text-zinc-500">Pick from gallery</span>
                  </div>
                </button>

                <button
                  id="menu-item-camera-capture"
                  onClick={() => { setIsNewMenuOpen(false); cameraInputRef.current?.click(); }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 text-zinc-200 hover:bg-zinc-800 text-left min-h-[44px] transition-colors"
                >
                  <Camera className="w-4 h-4 text-sky-400 shrink-0" />
                  <div>
                    <span className="font-medium block">Camera</span>
                    <span className="text-[11px] text-zinc-500">Capture directly on device</span>
                  </div>
                </button>

                <button
                  id="menu-item-upload-zip"
                  onClick={() => { setIsNewMenuOpen(false); zipInputRef.current?.click(); }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 text-zinc-200 hover:bg-zinc-800 text-left min-h-[44px] transition-colors"
                >
                  <Archive className="w-4 h-4 text-amber-400 shrink-0" />
                  <div>
                    <span className="font-medium block">Extract ZIP</span>
                    <span className="text-[11px] text-zinc-500">Unpack archive into Drive</span>
                  </div>
                </button>
              </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Center: Search Bar */}
      <div className="flex-1 min-w-[80px] max-w-md relative">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 pointer-events-none" />
          <input
            ref={searchInputRef}
            id="global-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search files... (/)"
            className="w-full pl-9 pr-10 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-sky-500/70 focus:ring-1 focus:ring-sky-500/40 min-h-[44px] transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-0.5 min-w-[40px] min-h-[40px] rounded-md hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Right: Offline indicator (only when offline) + Cache action + Open Tab + Sort + View */}
      <div className="flex items-center gap-1.5 shrink-0">
        {!isOnline && (
          <div
            id="network-status-badge"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-950/50 border border-amber-800/70 text-amber-300 text-xs whitespace-nowrap shrink-0"
            title="Offline mode active (Loaded from local cache & IndexedDB)"
          >
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden lg:inline">Offline</span>
          </div>
        )}

        {!isOfflineLoaded && onLoadOffline && (
          <button
            id="load-offline-btn"
            onClick={onLoadOffline}
            disabled={isOfflineLoading}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-medium min-h-[44px] whitespace-nowrap shrink-0 transition-colors disabled:opacity-70"
            title="Cache app for 100% offline access"
          >
            {isOfflineLoading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span className="hidden md:inline">Caching...</span>
              </>
            ) : (
              <>
                <DownloadCloud className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">Save Offline</span>
              </>
            )}
          </button>
        )}

        <a
          id="open-in-new-tab-link"
          href={typeof window !== 'undefined' ? window.location.href : '#'}
          target="_blank"
          rel="noopener noreferrer"
          className="hidden sm:flex items-center justify-center p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-zinc-100 min-w-[44px] min-h-[44px] shrink-0 transition-colors"
          title="Open in new tab"
          aria-label="Open in new tab"
        >
          <ExternalLink className="w-4 h-4" />
        </a>

        {/* Sort Menu */}
        <div className="relative" ref={sortMenuRef}>
          <button
            id="navbar-sort-btn"
            onClick={() => setIsSortMenuOpen(!isSortMenuOpen)}
            className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-300 hover:text-white min-h-[44px] min-w-[44px] justify-center whitespace-nowrap shrink-0 transition-colors"
            title="Sort files"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <span className="hidden lg:inline capitalize">{sortOption.field === 'updatedAt' ? 'Modified' : sortOption.field}</span>
            {sortOption.order === 'asc'
              ? <ArrowUp className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              : <ArrowDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />}
          </button>

          <AnimatePresence>
            {isSortMenuOpen && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: -6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: -4 }}
                transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
                className="absolute right-0 mt-2 w-44 origin-top-right bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl py-1.5 z-50 text-xs"
              >
              <div className="px-3.5 py-1.5 text-[11px] font-medium text-zinc-500">
                Sort by
              </div>
              {[
                { field: 'name' as SortField, label: 'Name' },
                { field: 'updatedAt' as SortField, label: 'Modified date' },
                { field: 'size' as SortField, label: 'File size' },
                { field: 'type' as SortField, label: 'File type' },
              ].map(({ field, label }) => {
                const isActive = sortOption.field === field;
                return (
                  <button
                    key={field}
                    onClick={() => handleFieldSort(field)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 text-left min-h-[44px] transition-colors ${
                      isActive
                        ? 'bg-zinc-800 text-white font-medium'
                        : 'text-zinc-300 hover:bg-zinc-800/70'
                    }`}
                  >
                    <span>{label}</span>
                    {isActive && (
                      sortOption.order === 'asc'
                        ? <ArrowUp className="w-3.5 h-3.5 text-sky-400" />
                        : <ArrowDown className="w-3.5 h-3.5 text-sky-400" />
                    )}
                  </button>
                );
              })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-0.5 shrink-0">
          <button
            id="view-mode-grid"
            onClick={() => onViewModeChange('grid')}
            className={`relative p-2 rounded-md min-w-[40px] min-h-[40px] flex items-center justify-center transition-colors ${
              viewMode === 'grid' ? 'text-zinc-950' : 'text-zinc-400 hover:text-zinc-100'
            }`}
            title="Grid view"
            aria-label="Grid view"
          >
            {viewMode === 'grid' && (
              <motion.span
                layoutId="view-mode-pill"
                transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                className="absolute inset-0 rounded-md bg-zinc-100"
              />
            )}
            <Grid className="relative z-10 w-4 h-4" />
          </button>
          <button
            id="view-mode-list"
            onClick={() => onViewModeChange('list')}
            className={`relative p-2 rounded-md min-w-[40px] min-h-[40px] flex items-center justify-center transition-colors ${
              viewMode === 'list' ? 'text-zinc-950' : 'text-zinc-400 hover:text-zinc-100'
            }`}
            title="List view"
            aria-label="List view"
          >
            {viewMode === 'list' && (
              <motion.span
                layoutId="view-mode-pill"
                transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                className="absolute inset-0 rounded-md bg-zinc-100"
              />
            )}
            <List className="relative z-10 w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
