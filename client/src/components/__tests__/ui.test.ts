import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { h } from 'vue';
import Button from '../ui/Button.vue';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../ui/dialog';

describe('Button', () => {
  it('preserves the native form and accessibility attributes and blocks disabled clicks', async () => {
    const click = vi.fn();
    const button = mount(Button, {
      attrs: { title: 'Guardar', 'aria-label': 'Guardar cambios', onClick: click },
      props: { disabled: true, type: 'submit', variant: 'outline', size: 'sm' },
    });
    expect(button.attributes()).toMatchObject({ title: 'Guardar', 'aria-label': 'Guardar cambios', type: 'submit' });
    button.element.click();
    expect(click).not.toHaveBeenCalled();
    await button.setProps({ disabled: false });
    button.element.click();
    expect(click).toHaveBeenCalledTimes(1);
    button.unmount();
  });
});

describe('Dialog', () => {
  it.each([false, true])('exposes an accessible title and respects preventDismiss=%s', async preventDismiss => {
    const wrapper = mount(Dialog, {
      attachTo: document.body,
      props: { open: true },
      slots: { default: () => h(DialogContent, { preventDismiss }, () => [
        h(DialogTitle, () => 'Guardar cambios'),
        h(DialogDescription, () => 'Revisa los datos'),
      ]) },
    });
    try {
      await flushPromises();
      const dialog = document.querySelector('[role="dialog"]')!;
      expect(dialog.querySelector('[aria-label="Cerrar"]')).toBeTruthy();
      expect(document.getElementById(dialog.getAttribute('aria-labelledby')!)?.textContent).toBe('Guardar cambios');
      dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      await flushPromises();
      expect(wrapper.emitted('update:open')).toEqual(preventDismiss ? undefined : [[false]]);
    } finally {
      wrapper.unmount();
    }
  });
});
