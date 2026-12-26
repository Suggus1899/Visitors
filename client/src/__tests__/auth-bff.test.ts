import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleApiProxy, handleLogin, injectBootstrapHtml } from '../../server/bff';

const fetchMock = vi.fn();
const request = (origin = 'https://localhost:5173', clientHeaders: Record<string, string> = {}) =>
  new Request('https://localhost:5173/api/v1/auth/login', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json', ...clientHeaders },
    body: JSON.stringify({ username: 'operator', password: 'correct-horse' }),
  });

describe('Node micro-BFF authentication and proxy', () => {
  beforeEach(() => {
    vi.stubEnv('APP_URL', 'https://localhost:5173');
    vi.stubEnv('GO_API_URL', 'http://127.0.0.1:3000');
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('sets secure HttpOnly cookies and returns no bearer tokens to JavaScript', async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        data: {
          accessToken: 'access.secret.token',
          refreshToken: 'refresh.secret.token',
          user: { id: 3, username: 'operator', role: 'operador', mustChangePassword: false },
        },
      }),
    );

    const response = await handleLogin(
      request('https://localhost:5173', {
        'x-real-ip': '203.0.113.8',
        'x-forwarded-for': '198.51.100.99',
        'user-agent': 'LogMaster browser fixture',
      }),
    );
    const body = await response.json();
    const cookies = response.headers.get('set-cookie') || '';

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:3000/api/v1/auth/login',
      expect.objectContaining({ method: 'POST' }),
    );
    const sentHeaders = new Headers((fetchMock.mock.calls[0]?.[1] as RequestInit).headers);
    expect(sentHeaders.get('x-forwarded-for')).toBe('203.0.113.8');
    expect(sentHeaders.get('user-agent')).toBe('LogMaster browser fixture');
    expect(body.data.user.username).toBe('operator');
    expect(JSON.stringify(body)).not.toMatch(/accessToken|refreshToken|access\.secret|refresh\.secret/);
    expect(cookies).toContain('__Host-logmaster-access=access.secret.token');
    expect(cookies).toContain('__Host-logmaster-refresh=refresh.secret.token');
    expect(cookies).toContain('HttpOnly');
    expect(cookies).toContain('Secure');
    expect(cookies).toContain('SameSite=lax');
    expect(cookies).toContain('Path=/');
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });

  it('rejects a forged origin before contacting Go', async () => {
    const response = await handleLogin(request('https://attacker.example'));

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('blocks path traversal segments and refreshes expired GET requests automatically', async () => {
    const traversal = await handleApiProxy(new Request('https://localhost:5173/api/v1/..'), ['..']);
    expect(traversal.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock
      .mockResolvedValueOnce(Response.json({ error: { code: 'UNAUTHORIZED' } }, { status: 401 }))
      .mockResolvedValueOnce(
        Response.json({
          data: {
            accessToken: 'new-access',
            refreshToken: 'new-refresh',
            user: { id: 3, username: 'operator', role: 'operador', mustChangePassword: false },
          },
        }),
      )
      .mockResolvedValueOnce(Response.json({ success: true, data: [] }, { status: 200 }));

    const proxied = await handleApiProxy(
      new Request('https://localhost:5173/api/v1/visits/active', {
        headers: { cookie: '__Host-logmaster-access=old-access; __Host-logmaster-refresh=old-refresh' },
      }),
      ['visits', 'active'],
    );
    expect(proxied.status).toBe(200);
    expect(proxied.headers.get('set-cookie')).toContain('__Host-logmaster-access=new-access');
  });

  it('escapes bootstrap HTML payloads to prevent script breakout', () => {
    const html = injectBootstrapHtml(
      '<!doctype html><html lang="es"><head></head><body></body></html>',
      'dark',
      { id: 1, username: '</script><script>alert(1)</script>', role: 'operador', mustChangePassword: false },
    );
    expect(html).toContain('<html lang="es" class="dark">');
    expect(html).not.toContain('</script><script>alert(1)');
    expect(html).toContain('\\u003c/script>');
  });
});
