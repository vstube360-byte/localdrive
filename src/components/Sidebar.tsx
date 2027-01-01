import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Files, 
  Star, 
  Clock, 
  Trash2, 
  FileText, 
  Image, 
  Music, 
  Video, 
  Code, 
  Archive, 
  HardDrive,
  Server,
  X
} from 'lucide-react';
import { VFile, FileCategory, StorageStats, FtpServerProfile } from '../types';
import { formatBytes, getFileCategory, isFolder } from '../utils/fileUtils';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  selectedCategory: FileCategory;
  isStarredView: boolean;
  isRecentView: boolean;
  isTrashView: boolean;
  isFtpView: boolean;
  ftpConnectedHost: string | null;
  savedFtpProfiles: FtpServerProfile[];
  allFiles: VFile[];
  storageStats: StorageStats;
  onSelectAllFiles: () => void;
  onSelectCategory: (category: FileCategory) => void;
  onSelectStarred: () => void;
  onSelectRecent: () => void;
  onSelectTrash: () => void;
  onSelectFtp: (profile?: FtpServerProfile) => void;
  onOpenStorageModal: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onClose,
  selectedCategory,
  isStarredView,
  isRecentView,
  isTrashView,
  isFtpView,
  ftpConnectedHost,
  savedFtpProfiles,
  allFiles,
  storageStats,
  onSelectAllFiles,
  onSelectCategory,
  onSelectStarred,
  onSelectRecent,
  onSelectTrash,
  onSelectFtp,
  onOpenStorageModal,
}) => {
  const { activeFileCount, trashedCount, starredCount, categoryCounts } = useMemo(() => {
    const counts: Record<FileCategory, number> = {
      all: 0,
      documents: 0,
      images: 0,
      audio: 0,
      video: 0,
      code: 0,
      archives: 0,
      other: 0,
    };
    let trashed = 0;
    let starred = 0;

    for (const file of allFiles) {
      if (file.trashed) {
        trashed++;
        continue;
      }
      if (file.favorite) {
        starred++;
      }
      if (!isFolder(file)) {
        counts.all++;
        const cat = getFileCategory(file);
        counts[cat] = (counts[cat] || 0) + 1;
      }
    }

    return {
      activeFileCount: counts.all,
      trashedCount: trashed,
      starredCount: starred,
      categoryCounts: counts,
    };
  }, [allFiles]);

  const isAllActive = !isFtpView && !isTrashView && !isStarredView && !isRecentView && selectedCategory === 'all';
  const usagePercent = storageStats.usage > 0
    ? Math.min(100, Math.max(2, Math.round((storageStats.usage / (storageStats.quota || 1)) * 100)))
    : 0;

  const categories: { id: FileCategory; label: string; icon: React.ReactNode; activeTint: string }[] = [
    { id: 'documents', label: 'Documents', icon: <FileText className="w-4 h-4 text-sky-400" />, activeTint: 'text-sky-300' },
    { id: 'images', label: 'Images', icon: <Image className="w-4 h-4 text-emerald-400" />, activeTint: 'text-emerald-300' },
    { id: 'code', label: 'Code & HTML', icon: <Code className="w-4 h-4 text-violet-400" />, activeTint: 'text-violet-300' },
    { id: 'archives', label: 'ZIP Archives', icon: <Archive className="w-4 h-4 text-amber-400" />, activeTint: 'text-amber-300' },
    { id: 'audio', label: 'Audio', icon: <Music className="w-4 h-4 text-pink-400" />, activeTint: 'text-pink-300' },
    { id: 'video', label: 'Video', icon: <Video className="w-4 h-4 text-rose-400" />, activeTint: 'text-rose-300' },
  ];

  const handleNav = (action: () => void) => {
    action();
    if (window.innerWidth < 1024) onClose();
  };

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
            onClick={onClose}
          />
        )}
      </AnimatePresence>

      <aside
        id="app-sidebar"
        className={`
          fixed lg:static inset-y-0 left-0 z-40
          w-64 lg:w-60 bg-zinc-950 safe-pt safe-pl
          border-r border-zinc-800/80 flex flex-col h-full shrink-0 select-none
          transition-transform duration-200 ease-out
          ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
          ${!isOpen ? 'lg:hidden' : ''}
        `}
      >
        {/* Brand Header */}
        <div className="h-14 sm:h-16 px-4 border-b border-zinc-800/80 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => handleNav(onSelectAllFiles)}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-lg"
          >
            <div className="w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-100 flex items-center justify-center shrink-0">
              <Files className="w-4 h-4 text-sky-400" />
            </div>
            <div className="min-w-0">
              <span className="font-semibold text-zinc-100 text-sm tracking-tight block leading-tight">
                LocalCloud
              </span>
              <span className="text-[11px] text-zinc-500 block leading-tight">
                Offline · IndexedDB
              </span>
            </div>
          </button>

          <button
            onClick={onClose}
            className="lg:hidden p-2 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 min-w-[44px] min-h-[44px] flex items-center justify-center"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation */}
        <div className="flex-1 overflow-y-auto touch-scroll px-3 py-4 space-y-6">
          {/* Primary Views */}
          <div className="space-y-0.5">
            <button
              id="sidebar-all-files"
              onClick={() => handleNav(onSelectAllFiles)}
              className={`relative w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium min-h-[44px] whitespace-nowrap transition-colors ${
                isAllActive ? 'text-white' : 'text-zinc-400 hover:bg-zinc-900/70 hover:text-zinc-100'
              }`}
            >
              {isAllActive && (
                <motion.span
                  layoutId="sidebar-active-pill"
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                  className="absolute inset-0 rounded-lg bg-zinc-800/90"
                />
              )}
              <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                <Files className={`w-4 h-4 shrink-0 ${isAllActive ? 'text-sky-400' : 'text-zinc-500'}`} />
                <span className="truncate">All Files</span>
              </span>
              <span className={`relative z-10 text-xs font-mono tabular-nums shrink-0 ${isAllActive ? 'text-zinc-200' : 'text-zinc-600'}`}>
                {activeFileCount}
              </span>
            </button>

            <button
              id="sidebar-starred"
              onClick={() => handleNav(onSelectStarred)}
              className={`relative w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium min-h-[44px] whitespace-nowrap transition-colors ${
                isStarredView ? 'text-white' : 'text-zinc-400 hover:bg-zinc-900/70 hover:text-zinc-100'
              }`}
            >
              {isStarredView && (
                <motion.span
                  layoutId="sidebar-active-pill"
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                  className="absolute inset-0 rounded-lg bg-zinc-800/90"
                />
              )}
              <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                <Star className={`w-4 h-4 shrink-0 ${isStarredView ? 'text-amber-400 fill-amber-400' : 'text-zinc-500'}`} />
                <span className="truncate">Starred</span>
              </span>
              {starredCount > 0 && (
                <span className={`relative z-10 text-xs font-mono tabular-nums shrink-0 ${isStarredView ? 'text-zinc-200' : 'text-zinc-600'}`}>
                  {starredCount}
                </span>
              )}
            </button>

            <button
              id="sidebar-recent"
              onClick={() => handleNav(onSelectRecent)}
              className={`relative w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium min-h-[44px] whitespace-nowrap transition-colors ${
                isRecentView ? 'text-white' : 'text-zinc-400 hover:bg-zinc-900/70 hover:text-zinc-100'
              }`}
            >
              {isRecentView && (
                <motion.span
                  layoutId="sidebar-active-pill"
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                  className="absolute inset-0 rounded-lg bg-zinc-800/90"
                />
              )}
              <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                <Clock className={`w-4 h-4 shrink-0 ${isRecentView ? 'text-sky-400' : 'text-zinc-500'}`} />
                <span className="truncate">Recent</span>
              </span>
            </button>

            <button
              id="sidebar-trash"
              onClick={() => handleNav(onSelectTrash)}
              className={`relative w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium min-h-[44px] whitespace-nowrap transition-colors ${
                isTrashView ? 'text-white' : 'text-zinc-400 hover:bg-zinc-900/70 hover:text-zinc-100'
              }`}
            >
              {isTrashView && (
                <motion.span
                  layoutId="sidebar-active-pill"
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                  className="absolute inset-0 rounded-lg bg-zinc-800/90"
                />
              )}
              <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                <Trash2 className={`w-4 h-4 shrink-0 ${isTrashView ? 'text-rose-400' : 'text-zinc-500'}`} />
                <span className="truncate">Trash</span>
              </span>
              {trashedCount > 0 && (
                <span className={`relative z-10 text-xs font-mono tabular-nums shrink-0 ${isTrashView ? 'text-rose-300' : 'text-zinc-600'}`}>
                  {trashedCount}
                </span>
              )}
            </button>
          </div>

          {/* Categories */}
          <div className="space-y-1.5">
            <div className="px-3 text-[11px] font-medium text-zinc-500">
              Categories
            </div>
            <div className="space-y-0.5">
              {categories.map(cat => {
                const isSelected = selectedCategory === cat.id && !isFtpView && !isTrashView && !isStarredView && !isRecentView;
                const count = categoryCounts[cat.id] || 0;
                return (
                  <button
                    key={cat.id}
                    id={`category-${cat.id}`}
                    onClick={() => handleNav(() => onSelectCategory(cat.id))}
                    className={`relative w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium min-h-[44px] whitespace-nowrap transition-colors ${
                      isSelected ? 'text-white' : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/70'
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="sidebar-active-pill"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        className="absolute inset-0 rounded-lg bg-zinc-800/90"
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                      <span className="shrink-0">{cat.icon}</span>
                      <span className={`truncate ${isSelected ? cat.activeTint : ''}`}>{cat.label}</span>
                    </span>
                    <span className={`relative z-10 text-xs font-mono tabular-nums shrink-0 ${isSelected ? 'text-zinc-200' : 'text-zinc-600'}`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Remote FTP Servers */}
          <div className="space-y-1.5">
            <div className="px-3 text-[11px] font-medium text-zinc-500">
              Remote
            </div>
            <div className="space-y-0.5">
              <button
                id="sidebar-ftp"
                onClick={() => handleNav(() => onSelectFtp())}
                className={`relative w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium min-h-[44px] whitespace-nowrap transition-colors ${
                  isFtpView ? 'text-white' : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/70'
                }`}
              >
                {isFtpView && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute inset-0 rounded-lg bg-zinc-800/90"
                  />
                )}
                <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                  <Server className={`w-4 h-4 shrink-0 ${ftpConnectedHost ? 'text-emerald-400' : isFtpView ? 'text-sky-400' : 'text-zinc-500'}`} />
                  <span className="truncate">FTP Servers</span>
                </span>
                {ftpConnectedHost && (
                  <span
                    className="relative z-10 w-2 h-2 rounded-full bg-emerald-400 shrink-0"
                    title={`Connected to ${ftpConnectedHost}`}
                  />
                )}
              </button>

              {savedFtpProfiles.slice(0, 5).map((profile) => {
                const isConnected = ftpConnectedHost === profile.host;
                return (
                  <button
                    key={profile.id}
                    type="button"
                    onClick={() => handleNav(() => onSelectFtp(profile))}
                    className="w-full flex items-center justify-between gap-2 pl-9 pr-3 py-2 rounded-lg text-xs text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900/60 min-h-[40px] transition-colors"
                    title={`${profile.user}@${profile.host}:${profile.port}`}
                  >
                    <span className="truncate">{profile.label}</span>
                    {isConnected && (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Storage Footer */}
        <div className="p-3 safe-pb border-t border-zinc-800/80 bg-zinc-950 shrink-0">
          <button
            type="button"
            onClick={onOpenStorageModal}
            className="w-full p-3 rounded-lg bg-zinc-900/70 hover:bg-zinc-900 border border-zinc-800/80 cursor-pointer transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-zinc-200 font-medium flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-zinc-400" />
                Storage
              </span>
              <span className="text-[11px] text-zinc-400 font-mono tabular-nums">
                {formatBytes(storageStats.usage)}
              </span>
            </div>

            <div className="w-full bg-zinc-800 h-1.5 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-sky-500 rounded-full origin-left"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: usagePercent / 100 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>

            <div className="mt-1.5 text-[11px] text-zinc-500 tabular-nums">
              {formatBytes(storageStats.usage)} of {formatBytes(storageStats.quota)} used
            </div>
          </button>
        </div>
      </aside>
    </>
  );
};
