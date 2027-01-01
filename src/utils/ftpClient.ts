import type { FtpEntry, FtpServerProfile, FtpSessionInfo } from '../types';

const SAVED_SERVERS_KEY = 'localcloud_ftp_profiles_v1';

function buildHeaders(sessionId?: string, extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'LocalCloud',
    ...extra,
  };
  if (sessionId) {
    headers['X-FTP-Session'] = sessionId;
  }
  return headers;
}

async function parseErrorMessage(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (data && typeof data.error === 'string') return data.error;
  } catch {
    // ignore json parse errors
  }
  return `Request failed (${res.status})`;
}

export function loadSavedFtpProfiles(): FtpServerProfile[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SAVED_SERVERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((p) => p && typeof p.host === 'string' && typeof p.id === 'string')
      .map((p) => ({
        id: String(p.id),
        label: typeof p.label === 'string' ? p.label : p.host,
        host: String(p.host),
        port: Number(p.port) || 21,
        user: typeof p.user === 'string' ? p.user : 'anonymous',
        secure: Boolean(p.secure),
        startPath: typeof p.startPath === 'string' && p.startPath ? p.startPath : '/',
      }));
  } catch {
    return [];
  }
}

export function saveFtpProfiles(profiles: FtpServerProfile[]): void {
  if (typeof window === 'undefined') return;
  // Never store passwords in browser storage
  const sanitized: FtpServerProfile[] = profiles.map(({ id, label, host, port, user, secure, startPath }) => ({
    id,
    label,
    host,
    port,
    user,
    secure,
    startPath,
  }));
  localStorage.setItem(SAVED_SERVERS_KEY, JSON.stringify(sanitized));
}

export interface ConnectFtpParams {
  host: string;
  port: number;
  user: string;
  password: string;
  secure: boolean;
  startPath: string;
}

export interface ConnectFtpResult extends FtpSessionInfo {
  entries: FtpEntry[];
}

export async function connectFtp(params: ConnectFtpParams): Promise<ConnectFtpResult> {
  const res = await fetch('/api/ftp/connect', {
    method: 'POST',
    headers: buildHeaders(undefined, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  return (await res.json()) as ConnectFtpResult;
}

export async function disconnectFtp(sessionId: string): Promise<void> {
  await fetch('/api/ftp/disconnect', {
    method: 'POST',
    headers: buildHeaders(sessionId),
  }).catch(() => {});
}

export async function listFtpDirectory(
  sessionId: string,
  dirPath: string
): Promise<{ currentDir: string; entries: FtpEntry[] }> {
  const res = await fetch('/api/ftp/list', {
    method: 'POST',
    headers: buildHeaders(sessionId, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ path: dirPath }),
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  return (await res.json()) as { currentDir: string; entries: FtpEntry[] };
}

export async function downloadFtpFile(sessionId: string, remotePath: string): Promise<Blob> {
  const res = await fetch('/api/ftp/download', {
    method: 'POST',
    headers: buildHeaders(sessionId, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ path: remotePath }),
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
  return await res.blob();
}

export async function uploadFtpFile(
  sessionId: string,
  dirPath: string,
  fileName: string,
  data: Blob
): Promise<void> {
  const query = new URLSearchParams({ dir: dirPath, name: fileName });
  const res = await fetch(`/api/ftp/upload?${query.toString()}`, {
    method: 'POST',
    headers: buildHeaders(sessionId, { 'Content-Type': 'application/octet-stream' }),
    body: data,
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
}

export async function createFtpDirectory(
  sessionId: string,
  dirPath: string,
  folderName: string
): Promise<void> {
  const res = await fetch('/api/ftp/mkdir', {
    method: 'POST',
    headers: buildHeaders(sessionId, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ dir: dirPath, name: folderName }),
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
}

export async function renameFtpEntry(
  sessionId: string,
  fromPath: string,
  newName: string
): Promise<void> {
  const res = await fetch('/api/ftp/rename', {
    method: 'POST',
    headers: buildHeaders(sessionId, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ fromPath, newName }),
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
}

export async function deleteFtpEntry(
  sessionId: string,
  remotePath: string,
  isDirectory: boolean
): Promise<void> {
  const res = await fetch('/api/ftp/delete', {
    method: 'POST',
    headers: buildHeaders(sessionId, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ path: remotePath, isDirectory }),
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res));
}
