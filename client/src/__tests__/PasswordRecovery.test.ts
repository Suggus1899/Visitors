import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import ForgotPassword from '../components/ForgotPassword.vue';
import ResetPassword from '../components/ResetPassword.vue';
import api from '../services/api.v1';

const replace = vi.fn();

vi.mock('../services/api.v1', () => ({
  default: { post: vi.fn() },
}));

vi.mock('vue-router', () => ({
  useRouter: () => ({ replace }),
  useRoute: () => ({ query: {} }),
  RouterLink: defineComponent({
    props: ['to'],
    setup(props, { slots }) {
      return () => h('a', { href: props.to }, slots.default?.());
    },
  }),
}));

let wrapper: VueWrapper | null = null;

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.innerHTML = '';
});

describe('password recovery screens', () => {
  it.each(['existing-account', 'unknown-account'])(
    'uses the same generic message for %s',
    async username => {
      vi.mocked(api.post).mockResolvedValueOnce({ data: { success: true } });
      wrapper = mount(ForgotPassword, { attachTo: document.body });

      await wrapper.find('input[aria-label="Nombre de usuario"]').setValue(username);
      const submitBtn = wrapper.findAll('button').find(btn => btn.text().trim() === 'ENVIAR ENLACE')!;
      await submitBtn.trigger('click');
      await flushPromises();

      expect(wrapper.text()).toMatch(/Si la cuenta tiene correo registrado/);
      expect(api.post).toHaveBeenCalledWith('/auth/forgot-password', { username });
      expect(wrapper.text()).not.toMatch(/consola|simulado/i);
    },
  );

  it('prefills the link token and shows a server rejection without navigating away', async () => {
    vi.mocked(api.post).mockRejectedValueOnce({
      response: { data: { error: { message: 'Token expirado' } } },
    });
    wrapper = mount(ResetPassword, {
      props: { initialToken: 'fictitious-token' },
      attachTo: document.body,
    });

    const tokenInput = wrapper.find('input[aria-label="Token de seguridad"]');
    expect((tokenInput.element as HTMLInputElement).value).toBe('fictitious-token');

    await wrapper.find('input[aria-label="Nueva contraseña"]').setValue('NewFictitious!18');
    const submitBtn = wrapper.findAll('button').find(btn => btn.text().trim() === 'CAMBIAR CONTRASEÑA')!;
    await submitBtn.trigger('click');
    await flushPromises();

    await vi.waitFor(() => {
      expect(wrapper!.find('[role="alert"]').text()).toContain('Token expirado');
    });
    expect(api.post).toHaveBeenCalledWith('/auth/reset-password', {
      token: 'fictitious-token',
      newPassword: 'NewFictitious!18',
    });
    expect(replace).not.toHaveBeenCalled();
  });
});
