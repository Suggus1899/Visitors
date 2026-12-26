import { onBeforeUnmount, onMounted, ref, toValue, type MaybeRefOrGetter } from 'vue';
import { useQueryClient } from '@tanstack/vue-query';
import { API_URL } from '../config/env';
import AuthService from '../services/AuthService';
import { visitQueryKeys } from './useVisitQueries';

export interface UseVisitEventsOptions {
  enabled?: MaybeRefOrGetter<boolean | undefined>;
  reconnectDelayMs?: number;
  maxReconnectAttempts?: number;
}

export const useVisitEvents = (options?: UseVisitEventsOptions) => {
  const queryClient = useQueryClient();
  const isConnected = ref(false);
  const isUsingFallbackPolling = ref(false);

  let controller: AbortController | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const stop = () => {
    controller?.abort();
    clearTimeout(timer);
  };

  onMounted(() => {
    if (toValue(options?.enabled) === false) return;
    const localController = new AbortController();
    controller = localController;
    let attempts = 0;

    const connect = async () => {
      try {
        const open = () =>
          fetch(`${API_URL}/events/visits`, {
            credentials: 'same-origin',
            signal: localController.signal,
          });
        let response = await open();
        if (response.status === 401) {
          await response.body?.cancel();
          await AuthService.refreshAccessToken();
          if (localController.signal.aborted) return;
          response = await open();
        }
        if (response.status === 403) {
          const payload = await response.json();
          if (payload.error?.code === 'PASSWORD_CHANGE_REQUIRED') {
            window.dispatchEvent(
              new CustomEvent('password-change-required', { detail: { message: payload.error.message } }),
            );
          }
        }
        if (!response.ok || !response.body) throw new Error('Conexión de eventos no disponible');
        isConnected.value = true;
        isUsingFallbackPolling.value = false;
        attempts = 0;
        queryClient.invalidateQueries({ queryKey: visitQueryKeys.all });
        queryClient.invalidateQueries({ queryKey: visitQueryKeys.visitors });
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        try {
          while (!localController.signal.aborted) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            if (buffer.length > 65536) throw new Error('Evento demasiado grande');
            const frames = buffer.split(/\r?\n\r?\n/);
            buffer = frames.pop() || '';
            for (const frame of frames) {
              const data = frame
                .split(/\r?\n/)
                .filter(line => line.startsWith('data:'))
                .map(line => line.slice(5).trimStart())
                .join('\n');
              if (!data) continue;
              try {
                const payload = JSON.parse(data);
                if (typeof payload.type === 'string' && payload.type.startsWith('visit:')) {
                  queryClient.invalidateQueries({ queryKey: visitQueryKeys.all });
                  queryClient.invalidateQueries({ queryKey: visitQueryKeys.visitors });
                }
              } catch {
                // Invalid frame does not discard subsequent events.
              }
            }
          }
        } finally {
          await reader.cancel().catch(() => undefined);
          reader.releaseLock();
        }
      } catch {
        // Fallback polling keeps operational lists current during an outage.
      }
      if (localController.signal.aborted) return;
      isConnected.value = false;
      if (++attempts >= (options?.maxReconnectAttempts ?? 5)) {
        isUsingFallbackPolling.value = true;
        return;
      }
      timer = setTimeout(connect, options?.reconnectDelayMs ?? 3000);
    };

    window.addEventListener('auth:logout', stop);
    void connect();
  });

  onBeforeUnmount(() => {
    stop();
    window.removeEventListener('auth:logout', stop);
  });

  return { isConnected, isUsingFallbackPolling };
};
