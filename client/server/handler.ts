import { type IncomingMessage, type ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { dispatchApiOrHealth, injectBootstrapHtml, readThemeFromRequest } from './bff';
import { pipeline } from 'node:stream/promises';
import { resolveDocumentNavigation, PUBLIC_DOCUMENT_ROUTES, PRIVATE_ROUTE_ROLES } from './session';

export function nodeToWebRequest(req: IncomingMessage, abortSignal?: AbortSignal): Request {
  const url = 'http://localhost' + (req.url || '/');
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (Array.isArray(value)) {
      headers.set(key, key.toLowerCase() === 'cookie' ? value.join('; ') : value.join(', '));
    } else if (typeof value === 'string') {
      headers.set(key, value);
    }
  }
  const method = req.method || 'GET';
  const hasBody = method !== 'GET' && method !== 'HEAD';
  return new Request(url, {
    method,
    headers,
    body: hasBody ? (Readable.toWeb(req) as unknown as ReadableStream) : undefined,
    signal: abortSignal,
    ...(hasBody ? { duplex: 'half' as const } : {}),
  });
}

export async function writeWebResponse(res: ServerResponse, webRes: Response, method?: string): Promise<void> {
  res.statusCode = webRes.status;
  if (webRes.statusText) res.statusMessage = webRes.statusText;
  const setCookies = typeof webRes.headers.getSetCookie === 'function' ? webRes.headers.getSetCookie() : [];
  if (setCookies.length > 0) {
    res.setHeader('Set-Cookie', setCookies);
  }
  webRes.headers.forEach((value, key) => {
    if (key.toLowerCase() === 'set-cookie') return;
    res.setHeader(key, value);
  });

  if (method === 'HEAD' || !webRes.body) {
    res.end();
    return;
  }

  const contentType = webRes.headers.get('content-type') || '';
  if (contentType.includes('text/event-stream')) {
    res.flushHeaders();
  }

  const nodeStream = Readable.fromWeb(webRes.body as unknown as import('node:stream/web').ReadableStream);
  try {
    await pipeline(nodeStream, res);
  } catch (error) {
    // A browser leaving the page closes its SSE connection.
    if (!res.destroyed) throw error;
  }
}

function validPath(raw: string): boolean {
  try {
    return raw.startsWith('/') && !raw.startsWith('//') && raw.split('/').every(segment => {
      const value = decodeURIComponent(segment);
      return value !== '.' && value !== '..' && !/[/\\\0]/.test(value);
    });
  } catch {
    return false;
  }
}

// Return false only for static files and Vite's own middleware.
export async function handleRequest(req: IncomingMessage, res: ServerResponse,
  loadTemplate: (path: string) => string | Promise<string>): Promise<boolean> {
  const path = (req.url || '/').split('?')[0];
  res.setHeader('Cache-Control', 'private, no-store');
  if (!validPath(path)) {
    res.writeHead(400).end();
    return true;
  }
  const route = path === '/index.html' ? '/' : path.replace(/\/$/, '') || '/';
  const api = path === '/health' || path === '/api/v1' || path.startsWith('/api/v1/');
  if (!api && !Object.hasOwn(PRIVATE_ROUTE_ROLES, route) && !PUBLIC_DOCUMENT_ROUTES.has(route)) return false;
  const abort = new AbortController();
  res.once('close', () => {
    if (!res.writableEnded) abort.abort();
  });
  const request = nodeToWebRequest(req, abort.signal);
  const response = await dispatchApiOrHealth(request);
  if (response) {
    await writeWebResponse(res, response, req.method);
  } else if (api || (req.method !== 'GET' && req.method !== 'HEAD')) {
    res.writeHead(405).end();
  } else {
    const { redirectTo, user } = await resolveDocumentNavigation(route, new URL(request.url).search, request);
    if (redirectTo) {
      res.writeHead(302, { Location: redirectTo }).end();
    } else {
      const html = injectBootstrapHtml(await loadTemplate(path), readThemeFromRequest(request), user);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(req.method === 'HEAD' ? undefined : html);
    }
  }
  return true;
}
