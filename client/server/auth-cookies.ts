export const accessCookie = '__Host-logmaster-access';
export const refreshCookie = '__Host-logmaster-refresh';
export const themeCookie = 'logmaster-theme';
const requestIdPattern = /^[a-f0-9]{32}$/;

export type CurrentUser = {
  id: number;
  username: string;
  role: 'root' | 'admin' | 'operador' | 'auditor' | 'demo';
  mustChangePassword: boolean;
};

export const goApiURL = () => (process.env.GO_API_URL || 'http://127.0.0.1:3000').replace(/\/$/, '') + '/api/v1';

export function safeRequestId(value: string | null): string | undefined {
  return value && requestIdPattern.test(value) ? value : undefined;
}

export function clientRequestHeaders(request: Request, initial?: HeadersInit): Headers {
  const headers = new Headers(initial);
  const ip = request.headers.get('x-real-ip');
  const requestId = safeRequestId(request.headers.get('x-request-id'));
  const userAgent = request.headers.get('user-agent');
  if (ip) headers.set('X-Forwarded-For', ip);
  if (requestId) headers.set('X-Request-ID', requestId);
  if (userAgent) headers.set('User-Agent', userAgent);
  return headers;
}

export function originAllowed(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    return origin === new URL(process.env.APP_URL || 'https://localhost:5173').origin;
  } catch {
    return false;
  }
}

export function failure(status: number, code: string, message: string): Response {
  return Response.json(
    { success: false, error: { code, message } },
    { status, headers: { 'Cache-Control': 'private, no-store' } },
  );
}

export function parseCookies(cookieHeader: string | null): Map<string, string> {
  const jar = new Map<string, string>();
  if (!cookieHeader) return jar;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim();
    const rawValue = part.slice(eq + 1).trim();
    if (!key) continue;
    try {
      jar.set(key, decodeURIComponent(rawValue));
    } catch {
      jar.set(key, rawValue);
    }
  }
  return jar;
}

function tokenMaxAge(token: string): number | undefined {
  try {
    const segment = token.split('.')[1];
    if (!segment) return undefined;
    const payload = JSON.parse(Buffer.from(segment, 'base64url').toString('utf8')) as { exp?: number };
    return typeof payload.exp === 'number' ? Math.max(0, payload.exp - Math.floor(Date.now() / 1000)) : undefined;
  } catch {
    return undefined;
  }
}

function serializeSessionCookie(name: string, value: string, maxAge?: number): string {
  const parts = [`${name}=${value}`, 'Path=/'];
  if (maxAge !== undefined) parts.push(`Max-Age=${maxAge}`);
  parts.push('HttpOnly', 'Secure', 'SameSite=lax');
  return parts.join('; ');
}

export function setSessionCookies(headers: Headers, access: string, refresh: string): void {
  headers.append('Set-Cookie', serializeSessionCookie(accessCookie, access, tokenMaxAge(access)));
  headers.append('Set-Cookie', serializeSessionCookie(refreshCookie, refresh, tokenMaxAge(refresh)));
}

export function clearSessionCookies(headers: Headers): void {
  headers.append('Set-Cookie', serializeSessionCookie(accessCookie, '', 0));
  headers.append('Set-Cookie', serializeSessionCookie(refreshCookie, '', 0));
}
