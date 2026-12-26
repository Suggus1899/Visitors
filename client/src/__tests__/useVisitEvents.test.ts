import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import { useVisitEvents } from '../composables/useVisitEvents';

const fixtures = vi.hoisted(() => {
  const invalidate = vi.fn();
  return { invalidate, client: { invalidateQueries: invalidate }, refresh: vi.fn() };
});

vi.mock('@tanstack/vue-query', () => ({ useQueryClient: () => fixtures.client }));
vi.mock('../services/AuthService', () => ({ default: { refreshAccessToken: fixtures.refresh } }));

let stream: ReadableStreamDefaultController<Uint8Array>;
const response = () =>
  new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        stream = controller;
      },
    }),
    { headers: { 'Content-Type': 'text/event-stream' } },
  );

function mountEventsComposable(reconnectDelayMs?: number) {
  let state!: ReturnType<typeof useVisitEvents>;
  const Harness = defineComponent({
    setup() {
      state = useVisitEvents(reconnectDelayMs !== undefined ? { reconnectDelayMs } : undefined);
      return () => h('div');
    },
  });
  const wrapper = mount(Harness);
  return { wrapper, getState: () => state };
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('authenticated visit events', () => {
  it('uses same-origin cookies, processes split frames and reconnects', async () => {
    const fetcher = vi.fn().mockImplementation(() => Promise.resolve(response()));
    vi.stubGlobal('fetch', fetcher);
    const { wrapper, getState } = mountEventsComposable(1);
    await vi.waitFor(() => expect(getState().isConnected.value).toBe(true));
    expect(fetcher.mock.calls[0][0]).not.toContain('token=');
    expect(fetcher.mock.calls[0][1].credentials).toBe('same-origin');
    expect(fetcher.mock.calls[0][1].headers).toBeUndefined();
    const encoder = new TextEncoder();
    const before = fixtures.invalidate.mock.calls.length;
    stream.enqueue(encoder.encode('data: {"type":"visit:checked'));
    stream.enqueue(encoder.encode('-in"}\n\n'));
    await vi.waitFor(() => expect(fixtures.invalidate.mock.calls.length).toBeGreaterThan(before));
    expect(fixtures.invalidate).toHaveBeenCalledWith({ queryKey: ['visitors'] });
    stream.close();
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    expect(fetcher.mock.calls[1][1].credentials).toBe('same-origin');
    wrapper.unmount();
  });

  it('refreshes an expired session once and aborts the stream on logout', async () => {
    fixtures.refresh.mockResolvedValue(undefined);
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response('', { status: 401 }))
      .mockImplementation(() => Promise.resolve(response()));
    vi.stubGlobal('fetch', fetcher);
    const { wrapper } = mountEventsComposable();
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    expect(fixtures.refresh).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[1][1].credentials).toBe('same-origin');
    expect(fetcher.mock.calls[1][1].headers).toBeUndefined();
    window.dispatchEvent(new Event('auth:logout'));
    expect(fetcher.mock.calls[1][1].signal.aborted).toBe(true);
    wrapper.unmount();
  });
});
