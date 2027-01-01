import React, { useState, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Server,
  Folder,
  FileText,
  Upload,
  Download,
  HardDriveDownload,
  RefreshCw,
  FolderPlus,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Edit3,
  Lock,
  Unlock,
  Power,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  HardDrive,
  X,
  Plus,
  Image as ImageIcon,
  Music,
  Video,
  Code,
  Archive,
} from 'lucide-react';
import type { FtpEntry, FtpServerProfile, FtpSessionInfo, VFile } from '../types';
import {
  connectFtp,
  disconnectFtp,
  listFtpDirectory,
  downloadFtpFile,
  uploadFtpFile,
  createFtpDirectory,
  renameFtpEntry,
  deleteFtpEntry,
} from '../utils/ftpClient';
import { formatBytes, formatDate, getFileCategory, getMimeType, isFolder } from '../utils/fileUtils';

interface FtpBrowserViewProps {
  session: FtpSessionInfo | null;
  entries: FtpEntry[];
  savedProfiles: FtpServerProfile[];
  selectedProfileToPrefill: FtpServerProfile | null;
  onClearPrefill: () => void;
  onSessionChange: (session: FtpSessionInfo | null, entries: FtpEntry[]) => void;
  onSaveProfile: (profile: FtpServerProfile) => void;
  onDeleteProfile: (id: string) => void;
  localFiles: VFile[];
  onSaveToDrive: (fileName: string, blob: Blob, mimeType: string) => Promise<void>;
  searchQuery: string;
  onToast: (msg: string) => void;
}

function getEntryIcon(entry: FtpEntry) {
  if (entry.type === 'directory') {
    return <Folder className="w-4 h-4 text-amber-400 fill-amber-400/20 shrink-0" />;
  }
  const pseudoFile: VFile = {
    id: entry.path,
    name: entry.name,
    mimeType: getMimeType(entry.name),
    size: entry.size,
    createdAt: 0,
    updatedAt: 0,
  };
  const cat = getFileCategory(pseudoFile);
  switch (cat) {
    case 'images':
      return <ImageIcon className="w-4 h-4 text-emerald-400 shrink-0" />;
    case 'audio':
      return <Music className="w-4 h-4 text-pink-400 shrink-0" />;
    case 'video':
      return <Video className="w-4 h-4 text-rose-400 shrink-0" />;
    case 'code':
      return <Code className="w-4 h-4 text-violet-400 shrink-0" />;
    case 'archives':
      return <Archive className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'documents':
      return <FileText className="w-4 h-4 text-sky-400 shrink-0" />;
    default:
      return <FileText className="w-4 h-4 text-zinc-400 shrink-0" />;
  }
}

export const FtpBrowserView: React.FC<FtpBrowserViewProps> = ({
  session,
  entries,
  savedProfiles,
  selectedProfileToPrefill,
  onClearPrefill,
  onSessionChange,
  onSaveProfile,
  onDeleteProfile,
  localFiles,
  onSaveToDrive,
  searchQuery,
  onToast,
}) => {
  // Connection form state
  const [label, setLabel] = useState<string>('');
  const [host, setHost] = useState<string>('');
  const [port, setPort] = useState<string>('21');
  const [user, setUser] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [secure, setSecure] = useState<boolean>(true);
  const [startPath, setStartPath] = useState<string>('/');
  const [saveProfileFlag, setSaveProfileFlag] = useState<boolean>(true);
  const [showPassword, setShowPassword] = useState<boolean>(false);

  // Loading & error states
  const [isConnecting, setIsConnecting] = useState<boolean>(false);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [busyMessage, setBusyMessage] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);

  // In-app modal states
  const [isMkdirOpen, setIsMkdirOpen] = useState<boolean>(false);
  const [newFolderName, setNewFolderName] = useState<string>('');
  const [renameTarget, setRenameTarget] = useState<FtpEntry | null>(null);
  const [renameValue, setRenameValue] = useState<string>('');
  const [deleteTarget, setDeleteTarget] = useState<FtpEntry | null>(null);
  const [isDrivePickerOpen, setIsDrivePickerOpen] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  // Prefill connection form when user clicks a saved server in the sidebar
  React.useEffect(() => {
    if (selectedProfileToPrefill) {
      setLabel(selectedProfileToPrefill.label);
      setHost(selectedProfileToPrefill.host);
      setPort(String(selectedProfileToPrefill.port));
      setUser(selectedProfileToPrefill.user);
      setSecure(selectedProfileToPrefill.secure);
      setStartPath(selectedProfileToPrefill.startPath || '/');
      setPassword('');
      setErrorMsg(null);
      onClearPrefill();
      setTimeout(() => passwordInputRef.current?.focus(), 60);
    }
  }, [selectedProfileToPrefill, onClearPrefill]);

  const handleLoadProfile = (profile: FtpServerProfile) => {
    setLabel(profile.label);
    setHost(profile.host);
    setPort(String(profile.port));
    setUser(profile.user);
    setSecure(profile.secure);
    setStartPath(profile.startPath || '/');
    setPassword('');
    setErrorMsg(null);
    setTimeout(() => passwordInputRef.current?.focus(), 60);
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmedHost = host.trim();
    if (!trimmedHost) {
      setErrorMsg('Please enter an FTP host address.');
      return;
    }

    const numericPort = Number(port) || 21;
    const cleanUser = user.trim() || 'anonymous';
    const cleanStartPath = startPath.trim() || '/';

    setIsConnecting(true);
    try {
      const result = await connectFtp({
        host: trimmedHost,
        port: numericPort,
        user: cleanUser,
        password,
        secure,
        startPath: cleanStartPath,
      });

      if (saveProfileFlag) {
        const existing = savedProfiles.find(
          (p) => p.host.toLowerCase() === result.host.toLowerCase() && p.port === result.port && p.user === result.user
        );
        const profile: FtpServerProfile = {
          id: existing?.id || `ftp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          label: label.trim() || result.host,
          host: result.host,
          port: result.port,
          user: result.user,
          secure: result.secure,
          startPath: result.currentDir || '/',
        };
        onSaveProfile(profile);
      }

      onSessionChange(
        {
          sessionId: result.sessionId,
          host: result.host,
          port: result.port,
          user: result.user,
          secure: result.secure,
          currentDir: result.currentDir,
          label: label.trim() || result.host,
        },
        result.entries
      );
      setPassword('');
      onToast(`Connected to ${result.host}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to connect to FTP server.');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    if (session) {
      await disconnectFtp(session.sessionId);
    }
    onSessionChange(null, []);
    setErrorMsg(null);
    onToast('Disconnected from FTP server');
  };

  const handleNavigate = async (targetDir: string) => {
    if (!session) return;
    setIsBusy(true);
    setBusyMessage('Loading folder...');
    setErrorMsg(null);
    try {
      const result = await listFtpDirectory(session.sessionId, targetDir);
      onSessionChange({ ...session, currentDir: result.currentDir }, result.entries);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to list directory.';
      setErrorMsg(msg);
      if (msg.toLowerCase().includes('expired')) {
        onSessionChange(null, []);
      }
    } finally {
      setIsBusy(false);
      setBusyMessage('');
    }
  };

  const handleRefresh = () => {
    if (session) {
      void handleNavigate(session.currentDir);
    }
  };

  const handleGoUp = () => {
    if (!session || session.currentDir === '/') return;
    const parts = session.currentDir.split('/').filter(Boolean);
    parts.pop();
    void handleNavigate(parts.length === 0 ? '/' : `/${parts.join('/')}`);
  };

  const handleUploadDeviceFiles = async (fileList: FileList | File[]) => {
    if (!session) return;
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setIsBusy(true);
    setErrorMsg(null);
    let uploadedCount = 0;
    try {
      for (const f of files) {
        setBusyMessage(`Uploading ${f.name}...`);
        await uploadFtpFile(session.sessionId, session.currentDir, f.name, f);
        uploadedCount++;
      }
      onToast(`Uploaded ${uploadedCount} file${uploadedCount === 1 ? '' : 's'} to ${session.currentDir}`);
      const refreshed = await listFtpDirectory(session.sessionId, session.currentDir);
      onSessionChange({ ...session, currentDir: refreshed.currentDir }, refreshed.entries);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setIsBusy(false);
      setBusyMessage('');
    }
  };

  const handleUploadFromDrive = async (vfile: VFile) => {
    if (!session) return;
    setIsDrivePickerOpen(false);
    let data: Blob | null = vfile.blob || null;
    if (!data && vfile.textContent !== undefined) {
      data = new Blob([vfile.textContent], { type: vfile.mimeType || 'text/plain' });
    }
    if (!data) {
      setErrorMsg(`"${vfile.name}" has no data available to upload.`);
      return;
    }

    setIsBusy(true);
    setBusyMessage(`Uploading ${vfile.name} from Drive...`);
    setErrorMsg(null);
    try {
      await uploadFtpFile(session.sessionId, session.currentDir, vfile.name, data);
      onToast(`Uploaded "${vfile.name}" to FTP`);
      const refreshed = await listFtpDirectory(session.sessionId, session.currentDir);
      onSessionChange({ ...session, currentDir: refreshed.currentDir }, refreshed.entries);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload from Drive failed.');
    } finally {
      setIsBusy(false);
      setBusyMessage('');
    }
  };

  const handleDownloadToDevice = async (entry: FtpEntry) => {
    if (!session) return;
    setIsBusy(true);
    setBusyMessage(`Downloading ${entry.name}...`);
    setErrorMsg(null);
    try {
      const blob = await downloadFtpFile(session.sessionId, entry.path);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = entry.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onToast(`Downloaded "${entry.name}"`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setIsBusy(false);
      setBusyMessage('');
    }
  };

  const handleSaveEntryToDrive = async (entry: FtpEntry) => {
    if (!session) return;
    setIsBusy(true);
    setBusyMessage(`Saving ${entry.name} to Drive...`);
    setErrorMsg(null);
    try {
      const blob = await downloadFtpFile(session.sessionId, entry.path);
      const mime = getMimeType(entry.name);
      await onSaveToDrive(entry.name, blob, mime);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save remote file to Drive.');
    } finally {
      setIsBusy(false);
      setBusyMessage('');
    }
  };

  const handleConfirmMkdir = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    setIsMkdirOpen(false);
    setNewFolderName('');
    setIsBusy(true);
    setBusyMessage(`Creating folder "${trimmed}"...`);
    setErrorMsg(null);
    try {
      await createFtpDirectory(session.sessionId, session.currentDir, trimmed);
      onToast(`Created folder "${trimmed}"`);
      const refreshed = await listFtpDirectory(session.sessionId, session.currentDir);
      onSessionChange({ ...session, currentDir: refreshed.currentDir }, refreshed.entries);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not create folder.');
    } finally {
      setIsBusy(false);
      setBusyMessage('');
    }
  };

  const handleConfirmRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !renameTarget) return;
    const trimmed = renameValue.trim();
    const target = renameTarget;
    setRenameTarget(null);
    if (!trimmed || trimmed === target.name) return;

    setIsBusy(true);
    setBusyMessage(`Renaming to "${trimmed}"...`);
    setErrorMsg(null);
    try {
      await renameFtpEntry(session.sessionId, target.path, trimmed);
      onToast(`Renamed to "${trimmed}"`);
      const refreshed = await listFtpDirectory(session.sessionId, session.currentDir);
      onSessionChange({ ...session, currentDir: refreshed.currentDir }, refreshed.entries);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Rename failed.');
    } finally {
      setIsBusy(false);
      setBusyMessage('');
    }
  };

  const handleConfirmDelete = async () => {
    if (!session || !deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setIsBusy(true);
    setBusyMessage(`Deleting "${target.name}"...`);
    setErrorMsg(null);
    try {
      await deleteFtpEntry(session.sessionId, target.path, target.type === 'directory');
      onToast(`Deleted "${target.name}"`);
      const refreshed = await listFtpDirectory(session.sessionId, session.currentDir);
      onSessionChange({ ...session, currentDir: refreshed.currentDir }, refreshed.entries);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setIsBusy(false);
      setBusyMessage('');
    }
  };

  const sortedEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q ? entries.filter((item) => item.name.toLowerCase().includes(q)) : entries;
    return [...filtered].sort((a, b) => {
      if (a.type === 'directory' && b.type !== 'directory') return -1;
      if (a.type !== 'directory' && b.type === 'directory') return 1;
      return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
    });
  }, [entries, searchQuery]);

  const pathSegments = useMemo(() => {
    if (!session) return [];
    return session.currentDir.split('/').filter(Boolean);
  }, [session]);

  const uploadableLocalFiles = useMemo(
    () => localFiles.filter((f) => !f.trashed && !isFolder(f)),
    [localFiles]
  );

  // --- DISCONNECTED: CONNECTION MANAGER ---
  if (!session) {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto touch-scroll safe-pb px-3 sm:px-6 py-5 sm:py-8 bg-zinc-950">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0">
                <Server className="w-5 h-5 text-sky-400" />
              </div>
              <div>
                <h1 className="text-base sm:text-lg font-semibold text-zinc-100">FTP Connections</h1>
                <p className="text-xs text-zinc-400">
                  Connect to a remote FTP or FTPS server to browse, upload, and save files to LocalCloud.
                </p>
              </div>
            </div>
          </div>

          <AnimatePresence>
            {errorMsg && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="px-3.5 py-3 rounded-xl bg-rose-950/50 border border-rose-800/70 text-rose-200 text-xs flex items-center gap-2.5"
              >
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span className="flex-1">{errorMsg}</span>
                <button
                  type="button"
                  onClick={() => setErrorMsg(null)}
                  className="p-1 rounded-md hover:bg-rose-900/50"
                  aria-label="Dismiss error"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
            {/* Connection Form */}
            <form
              onSubmit={handleConnect}
              className="lg:col-span-3 bg-zinc-900/50 border border-zinc-800 rounded-2xl p-4 sm:p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">Host</label>
                  <input
                    id="ftp-host-input"
                    type="text"
                    required
                    value={host}
                    onChange={(e) => setHost(e.target.value)}
                    placeholder="ftp.example.com"
                    autoCapitalize="none"
                    autoCorrect="off"
                    className="w-full px-3 py-2.5 min-h-[44px] bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500/70 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">Port</label>
                  <input
                    id="ftp-port-input"
                    type="number"
                    min={1}
                    max={65535}
                    value={port}
                    onChange={(e) => setPort(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-100 focus:outline-none focus:border-sky-500/70 font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">Username</label>
                  <input
                    id="ftp-user-input"
                    type="text"
                    value={user}
                    onChange={(e) => setUser(e.target.value)}
                    placeholder="anonymous"
                    autoCapitalize="none"
                    autoCorrect="off"
                    className="w-full px-3 py-2.5 min-h-[44px] bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500/70 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">Password</label>
                  <div className="relative">
                    <input
                      ref={passwordInputRef}
                      id="ftp-password-input"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Not saved in browser"
                      autoComplete="off"
                      className="w-full pl-3 pr-11 py-2.5 min-h-[44px] bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500/70 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-0.5 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-zinc-500 hover:text-zinc-200"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">Label (optional)</label>
                  <input
                    type="text"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="My Website Host"
                    className="w-full px-3 py-2.5 min-h-[44px] bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500/70"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">Starting Folder</label>
                  <input
                    type="text"
                    value={startPath}
                    onChange={(e) => setStartPath(e.target.value)}
                    placeholder="/"
                    autoCapitalize="none"
                    autoCorrect="off"
                    className="w-full px-3 py-2.5 min-h-[44px] bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500/70 font-mono"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-lg p-0.5">
                  <button
                    type="button"
                    onClick={() => setSecure(true)}
                    className={`flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-md text-xs font-medium transition-colors ${
                      secure ? 'bg-zinc-800 text-emerald-300' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>FTPS (TLS)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSecure(false)}
                    className={`flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-md text-xs font-medium transition-colors ${
                      !secure ? 'bg-zinc-800 text-amber-300' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Plain FTP</span>
                  </button>
                </div>

                <label className="flex items-center gap-2 text-xs text-zinc-400 cursor-pointer select-none min-h-[40px]">
                  <input
                    type="checkbox"
                    checked={saveProfileFlag}
                    onChange={(e) => setSaveProfileFlag(e.target.checked)}
                    className="w-4 h-4 accent-sky-500 rounded"
                  />
                  <span>Save server (no password)</span>
                </label>
              </div>

              <button
                id="ftp-connect-btn"
                type="submit"
                disabled={isConnecting}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 min-h-[46px] rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition-colors disabled:opacity-60"
              >
                {isConnecting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Connecting...</span>
                  </>
                ) : (
                  <>
                    <Server className="w-4 h-4" />
                    <span>Connect</span>
                  </>
                )}
              </button>

              <p className="text-[11px] text-zinc-500 leading-relaxed">
                Passwords stay only in server memory for your active session and are cleared on disconnect or after 30 minutes idle. Transfers up to 25 MB are supported. Private and local network addresses are blocked.
              </p>
            </form>

            {/* Saved Servers */}
            <div className="lg:col-span-2 bg-zinc-900/35 border border-zinc-800 rounded-2xl p-4 sm:p-5 flex flex-col">
              <h2 className="text-xs font-semibold text-zinc-200 mb-3">Saved Servers</h2>
              {savedProfiles.length === 0 ? (
                <div className="flex-1 min-h-[160px] flex flex-col items-center justify-center text-center border border-dashed border-zinc-800 rounded-xl p-5">
                  <Server className="w-6 h-6 text-zinc-600 mb-2" />
                  <p className="text-xs text-zinc-400">No saved servers yet</p>
                  <p className="text-[11px] text-zinc-600 mt-1">
                    Connect with &ldquo;Save server&rdquo; enabled to bookmark it here.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {savedProfiles.map((profile) => (
                    <div
                      key={profile.id}
                      className="flex items-center justify-between gap-2 p-3 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-zinc-700 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => handleLoadProfile(profile)}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                      >
                        <div className="w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0">
                          {profile.secure ? (
                            <Lock className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Server className="w-4 h-4 text-sky-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-zinc-100 truncate">
                            {profile.label}
                          </div>
                          <div className="text-[11px] text-zinc-500 font-mono truncate">
                            {profile.user}@{profile.host}:{profile.port}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProfile(profile.id)}
                        className="p-2 min-w-[40px] min-h-[40px] rounded-lg text-zinc-500 hover:text-rose-300 hover:bg-rose-950/50 flex items-center justify-center shrink-0 transition-colors"
                        title="Remove saved server"
                        aria-label={`Remove ${profile.label}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- CONNECTED: REMOTE FILE BROWSER ---
  return (
    <div
      className={`flex-1 flex flex-col min-w-0 bg-zinc-950 overflow-hidden relative select-none ${
        isDragOver ? 'ring-2 ring-sky-500/80' : ''
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setIsDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          void handleUploadDeviceFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Hidden File Upload Input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleUploadDeviceFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Drag Overlay */}
      <AnimatePresence>
        {isDragOver && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-30 bg-zinc-950/90 backdrop-blur-sm border-2 border-dashed border-sky-500/70 flex flex-col items-center justify-center pointer-events-none"
          >
            <Upload className="w-10 h-10 text-sky-400 mb-3" />
            <h3 className="text-base font-semibold text-white mb-1">Drop files to upload via FTP</h3>
            <p className="text-xs text-zinc-400 font-mono">{session.currentDir}</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Connected Server Header & Breadcrumbs */}
      <div className="px-3 sm:px-5 py-2.5 border-b border-zinc-800/80 bg-zinc-950 flex flex-wrap items-center justify-between gap-2 shrink-0 min-h-[54px]">
        <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 shrink-0">
            {session.secure ? (
              <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : (
              <Unlock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            )}
            <span className="font-medium truncate max-w-[140px]">{session.label || session.host}</span>
          </div>

          <button
            type="button"
            onClick={handleGoUp}
            disabled={session.currentDir === '/' || isBusy}
            className="p-2 min-w-[40px] min-h-[40px] rounded-lg hover:bg-zinc-900 text-zinc-400 hover:text-white disabled:opacity-35 flex items-center justify-center shrink-0"
            title="Parent folder"
            aria-label="Parent folder"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => void handleNavigate('/')}
            className="px-2 py-1 min-h-[36px] rounded-md hover:bg-zinc-900 text-xs font-mono text-zinc-300 hover:text-white shrink-0"
          >
            /
          </button>

          {pathSegments.map((seg, idx) => {
            const fullPath = `/${pathSegments.slice(0, idx + 1).join('/')}`;
            const isLast = idx === pathSegments.length - 1;
            return (
              <React.Fragment key={fullPath}>
                <ChevronRight className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
                <button
                  type="button"
                  onClick={() => void handleNavigate(fullPath)}
                  className={`px-2 py-1 min-h-[36px] rounded-md hover:bg-zinc-900 text-xs font-mono truncate max-w-[160px] shrink-0 ${
                    isLast ? 'text-white font-semibold' : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {seg}
                </button>
              </React.Fragment>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isBusy}
            className="p-2 min-w-[40px] min-h-[40px] rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white flex items-center justify-center disabled:opacity-50"
            title="Refresh"
            aria-label="Refresh directory"
          >
            <RefreshCw className={`w-4 h-4 ${isBusy ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => {
              setNewFolderName('');
              setIsMkdirOpen(true);
            }}
            disabled={isBusy}
            className="flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs whitespace-nowrap disabled:opacity-50"
            title="New remote folder"
          >
            <FolderPlus className="w-4 h-4 text-amber-400" />
            <span className="hidden sm:inline">Folder</span>
          </button>

          <button
            type="button"
            onClick={() => setIsDrivePickerOpen(true)}
            disabled={isBusy}
            className="flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs whitespace-nowrap disabled:opacity-50"
            title="Upload a file from your LocalCloud Drive"
          >
            <HardDrive className="w-4 h-4 text-sky-400" />
            <span className="hidden md:inline">From Drive</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isBusy}
            className="flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold whitespace-nowrap disabled:opacity-50"
            title="Upload from device"
          >
            <Upload className="w-4 h-4" />
            <span className="hidden sm:inline">Upload</span>
          </button>

          <button
            type="button"
            onClick={() => void handleDisconnect()}
            className="p-2 min-w-[40px] min-h-[40px] rounded-lg bg-rose-950/50 hover:bg-rose-900/70 border border-rose-800/60 text-rose-200 flex items-center justify-center"
            title="Disconnect"
            aria-label="Disconnect from FTP server"
          >
            <Power className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Inline Status / Error Banners */}
      <AnimatePresence>
        {isBusy && busyMessage && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mx-3 sm:mx-5 mt-3 px-3.5 py-2 rounded-lg bg-sky-950/40 border border-sky-800/50 text-sky-200 text-xs flex items-center gap-2"
          >
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span className="truncate">{busyMessage}</span>
          </motion.div>
        )}
        {errorMsg && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mx-3 sm:mx-5 mt-3 px-3.5 py-2.5 rounded-lg bg-rose-950/50 border border-rose-800/70 text-rose-200 text-xs flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="flex-1">{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="p-1 rounded hover:bg-rose-900/50"
              aria-label="Dismiss error"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Remote File List */}
      <div className="flex-1 min-h-0 overflow-y-auto touch-scroll safe-pb px-3 sm:px-5 py-4 pb-28 sm:pb-20">
        {sortedEntries.length === 0 ? (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center border border-dashed border-zinc-800 rounded-2xl p-6">
            <Folder className="w-8 h-8 text-zinc-600 mb-3" />
            <h3 className="text-sm font-semibold text-zinc-200 mb-1">
              {searchQuery.trim() ? `No matches for "${searchQuery.trim()}"` : 'This remote folder is empty'}
            </h3>
            <p className="text-xs text-zinc-500 max-w-xs">
              {searchQuery.trim()
                ? 'Try a different filter or clear your search.'
                : 'Upload files from your device or Drive, or drop files anywhere here.'}
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            <div className="flex items-center justify-between px-3 py-2 text-xs font-medium text-zinc-500 border-b border-zinc-800/80 mb-1.5">
              <span>Name</span>
              <div className="flex items-center gap-3 shrink-0">
                <span className="hidden md:inline w-28 text-right">Modified</span>
                <span className="w-16 sm:w-20 text-right">Size</span>
                <span className="w-[120px] sm:w-[168px] text-right">Actions</span>
              </div>
            </div>

            {sortedEntries.map((entry) => (
              <div
                key={entry.path}
                onClick={() => {
                  if (entry.type === 'directory') {
                    void handleNavigate(entry.path);
                  }
                }}
                className={`group flex items-center justify-between gap-2 px-3 py-2 min-h-[54px] rounded-lg border border-transparent hover:border-zinc-800 bg-zinc-900/30 hover:bg-zinc-900 transition-colors ${
                  entry.type === 'directory' ? 'cursor-pointer' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-lg bg-zinc-950 border border-zinc-800/80 flex items-center justify-center shrink-0">
                    {getEntryIcon(entry)}
                  </div>
                  <span className="text-xs sm:text-[13px] font-medium text-zinc-100 truncate">
                    {entry.name}
                  </span>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="hidden md:inline w-28 text-right text-xs font-mono tabular-nums text-zinc-500">
                    {entry.modifiedAt ? formatDate(entry.modifiedAt) : entry.rawModifiedAt || '—'}
                  </span>
                  <span className="w-16 sm:w-20 text-right text-xs font-mono tabular-nums text-zinc-400">
                    {entry.type === 'directory' ? 'Folder' : formatBytes(entry.size)}
                  </span>
                  <div className="flex items-center justify-end gap-0.5 w-[120px] sm:w-[168px]">
                    {entry.type !== 'directory' && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleSaveEntryToDrive(entry);
                          }}
                          className="p-2 min-w-[38px] min-h-[38px] rounded-lg text-zinc-400 hover:text-emerald-300 hover:bg-zinc-800 flex items-center justify-center transition-colors"
                          title="Save to LocalCloud Drive"
                          aria-label={`Save ${entry.name} to Drive`}
                        >
                          <HardDriveDownload className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDownloadToDevice(entry);
                          }}
                          className="p-2 min-w-[38px] min-h-[38px] rounded-lg text-zinc-400 hover:text-sky-300 hover:bg-zinc-800 flex items-center justify-center transition-colors"
                          title="Download to device"
                          aria-label={`Download ${entry.name}`}
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRenameTarget(entry);
                        setRenameValue(entry.name);
                      }}
                      className="p-2 min-w-[38px] min-h-[38px] rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 flex items-center justify-center transition-colors"
                      title="Rename"
                      aria-label={`Rename ${entry.name}`}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(entry);
                      }}
                      className="p-2 min-w-[38px] min-h-[38px] rounded-lg text-zinc-400 hover:text-rose-300 hover:bg-rose-950/60 flex items-center justify-center transition-colors"
                      title="Delete"
                      aria-label={`Delete ${entry.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Remote Folder Modal */}
      <AnimatePresence>
        {isMkdirOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsMkdirOpen(false)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleConfirmMkdir}
              className="w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-2xl p-5 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">New Remote Folder</h3>
                <button
                  type="button"
                  onClick={() => setIsMkdirOpen(false)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                autoFocus
                required
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Folder name"
                className="w-full px-3 py-2.5 min-h-[44px] bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-100 outline-none focus:border-sky-500/70"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsMkdirOpen(false)}
                  className="px-4 py-2 min-h-[40px] rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 min-h-[40px] rounded-lg bg-zinc-100 hover:bg-white text-xs font-semibold text-zinc-950"
                >
                  Create
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Rename Modal */}
      <AnimatePresence>
        {renameTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setRenameTarget(null)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleConfirmRename}
              className="w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-2xl p-5 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Rename Remote Item</h3>
                <button
                  type="button"
                  onClick={() => setRenameTarget(null)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                autoFocus
                required
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                className="w-full px-3 py-2.5 min-h-[44px] bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-100 outline-none focus:border-sky-500/70 font-mono"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRenameTarget(null)}
                  className="px-4 py-2 min-h-[40px] rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 min-h-[40px] rounded-lg bg-zinc-100 hover:bg-white text-xs font-semibold text-zinc-950"
                >
                  Rename
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Confirm Modal */}
      <AnimatePresence>
        {deleteTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDeleteTarget(null)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-2xl p-5 shadow-2xl space-y-4"
            >
              <h3 className="text-sm font-semibold text-white">Delete from FTP server?</h3>
              <p className="text-xs text-zinc-300 leading-relaxed">
                This will permanently delete{' '}
                <span className="font-mono text-white">{deleteTarget.name}</span>
                {deleteTarget.type === 'directory' ? ' and all its contents' : ''} on{' '}
                <span className="font-mono text-zinc-200">{session.host}</span>.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 min-h-[40px] rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmDelete()}
                  className="px-4 py-2 min-h-[40px] rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Upload from LocalCloud Drive Picker Modal */}
      <AnimatePresence>
        {isDrivePickerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsDrivePickerOpen(false)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[75dvh] bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Upload from Local Drive</h3>
                <button
                  type="button"
                  onClick={() => setIsDrivePickerOpen(false)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto touch-scroll p-3 space-y-1">
                {uploadableLocalFiles.length === 0 ? (
                  <div className="text-center py-10 text-xs text-zinc-500">
                    No files in your LocalCloud Drive yet.
                  </div>
                ) : (
                  uploadableLocalFiles.map((vfile) => (
                    <button
                      key={vfile.id}
                      type="button"
                      onClick={() => void handleUploadFromDrive(vfile)}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 min-h-[48px] rounded-xl hover:bg-zinc-800 text-left transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-zinc-100 truncate">{vfile.name}</div>
                        <div className="text-[11px] text-zinc-500 font-mono tabular-nums">
                          {formatBytes(vfile.size)}
                        </div>
                      </div>
                      <Plus className="w-4 h-4 text-sky-400 shrink-0" />
                    </button>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
