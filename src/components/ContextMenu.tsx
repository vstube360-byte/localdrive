import React, { useEffect, useLayoutEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Eye, 
  ExternalLink, 
  Star, 
  Download, 
  Archive, 
  Copy, 
  Scissors,
  Clipboard,
  Edit3, 
  Trash2, 
  RotateCcw, 
  FilePlus,
  FolderPlus,
  Code2,
  Info,
  X
} from 'lucide-react';
import { VFile, ColorTag } from '../types';
import { isImageOrVideo, isZip, isTextOrCode, isHtml } from '../utils/fileUtils';

interface ContextMenuProps {
  x: number;
  y: number;
  isOpen: boolean;
  targetItem: VFile | null;
  selectedItems: VFile[];
  isTrashView: boolean;
  canPaste?: boolean;
  onClose: () => void;
  onPreview: (item: VFile) => void;
  onEdit?: (item: VFile) => void;
  onOpenInTab: (item: VFile) => void;
  onToggleFavorite: (items: VFile[]) => void;
  onSetColorTag?: (items: VFile[], color: ColorTag) => void;
  onDownload: (items: VFile[]) => void;
  onZip: (items: VFile[]) => void;
  onUnzip: (item: VFile) => void;
  onDuplicate: (items: VFile[]) => void;
  onCopy?: (items: VFile[]) => void;
  onCut?: (items: VFile[]) => void;
  onPaste?: () => void;
  onGetInfo?: (item: VFile) => void;
  onRename: (item: VFile) => void;
  onDelete: (items: VFile[], permanent?: boolean) => void;
  onRestore: (items: VFile[]) => void;
  onNewFile?: () => void;
  onNewFolder?: () => void;
}

const COLOR_SWATCHES: { id: Exclude<ColorTag, null>; label: string; className: string }[] = [
  { id: 'red', label: 'Red', className: 'bg-rose-500' },
  { id: 'orange', label: 'Orange', className: 'bg-orange-500' },
  { id: 'yellow', label: 'Yellow', className: 'bg-amber-400' },
  { id: 'green', label: 'Green', className: 'bg-emerald-500' },
  { id: 'blue', label: 'Blue', className: 'bg-sky-500' },
  { id: 'purple', label: 'Purple', className: 'bg-purple-500' },
  { id: 'pink', label: 'Pink', className: 'bg-pink-500' },
];

export const ContextMenu: React.FC<ContextMenuProps> = ({
  x,
  y,
  isOpen,
  targetItem,
  selectedItems,
  isTrashView,
  canPaste = false,
  onClose,
  onPreview,
  onEdit,
  onOpenInTab,
  onToggleFavorite,
  onSetColorTag,
  onDownload,
  onZip,
  onUnzip,
  onDuplicate,
  onCopy,
  onCut,
  onPaste,
  onGetInfo,
  onRename,
  onDelete,
  onRestore,
  onNewFile,
  onNewFolder,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({ top: y, left: x });

  useLayoutEffect(() => {
    if (isOpen && menuRef.current) {
      const rect = menuRef.current.getBoundingClientRect();
      const padding = 10;
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      let left = x;
      let top = y;

      if (left + rect.width > viewportWidth - padding) {
        left = viewportWidth - rect.width - padding;
      }
      if (left < padding) left = padding;

      if (top + rect.height > viewportHeight - padding) {
        top = Math.max(padding, viewportHeight - rect.height - padding);
      }
      if (top < padding) top = padding;

      setMenuPos({ top, left });
    }
  }, [isOpen, x, y, targetItem, selectedItems]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const activeItems = selectedItems.length > 0 ? selectedItems : targetItem ? [targetItem] : [];
  const singleItem = activeItems.length === 1 ? activeItems[0] : null;
  const isMultiple = activeItems.length > 1;
  const sharedColorTag = activeItems.length > 0 && activeItems.every(i => i.colorTag === activeItems[0].colorTag)
    ? activeItems[0].colorTag || null
    : null;

  const isBlankMenu = !targetItem && activeItems.length === 0;

  return (
    <AnimatePresence>
      {isOpen && isBlankMenu && (
        <motion.div
          key="context-blank"
          id="context-menu-blank"
          ref={menuRef}
          initial={{ opacity: 0, scale: 0.94, y: -4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: -2 }}
          transition={{ duration: 0.13, ease: [0.16, 1, 0.3, 1] }}
          className="fixed z-50 min-w-[220px] max-h-[calc(100dvh-24px)] overflow-y-auto bg-zinc-900/98 backdrop-blur-xl border border-zinc-800 rounded-xl shadow-2xl py-1.5 text-xs text-zinc-200 divide-y divide-zinc-800 select-none origin-top-left"
          style={{ top: `${menuPos.top}px`, left: `${menuPos.left}px` }}
        >
        <div className="py-1">
          {onNewFolder && (
            <button
              id="context-btn-new-folder"
              onClick={() => { onClose(); onNewFolder(); }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2.5 hover:bg-zinc-800 text-left min-h-[42px] transition-colors"
            >
              <FolderPlus className="w-4 h-4 text-amber-400" />
              <span>New folder</span>
            </button>
          )}

          {onNewFile && (
            <button
              id="context-btn-new-file"
              onClick={() => { onClose(); onNewFile(); }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2.5 hover:bg-zinc-800 text-left min-h-[42px] transition-colors"
            >
              <FilePlus className="w-4 h-4 text-sky-400" />
              <span>New file</span>
            </button>
          )}
        </div>

        {onPaste && (
          <div className="py-1">
            <button
              id="context-btn-paste-blank"
              onClick={() => { onClose(); onPaste(); }}
              disabled={!canPaste}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left min-h-[42px] transition-colors ${
                canPaste ? 'hover:bg-zinc-800 text-zinc-100' : 'text-zinc-600 cursor-not-allowed'
              }`}
            >
              <Clipboard className="w-4 h-4 text-emerald-400" />
              <span>Paste</span>
            </button>
          </div>
        )}
        </motion.div>
      )}

      {isOpen && !isBlankMenu && (
        <motion.div
          key="context-item"
          id="context-menu-item"
          ref={menuRef}
          initial={{ opacity: 0, scale: 0.94, y: -4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: -2 }}
          transition={{ duration: 0.13, ease: [0.16, 1, 0.3, 1] }}
          className="fixed z-50 min-w-[232px] max-h-[calc(100dvh-24px)] overflow-y-auto bg-zinc-900/98 backdrop-blur-xl border border-zinc-800 rounded-xl shadow-2xl py-1.5 text-xs text-zinc-200 divide-y divide-zinc-800 select-none origin-top-left"
          style={{ top: `${menuPos.top}px`, left: `${menuPos.left}px` }}
        >
      {isTrashView ? (
        <div className="py-1">
          <button
            id="context-btn-restore"
            onClick={() => { onClose(); onRestore(activeItems); }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 hover:bg-zinc-800 text-left min-h-[42px] transition-colors text-zinc-100"
          >
            <RotateCcw className="w-4 h-4 text-sky-400" />
            <span>Restore {isMultiple ? `(${activeItems.length})` : ''}</span>
          </button>
          <button
            id="context-btn-delete-perm"
            onClick={() => { onClose(); onDelete(activeItems, true); }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 hover:bg-rose-950/60 text-rose-300 text-left min-h-[42px] transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            <span>Delete permanently</span>
          </button>
        </div>
      ) : (
        <>
          {/* Open & Preview */}
          <div className="py-1">
            {singleItem && onEdit && isTextOrCode(singleItem) && (
              <button
                id="context-btn-edit-code"
                onClick={() => { onClose(); onEdit(singleItem); }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-zinc-800 text-left min-h-[44px] transition-colors text-white font-medium"
              >
                <Code2 className="w-4 h-4 text-violet-400" />
                <span>Edit file</span>
              </button>
            )}

            {singleItem && (isImageOrVideo(singleItem) || isHtml(singleItem)) && (
              <button
                id="context-btn-preview"
                onClick={() => { onClose(); onPreview(singleItem); }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-zinc-800 text-left min-h-[44px] transition-colors text-zinc-200"
              >
                <Eye className="w-4 h-4 text-emerald-400" />
                <span>Preview {isHtml(singleItem) ? 'live page' : (singleItem.mimeType?.startsWith('image') ? 'image' : 'video')}</span>
              </button>
            )}

            {singleItem && (
              <button
                id="context-btn-open-tab"
                onClick={() => { onClose(); onOpenInTab(singleItem); }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-zinc-800 text-left min-h-[44px] transition-colors text-zinc-200"
              >
                <ExternalLink className="w-4 h-4 text-zinc-400" />
                <span>Open in new tab</span>
              </button>
            )}

            {singleItem && isZip(singleItem) && (
              <button
                id="context-btn-unzip"
                onClick={() => { onClose(); onUnzip(singleItem); }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-zinc-800 text-zinc-100 text-left min-h-[44px] transition-colors font-medium"
              >
                <Archive className="w-4 h-4 text-amber-400" />
                <span>Extract ZIP</span>
              </button>
            )}

            {singleItem && onGetInfo && (
              <button
                id="context-btn-get-info"
                onClick={() => { onClose(); onGetInfo(singleItem); }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-zinc-800 text-left min-h-[44px] transition-colors text-zinc-200"
              >
                <Info className="w-4 h-4 text-sky-400" />
                <span>Properties</span>
              </button>
            )}
          </div>

          {/* Color Tag Swatches */}
          {onSetColorTag && (
            <div className="px-3.5 py-3">
              <div className="text-[11px] font-medium text-zinc-500 mb-2.5">
                Tag
              </div>
              <div className="flex items-center justify-between gap-1">
                {COLOR_SWATCHES.map(swatch => {
                  const isActive = sharedColorTag === swatch.id;
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      onClick={() => {
                        onSetColorTag(activeItems, isActive ? null : swatch.id);
                        onClose();
                      }}
                      title={isActive ? `Remove ${swatch.label} tag` : `Tag ${swatch.label}`}
                      aria-label={isActive ? `Remove ${swatch.label} tag` : `Tag ${swatch.label}`}
                      className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-zinc-800/70 transition-colors"
                    >
                      <span className={`w-5 h-5 rounded-full ${swatch.className} ${
                        isActive ? 'ring-2 ring-white ring-offset-2 ring-offset-zinc-900' : ''
                      }`} />
                    </button>
                  );
                })}
                {sharedColorTag && (
                  <button
                    type="button"
                    onClick={() => {
                      onSetColorTag(activeItems, null);
                      onClose();
                    }}
                    title="Clear tag"
                    aria-label="Clear tag"
                    className="w-8 h-8 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white flex items-center justify-center"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Clipboard */}
          <div className="py-1">
            {onCopy && (
              <button
                id="context-btn-copy"
                onClick={() => { onClose(); onCopy(activeItems); }}
                className="w-full flex items-center justify-between px-3.5 py-2 hover:bg-zinc-800 text-left min-h-[44px] transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Copy className="w-4 h-4 text-zinc-400" />
                  <span>Copy {isMultiple ? `(${activeItems.length})` : ''}</span>
                </span>
                <span className="text-[11px] font-mono text-zinc-500">Ctrl+C</span>
              </button>
            )}

            {onCut && (
              <button
                id="context-btn-cut"
                onClick={() => { onClose(); onCut(activeItems); }}
                className="w-full flex items-center justify-between px-3.5 py-2 hover:bg-zinc-800 text-left min-h-[44px] transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Scissors className="w-4 h-4 text-zinc-400" />
                  <span>Cut {isMultiple ? `(${activeItems.length})` : ''}</span>
                </span>
                <span className="text-[11px] font-mono text-zinc-500">Ctrl+X</span>
              </button>
            )}

            {onPaste && (
              <button
                id="context-btn-paste"
                onClick={() => { onClose(); onPaste(); }}
                disabled={!canPaste}
                className={`w-full flex items-center justify-between px-3.5 py-2 text-left min-h-[44px] transition-colors ${
                  canPaste ? 'hover:bg-zinc-800 text-zinc-100' : 'text-zinc-600 cursor-not-allowed'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Clipboard className="w-4 h-4 text-emerald-400" />
                  <span>Paste</span>
                </span>
                <span className="text-[11px] font-mono text-zinc-500">Ctrl+V</span>
              </button>
            )}

            <button
              id="context-btn-duplicate"
              onClick={() => { onClose(); onDuplicate(activeItems); }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-zinc-800 text-left min-h-[44px] transition-colors"
            >
              <Copy className="w-4 h-4 text-zinc-500" />
              <span>Duplicate</span>
            </button>
          </div>

          {/* Archive & Download */}
          <div className="py-1">
            <button
              id="context-btn-zip"
              onClick={() => { onClose(); onZip(activeItems); }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-zinc-800 text-left min-h-[44px] transition-colors"
            >
              <Archive className="w-4 h-4 text-amber-400" />
              <span>Compress to ZIP {isMultiple ? `(${activeItems.length})` : ''}</span>
            </button>

            <button
              id="context-btn-download"
              onClick={() => { onClose(); onDownload(activeItems); }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-zinc-800 text-left min-h-[44px] transition-colors"
            >
              <Download className="w-4 h-4 text-sky-400" />
              <span>Download {isMultiple ? 'as ZIP' : ''}</span>
            </button>
          </div>

          {/* Star, Rename, Delete */}
          <div className="py-1">
            <button
              id="context-btn-star"
              onClick={() => { onClose(); onToggleFavorite(activeItems); }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-zinc-800 text-left min-h-[44px] transition-colors"
            >
              <Star className="w-4 h-4 text-amber-400" />
              <span>{activeItems.every(i => i.favorite) ? 'Remove star' : 'Star'}</span>
            </button>

            {singleItem && (
              <button
                id="context-btn-rename"
                onClick={() => { onClose(); onRename(singleItem); }}
                className="w-full flex items-center justify-between px-3.5 py-2 hover:bg-zinc-800 text-left min-h-[44px] transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Edit3 className="w-4 h-4 text-zinc-400" />
                  <span>Rename</span>
                </span>
                <span className="text-[11px] font-mono text-zinc-500">F2</span>
              </button>
            )}

            <button
              id="context-btn-trash"
              onClick={() => { onClose(); onDelete(activeItems, true); }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-rose-950/60 text-rose-300 text-left min-h-[40px] transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete permanently</span>
            </button>
          </div>
        </>
      )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
