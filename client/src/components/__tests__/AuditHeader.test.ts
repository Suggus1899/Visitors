import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import AuditHeader from '../audit/AuditHeader.vue';

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('../../composables/useAuth', () => ({ useAuth: () => ({ user: { role: 'auditor' } }) }));
vi.mock('../ThemeToggle.vue', () => ({ default: { template: '<span />' } }));

afterEach(() => { document.body.innerHTML = ''; });

describe('AuditHeader accessibility', () => {
  it('names mobile actions and supports keyboard auto-refresh', async () => {
    const change = vi.fn();
    const wrapper = mount(AuditHeader, {
      props: { autoRefresh: false, loading: false, 'onUpdate:autoRefresh': change },
      attachTo: document.body,
    });
    for (const name of ['Exportar auditoría', 'Actualizar auditoría', 'Cerrar sesión']) {
      const button = wrapper.find(`button[aria-label="${name}"]`);
      expect(button.exists()).toBe(true);
      expect(button.attributes('disabled')).toBeUndefined();
    }
    const toggle = wrapper.find('[role="switch"][aria-label="Actualización automática"]');
    expect(toggle.attributes('aria-checked')).toBe('false');
    await toggle.trigger('keydown', { key: ' ' });
    await toggle.trigger('keyup', { key: ' ' });
    await toggle.trigger('click');
    expect(change).toHaveBeenCalledWith(true);
    wrapper.unmount();
  });
});
