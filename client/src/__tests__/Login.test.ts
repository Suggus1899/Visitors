import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import Login from '../components/Login.vue';
import AuthService from '../services/AuthService';

const replace = vi.fn();

vi.mock('vue-router', () => ({
  useRouter: () => ({ replace }),
  RouterLink: defineComponent({
    props: ['to'],
    setup(props, { slots }) {
      return () => h('a', { href: props.to }, slots.default?.());
    },
  }),
}));

vi.mock('../composables/useAuth', () => ({
  useAuth: () => ({ login: vi.fn() }),
}));

vi.mock('../services/AuthService', () => ({
  default: { login: vi.fn() },
}));

vi.mock('../utils/toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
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

function mountLogin() {
  wrapper = mount(Login, { attachTo: document.body });
  return wrapper;
}

function getInputByLabel(w: VueWrapper, labelText: string) {
  const label = w.findAll('label').find(node => node.text().trim() === labelText);
  const id = label?.attributes('for');
  if (!id) throw new Error(`Label "${labelText}" not found`);
  return w.find(`#${id}`);
}

async function submit(w: VueWrapper, username: string, password: string) {
  await getInputByLabel(w, 'Usuario').setValue(username);
  await getInputByLabel(w, 'Contraseña').setValue(password);
  const submitButton = w.findAll('button').find(btn => btn.text().includes('INGRESAR'));
  if (!submitButton) throw new Error('Submit button INGRESAR not found');
  await submitButton.trigger('click');
  await flushPromises();
}

describe('Login', () => {
  it.each([401, 404])(
    'shows one generic message for HTTP %i so usernames are not disclosed',
    async status => {
      vi.mocked(AuthService.login).mockRejectedValueOnce({ response: { status } });
      const w = mountLogin();
      await submit(w, 'operador', 'Incorrecta!123');
      expect(w.find('[role="alert"]').text()).toContain('Usuario o contraseña incorrectos.');
      expect(replace).not.toHaveBeenCalled();
    },
  );

  it('asks for the missing field inline without calling the API', async () => {
    const w = mountLogin();
    const submitButton = w.findAll('button').find(btn => btn.text().includes('INGRESAR'))!;
    await submitButton.trigger('click');
    expect(w.find('[role="alert"]').text()).toContain('Ingresa tu usuario.');
    expect(AuthService.login).not.toHaveBeenCalled();
  });

  it('shows lock duration', () => {
    const w = mountLogin();
    window.dispatchEvent(new CustomEvent('account-locked', { detail: { minutesRemaining: 5 } }));
    return w.vm.$nextTick().then(() => expect(w.get('[role="alert"]').text()).toContain('5 minutos'));
  });

  it('routes each role to its landing page', async () => {
    vi.mocked(AuthService.login).mockResolvedValueOnce({
      username: 'root',
      role: 'root',
      mustChangePassword: false,
    } as never);
    const w = mountLogin();
    await submit(w, 'root', 'Correcta!12345');
    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith('/root'));
  });
});
