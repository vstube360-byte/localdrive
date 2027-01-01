import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Download, 
  ExternalLink, 
  Maximize2, 
  Minimize2, 
  ZoomIn, 
  ZoomOut, 
  RotateCw, 
  Image as ImageIcon,
  Video,
  Globe,
  Monitor,
  Tablet,
  Smartphone,
  Trash2,
  RefreshCw,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { VFile } from '../types';
import { 
  formatBytes, 
  isImage, 
  isVideo,
  isHtml,
  isImageOrVideo
} from '../utils/fileUtils';

interface PreviewModalProps {
  file: VFile | null;
  items?: VFile[];
  onNavigate?: (file: VFile) => void;
  onClose: () => void;
  onDelete?: (file: VFile) => void;
}

export const PreviewModal: React.FC<PreviewModalProps> = ({
  file,
  items = [],
  onNavigate,
  onClose,
  onDelete,
}) => {
  const [mediaBlobUrl, setMediaBlobUrl] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [imageError, setImageError] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const [zoom, setZoom] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);
  const [navDirection, setNavDirection] = useState<number>(1);

  const [viewportMode, setViewportMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [iframeKey, setIframeKey] = useState<number>(0);

  const blobUrlRef = useRef<string | null>(null);
  const externalRevokeTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const galleryItems = useMemo(
    () => items.filter(f => isImageOrVideo(f) || isHtml(f)),
    [items]
  );

  const currentIndex = useMemo(() => {
    if (!file) return -1;
    return galleryItems.findIndex(f => f.id === file.id);
  }, [file, galleryItems]);

  const hasGalleryNav = Boolean(onNavigate && galleryItems.length > 1 && currentIndex !== -1);

  const goPrev = () => {
    if (!hasGalleryNav || !onNavigate) return;
    setNavDirection(-1);
    const prevIdx = (currentIndex - 1 + galleryItems.length) % galleryItems.length;
    onNavigate(galleryItems[prevIdx]);
  };

  const goNext = () => {
    if (!hasGalleryNav || !onNavigate) return;
    setNavDirection(1);
    const nextIdx = (currentIndex + 1) % galleryItems.length;
    onNavigate(galleryItems[nextIdx]);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!hasGalleryNav || zoom > 1.05 || e.touches.length !== 1) return;
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current || !hasGalleryNav || zoom > 1.05 || e.changedTouches.length !== 1) {
      touchStartRef.current = null;
      return;
    }
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  const cleanupCreatedBlob = () => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cleanupCreatedBlob();
      externalRevokeTimersRef.current.forEach(clearTimeout);
      externalRevokeTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (!file || (!isImageOrVideo(file) && !isHtml(file))) {
      cleanupCreatedBlob();
      setMediaBlobUrl('');
      return;
    }

    setLoading(true);
    setImageError(false);
    setZoom(1);
    setRotation(0);
    cleanupCreatedBlob();

    if (isHtml(file)) {
      setLoading(false);
      return;
    }

    try {
      let blob = file.blob;
      if (!blob && file.textContent !== undefined) {
        blob = new Blob([file.textContent], { type: file.mimeType });
      }
      if (blob) {
        const directUrl = URL.createObjectURL(blob);
        blobUrlRef.current = directUrl;
        setMediaBlobUrl(directUrl);
      } else {
        setMediaBlobUrl('');
      }
    } catch (err) {
      console.error('Failed to load media preview', err);
      setImageError(true);
    } finally {
      setLoading(false);
    }

    return () => cleanupCreatedBlob();
  }, [file]);

  useEffect(() => {
    if (!file) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && hasGalleryNav && onNavigate) {
        setNavDirection(-1);
        const prevIdx = (currentIndex - 1 + galleryItems.length) % galleryItems.length;
        onNavigate(galleryItems[prevIdx]);
      } else if (e.key === 'ArrowRight' && hasGalleryNav && onNavigate) {
        setNavDirection(1);
        const nextIdx = (currentIndex + 1) % galleryItems.length;
        onNavigate(galleryItems[nextIdx]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [file, onClose, hasGalleryNav, currentIndex, galleryItems, onNavigate]);

  const handleDownload = () => {
    if (!file) return;
    let blob = file.blob;
    if (!blob && file.textContent !== undefined) {
      blob = new Blob([file.textContent], { type: file.mimeType || (isHtml(file) ? 'text/html' : undefined) });
    }
    if (!blob) return;

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const vsiteUrl = file && isHtml(file)
    ? `/__vsite__/${file.parentId || '__root__'}/${encodeURIComponent(file.name)}`
    : '';

  const handleOpenInNewTab = () => {
    if (!file) return;
    const a = document.createElement('a');
    a.target = '_blank';
    a.rel = 'noopener noreferrer';

    if (isHtml(file)) {
      a.href = vsiteUrl;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }

    let blob = file.blob;
    if (!blob && file.textContent !== undefined) {
      blob = new Blob([file.textContent], { type: file.mimeType });
    }
    if (blob) {
      const url = URL.createObjectURL(blob);
      a.href = url;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      const timer = setTimeout(() => URL.revokeObjectURL(url), 60_000);
      externalRevokeTimersRef.current.push(timer);
    }
  };

  const handleDeleteCurrent = () => {
    if (!file) return;
    if (onDelete) onDelete(file);
    onClose();
  };

  const canRender = Boolean(file && (isImageOrVideo(file) || isHtml(file)));

  return (
    <AnimatePresence>
    {canRender && file && (
    <motion.div
      key="preview-backdrop"
      id="preview-modal-backdrop"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-50 bg-black/88 backdrop-blur-sm flex items-center justify-center p-0 sm:p-4"
    >
      <motion.div
        key="preview-container"
        id="preview-modal-container"
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className={`bg-zinc-950 border border-zinc-800 flex flex-col shadow-2xl overflow-hidden ${
          isFullscreen
            ? 'w-full h-full rounded-none border-0 safe-pt safe-pb'
            : 'w-full max-w-5xl h-full sm:h-[88dvh] rounded-none sm:rounded-2xl safe-pt safe-pb sm:pt-0 sm:pb-0'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-3 sm:px-4 py-2.5 bg-zinc-950 border-b border-zinc-800 shrink-0 gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 shrink-0">
              {isHtml(file) ? (
                <Globe className="w-4 h-4 text-emerald-400" />
              ) : isImage(file) ? (
                <ImageIcon className="w-4 h-4 text-emerald-400" />
              ) : (
                <Video className="w-4 h-4 text-rose-400" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-semibold text-zinc-100 truncate">
                {file.name}
              </h2>
              <p className="text-[11px] text-zinc-500 truncate font-mono tabular-nums">
                {hasGalleryNav && `${currentIndex + 1} / ${galleryItems.length} · `}
                {isHtml(file) && 'Live preview · '}
                {formatBytes(file.size)} · {file.mimeType || 'text/html'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {isHtml(file) && (
              <div className="hidden md:flex items-center gap-0.5 bg-zinc-900 border border-zinc-800 rounded-lg p-0.5 mr-1">
                <button
                  onClick={() => setViewportMode('desktop')}
                  className={`p-1.5 rounded-md transition-colors ${viewportMode === 'desktop' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-white'}`}
                  title="Desktop view"
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setViewportMode('tablet')}
                  className={`p-1.5 rounded-md transition-colors ${viewportMode === 'tablet' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-white'}`}
                  title="Tablet view (768px)"
                >
                  <Tablet className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setViewportMode('mobile')}
                  className={`p-1.5 rounded-md transition-colors ${viewportMode === 'mobile' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-white'}`}
                  title="Mobile view (375px)"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setIframeKey(k => k + 1)}
                  className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
                  title="Reload preview"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              id="preview-btn-open-tab"
              onClick={handleOpenInNewTab}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold min-h-[40px] whitespace-nowrap shrink-0 transition-colors"
              title="Open in new tab"
            >
              <ExternalLink className="w-4 h-4" />
              <span className="hidden sm:inline">Open in tab</span>
            </button>

            <button
              id="preview-btn-download"
              onClick={handleDownload}
              className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 min-w-[40px] min-h-[40px] flex items-center justify-center transition-colors"
              title="Download"
            >
              <Download className="w-4 h-4" />
            </button>

            {onDelete && (
              <button
                id="preview-btn-delete"
                onClick={handleDeleteCurrent}
                className="p-2 rounded-lg text-zinc-400 hover:text-rose-300 hover:bg-rose-950/60 min-w-[40px] min-h-[40px] flex items-center justify-center transition-colors"
                title="Delete permanently"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}

            <button
              id="preview-btn-fullscreen"
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="hidden sm:flex p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 min-w-[40px] min-h-[40px] items-center justify-center transition-colors"
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              id="preview-btn-close"
              onClick={onClose}
              className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 min-w-[40px] min-h-[40px] flex items-center justify-center transition-colors"
              title="Close (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div
          className="flex-1 overflow-hidden bg-zinc-950 relative flex items-center justify-center"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {/* Gallery Prev / Next Arrows */}
          {hasGalleryNav && (
            <>
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous item"
                title="Previous (←)"
                className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700/80 text-zinc-100 flex items-center justify-center shadow-lg transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next item"
                title="Next (→)"
                className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700/80 text-zinc-100 flex items-center justify-center shadow-lg transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          {loading ? (
            <div className="flex flex-col items-center gap-2 text-zinc-400">
              <RefreshCw className="w-5 h-5 animate-spin text-zinc-200" />
              <p className="text-xs">Loading preview...</p>
            </div>
          ) : isHtml(file) ? (
            <div className="w-full h-full flex flex-col items-center justify-center bg-zinc-900/50 p-2 sm:p-4">
              <div
                className={`h-full bg-white rounded-xl overflow-hidden shadow-2xl border border-zinc-800 transition-all duration-200 ${
                  viewportMode === 'mobile'
                    ? 'w-[375px] max-h-[667px]'
                    : viewportMode === 'tablet'
                    ? 'w-[768px] max-h-[1024px]'
                    : 'w-full h-full'
                }`}
              >
                <iframe
                  key={iframeKey}
                  src={vsiteUrl}
                  title={file.name}
                  className="w-full h-full border-0"
                />
              </div>
            </div>
          ) : isImage(file) ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-2 sm:p-4 relative overflow-hidden select-none">
              <div className="absolute bottom-4 sm:bottom-5 z-20 flex items-center gap-0.5 bg-zinc-900/95 border border-zinc-700/80 rounded-xl px-2 py-1 shadow-xl text-zinc-200 text-xs">
                <button
                  onClick={() => setZoom(z => Math.max(0.2, +(z - 0.2).toFixed(1)))}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center hover:text-white rounded-lg hover:bg-zinc-800"
                  title="Zoom out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="font-mono tabular-nums text-xs px-1.5 min-w-[46px] text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  onClick={() => setZoom(z => Math.min(4, +(z + 0.2).toFixed(1)))}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center hover:text-white rounded-lg hover:bg-zinc-800"
                  title="Zoom in"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <div className="w-px h-5 bg-zinc-700 mx-1" />
                <button
                  onClick={() => setRotation(r => (r + 90) % 360)}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center hover:text-white rounded-lg hover:bg-zinc-800"
                  title="Rotate 90°"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
                <button
                  onClick={() => { setZoom(1); setRotation(0); }}
                  className="text-xs px-3 min-h-[40px] rounded-lg hover:bg-zinc-800 text-zinc-300 hover:text-white"
                >
                  Reset
                </button>
              </div>

              <div className="w-full h-full flex items-center justify-center overflow-auto touch-scroll">
                {imageError || !mediaBlobUrl ? (
                  <div className="flex flex-col items-center gap-2 text-zinc-400">
                    <ImageIcon className="w-10 h-10 text-zinc-600" />
                    <p className="text-xs">Could not display this image preview.</p>
                  </div>
                ) : (
                  <AnimatePresence mode="wait" initial={false}>
                  <motion.img
                    key={file.id}
                    src={mediaBlobUrl}
                    alt={file.name}
                    referrerPolicy="no-referrer"
                    onError={() => setImageError(true)}
                    initial={{ opacity: 0, x: navDirection * 24 }}
                    animate={{ opacity: 1, x: 0, scale: zoom, rotate: rotation }}
                    exit={{ opacity: 0, x: navDirection * -24 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="max-w-full max-h-full object-contain rounded-lg"
                  />
                  </AnimatePresence>
                )}
              </div>
            </div>
          ) : isVideo(file) ? (
            <div className="w-full h-full flex items-center justify-center p-2 sm:p-8">
              <video
                id="preview-video-player"
                controls
                autoPlay
                src={mediaBlobUrl}
                className="max-w-full max-h-full rounded-xl border border-zinc-800 shadow-2xl"
              />
            </div>
          ) : null}
        </div>
      </motion.div>
    </motion.div>
    )}
    </AnimatePresence>
  );
};
