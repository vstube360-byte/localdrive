import React, { useState, useEffect, useRef } from 'react';
import { 
  FileText, 
  Image as ImageIcon, 
  Music, 
  Video, 
  Code, 
  Archive, 
  Star, 
  MoreVertical, 
  ExternalLink, 
  Check,
  Eye,
  Code2,
  Folder,
  Play
} from 'lucide-react';
import { VFile, ViewMode } from '../types';
import { 
  formatBytes, 
  formatDate, 
  getFileCategory, 
  isFolder,
  isImage, 
  isVideo,
  isImageOrVideo,
  isTextOrCode,
  isZip
} from '../utils/fileUtils';
import { extractVideoMetadataAndThumbnail } from '../utils/videoUtils';

interface FileItemCardProps {
  item: VFile;
  allFiles?: VFile[];
  viewMode: ViewMode;
  isSelected: boolean;
  isSelectMode?: boolean;
  isRenaming: boolean;
  onSelect: (item: VFile, e: React.MouseEvent | React.TouchEvent) => void;
  onToggleSelect: (item: VFile, e: React.MouseEvent | React.TouchEvent) => void;
  onDoubleClick: (item: VFile) => void;
  onOpenInTab: (item: VFile) => void;
  onContextMenu: (item: VFile, e: React.MouseEvent) => void;
  onToggleFavorite: (item: VFile, e: React.MouseEvent | React.TouchEvent) => void;
  onDelete: (item: VFile, e: React.MouseEvent | React.TouchEvent) => void;
  onRenameSubmit: (item: VFile, newName: string) => void;
  onRenameCancel: () => void;
  onMoveItemToFolder?: (draggedItemId: string, targetFolderId: string) => void;
}

const COLOR_TAG_CLASSES: Record<string, string> = {
  red: 'bg-rose-500',
  orange: 'bg-orange-500',
  yellow: 'bg-amber-400',
  green: 'bg-emerald-500',
  blue: 'bg-sky-500',
  purple: 'bg-purple-500',
  pink: 'bg-pink-500',
};

export const FileItemCard: React.FC<FileItemCardProps> = ({
  item,
  allFiles = [],
  viewMode,
  isSelected,
  isSelectMode = false,
  isRenaming,
  onToggleSelect,
  onDoubleClick,
  onOpenInTab,
  onContextMenu,
  onToggleFavorite,
  onRenameSubmit,
  onRenameCancel,
  onMoveItemToFolder,
}) => {
  const [renameValue, setRenameValue] = useState<string>(item.name);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [thumbnailFailed, setThumbnailFailed] = useState<boolean>(false);
  const [isDropTarget, setIsDropTarget] = useState<boolean>(false);

  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartPos = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setRenameValue(item.name);
  }, [item.name]);

  useEffect(() => {
    let active = true;
    let urlToRevoke: string | null = null;
    setThumbnailFailed(false);

    if (isImage(item) && item.blob) {
      const url = URL.createObjectURL(item.blob);
      urlToRevoke = url;
      if (active) setThumbnailUrl(url);
    } else if (isVideo(item) && item.blob) {
      extractVideoMetadataAndThumbnail(item.id, item.blob, 1.0)
        .then(meta => {
          if (active && meta.thumbnail) {
            setThumbnailUrl(meta.thumbnail);
          }
        })
        .catch(() => {
          if (active) setThumbnailUrl(null);
        });
    } else {
      setThumbnailUrl(null);
    }

    return () => {
      active = false;
      if (urlToRevoke) {
        URL.revokeObjectURL(urlToRevoke);
      }
    };
  }, [item.blob, item.updatedAt, item.id]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onRenameSubmit(item, renameValue.trim());
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onRenameCancel();
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    touchStartPos.current = { x: touch.clientX, y: touch.clientY };

    longPressTimerRef.current = setTimeout(() => {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try { navigator.vibrate(15); } catch {}
      }
      const syntheticEvent = {
        preventDefault: () => {},
        stopPropagation: () => {},
        clientX: touch.clientX,
        clientY: touch.clientY,
      } as unknown as React.MouseEvent;
      onContextMenu(item, syntheticEvent);
    }, 450);
  };

  const handleTouchEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartPos.current && e.touches.length === 1) {
      const touch = e.touches[0];
      const dx = Math.abs(touch.clientX - touchStartPos.current.x);
      const dy = Math.abs(touch.clientY - touchStartPos.current.y);
      if (dx > 10 || dy > 10) {
        if (longPressTimerRef.current) {
          clearTimeout(longPressTimerRef.current);
          longPressTimerRef.current = null;
        }
      }
    }
  };

  const handleCardClick = (e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation();
    if (isRenaming) return;
    if (isSelectMode) {
      onToggleSelect(item, e);
      return;
    }
    onDoubleClick(item);
  };

  const handleCardDoubleClick = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (isRenaming) return;
    onDoubleClick(item);
  };

  const category = getFileCategory(item);

  const getIconSurfaceClass = () => {
    if (isFolder(item)) return 'bg-amber-500/10';
    if (isZip(item) || category === 'archives') return 'bg-amber-500/10';
    switch (category) {
      case 'images':
        return 'bg-emerald-500/10';
      case 'audio':
        return 'bg-pink-500/10';
      case 'video':
        return 'bg-rose-500/10';
      case 'code':
        return 'bg-violet-500/10';
      case 'documents':
        return 'bg-sky-500/10';
      default:
        return 'bg-zinc-800/50';
    }
  };

  const renderIcon = (sizeClass = 'w-6 h-6') => {
    if (isFolder(item)) {
      return <Folder className={`${sizeClass} text-amber-400 fill-amber-400/20`} />;
    }
    if (isZip(item) || category === 'archives') {
      return <Archive className={`${sizeClass} text-amber-400`} />;
    }
    switch (category) {
      case 'images':
        return <ImageIcon className={`${sizeClass} text-emerald-400`} />;
      case 'audio':
        return <Music className={`${sizeClass} text-pink-400`} />;
      case 'video':
        return <Video className={`${sizeClass} text-rose-400`} />;
      case 'code':
        return <Code className={`${sizeClass} text-violet-400`} />;
      case 'documents':
        return <FileText className={`${sizeClass} text-sky-400`} />;
      default:
        return <FileText className={`${sizeClass} text-zinc-400`} />;
    }
  };

  const childCount = isFolder(item)
    ? allFiles.filter(f => f.parentId === item.id && !f.trashed).length
    : 0;
  const sizeOrFolderLabel = isFolder(item)
    ? `${childCount} ${childCount === 1 ? 'item' : 'items'}`
    : formatBytes(item.size);

  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('text/plain', item.id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (isFolder(item)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      setIsDropTarget(true);
    }
  };

  const handleDragLeave = () => {
    if (isFolder(item)) {
      setIsDropTarget(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    if (isFolder(item)) {
      e.preventDefault();
      setIsDropTarget(false);
      const draggedId = e.dataTransfer.getData('text/plain');
      if (draggedId && draggedId !== item.id && onMoveItemToFolder) {
        onMoveItemToFolder(draggedId, item.id);
      }
    }
  };

  const colorTagDot = item.colorTag && COLOR_TAG_CLASSES[item.colorTag] ? (
    <span
      className={`w-2 h-2 rounded-full shrink-0 ${COLOR_TAG_CLASSES[item.colorTag]}`}
      title={`Tag: ${item.colorTag}`}
    />
  ) : null;

  const hasValidThumbnail = Boolean(thumbnailUrl && !thumbnailFailed);

  // 1. LIST VIEW
  if (viewMode === 'list') {
    return (
      <div
        id={`file-item-${item.id}`}
        draggable={!isRenaming}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleCardClick}
        onDoubleClick={handleCardDoubleClick}
        onContextMenu={(e) => onContextMenu(item, e)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchMove={handleTouchMove}
        className={`group flex items-center justify-between px-3 py-2 rounded-lg text-xs select-none transition-colors cursor-pointer border min-h-[54px] ${
          isDropTarget
            ? 'ring-2 ring-emerald-400 bg-emerald-950/50 border-emerald-500/70'
            : isSelected
            ? 'bg-zinc-800/90 text-white border-sky-500/60'
            : 'bg-zinc-900/30 hover:bg-zinc-900 text-zinc-200 border-transparent hover:border-zinc-800'
        }`}
      >
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <button
            id={`checkbox-item-${item.id}`}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect(item, e);
            }}
            className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center shrink-0 hover:bg-zinc-800/60 transition-colors"
            title={isSelected ? 'Deselect item' : 'Select item'}
            aria-label={isSelected ? 'Deselect item' : 'Select item'}
          >
            <span className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
              isSelected
                ? 'bg-sky-500 border-sky-500 text-white'
                : 'border-zinc-600 bg-zinc-950'
            }`}>
              {isSelected && <Check className="w-3.5 h-3.5 stroke-[3] animate-checkmark-pop" />}
            </span>
          </button>

          <div className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center overflow-hidden ${hasValidThumbnail ? 'bg-zinc-950' : getIconSurfaceClass()}`}>
            {hasValidThumbnail ? (
              <img
                src={thumbnailUrl!}
                alt={item.name}
                referrerPolicy="no-referrer"
                onError={() => setThumbnailFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              renderIcon('w-4 h-4')
            )}
          </div>

          <div className="min-w-0 flex-1 mr-2">
            {isRenaming ? (
              <input
                type="text"
                autoFocus
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onBlur={() => onRenameSubmit(item, renameValue.trim())}
                onKeyDown={handleKeyDown}
                onClick={(e) => e.stopPropagation()}
                className="px-2 py-1 rounded-md bg-zinc-950 border border-sky-500 text-xs text-white outline-none w-full max-w-sm font-mono"
              />
            ) : (
              <div className="flex items-center gap-2 min-w-0">
                {colorTagDot}
                <span className="font-medium text-zinc-100 text-xs sm:text-[13px] truncate">
                  {item.name}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right columns */}
        <div className="flex items-center gap-2 sm:gap-4 text-zinc-400 shrink-0">
          <span className="w-28 text-right text-xs font-mono tabular-nums text-zinc-500 hidden md:inline">
            {formatDate(item.updatedAt)}
          </span>
          <span className="w-16 sm:w-20 text-right font-mono tabular-nums text-xs text-zinc-400 truncate">
            {sizeOrFolderLabel}
          </span>

          <div className="flex items-center justify-end gap-0.5 sm:gap-1 min-w-[76px] sm:min-w-[116px] md:min-w-[156px]">
            {isTextOrCode(item) && (
              <button
                id={`btn-edit-item-${item.id}`}
                onClick={(e) => { e.stopPropagation(); onDoubleClick(item); }}
                className="hidden sm:flex hover-reveal p-2 min-w-[36px] min-h-[36px] rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 items-center justify-center transition-all"
                title="Edit file"
                aria-label="Edit file"
              >
                <Code2 className="w-4 h-4" />
              </button>
            )}

            {isImageOrVideo(item) && (
              <button
                onClick={(e) => { e.stopPropagation(); onDoubleClick(item); }}
                className="hidden sm:flex hover-reveal p-2 min-w-[36px] min-h-[36px] rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 items-center justify-center transition-all"
                title="Preview"
                aria-label="Preview"
              >
                <Eye className="w-4 h-4" />
              </button>
            )}

            {!isFolder(item) && (
              <button
                onClick={(e) => { e.stopPropagation(); onOpenInTab(item); }}
                className="hidden md:flex hover-reveal p-2 min-w-[36px] min-h-[36px] rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 items-center justify-center transition-all"
                title="Open in new tab"
                aria-label="Open in new tab"
              >
                <ExternalLink className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={(e) => { e.stopPropagation(); onToggleFavorite(item, e); }}
              className={`p-2 min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center transition-all ${
                item.favorite
                  ? 'text-amber-400 hover:bg-zinc-800'
                  : 'text-zinc-500 hover-reveal hover:text-zinc-200 hover:bg-zinc-800'
              }`}
              title={item.favorite ? 'Remove star' : 'Star'}
              aria-label={item.favorite ? 'Remove star' : 'Star'}
            >
              <Star className={`w-4 h-4 ${item.favorite ? 'fill-current' : ''}`} />
            </button>

            <button
              onClick={(e) => { e.stopPropagation(); onContextMenu(item, e); }}
              className="p-2 min-w-[36px] min-h-[36px] rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 flex items-center justify-center transition-colors"
              title="More actions"
              aria-label="More actions"
            >
              <MoreVertical className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. GRID VIEW
  return (
    <div
      id={`file-item-${item.id}`}
      draggable={!isRenaming}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={handleCardClick}
      onDoubleClick={handleCardDoubleClick}
      onContextMenu={(e) => onContextMenu(item, e)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchMove={handleTouchMove}
      className={`group relative flex flex-col rounded-xl border transition-all duration-150 ease-out select-none cursor-pointer overflow-hidden hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.985] ${
        isDropTarget
          ? 'ring-2 ring-emerald-400 bg-emerald-950/40 border-emerald-500/70 scale-[1.02]'
          : isSelected
          ? 'bg-zinc-800/90 border-sky-500/70 ring-1 ring-sky-500/30'
          : 'bg-zinc-900/50 hover:bg-zinc-900 border-zinc-800/80 hover:border-zinc-700'
      }`}
    >
      {/* Top Preview Area */}
      <div className={`relative w-full aspect-[4/3] overflow-hidden flex items-center justify-center ${hasValidThumbnail ? 'bg-zinc-950' : getIconSurfaceClass()}`}>
        {hasValidThumbnail ? (
          <>
            <img
              src={thumbnailUrl!}
              alt={item.name}
              referrerPolicy="no-referrer"
              onError={() => setThumbnailFailed(true)}
              className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
            />
            {isVideo(item) && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-black/20">
                <div className="w-9 h-9 rounded-full bg-black/65 backdrop-blur-sm text-white flex items-center justify-center">
                  <Play className="w-4 h-4 fill-white ml-0.5" />
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="transition-transform duration-150 group-hover:scale-105">
            {renderIcon('w-9 h-9 sm:w-10 sm:h-10')}
          </div>
        )}

        {/* Top-left: Checkbox with generous touch target */}
        <button
          id={`checkbox-item-${item.id}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect(item, e);
          }}
          className={`absolute top-1 left-1 w-10 h-10 rounded-lg flex items-center justify-center transition-opacity ${
            isSelected || isSelectMode ? 'opacity-100' : 'hover-reveal'
          }`}
          title={isSelected ? 'Deselect item' : 'Select item'}
          aria-label={isSelected ? 'Deselect item' : 'Select item'}
        >
          <span className={`w-6 h-6 rounded-md flex items-center justify-center border transition-colors shadow-sm ${
            isSelected
              ? 'bg-sky-500 border-sky-500 text-white'
              : 'bg-zinc-950/80 border-zinc-500/90 text-transparent hover:border-white'
          }`}>
            {isSelected && <Check className="w-3.5 h-3.5 stroke-[3] animate-checkmark-pop" />}
          </span>
        </button>

        {/* Top-right: Touch-friendly action buttons */}
        <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
          {isTextOrCode(item) && (
            <button
              id={`grid-btn-edit-${item.id}`}
              onClick={(e) => { e.stopPropagation(); onDoubleClick(item); }}
              className="hidden sm:flex hover-reveal w-9 h-9 rounded-lg bg-zinc-950/80 hover:bg-zinc-900 border border-zinc-700/70 text-zinc-200 items-center justify-center transition-all"
              title="Edit file"
              aria-label="Edit file"
            >
              <Code2 className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); onContextMenu(item, e); }}
            className="w-9 h-9 rounded-lg bg-zinc-950/80 hover:bg-zinc-900 border border-zinc-700/70 text-zinc-200 hover-reveal flex items-center justify-center transition-all"
            title="More actions"
            aria-label="More actions"
          >
            <MoreVertical className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom Info */}
      <div className="p-2.5 sm:p-3 min-w-0">
        {isRenaming ? (
          <input
            type="text"
            autoFocus
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onBlur={() => onRenameSubmit(item, renameValue.trim())}
            onKeyDown={handleKeyDown}
            onClick={(e) => e.stopPropagation()}
            className="px-2 py-0.5 rounded-md bg-zinc-950 border border-sky-500 text-xs text-white outline-none w-full font-mono"
          />
        ) : (
          <div className="flex items-center gap-1.5 min-w-0 mb-0.5">
            {colorTagDot}
            <span className="font-medium text-xs sm:text-[13px] text-zinc-100 truncate flex-1">
              {item.name}
            </span>
            {item.favorite && (
              <Star className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
            )}
          </div>
        )}

        <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 font-mono tabular-nums truncate">
          <span className="shrink-0">{sizeOrFolderLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{formatDate(item.updatedAt)}</span>
        </div>
      </div>
    </div>
  );
};
