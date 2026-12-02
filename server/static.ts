import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { config } from './config.js';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.map': 'application/json', '.txt': 'text/plain; charset=utf-8',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.svg', '.json', '.map', '.txt']);
const gzCache = new Map<string, { mtime: number; buf: Buffer }>();

function plain(res: ServerResponse, code: number, msg: string): void {
  res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' }).end(msg);
}

export function serveStatic(req: IncomingMessage, res: ServerResponse, url: URL): void {
  const root = config.publicDir;
  let rel: string;
  try {
    rel = decodeURIComponent(url.pathname);
  } catch {
    return plain(res, 400, 'Bad request');
  }
  if (rel.endsWith('/')) rel += 'index.html';

  let file = path.normalize(path.join(root, rel));
  if (file !== root && !file.startsWith(root + path.sep)) return plain(res, 403, 'Forbidden');

  let stat = fs.statSync(file, { throwIfNoEntry: false });
  if (!stat?.isFile()) {
    if (path.extname(rel)) return plain(res, 404, 'Not found'); // missing asset
    file = path.join(root, 'index.html'); // SPA fallback
    stat = fs.statSync(file, { throwIfNoEntry: false });
    if (!stat?.isFile()) {
      return plain(res, 503, 'Frontend not built yet. Run "npm run build" (or use "npm run dev" and open http://localhost:5173).');
    }
  }

  const ext = path.extname(file);
  const headers: Record<string, string | number> = {
    'Content-Type': MIME[ext] ?? 'application/octet-stream',
    'Cache-Control': rel.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    Vary: 'Accept-Encoding',
  };

  let body: Buffer = fs.readFileSync(file);
  if (COMPRESSIBLE.has(ext) && body.length > 1024 && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''))) {
    const hit = gzCache.get(file);
    const gz = hit && hit.mtime === stat.mtimeMs ? hit.buf : zlib.gzipSync(body, { level: 9 });
    gzCache.set(file, { mtime: stat.mtimeMs, buf: gz });
    body = gz;
    headers['Content-Encoding'] = 'gzip';
  }
  headers['Content-Length'] = body.length;
  res.writeHead(200, headers);
  res.end(req.method === 'HEAD' ? undefined : body);
}
