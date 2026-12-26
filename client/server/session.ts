import { accessCookie, type CurrentUser, goApiURL, parseCookies, refreshCookie, safeRequestId } from './auth-cookies';

export const PRIVATE_ROUTE_ROLES: Record<string, CurrentUser['role'][] | undefined> = {
  '/': ['operador', 'admin', 'root', 'demo'],
  '/admin': ['admin', 'root'],
  '/audit': ['admin', 'auditor', 'root'],
  '/privacy': ['operador', 'admin', 'auditor', 'root'],
  '/root': ['root'],
  '/change-password': undefined,
};

export const PUBLIC_DOCUMENT_ROUTES = new Set(['/login', '/forgot-password', '/reset-password', '/auth/renew']);

export function landingPathForRole(role: CurrentUser['role']): string {
  if (role === 'root') return '/root';
  if (role === 'auditor') return '/audit';
  return '/';
}

export async function readCurrentUser(request: Request): Promise<CurrentUser | null> {
  const jar = parseCookies(request.headers.get('cookie'));
  const token = jar.get(accessCookie);
  if (!token) return null;
  try {
    const clientIP = request.headers.get('x-real-ip');
    const requestId = safeRequestId(request.headers.get('x-request-id'));
    const response = await fetch(`${goApiURL()}/auth/session`, {
      headers: {
        Authorization: `Bearer ${token}`,
        ...(clientIP ? { 'X-Forwarded-For': clientIP } : {}),
        ...(requestId ? { 'X-Request-ID': requestId } : {}),
      },
      cache: 'no-store',
      signal: request.signal,
    });
    if (!response.ok) return null;
    const result = (await response.json()) as { data?: { user?: CurrentUser } };
    return result.data?.user ?? null;
  } catch {
    return null;
  }
}

export async function resolveDocumentNavigation(
  pathname: string,
  search: string,
  request: Request,
): Promise<{ redirectTo: string | null; user: CurrentUser | null }> {
  const normalized = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;

  if (normalized === '/login') {
    const user = await readCurrentUser(request);
    if (user?.mustChangePassword) return { redirectTo: '/change-password', user };
    if (user) return { redirectTo: landingPathForRole(user.role), user };
    return { redirectTo: null, user: null };
  }

  if (PUBLIC_DOCUMENT_ROUTES.has(normalized)) {
    const user = normalized === '/auth/renew' ? null : await readCurrentUser(request);
    return { redirectTo: null, user };
  }

  if (Object.prototype.hasOwnProperty.call(PRIVATE_ROUTE_ROLES, normalized)) {
    const allowedRoles = PRIVATE_ROUTE_ROLES[normalized];
    const user = await readCurrentUser(request);
    if (!user) {
      const jar = parseCookies(request.headers.get('cookie'));
      if (jar.has(refreshCookie)) {
        const target = `${normalized}${search || ''}`;
        return { redirectTo: `/auth/renew?returnTo=${encodeURIComponent(target)}`, user: null };
      }
      return { redirectTo: '/login', user: null };
    }
    if (user.mustChangePassword && normalized !== '/change-password') {
      return { redirectTo: '/change-password', user };
    }
    if (allowedRoles && !allowedRoles.includes(user.role)) {
      return { redirectTo: landingPathForRole(user.role), user };
    }
    return { redirectTo: null, user };
  }

  return { redirectTo: null, user: await readCurrentUser(request) };
}
