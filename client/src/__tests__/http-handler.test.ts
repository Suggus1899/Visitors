// @vitest-environment node
import { createServer, request } from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { describe, expect, it, afterEach, beforeEach, vi } from 'vitest';
import { handleRequest } from '../../server/handler';

const template = '<html lang="es"><head></head><body></body></html>';
const listen = async (server: ReturnType<typeof createServer>) => {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
};

describe('HTTP boundary shared by Vite and production', () => {
  let upstream: ReturnType<typeof createServer>;
  let frontend: ReturnType<typeof createServer>;
  let origin: string;
  beforeEach(async () => {
    upstream = createServer();
    vi.stubEnv('GO_API_URL', await listen(upstream));
    frontend = createServer(async (req, res) => {
      if (!await handleRequest(req, res, () => template)) res.writeHead(404).end();
    });
    origin = await listen(frontend);
    vi.stubEnv('APP_URL', origin);
  });
  afterEach(() => {
    for (const server of [frontend, upstream]) {
      server.close();
      server.closeAllConnections();
    }
    vi.unstubAllEnvs();
  });

  it('redirects before HTML and isolates concurrent bootstraps', async () => {
    const response = await fetch(origin + '/admin', { redirect: 'manual' });
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('/login');
    upstream.on('request', (req, res) => {
      const username = req.headers.authorization?.slice(7);
      res.end(JSON.stringify({ data: { user: { username, role: 'admin' } } }));
    });
    const pages = await Promise.all(['uno', 'dos'].map(async name => {
      const cookie = '__Host-logmaster-access=' + name + '; logmaster-theme=' + (name === 'uno' ? 'dark' : 'light');
      return (await fetch(origin + '/admin', { headers: { cookie } })).text();
    }));
    expect(pages[0]).toContain('class="dark"');
    expect(pages[0]).toContain('"username":"uno"');
    expect(pages[1]).toContain('"username":"dos"');
    expect(pages[1]).not.toContain('class="dark"');
  });

  it.each(['/api/v1/../auth/login', '/api/v1/%2e%2e/login', '/api/v1/a%2Fb', '/api/v1/a%5Cb'])(
    'rejects invalid raw path %s before URL normalization', async path => {
      const req = request(origin, { path });
      req.end();
      const [response] = await once(req, 'response');
      expect(response.statusCode).toBe(400);
    },
  );

  it('delivers uploaded bytes before the browser finishes sending the file', async () => {
    const req = request(origin + '/api/v1/visitors/photo', { method: 'POST', headers: { origin } });
    const received = once(upstream, 'request');
    req.write(Buffer.from([0, 255, 1]));
    const [input, output] = await received;
    const [first] = await once(input, 'data');
    expect([...first]).toEqual([0, 255, 1]);
    req.end();
    output.end(first);
    const [response] = await once(req, 'response');
    const [chunk] = await once(response, 'data');
    expect(chunk).toEqual(first);
  });

  it('flushes SSE before upstream closes and cancels on disconnect', async () => {
    const closed = once(upstream, 'request').then(([, res]) => once(res, 'close'));
    upstream.on('request', (_, res) => {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.write('event: system:connected\ndata: {}\n\n');
    });
    const abort = new AbortController();
    const response = await fetch(origin + '/api/v1/events/visits', { signal: abort.signal });
    const { value } = await response.body!.getReader().read();
    expect(new TextDecoder().decode(value)).toContain('system:connected');
    abort.abort();
    await closed;
  });
});
