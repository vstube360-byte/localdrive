import React, { useState, useEffect, useRef, useMemo, useCallback, useLayoutEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Save, 
  Download, 
  Copy, 
  Check, 
  Search, 
  Maximize2, 
  Minimize2, 
  WrapText, 
  Type, 
  ExternalLink, 
  Sparkles,
  AlertTriangle,
  FileText,
  Code2,
  Replace,
  ChevronUp,
  ChevronDown,
  Eye
} from 'lucide-react';
import { VFile } from '../types';
import { 
  getFileExtension, 
  formatBytes, 
  readBlobAsText,
  downloadVirtualFile
} from '../utils/fileUtils';
import { highlightCodeToHtml } from '../utils/syntaxHighlight';

interface CodeEditorModalProps {
  file: VFile | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (file: VFile, newContent: string) => Promise<void> | void;
  onOpenInTab?: (file: VFile) => void;
}

export const CodeEditorModal: React.FC<CodeEditorModalProps> = ({
  file,
  isOpen,
  onClose,
  onSave,
  onOpenInTab,
}) => {
  const [content, setContent] = useState<string>('');
  const [initialContent, setInitialContent] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [fontSize, setFontSize] = useState<'xs' | 'sm' | 'base'>('sm');
  const [wordWrap, setWordWrap] = useState<boolean>(false);
  const [showUnsavedPrompt, setShowUnsavedPrompt] = useState<boolean>(false);
  const [formatError, setFormatError] = useState<string | null>(null);
  const [showHtmlPreview, setShowHtmlPreview] = useState<boolean>(false);

  // Search state
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [replaceQuery, setReplaceQuery] = useState<string>('');
  const [activeMatchIndex, setActiveMatchIndex] = useState<number>(0);
  const [cursorLine, setCursorLine] = useState<number>(1);
  const [cursorCol, setCursorCol] = useState<number>(1);

  // Word-wrap-safe line heights
  const [lineHeights, setLineHeights] = useState<number[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLPreElement>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const editorWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen || !file) {
      setContent('');
      setInitialContent('');
      setIsLoading(false);
      setShowUnsavedPrompt(false);
      setIsSearchOpen(false);
      setShowHtmlPreview(false);
      setFormatError(null);
      setActiveMatchIndex(0);
      return;
    }

    let isMounted = true;
    setIsLoading(true);
    setShowHtmlPreview(false);

    const loadContent = async () => {
      try {
        let text = '';
        if (file.textContent !== undefined) {
          text = file.textContent;
        } else if (file.blob) {
          text = await readBlobAsText(file.blob);
        }
        if (isMounted) {
          setContent(text);
          setInitialContent(text);
          setIsLoading(false);
        }
      } catch (err) {
        console.error('Failed to read file content:', err);
        if (isMounted) {
          setContent('');
          setInitialContent('');
          setIsLoading(false);
        }
      }
    };

    loadContent();

    return () => {
      isMounted = false;
    };
  }, [file, isOpen]);

  const isDirty = useMemo(() => content !== initialContent, [content, initialContent]);

  const extension = useMemo(() => {
    return file ? getFileExtension(file.name).toLowerCase() : '';
  }, [file]);

  const isHtmlFile = extension === 'html' || extension === 'htm';

  const languageLabel = useMemo(() => {
    const map: Record<string, string> = {
      js: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript',
      ts: 'TypeScript', mts: 'TypeScript', tsx: 'TypeScript React',
      jsx: 'JavaScript React', json: 'JSON', html: 'HTML', htm: 'HTML',
      css: 'CSS', md: 'Markdown', markdown: 'Markdown', py: 'Python',
      sh: 'Shell', bash: 'Shell', sql: 'SQL', yaml: 'YAML', yml: 'YAML',
      xml: 'XML', svg: 'SVG', env: 'Env Config', csv: 'CSV', txt: 'Plain Text',
    };
    return map[extension] || (extension ? extension.toUpperCase() : 'Text');
  }, [extension]);

  const lines = useMemo(() => content.split('\n'), [content]);
  const lineCount = lines.length;
  const charCount = content.length;

  const highlightedHtml = useMemo(() => {
    // Trailing newline keeps highlight height aligned with textarea
    return highlightCodeToHtml(content, extension) + '\n';
  }, [content, extension]);

  // All search match start indices
  const matchIndices = useMemo(() => {
    if (!searchQuery) return [];
    const lowerContent = content.toLowerCase();
    const lowerQuery = searchQuery.toLowerCase();
    const indices: number[] = [];
    let pos = 0;
    while (pos < lowerContent.length) {
      const idx = lowerContent.indexOf(lowerQuery, pos);
      if (idx === -1) break;
      indices.push(idx);
      pos = idx + Math.max(1, lowerQuery.length);
    }
    return indices;
  }, [content, searchQuery]);

  useEffect(() => {
    if (matchIndices.length === 0) {
      setActiveMatchIndex(0);
    } else if (activeMatchIndex >= matchIndices.length) {
      setActiveMatchIndex(0);
    }
  }, [matchIndices.length, activeMatchIndex]);

  // Measure visual line heights when wordWrap is enabled so gutter aligns accurately
  const measureLineHeights = useCallback(() => {
    if (!wordWrap || !mirrorRef.current || !textareaRef.current) {
      setLineHeights([]);
      return;
    }
    const taWidth = textareaRef.current.clientWidth;
    if (taWidth <= 0) return;
    mirrorRef.current.style.width = `${taWidth}px`;
    const children = mirrorRef.current.children;
    const heights: number[] = [];
    for (let i = 0; i < children.length; i++) {
      heights.push((children[i] as HTMLElement).getBoundingClientRect().height);
    }
    setLineHeights(heights);
  }, [wordWrap]);

  useLayoutEffect(() => {
    if (!isOpen || isLoading) return;
    measureLineHeights();
  }, [isOpen, isLoading, content, wordWrap, fontSize, isFullscreen, showHtmlPreview, measureLineHeights]);

  useEffect(() => {
    if (!wordWrap || !editorWrapRef.current) return;
    const observer = new ResizeObserver(() => measureLineHeights());
    observer.observe(editorWrapRef.current);
    return () => observer.disconnect();
  }, [wordWrap, measureLineHeights]);

  const handleSave = useCallback(async () => {
    if (!file) return;
    setIsSaving(true);
    try {
      await onSave(file, content);
      setInitialContent(content);
      setFormatError(null);
    } catch (err) {
      console.error('Error saving file:', err);
    } finally {
      setIsSaving(false);
    }
  }, [file, content, onSave]);

  const handleSaveAndClose = async () => {
    await handleSave();
    onClose();
  };

  const handleRequestClose = () => {
    if (isDirty) {
      setShowUnsavedPrompt(true);
    } else {
      onClose();
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleDownload = () => {
    if (!file) return;
    const blob = new Blob([content], { type: file.mimeType || 'text/plain' });
    downloadVirtualFile({ ...file, blob, size: blob.size });
  };

  const handleFormatJson = () => {
    try {
      const formatted = JSON.stringify(JSON.parse(content), null, 2);
      setContent(formatted);
      setFormatError(null);
    } catch {
      setFormatError('Invalid JSON format: unable to prettify.');
      setTimeout(() => setFormatError(null), 3000);
    }
  };

  const handleScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = ta.scrollTop;
    }
    if (highlightRef.current) {
      highlightRef.current.scrollTop = ta.scrollTop;
      highlightRef.current.scrollLeft = ta.scrollLeft;
    }
  };

  const updateCursorPosition = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    const textBefore = content.substring(0, ta.selectionStart);
    const lineList = textBefore.split('\n');
    setCursorLine(lineList.length);
    setCursorCol(lineList[lineList.length - 1].length + 1);
  };

  const selectMatch = (index: number) => {
    if (!textareaRef.current || matchIndices.length === 0) return;
    const normalized = ((index % matchIndices.length) + matchIndices.length) % matchIndices.length;
    setActiveMatchIndex(normalized);
    const start = matchIndices[normalized];
    textareaRef.current.focus();
    textareaRef.current.setSelectionRange(start, start + searchQuery.length);
    const textBefore = content.substring(0, start);
    const lineList = textBefore.split('\n');
    setCursorLine(lineList.length);
    setCursorCol(lineList[lineList.length - 1].length + 1);
  };

  const handleFindNext = () => selectMatch(activeMatchIndex + 1);
  const handleFindPrev = () => selectMatch(activeMatchIndex - 1);

  const handleReplaceOne = () => {
    if (!searchQuery || !textareaRef.current) return;
    const start = textareaRef.current.selectionStart;
    const end = textareaRef.current.selectionEnd;
    const selected = content.substring(start, end);

    if (selected.toLowerCase() === searchQuery.toLowerCase()) {
      const newText = content.substring(0, start) + replaceQuery + content.substring(end);
      setContent(newText);
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
          textareaRef.current.setSelectionRange(start, start + replaceQuery.length);
        }
      }, 0);
    } else {
      handleFindNext();
    }
  };

  const handleReplaceAll = () => {
    if (!searchQuery) return;
    const regex = new RegExp(searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    setContent(content.replace(regex, replaceQuery));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      handleSave();
      return;
    }

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      setIsSearchOpen(true);
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const ta = textareaRef.current;
      if (!ta) return;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;

      if (!e.shiftKey) {
        const newText = content.substring(0, start) + '  ' + content.substring(end);
        setContent(newText);
        setTimeout(() => {
          ta.selectionStart = ta.selectionEnd = start + 2;
          updateCursorPosition();
        }, 0);
      } else {
        const before = content.substring(0, start);
        if (before.endsWith('  ')) {
          const newText = content.substring(0, start - 2) + content.substring(end);
          setContent(newText);
          setTimeout(() => {
            ta.selectionStart = ta.selectionEnd = Math.max(0, start - 2);
            updateCursorPosition();
          }, 0);
        }
      }
    }

    if (e.key === 'Enter') {
      const ta = textareaRef.current;
      if (!ta) return;
      const pos = ta.selectionStart;
      const lineStart = content.lastIndexOf('\n', pos - 1) + 1;
      const currentLine = content.substring(lineStart, pos);
      const indent = currentLine.match(/^\s+/)?.[0] || '';
      if (indent.length > 0) {
        e.preventDefault();
        const newText = content.substring(0, pos) + '\n' + indent + content.substring(pos);
        setContent(newText);
        setTimeout(() => {
          ta.selectionStart = ta.selectionEnd = pos + 1 + indent.length;
          updateCursorPosition();
        }, 0);
      }
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
      } else if (e.key === 'Escape') {
        if (isSearchOpen) setIsSearchOpen(false);
        else handleRequestClose();
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [isOpen, isDirty, handleSave, isSearchOpen]);

  const fontSizeClass = {
    xs: 'text-[12px] leading-[1.6]',
    sm: 'text-[13px] leading-[1.65]',
    base: 'text-[15px] leading-[1.65]',
  }[fontSize];

  const wrapClass = wordWrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre';

  return (
    <AnimatePresence>
    {isOpen && file && (
    <motion.div
      key="editor-backdrop"
      id="code-editor-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-0 sm:p-4"
    >
      <motion.div
        key="editor-container"
        id="code-editor-container"
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 8 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className={`bg-zinc-950 border border-zinc-800 shadow-2xl flex flex-col overflow-hidden ${
          isFullscreen
            ? 'w-full h-full rounded-none border-0 safe-pt'
            : 'w-full max-w-6xl h-full sm:h-[90dvh] sm:max-h-[920px] rounded-none sm:rounded-2xl safe-pt sm:pt-0'
        }`}
      >
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between px-3 sm:px-4 py-2.5 bg-zinc-950 border-b border-zinc-800 shrink-0 select-none gap-2">
          <div className="flex items-center justify-between sm:justify-start gap-2.5 min-w-0 flex-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-violet-400 shrink-0">
                {['js', 'ts', 'tsx', 'jsx', 'json', 'html', 'htm', 'css', 'py', 'sh', 'sql', 'yaml', 'yml'].includes(extension) ? (
                  <Code2 className="w-4 h-4" />
                ) : (
                  <FileText className="w-4 h-4 text-sky-400" />
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-xs sm:text-sm text-zinc-100 truncate">
                    {file.name}
                  </span>
                  {isSaving ? (
                    <span className="text-[11px] text-zinc-400 whitespace-nowrap">· Saving...</span>
                  ) : isDirty ? (
                    <span className="text-[11px] text-amber-400 whitespace-nowrap">· Unsaved</span>
                  ) : (
                    <span className="hidden md:inline text-[11px] text-zinc-500 whitespace-nowrap">· Saved</span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-zinc-500">
                  <span>{languageLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{lineCount} {lineCount === 1 ? 'line' : 'lines'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{charCount.toLocaleString()} chars</span>
                  <span className="hidden sm:inline" aria-hidden="true">·</span>
                  <span className="hidden sm:inline">{formatBytes(new Blob([content]).size)}</span>
                </div>
              </div>
            </div>

            <button
              id="editor-btn-close-mobile"
              onClick={handleRequestClose}
              className="p-2 min-w-[40px] min-h-[40px] rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 flex sm:hidden items-center justify-center shrink-0"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar shrink-0 justify-end">
            {isHtmlFile && (
              <button
                id="editor-btn-live-preview"
                onClick={() => setShowHtmlPreview(prev => !prev)}
                className={`px-3 py-2 rounded-lg border text-xs flex items-center gap-1.5 min-h-[40px] whitespace-nowrap shrink-0 transition-colors ${
                  showHtmlPreview
                    ? 'bg-emerald-950/70 border-emerald-700/80 text-emerald-300'
                    : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-200'
                }`}
                title="Toggle live HTML preview"
              >
                <Eye className="w-4 h-4 text-emerald-400" />
                <span>{showHtmlPreview ? 'Hide preview' : 'Preview'}</span>
              </button>
            )}

            {extension === 'json' && (
              <button
                id="editor-btn-format-json"
                onClick={handleFormatJson}
                className="px-3 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs flex items-center gap-1.5 min-h-[40px] whitespace-nowrap shrink-0 transition-colors"
                title="Format JSON"
              >
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span className="hidden md:inline">Format</span>
              </button>
            )}

            <button
              id="editor-btn-find"
              onClick={() => setIsSearchOpen(prev => !prev)}
              className={`p-2 rounded-lg border min-w-[40px] min-h-[40px] flex items-center justify-center shrink-0 transition-colors ${
                isSearchOpen
                  ? 'bg-zinc-800 border-zinc-700 text-white'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-800'
              }`}
              title="Find & Replace (Ctrl+F)"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              id="editor-btn-wrap"
              onClick={() => setWordWrap(prev => !prev)}
              className={`p-2 rounded-lg border min-w-[40px] min-h-[40px] flex items-center justify-center shrink-0 transition-colors ${
                wordWrap
                  ? 'bg-zinc-800 border-zinc-700 text-white'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-800'
              }`}
              title={wordWrap ? 'Disable word wrap' : 'Enable word wrap'}
            >
              <WrapText className="w-4 h-4" />
            </button>

            <button
              id="editor-btn-fontsize"
              onClick={() => setFontSize(prev => (prev === 'xs' ? 'sm' : prev === 'sm' ? 'base' : 'xs'))}
              className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white min-w-[40px] min-h-[40px] flex items-center justify-center shrink-0 transition-colors"
              title={`Font size: ${fontSize.toUpperCase()}`}
            >
              <Type className="w-4 h-4" />
            </button>

            <button
              id="editor-btn-copy"
              onClick={handleCopy}
              className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white min-w-[40px] min-h-[40px] flex items-center justify-center shrink-0 transition-colors"
              title="Copy content"
            >
              {isCopied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            </button>

            <button
              id="editor-btn-download"
              onClick={handleDownload}
              className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white min-w-[40px] min-h-[40px] flex items-center justify-center shrink-0 transition-colors"
              title="Download file"
            >
              <Download className="w-4 h-4" />
            </button>

            {onOpenInTab && (
              <button
                id="editor-btn-open-tab"
                onClick={() => onOpenInTab(file)}
                className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white min-w-[40px] min-h-[40px] flex items-center justify-center shrink-0 transition-colors"
                title="Open in new tab"
              >
                <ExternalLink className="w-4 h-4" />
              </button>
            )}

            <button
              id="editor-btn-fullscreen"
              onClick={() => setIsFullscreen(prev => !prev)}
              className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white min-w-[40px] min-h-[40px] hidden sm:flex items-center justify-center shrink-0 transition-colors"
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              id="editor-btn-save"
              onClick={handleSave}
              disabled={isSaving || !isDirty}
              className={`px-3.5 py-2 rounded-lg font-semibold text-xs flex items-center gap-1.5 min-h-[40px] whitespace-nowrap shrink-0 transition-colors ${
                isDirty
                  ? 'bg-zinc-100 hover:bg-white text-zinc-950'
                  : 'bg-zinc-900 text-zinc-500 border border-zinc-800 cursor-not-allowed'
              }`}
            >
              <Save className="w-4 h-4" />
              <span>Save</span>
            </button>

            <button
              id="editor-btn-close"
              onClick={handleRequestClose}
              className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 min-w-[40px] min-h-[40px] hidden sm:flex items-center justify-center shrink-0 transition-colors"
              title="Close (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Format error banner */}
        {formatError && (
          <div className="px-4 py-2 bg-rose-950/70 border-b border-rose-800/80 text-rose-200 text-xs flex items-center justify-between">
            <span>{formatError}</span>
            <button onClick={() => setFormatError(null)} aria-label="Dismiss error">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Find & Replace Bar with Match Counter + Prev / Next */}
        <AnimatePresence initial={false}>
        {isSearchOpen && (
          <motion.div
            key="find-bar"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            className="px-3 sm:px-4 py-2 bg-zinc-900/70 border-b border-zinc-800 flex flex-wrap items-center gap-2 text-xs"
          >
            <div className="flex items-center gap-1.5 bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1">
              <Search className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setActiveMatchIndex(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (e.shiftKey) handleFindPrev();
                    else handleFindNext();
                  }
                }}
                placeholder="Find..."
                className="bg-transparent text-zinc-100 font-mono text-xs outline-none w-32 sm:w-44 placeholder-zinc-500"
              />
              {searchQuery && (
                <span className="text-[11px] font-mono tabular-nums text-zinc-400 px-1 whitespace-nowrap">
                  {matchIndices.length > 0 ? `${activeMatchIndex + 1} / ${matchIndices.length}` : '0 / 0'}
                </span>
              )}
              <button
                onClick={handleFindPrev}
                disabled={matchIndices.length === 0}
                className="p-1 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-40"
                title="Previous match (Shift+Enter)"
              >
                <ChevronUp className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleFindNext}
                disabled={matchIndices.length === 0}
                className="p-1 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-40"
                title="Next match (Enter)"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1">
              <Replace className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              <input
                type="text"
                value={replaceQuery}
                onChange={(e) => setReplaceQuery(e.target.value)}
                placeholder="Replace..."
                className="bg-transparent text-zinc-100 font-mono text-xs outline-none w-28 sm:w-40 placeholder-zinc-500"
              />
              <button
                onClick={handleReplaceOne}
                disabled={matchIndices.length === 0}
                className="px-2 py-0.5 bg-zinc-800 hover:bg-zinc-700 rounded text-[11px] text-zinc-200 disabled:opacity-40"
              >
                Replace
              </button>
              <button
                onClick={handleReplaceAll}
                disabled={matchIndices.length === 0}
                className="px-2 py-0.5 bg-zinc-800 hover:bg-zinc-700 rounded text-[11px] text-zinc-200 disabled:opacity-40"
              >
                All
              </button>
            </div>

            <button
              onClick={() => setIsSearchOpen(false)}
              className="p-1.5 rounded hover:bg-zinc-800 text-zinc-400 hover:text-white ml-auto"
              aria-label="Close find bar"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
        </AnimatePresence>

        {/* Editor Body (+ optional split HTML Live Preview) */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden bg-zinc-950 min-h-0">
          <div ref={editorWrapRef} className="flex-1 relative flex overflow-hidden min-h-0">
            {isLoading ? (
              <div className="flex-1 flex flex-col items-center justify-center text-zinc-400 gap-3">
                <div className="w-5 h-5 border-2 border-zinc-700 border-t-zinc-200 rounded-full animate-spin" />
                <span className="text-xs">Loading file...</span>
              </div>
            ) : (
              <>
                {/* Synchronized Line Numbers Gutter */}
                <div
                  ref={lineNumbersRef}
                  className={`select-none py-4 px-2.5 sm:px-3 bg-zinc-950 border-r border-zinc-800/80 text-zinc-600 font-mono tabular-nums text-right overflow-hidden shrink-0 min-w-[44px] sm:min-w-[52px] ${fontSizeClass}`}
                  aria-hidden="true"
                >
                  {lines.map((_, i) => (
                    <div
                      key={i}
                      className={i + 1 === cursorLine ? 'text-zinc-300' : ''}
                      style={wordWrap && lineHeights[i] ? { height: `${lineHeights[i]}px` } : undefined}
                    >
                      {i + 1}
                    </div>
                  ))}
                </div>

                {/* Syntax Highlight Overlay + Transparent Textarea */}
                <div className="flex-1 relative overflow-hidden">
                  <pre
                    ref={highlightRef}
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 m-0 p-4 font-mono ${fontSizeClass} ${wrapClass} overflow-hidden text-zinc-200 tab-size-2`}
                    dangerouslySetInnerHTML={{ __html: highlightedHtml }}
                  />

                  <textarea
                    id="code-editor-textarea"
                    ref={textareaRef}
                    value={content}
                    onChange={(e) => {
                      setContent(e.target.value);
                      updateCursorPosition();
                    }}
                    onScroll={handleScroll}
                    onKeyDown={handleKeyDown}
                    onClick={updateCursorPosition}
                    onKeyUp={updateCursorPosition}
                    spellCheck={false}
                    autoCapitalize="none"
                    autoComplete="off"
                    autoCorrect="off"
                    wrap={wordWrap ? 'soft' : 'off'}
                    className={`relative z-10 w-full h-full p-4 bg-transparent text-transparent caret-zinc-100 font-mono ${fontSizeClass} ${wrapClass} outline-none resize-none overflow-auto touch-scroll selection:bg-sky-500/35`}
                    placeholder="Start typing..."
                  />

                  {/* Hidden mirror used strictly to measure wrapped line heights */}
                  {wordWrap && (
                    <div
                      ref={mirrorRef}
                      aria-hidden="true"
                      className={`pointer-events-none fixed -top-[9999px] left-0 invisible px-4 font-mono ${fontSizeClass} whitespace-pre-wrap break-words`}
                    >
                      {lines.map((line, i) => (
                        <div key={i}>{line.length > 0 ? line : ' '}</div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {showHtmlPreview && isHtmlFile && (
            <div className="flex-1 lg:max-w-[50%] border-t lg:border-t-0 lg:border-l border-zinc-800 bg-white flex flex-col min-h-[240px]">
              <div className="px-3 py-1.5 bg-zinc-900 border-b border-zinc-800 text-[11px] font-medium text-zinc-400 flex items-center justify-between">
                <span>Live HTML preview</span>
                <button
                  onClick={() => setShowHtmlPreview(false)}
                  className="text-zinc-500 hover:text-zinc-200"
                  aria-label="Close preview"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <iframe
                title={`Preview: ${file.name}`}
                srcDoc={content}
                sandbox="allow-scripts"
                className="flex-1 w-full border-0 bg-white"
              />
            </div>
          )}
        </div>

        {/* Bottom Status Bar */}
        <div className="px-4 py-2 safe-pb bg-zinc-950 border-t border-zinc-800 flex items-center justify-between text-[11px] font-mono tabular-nums text-zinc-500 select-none shrink-0">
          <div className="flex items-center gap-2.5">
            <span>Ln {cursorLine}, Col {cursorCol}</span>
            <span aria-hidden="true">·</span>
            <span>2 spaces</span>
            <span aria-hidden="true">·</span>
            <span>UTF-8</span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden sm:inline">{wordWrap ? 'Wrap on' : 'Wrap off'}</span>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <span className="text-zinc-300">{languageLabel}</span>
          </div>
        </div>

        {/* Unsaved Changes Dialog */}
        <AnimatePresence>
        {showUnsavedPrompt && (
          <motion.div
            key="unsaved-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 z-60 flex items-center justify-center bg-black/75 p-4"
          >
            <motion.div
              key="unsaved-card"
              initial={{ opacity: 0, scale: 0.94, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 max-w-sm w-full shadow-2xl"
            >
              <div className="flex items-center gap-2.5 text-amber-400 mb-3">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <h3 className="font-semibold text-sm text-white">Unsaved changes</h3>
              </div>
              <p className="text-xs text-zinc-300 mb-5 leading-relaxed">
                Save your edits to <span className="font-mono text-white">{file.name}</span> before closing?
              </p>
              <div className="flex items-center justify-end gap-2 text-xs">
                <button
                  id="unsaved-btn-discard"
                  onClick={() => {
                    setShowUnsavedPrompt(false);
                    onClose();
                  }}
                  className="px-3.5 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors"
                >
                  Discard
                </button>
                <button
                  id="unsaved-btn-save"
                  onClick={handleSaveAndClose}
                  className="px-3.5 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-semibold transition-colors"
                >
                  Save &amp; close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
    )}
    </AnimatePresence>
  );
};
