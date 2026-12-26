import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { nextTick } from 'vue';
import PasswordChangeModal from '../PasswordChangeModal.vue';
import { AuthAPI } from '../../services/api.v1';
import toast from '../../utils/toast';

vi.mock('../../services/api.v1', () => ({
  AuthAPI: {
    changePassword: vi.fn(),
  },
}));

vi.mock('../../utils/toast', () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

const mockAuthAPI = vi.mocked(AuthAPI);
const mockToast = vi.mocked(toast);

let wrapper: VueWrapper | null = null;

async function mountModal(props: { show: boolean; onPasswordChanged: () => void }) {
  wrapper = mount(PasswordChangeModal, {
    props,
    attachTo: document.body,
  });
  await flushPromises();
  return wrapper;
}

function getByLabelText(labelText: string): HTMLInputElement {
  const labels = Array.from(document.body.querySelectorAll('label'));
  const label = labels.find(el => el.textContent?.trim() === labelText);
  const id = label?.getAttribute('for');
  if (!id) throw new Error(`Label "${labelText}" not found`);
  const input = document.getElementById(id) as HTMLInputElement | null;
  if (!input) throw new Error(`Input "#${id}" not found`);
  return input;
}

async function typeInto(input: HTMLInputElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await nextTick();
}

function getButtonByText(text: string): HTMLButtonElement {
  const buttons = Array.from(document.body.querySelectorAll('button'));
  const button = buttons.find(el => el.textContent?.trim() === text);
  if (!button) throw new Error(`Button "${text}" not found`);
  return button;
}

async function clickElement(el: HTMLElement) {
  el.click();
  await nextTick();
  await flushPromises();
}

describe('PasswordChangeModal', () => {
  const defaultProps = {
    show: true,
    onPasswordChanged: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    defaultProps.onPasswordChanged = vi.fn();
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
    document.body.innerHTML = '';
  });

  it('does not render when show is false', async () => {
    await mountModal({ ...defaultProps, show: false });
    expect(document.body.textContent).not.toContain('Cambio de Contraseña Requerido');
  });

  it('renders correctly when show is true', async () => {
    await mountModal(defaultProps);

    expect(document.body.textContent).toContain('Cambio de Contraseña Requerido');
    expect(document.body.textContent).toContain('Debes cambiar tu contraseña antes de continuar');
    expect(getByLabelText('Contraseña Actual')).toBeTruthy();
    expect(getByLabelText('Nueva Contraseña')).toBeTruthy();
    expect(getByLabelText('Confirmar Nueva Contraseña')).toBeTruthy();
    expect(getButtonByText('Cambiar Contraseña')).toBeTruthy();
  });

  it('shows all password requirements', async () => {
    await mountModal(defaultProps);

    expect(document.body.textContent).toContain('Requisitos de Contraseña:');
    expect(document.body.textContent).toContain('Mínimo 12 caracteres');
    expect(document.body.textContent).toContain('Máximo 72 bytes UTF-8');
    expect(document.body.textContent).toContain('Al menos una letra mayúscula');
    expect(document.body.textContent).toContain('Al menos una letra minúscula');
    expect(document.body.textContent).toContain('Al menos un número');
    expect(document.body.textContent).toContain('Al menos un carácter especial');
  });

  it('validates empty current password', async () => {
    await mountModal(defaultProps);

    await clickElement(getButtonByText('Cambiar Contraseña'));

    expect(document.body.textContent).toContain('La contraseña actual es requerida');
  });

  it('validates empty new password', async () => {
    await mountModal(defaultProps);

    await typeInto(getByLabelText('Contraseña Actual'), 'currentpass');
    await clickElement(getButtonByText('Cambiar Contraseña'));

    expect(document.body.textContent).toContain('La nueva contraseña es requerida');
  });

  it('validates password mismatch', async () => {
    await mountModal(defaultProps);

    await typeInto(getByLabelText('Contraseña Actual'), 'currentpass');
    await typeInto(getByLabelText('Nueva Contraseña'), 'NewPassword123!');
    await typeInto(getByLabelText('Confirmar Nueva Contraseña'), 'DifferentPassword123!');

    await clickElement(getButtonByText('Cambiar Contraseña'));

    expect(document.body.textContent).toContain('Las contraseñas no coinciden');
  });

  it('validates password requirements', async () => {
    await mountModal(defaultProps);

    await typeInto(getByLabelText('Contraseña Actual'), 'currentpass');
    await typeInto(getByLabelText('Nueva Contraseña'), 'weak');
    await typeInto(getByLabelText('Confirmar Nueva Contraseña'), 'weak');

    await clickElement(getButtonByText('Cambiar Contraseña'));

    expect(document.body.textContent).toContain('La nueva contraseña no cumple con todos los requisitos');
  });

  it('shows password strength indicator', async () => {
    await mountModal(defaultProps);

    await typeInto(getByLabelText('Nueva Contraseña'), 'StrongPassword123!');

    const reqSpans = Array.from(document.body.querySelectorAll('[data-met]'));
    const minLenSpan = reqSpans.find(el => el.textContent?.trim() === 'Mínimo 12 caracteres');
    const specialSpan = reqSpans.find(el => el.textContent?.trim() === 'Al menos un carácter especial');

    expect(minLenSpan?.getAttribute('data-met')).toBe('true');
    expect(specialSpan?.getAttribute('data-met')).toBe('true');

    const progressbar = document.body.querySelector('[role="progressbar"][aria-label="Requisitos cumplidos"]');
    expect(progressbar?.getAttribute('aria-valuenow')).toBe('6');
  });

  it('toggles password visibility', async () => {
    await mountModal(defaultProps);

    const currentPasswordInput = getByLabelText('Contraseña Actual');
    const toggleButton = document.body.querySelector(
      'button[aria-label="Mostrar contraseña actual"]',
    ) as HTMLButtonElement;

    expect(currentPasswordInput.type).toBe('password');

    await clickElement(toggleButton);
    expect(currentPasswordInput.type).toBe('text');

    await clickElement(toggleButton);
    expect(currentPasswordInput.type).toBe('password');
  });

  it('submits form successfully', async () => {
    mockAuthAPI.changePassword.mockResolvedValue({ success: true });

    await mountModal(defaultProps);

    await typeInto(getByLabelText('Contraseña Actual'), 'currentpass');
    await typeInto(getByLabelText('Nueva Contraseña'), 'NewPassword123!');
    await typeInto(getByLabelText('Confirmar Nueva Contraseña'), 'NewPassword123!');

    await clickElement(getButtonByText('Cambiar Contraseña'));

    await vi.waitFor(() => {
      expect(mockAuthAPI.changePassword).toHaveBeenCalledWith({
        currentPassword: 'currentpass',
        newPassword: 'NewPassword123!',
        confirmPassword: 'NewPassword123!',
      });
    });

    expect(mockToast.success).toHaveBeenCalledWith('¡Contraseña cambiada exitosamente!');
    expect(defaultProps.onPasswordChanged).toHaveBeenCalled();
  });

  it('handles API errors', async () => {
    mockAuthAPI.changePassword.mockRejectedValue({
      response: {
        data: {
          error: {
            message: 'Contraseña actual incorrecta',
          },
        },
      },
    });

    await mountModal(defaultProps);

    await typeInto(getByLabelText('Contraseña Actual'), 'wrongpass');
    await typeInto(getByLabelText('Nueva Contraseña'), 'NewPassword123!');
    await typeInto(getByLabelText('Confirmar Nueva Contraseña'), 'NewPassword123!');

    await clickElement(getButtonByText('Cambiar Contraseña'));

    await vi.waitFor(() => {
      expect(document.body.textContent).toContain('Contraseña actual incorrecta');
    });
  });

  it('disables form during submission', async () => {
    let resolveRequest: (() => void) | undefined;
    mockAuthAPI.changePassword.mockImplementation(
      () =>
        new Promise(resolve => {
          resolveRequest = () => resolve({ success: true });
        }),
    );

    await mountModal(defaultProps);

    await typeInto(getByLabelText('Contraseña Actual'), 'currentpass');
    await typeInto(getByLabelText('Nueva Contraseña'), 'NewPassword123!');
    await typeInto(getByLabelText('Confirmar Nueva Contraseña'), 'NewPassword123!');

    getButtonByText('Cambiar Contraseña').click();
    await nextTick();

    expect(document.body.textContent).toContain('Cambiando Contraseña...');
    expect(getByLabelText('Contraseña Actual').disabled).toBe(true);
    expect(getByLabelText('Nueva Contraseña').disabled).toBe(true);
    expect(getByLabelText('Confirmar Nueva Contraseña').disabled).toBe(true);

    resolveRequest?.();
    await flushPromises();
  });

  it('clears errors when user starts typing', async () => {
    await mountModal(defaultProps);

    await clickElement(getButtonByText('Cambiar Contraseña'));
    expect(document.body.textContent).toContain('La contraseña actual es requerida');

    await typeInto(getByLabelText('Contraseña Actual'), 'currentpass');
    expect(document.body.textContent).not.toContain('La contraseña actual es requerida');
  });

  it('shows info note', async () => {
    await mountModal(defaultProps);

    expect(document.body.textContent).toMatch(/Nota:/);
    expect(document.body.textContent).toMatch(/Esta ventana no se puede cerrar hasta que cambies tu contraseña/);
  });
});
