import { mount, flushPromises } from '@vue/test-utils';
import { afterEach, expect, it, vi } from 'vitest';
import PhotoCapture from '../PhotoCapture.vue';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function mockCamera() {
  const stop = vi.fn();
  const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [{ stop }] });
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia, enumerateDevices: async () => [] } });
  return { stop, getUserMedia };
}

it('opens with a native keyboard-focusable button and releases the camera on unmount', async () => {
  const { getUserMedia, stop } = mockCamera();
  const view = mount(PhotoCapture, { attachTo: document.body });
  const trigger = view.get<HTMLButtonElement>('button[aria-label="Usar cámara"]');
  trigger.element.focus();
  expect(document.activeElement).toBe(trigger.element);
  expect(getUserMedia).not.toHaveBeenCalled();
  trigger.element.click();
  await flushPromises();
  expect(getUserMedia).toHaveBeenCalledWith({ video: true });
  expect(view.text()).toContain('Capturar (3s)');
  expect(view.find('video').exists()).toBe(true);
  view.unmount();
  expect(stop).toHaveBeenCalledOnce();
});

it.each([true, false])('captures a JPEG and stops the camera (countdown %s)', async countdown => {
  const { stop } = mockCamera();
  const view = mount(PhotoCapture);
  await view.get('[aria-label="Usar cámara"]').trigger('click');
  await flushPromises();
  const preview = view.get('video').element;
  Object.defineProperty(preview, 'readyState', { value: 3 });
  const drawImage = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D);
  const encode = vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,AAAA');
  if (countdown) {
    vi.useFakeTimers();
    await view.findAll('button').find(button => button.text() === 'Capturar (3s)')!.trigger('click');
    await vi.advanceTimersByTimeAsync(2999);
    expect(drawImage).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
  } else {
    await view.get('[aria-label="Captura instantánea"]').trigger('click');
  }
  expect(drawImage).toHaveBeenCalledWith(preview, 0, 0);
  expect(encode).toHaveBeenCalledWith('image/jpeg');
  expect(view.emitted('capture')).toEqual([['data:image/jpeg;base64,AAAA']]);
  expect(stop).toHaveBeenCalledOnce();
  view.unmount();
});

it('rejects oversized photos before reading them into memory', async () => {
  vi.stubGlobal('FileReader', vi.fn());
  const view = mount(PhotoCapture);
  const input = view.get('input[type="file"]');
  const file = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' });
  Object.defineProperty(input.element, 'files', { value: [file] });
  await input.trigger('change');
  expect(FileReader).not.toHaveBeenCalled();
  view.unmount();
});
