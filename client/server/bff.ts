import {
  accessCookie,
  clearSessionCookies,
  clientRequestHeaders,
  failure,
  goApiURL,
  originAllowed,
  parseCookies,
  refreshCookie,
  setSessionCookies,
  themeCookie,
  type CurrentUser,
} from './auth-cookies';

const hopHeaders = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'set-cookie',
  'server',
  'date',
]);

type SessionTokens = { accessToken: string; refreshToken: string; user: CurrentUser };

export function handleHealth(): Response {
  return Response.json({ status: 'ok' }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function handleLogin(request: Request): Promise<Response> {
  if (!originAllowed(request)) return failure(403, 'FORBIDDEN', 'Origen no autorizado');
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return failure(400, 'VALIDATION_ERROR', 'Datos de acceso inválidos');
  }
  try {
    const upstream = await fetch(`${goApiURL()}/auth/login`, {
      method: 'POST',
      headers: clientRequestHeaders(request, { 'Content-Type': 'application/json' }),
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: request.signal,
    });
    const result = (await upstream.json()) as {
      success?: boolean;
      data?: { accessToken?: string; refreshToken?: string; user?: unknown };
      error?: unknown;
    };
    if (!upstream.ok || !result.data?.accessToken || !result.data.refreshToken || !result.data.user) {
      return Response.json(
        { success: false, error: result.error },
        { status: upstream.status, headers: { 'Cache-Control': 'private, no-store' } },
      );
    }
    const headers = new Headers({ 'Cache-Control': 'private, no-store', 'Content-Type': 'application/json' });
    setSessionCookies(headers, result.data.accessToken, result.data.refreshToken);
    return new Response(JSON.stringify({ success: true, data: { user: result.data.user } }), {
      status: 200,
      headers,
    });
  } catch {
    return failure(503, 'BACKEND_UNAVAILABLE', 'No se pudo conectar con el servicio de acceso');
  }
}

export async function handleLogout(request: Request): Promise<Response> {
  if (!originAllowed(request)) return failure(403, 'FORBIDDEN', 'Origen no autorizado');
  const jar = parseCookies(request.headers.get('cookie'));
  const accessToken = jar.get(accessCookie);
  const refreshToken = jar.get(refreshCookie);
  const headers = new Headers({ 'Cache-Control': 'private, no-store' });

  if (accessToken || refreshToken) {
    try {
      const upstream = await fetch(`${goApiURL()}/auth/logout`, {
        method: 'POST',
        headers: clientRequestHeaders(request, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ accessToken, refreshToken }),
        cache: 'no-store',
        signal: request.signal,
      });
      clearSessionCookies(headers);
      if (upstream.ok) {
        return new Response(null, { status: 204, headers });
      }
      headers.set('Content-Type', 'application/json');
      return new Response(
        JSON.stringify({
          success: false,
          error: { code: 'SESSION_REVOCATION_FAILED', message: 'No se pudo confirmar el cierre de todas las sesiones' },
        }),
        { status: 503, headers },
      );
    } catch {
      clearSessionCookies(headers);
      headers.set('Content-Type', 'application/json');
      return new Response(
        JSON.stringify({
          success: false,
          error: { code: 'SESSION_REVOCATION_FAILED', message: 'No se pudo confirmar el cierre de todas las sesiones' },
        }),
        { status: 503, headers },
      );
    }
  }

  clearSessionCookies(headers);
  return new Response(null, { status: 204, headers });
}

export async function handleRefresh(request: Request): Promise<Response> {
  if (!originAllowed(request)) return failure(403, 'FORBIDDEN', 'Origen no autorizado');
  const jar = parseCookies(request.headers.get('cookie'));
  const refreshToken = jar.get(refreshCookie);
  if (!refreshToken) {
    const headers = new Headers({ 'Cache-Control': 'private, no-store', 'Content-Type': 'application/json' });
    clearSessionCookies(headers);
    return new Response(
      JSON.stringify({ success: false, error: { code: 'INVALID_TOKEN', message: 'Sesión vencida' } }),
      { status: 401, headers },
    );
  }
  try {
    const upstream = await fetch(`${goApiURL()}/auth/refresh`, {
      method: 'POST',
      headers: clientRequestHeaders(request, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store',
      signal: request.signal,
    });
    const result = (await upstream.json()) as {
      data?: { accessToken?: string; refreshToken?: string; user?: unknown };
      error?: unknown;
    };
    if (!upstream.ok || !result.data?.accessToken || !result.data.refreshToken || !result.data.user) {
      const headers = new Headers({ 'Cache-Control': 'private, no-store', 'Content-Type': 'application/json' });
      if (upstream.status === 401) clearSessionCookies(headers);
      return new Response(JSON.stringify({ success: false, error: result.error }), {
        status: upstream.status,
        headers,
      });
    }
    const headers = new Headers({ 'Cache-Control': 'private, no-store', 'Content-Type': 'application/json' });
    setSessionCookies(headers, result.data.accessToken, result.data.refreshToken);
    return new Response(JSON.stringify({ success: true, data: { user: result.data.user } }), {
      status: 200,
      headers,
    });
  } catch {
    return failure(503, 'BACKEND_UNAVAILABLE', 'No se pudo renovar la sesión');
  }
}

async function refreshTokens(refreshToken: string, request: Request): Promise<SessionTokens | null> {
  const response = await fetch(`${goApiURL()}/auth/refresh`, {
    method: 'POST',
    headers: clientRequestHeaders(request, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ refreshToken }),
    cache: 'no-store',
    signal: request.signal,
  });
  const result = (await response.json()) as {
    data?: { accessToken?: string; refreshToken?: string; user?: CurrentUser };
    error?: unknown;
  };
  if (!response.ok || !result.data?.accessToken || !result.data.refreshToken || !result.data.user) return null;
  return {
    accessToken: result.data.accessToken,
    refreshToken: result.data.refreshToken,
    user: result.data.user,
  };
}

export async function handleApiProxy(request: Request, path: string[]): Promise<Response> {
  if (!path.length || path.some(part => !part || part === '.' || part === '..' || part.includes('/') || part.includes('\\'))) {
    return failure(404, 'NOT_FOUND', 'Ruta no encontrada');
  }
  if (!['GET', 'HEAD'].includes(request.method) && !originAllowed(request)) {
    return failure(403, 'FORBIDDEN', 'Origen no autorizado');
  }

  const target = new URL(`${goApiURL()}/${path.map(encodeURIComponent).join('/')}`);
  target.search = new URL(request.url).search;
  const jar = parseCookies(request.headers.get('cookie'));
  let access = jar.get(accessCookie);
  const refresh = jar.get(refreshCookie);
  let tokens: SessionTokens | null = null;

  const isGetOrHead = ['GET', 'HEAD'].includes(request.method);


  const send = (token?: string) => {
    const headers = new Headers();
    for (const name of ['accept', 'content-type', 'range', 'if-none-match', 'if-modified-since']) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    headers.set('Accept-Encoding', 'identity');
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const clientHeaders = clientRequestHeaders(request, headers);
    return fetch(target, {
      method: request.method,
      headers: clientHeaders,
      ...(request.body ? { body: request.body, duplex: 'half' as const } : {}),
      cache: 'no-store',
      redirect: 'manual',
      signal: request.signal,
    });
  };

  try {
    let upstream = await send(access);
    if (upstream.status === 401 && refresh && isGetOrHead) {
      const body = (await upstream
        .clone()
        .json()
        .catch(() => null)) as { error?: { code?: string } } | null;
      if (!access || request.method === 'HEAD' || body?.error?.code === 'UNAUTHORIZED') {
        tokens = await refreshTokens(refresh, request);
        if (tokens) {
          void upstream.body?.cancel();
          access = tokens.accessToken;
          upstream = await send(access);
        }
      }
    }

    const headers = new Headers({ 'Cache-Control': 'private, no-store' });
    upstream.headers.forEach((value, name) => {
      if (!hopHeaders.has(name.toLowerCase())) headers.set(name, value);
    });
    headers.set('Cache-Control', 'private, no-store');
    if (tokens) setSessionCookies(headers, tokens.accessToken, tokens.refreshToken);
    if (upstream.ok && target.pathname.endsWith('/auth/change-password')) clearSessionCookies(headers);
    return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers });
  } catch {
    return failure(503, 'BACKEND_UNAVAILABLE', 'El servicio no está disponible');
  }
}

export async function dispatchApiOrHealth(request: Request): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname === '/health' && (request.method === 'GET' || request.method === 'HEAD')) {
    return handleHealth();
  }
  if (url.pathname === '/api/v1/auth/login' && request.method === 'POST') {
    return handleLogin(request);
  }
  if (url.pathname === '/api/v1/auth/logout' && request.method === 'POST') {
    return handleLogout(request);
  }
  if (url.pathname === '/api/v1/auth/refresh' && request.method === 'POST') {
    return handleRefresh(request);
  }
  if (url.pathname === '/api/v1' || url.pathname.startsWith('/api/v1/')) {
    const raw = url.pathname.slice('/api/v1/'.length);
    const segments = raw ? raw.split('/').map(part => {
      try { return decodeURIComponent(part); } catch { return part; }
    }) : [];
    if (['auth/login', 'auth/logout', 'auth/refresh'].includes(segments.join('/'))) {
      return failure(405, 'METHOD_NOT_ALLOWED', 'Operación no permitida');
    }
    return handleApiProxy(request, segments);
  }
  return null;
}

export function readThemeFromRequest(request: Request): 'light' | 'dark' {
  const jar = parseCookies(request.headers.get('cookie'));
  return jar.get(themeCookie) === 'dark' ? 'dark' : 'light';
}

export function injectBootstrapHtml(templateHtml: string, theme: 'light' | 'dark', user: CurrentUser | null): string {
  const safeJson = JSON.stringify({ theme, user }).replace(/</g, '\\u003c');
  const bootstrapTag = `<script id="logmaster-bootstrap" type="application/json">${safeJson}</script>`;
  const withHtmlClass = templateHtml.replace(
    /<html\b([^>]*)>/i,
    (_match, attrs: string) => `<html${attrs} class="${theme}">`,
  );
  return withHtmlClass.replace('</head>', () => `  ${bootstrapTag}\n  </head>`);
}
