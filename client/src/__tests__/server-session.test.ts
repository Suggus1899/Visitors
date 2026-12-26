import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { readCurrentUser, resolveDocumentNavigation } from '../../server/session';

const fetchMock = vi.fn();

describe('server session lookup and HTTP role redirects', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it('forwards only the proxy supplied client IP to Go', async () => {
    fetchMock.mockResolvedValue(Response.json({ data: { user: { id: 1, username: 'operator', role: 'operador', mustChangePassword: false } } }));
    const req = new Request('https://localhost:5173/', {
      headers: {
        cookie: '__Host-logmaster-access=fixture-access-token',
        'x-real-ip': '203.0.113.8',
        'x-forwarded-for': '198.51.100.77',
        'x-request-id': 'b'.repeat(32),
      },
    });

    await readCurrentUser(req);

    const options = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const headers = new Headers(options.headers);
    expect(headers.get('authorization')).toBe('Bearer fixture-access-token');
    expect(headers.get('x-forwarded-for')).toBe('203.0.113.8');
    expect(headers.get('x-request-id')).toBe('b'.repeat(32));
    expect(options.cache).toBe('no-store');
  });

  it('does not call Go for a request without a session cookie', async () => {
    await expect(readCurrentUser(new Request('https://localhost:5173/'))).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('treats an invalid session cookie as an anonymous request', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));
    const req = new Request('https://localhost:5173/', {
      headers: { cookie: '__Host-logmaster-access=expired' },
    });

    await expect(readCurrentUser(req)).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('enforces the role and renewal HTTP redirect matrix synchronously', async () => {
    // Anonymous without refresh -> /login
    await expect(resolveDocumentNavigation('/admin', '', new Request('https://localhost:5173/admin'))).resolves.toMatchObject({
      redirectTo: '/login',
    });

    // Anonymous with refresh -> /auth/renew
    await expect(
      resolveDocumentNavigation(
        '/admin',
        '?tab=calendar',
        new Request('https://localhost:5173/admin?tab=calendar', {
          headers: { cookie: '__Host-logmaster-refresh=valid-refresh' },
        }),
      ),
    ).resolves.toMatchObject({
      redirectTo: '/auth/renew?returnTo=%2Fadmin%3Ftab%3Dcalendar',
    });

    // Auditor hitting / -> /audit
    fetchMock.mockResolvedValueOnce(
      Response.json({ data: { user: { id: 2, username: 'aud', role: 'auditor', mustChangePassword: false } } }),
    );
    await expect(
      resolveDocumentNavigation(
        '/',
        '',
        new Request('https://localhost:5173/', { headers: { cookie: '__Host-logmaster-access=tok' } }),
      ),
    ).resolves.toMatchObject({ redirectTo: '/audit' });

    // Demo hitting /privacy -> /
    fetchMock.mockResolvedValueOnce(
      Response.json({ data: { user: { id: 5, username: 'demo', role: 'demo', mustChangePassword: false } } }),
    );
    await expect(
      resolveDocumentNavigation(
        '/privacy',
        '',
        new Request('https://localhost:5173/privacy', { headers: { cookie: '__Host-logmaster-access=tok' } }),
      ),
    ).resolves.toMatchObject({ redirectTo: '/' });

    // mustChangePassword hitting / -> /change-password
    fetchMock.mockResolvedValueOnce(
      Response.json({ data: { user: { id: 3, username: 'op', role: 'operador', mustChangePassword: true } } }),
    );
    await expect(
      resolveDocumentNavigation(
        '/',
        '',
        new Request('https://localhost:5173/', { headers: { cookie: '__Host-logmaster-access=tok' } }),
      ),
    ).resolves.toMatchObject({ redirectTo: '/change-password' });
  });
});
