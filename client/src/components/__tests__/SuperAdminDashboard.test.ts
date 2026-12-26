import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import api from '../../services/api.v1';
import SuperAdminDashboard from '../SuperAdminDashboard.vue';

vi.mock('../../services/api.v1', () => ({ default: { get: vi.fn(), put: vi.fn(), post: vi.fn() } }));
vi.mock('../../composables/useAuth', () => ({ useAuth: () => ({ user: { role: 'root', username: 'fixture_root' }, logout: vi.fn() }) }));
vi.mock('vue-router', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));
vi.mock('../../utils/toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

afterEach(() => { document.body.innerHTML = ''; });

describe('root account editing', () => {
  it('refreshes password status and reads the Go audit entity field', async () => {
    const user = { id: 3, username: 'test', role: 'operador', mustChangePassword: false };
    vi.mocked(api.get).mockResolvedValueOnce({ data: { data: [user] } })
      .mockResolvedValueOnce({ data: { data: [{ ...user, mustChangePassword: true }] } })
      .mockResolvedValueOnce({ data: { data: { logs: [{ id: 1, entity: 'User', entityId: '3' }] } } });
    vi.mocked(api.post).mockResolvedValueOnce({ data: { success: true } });
    const wrapper = mount(SuperAdminDashboard, { attachTo: document.body });
    try {
      await flushPromises();
      await wrapper.get('button[title="Restablecer contraseña"]').trigger('click');
      await flushPromises();
      const password = document.querySelector<HTMLInputElement>('[aria-label="Nueva contraseña"]')!;
      password.value = 'Pass-Testing-1234';
      password.dispatchEvent(new Event('input'));
      await flushPromises();
      const buttons = () => [...document.querySelectorAll('button')];
      buttons().find(b => b.textContent?.trim() === 'Restablecer')!.click();
      await flushPromises();
      expect(wrapper.text()).toContain('Cambio requerido');
      buttons().find(b => b.textContent?.includes('Logs de Auditoría'))!.click();
      await flushPromises();
      expect(wrapper.text()).toContain('User #3');
    } finally {
      wrapper.unmount();
    }
  });

  it('keeps the root role fixed while allowing an email update', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: [{ id: 42, username: 'fixture_root', role: 'root', email: 'root@example.test', mustChangePassword: false }] } });
    vi.mocked(api.put).mockResolvedValue({ data: { success: true } });
    const wrapper = mount(SuperAdminDashboard, { attachTo: document.body });
    await flushPromises();
    await wrapper.find('button[title="Editar"]').trigger('click');
    await flushPromises();
    const role = document.body.querySelector('select[aria-label="Rol"]') as HTMLSelectElement;
    expect(role.disabled).toBe(true);
    expect(role.value).toBe('root');
    const email = document.body.querySelector('input[aria-label="Correo electrónico"]') as HTMLInputElement;
    email.value = 'changed@example.test';
    email.dispatchEvent(new Event('input'));
    const save = [...document.body.querySelectorAll('button')].find(b => b.textContent?.trim() === 'Guardar Cambios')!;
    save.click();
    await flushPromises();
    expect(api.put).toHaveBeenCalledOnce();
    const [path, body] = vi.mocked(api.put).mock.calls[0];
    expect(path).toBe('/superadmin/users/42');
    expect(JSON.parse(JSON.stringify(body))).toEqual({ username: 'fixture_root', email: 'changed@example.test' });
    wrapper.unmount();
  });
});
