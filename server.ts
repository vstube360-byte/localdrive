import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import dns from 'dns/promises';
import net from 'net';
import crypto from 'crypto';
import { Readable, Writable } from 'stream';
import * as ftp from 'basic-ftp';

interface FtpConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  secure: boolean;
  startPath: string;
}

interface FtpSession {
  id: string;
  config: FtpConfig;
  createdAt: number;
  lastUsedAt: number;
}

const PORT = Number(process.env.PORT) || 3000;
const SESSION_TTL_MS = 30 * 60 * 1000; // 30 minutes idle timeout
const MAX_TRANSFER_BYTES = 25 * 1024 * 1024; // 25 MB max per HTTP-proxied transfer
const FTP_TIMEOUT_MS = 15000;
const MAX_SESSIONS = 100;

const sessions = new Map<string, FtpSession>();

// Periodically evict idle FTP sessions so memory stays bounded
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [id, session] of sessions.entries()) {
    if (now - session.lastUsedAt > SESSION_TTL_MS) {
      sessions.delete(id);
    }
  }
}, 5 * 60 * 1000);
cleanupTimer.unref();

// --- Security & Validation Helpers ---

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8 unspecified
  if (a === 10) return true; // 10.0.0.0/8 private
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 carrier-grade NAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 private
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 private
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isBlockedIpv6(rawIp: string): boolean {
  const ip = rawIp.toLowerCase();
  if (ip === '::' || ip === '::1') return true;
  // IPv4-mapped IPv6 (e.g., ::ffff:127.0.0.1)
  if (ip.startsWith('::ffff:')) {
    const mapped = ip.slice(7);
    if (net.isIPv4(mapped)) return isBlockedIpv4(mapped);
    return true;
  }
  // ULA (fc00::/7), link-local (fe80::/10), multicast (ff00::/8)
  if (ip.startsWith('fc') || ip.startsWith('fd')) return true;
  if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) return true;
  if (ip.startsWith('ff')) return true;
  return false;
}

function isBlockedIp(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) return isBlockedIpv4(ip);
  if (family === 6) return isBlockedIpv6(ip);
  return true;
}

async function validateAndResolvePublicHost(rawHost: string): Promise<{ host: string; resolvedIp: string }> {
  const trimmed = rawHost.trim().replace(/^ftp(s)?:\/\//i, '').replace(/\/.*$/, '');
  if (!trimmed || trimmed.length > 253) {
    throw new HttpError(400, 'Please enter a valid FTP hostname or IP address.');
  }
  if (/[\s/\\@\0]/.test(trimmed)) {
    throw new HttpError(400, 'Hostname must not contain spaces, slashes, or credentials.');
  }
  const lower = trimmed.toLowerCase();
  if (lower === 'localhost' || lower.endsWith('.localhost') || lower.endsWith('.local')) {
    throw new HttpError(400, 'Connections to local or internal network addresses are not permitted.');
  }

  if (net.isIP(trimmed)) {
    if (isBlockedIp(trimmed)) {
      throw new HttpError(400, 'Connections to private, loopback, or reserved IP addresses are not permitted.');
    }
    return { host: trimmed, resolvedIp: trimmed };
  }

  let records: { address: string; family: number }[];
  try {
    records = await dns.lookup(trimmed, { all: true });
  } catch {
    throw new HttpError(400, `Could not resolve hostname "${trimmed}".`);
  }
  if (!records || records.length === 0) {
    throw new HttpError(400, `Could not resolve hostname "${trimmed}".`);
  }
  for (const record of records) {
    if (isBlockedIp(record.address)) {
      throw new HttpError(400, 'Connections to private, loopback, or reserved IP addresses are not permitted.');
    }
  }
  return { host: trimmed, resolvedIp: records[0].address };
}

function normalizeRemotePath(input: unknown, fallback = '/'): string {
  if (typeof input !== 'string' || input.trim() === '') return fallback;
  if (input.includes('\0')) {
    throw new HttpError(400, 'Invalid remote path.');
  }
  const cleaned = input.replace(/\\/g, '/').trim();
  const normalized = path.posix.normalize(cleaned.startsWith('/') ? cleaned : `/${cleaned}`);
  return normalized.startsWith('/') ? normalized : `/${normalized}`;
}

function validateEntryName(input: unknown): string {
  if (typeof input !== 'string') {
    throw new HttpError(400, 'Name must be a non-empty string.');
  }
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > 255) {
    throw new HttpError(400, 'Name must be between 1 and 255 characters.');
  }
  if (trimmed === '.' || trimmed === '..' || /[/\\\0]/.test(trimmed)) {
    throw new HttpError(400, 'Name cannot contain slashes or relative path segments.');
  }
  return trimmed;
}

function sanitizeDownloadFilename(name: string): string {
  return name.replace(/[\r\n"\\/]/g, '_').slice(0, 200) || 'download';
}

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function mapFtpError(err: unknown): { status: number; message: string } {
  if (err instanceof HttpError) {
    return { status: err.status, message: err.message };
  }
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  if (lower.includes('530') || lower.includes('login') || lower.includes('auth') || lower.includes('password')) {
    return { status: 401, message: 'Authentication failed. Check your username and password.' };
  }
  if (lower.includes('550') || lower.includes('no such file') || lower.includes('not found')) {
    return { status: 404, message: 'Remote file or folder was not found or access was denied.' };
  }
  if (lower.includes('553') || lower.includes('permission') || lower.includes('denied')) {
    return { status: 403, message: 'Permission denied by the FTP server.' };
  }
  if (lower.includes('timeout') || lower.includes('etimedout')) {
    return { status: 504, message: 'Connection to the FTP server timed out.' };
  }
  if (lower.includes('econnrefused') || lower.includes('enotfound') || lower.includes('ehostunreach')) {
    return { status: 502, message: 'Unable to reach the FTP server. Check host, port, and firewall settings.' };
  }
  if (lower.includes('certificate') || lower.includes('tls') || lower.includes('ssl')) {
    return { status: 502, message: 'TLS/FTPS handshake failed. Verify the server supports explicit FTPS.' };
  }
  return { status: 502, message: 'FTP operation failed. Please check your connection and try again.' };
}

async function withFtpClient<T>(config: FtpConfig, action: (client: ftp.Client) => Promise<T>): Promise<T> {
  // Re-verify DNS resolves to a public IP before every outbound connection
  await validateAndResolvePublicHost(config.host);

  const client = new ftp.Client(FTP_TIMEOUT_MS);
  client.ftp.verbose = false;
  try {
    await client.access({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      secure: config.secure,
      secureOptions: config.secure ? { rejectUnauthorized: true } : undefined,
    });
    return await action(client);
  } finally {
    client.close();
  }
}

function getSessionFromReq(req: Request): FtpSession {
  const sessionId = req.header('x-ftp-session');
  if (!sessionId || typeof sessionId !== 'string') {
    throw new HttpError(401, 'No active FTP session. Please connect first.');
  }
  const session = sessions.get(sessionId);
  if (!session) {
    throw new HttpError(401, 'Your FTP session has expired. Please reconnect.');
  }
  if (Date.now() - session.lastUsedAt > SESSION_TTL_MS) {
    sessions.delete(sessionId);
    throw new HttpError(401, 'Your FTP session has expired. Please reconnect.');
  }
  session.lastUsedAt = Date.now();
  return session;
}

function serializeEntry(item: ftp.FileInfo, parentDir: string) {
  const fullPath = parentDir === '/' ? `/${item.name}` : `${parentDir}/${item.name}`;
  return {
    name: item.name,
    path: fullPath,
    type: item.isDirectory ? 'directory' : item.isSymbolicLink ? 'symlink' : 'file',
    size: item.size || 0,
    modifiedAt: item.modifiedAt ? item.modifiedAt.getTime() : null,
    rawModifiedAt: item.rawModifiedAt || '',
    permissions: item.permissions
      ? {
          user: item.permissions.user,
          group: item.permissions.group,
          world: item.permissions.world,
        }
      : null,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Basic custom header guard against cross-site request forgery on /api/ftp/*
  app.use('/api/ftp', (req: Request, res: Response, next: NextFunction) => {
    if (req.header('x-requested-with') !== 'LocalCloud') {
      res.status(403).json({ error: 'Missing required request header.' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Upload endpoint uses raw binary stream before JSON parser
  app.post(
    '/api/ftp/upload',
    express.raw({ type: 'application/octet-stream', limit: MAX_TRANSFER_BYTES }),
    async (req: Request, res: Response) => {
      try {
        const session = getSessionFromReq(req);
        const dir = normalizeRemotePath(req.query.dir, '/');
        const fileName = validateEntryName(req.query.name);
        const body = req.body;
        if (!Buffer.isBuffer(body)) {
          throw new HttpError(400, 'Upload body must be binary file data.');
        }
        const remotePath = dir === '/' ? `/${fileName}` : `${dir}/${fileName}`;

        await withFtpClient(session.config, async (client) => {
          await client.uploadFrom(Readable.from(body), remotePath);
        });

        res.json({ ok: true, path: remotePath, size: body.length });
      } catch (err) {
        const mapped = mapFtpError(err);
        res.status(mapped.status).json({ error: mapped.message });
      }
    }
  );

  // JSON parser for remaining API routes
  app.use('/api/ftp', express.json({ limit: '1mb' }));

  app.post('/api/ftp/connect', async (req: Request, res: Response) => {
    try {
      const { host, port, user, password, secure, startPath } = req.body || {};
      if (typeof host !== 'string') {
        throw new HttpError(400, 'FTP host is required.');
      }
      const { host: cleanHost } = await validateAndResolvePublicHost(host);

      const cleanPort = port === undefined || port === '' ? 21 : Number(port);
      if (!Number.isInteger(cleanPort) || cleanPort < 1 || cleanPort > 65535) {
        throw new HttpError(400, 'Port must be a number between 1 and 65535.');
      }

      const cleanUser = typeof user === 'string' && user.trim() ? user.trim() : 'anonymous';
      const cleanPassword = typeof password === 'string' ? password : '';
      const cleanSecure = Boolean(secure);
      const cleanStartPath = normalizeRemotePath(startPath, '/');

      if (cleanUser.length > 128 || cleanPassword.length > 512) {
        throw new HttpError(400, 'Credentials exceed maximum allowed length.');
      }

      const config: FtpConfig = {
        host: cleanHost,
        port: cleanPort,
        user: cleanUser,
        password: cleanPassword,
        secure: cleanSecure,
        startPath: cleanStartPath,
      };

      const { currentDir, entries } = await withFtpClient(config, async (client) => {
        if (cleanStartPath !== '/') {
          await client.cd(cleanStartPath);
        }
        const pwd = await client.pwd();
        const normalizedPwd = normalizeRemotePath(pwd, '/');
        const list = await client.list(normalizedPwd);
        return {
          currentDir: normalizedPwd,
          entries: list
            .filter((item) => item.name !== '.' && item.name !== '..')
            .map((item) => serializeEntry(item, normalizedPwd)),
        };
      });

      if (sessions.size >= MAX_SESSIONS) {
        const oldestKey = sessions.keys().next().value;
        if (oldestKey) sessions.delete(oldestKey);
      }

      const sessionId = crypto.randomBytes(24).toString('hex');
      const now = Date.now();
      sessions.set(sessionId, {
        id: sessionId,
        config,
        createdAt: now,
        lastUsedAt: now,
      });

      res.json({
        sessionId,
        host: cleanHost,
        port: cleanPort,
        user: cleanUser,
        secure: cleanSecure,
        currentDir,
        entries,
      });
    } catch (err) {
      const mapped = mapFtpError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ftp/disconnect', (req: Request, res: Response) => {
    const sessionId = req.header('x-ftp-session');
    if (sessionId) {
      sessions.delete(sessionId);
    }
    res.json({ ok: true });
  });

  app.post('/api/ftp/list', async (req: Request, res: Response) => {
    try {
      const session = getSessionFromReq(req);
      const targetDir = normalizeRemotePath(req.body?.path, '/');

      const { currentDir, entries } = await withFtpClient(session.config, async (client) => {
        await client.cd(targetDir);
        const pwd = await client.pwd();
        const normalizedPwd = normalizeRemotePath(pwd, targetDir);
        const list = await client.list(normalizedPwd);
        return {
          currentDir: normalizedPwd,
          entries: list
            .filter((item) => item.name !== '.' && item.name !== '..')
            .map((item) => serializeEntry(item, normalizedPwd)),
        };
      });

      res.json({ currentDir, entries });
    } catch (err) {
      const mapped = mapFtpError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ftp/download', async (req: Request, res: Response) => {
    try {
      const session = getSessionFromReq(req);
      const remotePath = normalizeRemotePath(req.body?.path);
      if (remotePath === '/') {
        throw new HttpError(400, 'Cannot download the root directory.');
      }

      const chunks: Buffer[] = [];
      let totalBytes = 0;

      await withFtpClient(session.config, async (client) => {
        const size = await client.size(remotePath).catch(() => 0);
        if (size > MAX_TRANSFER_BYTES) {
          throw new HttpError(413, 'Remote file exceeds the 25 MB browser transfer limit.');
        }
        const collector = new Writable({
          write(chunk, _encoding, callback) {
            const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            totalBytes += buf.length;
            if (totalBytes > MAX_TRANSFER_BYTES) {
              callback(new HttpError(413, 'Remote file exceeds the 25 MB browser transfer limit.'));
              return;
            }
            chunks.push(buf);
            callback();
          },
        });
        await client.downloadTo(collector, remotePath);
      });

      const fileName = sanitizeDownloadFilename(path.posix.basename(remotePath));
      const data = Buffer.concat(chunks);
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('Content-Length', String(data.length));
      res.send(data);
    } catch (err) {
      const mapped = mapFtpError(err);
      if (!res.headersSent) {
        res.status(mapped.status).json({ error: mapped.message });
      }
    }
  });

  app.post('/api/ftp/mkdir', async (req: Request, res: Response) => {
    try {
      const session = getSessionFromReq(req);
      const parentDir = normalizeRemotePath(req.body?.dir, '/');
      const folderName = validateEntryName(req.body?.name);
      const fullPath = parentDir === '/' ? `/${folderName}` : `${parentDir}/${folderName}`;

      await withFtpClient(session.config, async (client) => {
        await client.ensureDir(fullPath);
      });

      res.json({ ok: true, path: fullPath });
    } catch (err) {
      const mapped = mapFtpError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ftp/rename', async (req: Request, res: Response) => {
    try {
      const session = getSessionFromReq(req);
      const fromPath = normalizeRemotePath(req.body?.fromPath);
      if (fromPath === '/') {
        throw new HttpError(400, 'Cannot rename the root directory.');
      }
      const newName = validateEntryName(req.body?.newName);
      const parentDir = path.posix.dirname(fromPath);
      const toPath = parentDir === '/' ? `/${newName}` : `${parentDir}/${newName}`;

      await withFtpClient(session.config, async (client) => {
        await client.rename(fromPath, toPath);
      });

      res.json({ ok: true, path: toPath });
    } catch (err) {
      const mapped = mapFtpError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ftp/delete', async (req: Request, res: Response) => {
    try {
      const session = getSessionFromReq(req);
      const targetPath = normalizeRemotePath(req.body?.path);
      const isDirectory = Boolean(req.body?.isDirectory);
      if (targetPath === '/') {
        throw new HttpError(400, 'Cannot delete the root directory.');
      }

      await withFtpClient(session.config, async (client) => {
        if (isDirectory) {
          await client.removeDir(targetPath);
        } else {
          await client.remove(targetPath);
        }
      });

      res.json({ ok: true });
    } catch (err) {
      const mapped = mapFtpError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Mount Vite middleware in development, or serve static dist/ in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LocalCloud server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
