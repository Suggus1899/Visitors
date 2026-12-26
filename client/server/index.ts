import { createServer, type ServerResponse } from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { handleRequest } from './handler';
import { fileURLToPath } from 'node:url';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

const currentDir = resolve(fileURLToPath(new URL('.', import.meta.url)));
const distDir = existsSync(join(currentDir, 'dist', 'index.html'))
  ? join(currentDir, 'dist')
  : resolve(currentDir, '..', 'dist');
const publicDir = existsSync(join(currentDir, 'public'))
  ? join(currentDir, 'public')
  : resolve(currentDir, '..', 'public');

let cachedTemplate: string | null = null;
function loadTemplate(): string {
  if (!cachedTemplate) {
    cachedTemplate = readFileSync(join(distDir, 'index.html'), 'utf8');
  }
  return cachedTemplate;
}

function tryServeStatic(pathname: string, method: string, res: ServerResponse): boolean {
  if (method !== 'GET' && method !== 'HEAD') return false;
  if (pathname === '/' || pathname === '/index.html') return false;
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return false;
  }
  if (decoded.includes('\0') || decoded.includes('\\')) return false;
  const relative = normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, '').replace(/^[/\\]+/, '');
  for (const base of [distDir, publicDir]) {
    const candidate = resolve(base, relative);
    if (extname(candidate) === '.html' || !candidate.startsWith(base)) continue;
    try {
      const stats = statSync(candidate);
      if (!stats.isFile()) continue;
      const ext = extname(candidate).toLowerCase();
      res.statusCode = 200;
      res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
      res.setHeader('Content-Length', stats.size);
      if (pathname.startsWith('/assets/')) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=300');
      }
      if (method === 'HEAD') {
        res.end();
        return true;
      }
      createReadStream(candidate).on('error', () => res.destroy()).pipe(res);
      return true;
    } catch {
      continue;
    }
  }
  return false;
}

const server = createServer(async (req, res) => {
  try {
    if (await handleRequest(req, res, loadTemplate)) return;
    if (tryServeStatic((req.url || '/').split('?')[0], req.method || 'GET', res)) return;
    res.writeHead(404).end('Not Found');
  } catch {
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
    }
    if (!res.writableEnded) {
      res.end(JSON.stringify({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Error interno' } }));
    }
  }
});

const port = Number(process.env.PORT || 3000);
const host = process.env.HOSTNAME || '0.0.0.0';

server.listen(port, host, () => {
  process.stdout.write(`LogMaster frontend BFF listening on http://${host}:${port}\n`);
});

for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sig, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
