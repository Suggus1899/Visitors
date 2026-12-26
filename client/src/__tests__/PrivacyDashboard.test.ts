import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import PrivacyDashboard from '../components/PrivacyDashboard.vue';

const fixture = vi.hoisted(() => ({ role: 'admin' as string, get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
vi.mock('../composables/useAuth', () => ({ useAuth: () => ({ user: { role: fixture.role, username: 'fixture' } }) }));
vi.mock('vue-router', () => ({ useRouter: () => ({ back: vi.fn(), push: vi.fn() }) }));
vi.mock('../services/api.v1', () => ({ default: { get: fixture.get, post: fixture.post, patch: fixture.patch, delete: fixture.delete } }));

const request = { id: 8, requestType: 'access', subjectCedula: 'V-00000001', requestedByName: 'Persona ficticia', status: 'pending', createdAt: '2026-10-01T12:00:00Z' };
const button = (wrapper: ReturnType<typeof mount>, name: string) => wrapper.findAll('button').find(b => b.text() === name);

beforeEach(() => {
  fixture.role = 'admin';
  vi.clearAllMocks();
  fixture.get.mockResolvedValue({ data: { data: { requests: [] } } });
  fixture.delete.mockResolvedValue({ data: { success: true } });
});
afterEach(() => { document.body.innerHTML = ''; });

describe('privacy role matrix', () => {
  it('keeps the auditor read-only while allowing request and subject review', async () => {
    fixture.role = 'auditor';
    fixture.get.mockResolvedValue({ data: { data: { requests: [request] } } });
    const wrapper = mount(PrivacyDashboard);
    await flushPromises();
    expect(wrapper.text()).toContain('Persona ficticia');
    expect(button(wrapper, 'Consultar información e historial')).toBeTruthy();
    expect(wrapper.text()).toContain('Cédula de la persona');
    expect(button(wrapper, 'Registrar solicitud')).toBeFalsy();
    expect(wrapper.text()).not.toContain('Rectificar datos del visitante');
    expect(wrapper.text()).not.toContain('Cancelar datos personales');
    expect(wrapper.find('select[aria-label^="Estado de solicitud"]').exists()).toBe(false);
    expect(fixture.patch).not.toHaveBeenCalled();
    expect(fixture.delete).not.toHaveBeenCalled();
  });

  it('paginates privacy requests using the server total', async () => {
    fixture.get.mockResolvedValue({ data: { data: { requests: [request], pagination: { page: 1, pages: 2 } } } });
    const wrapper = mount(PrivacyDashboard);
    await flushPromises();
    await button(wrapper, 'Siguiente')!.trigger('click');
    await flushPromises();
    expect(fixture.get).toHaveBeenLastCalledWith('/privacy/arco-requests?page=2&limit=20');
    expect(wrapper.text()).toContain('Página 2 de 2');
  });

  it('does not load or expose privacy writes for demo sessions', async () => {
    fixture.role = 'demo';
    const wrapper = mount(PrivacyDashboard);
    await flushPromises();
    expect(button(wrapper, 'Registrar solicitud')).toBeFalsy();
    expect(button(wrapper, 'Confirmar cancelación de datos')).toBeFalsy();
    expect(fixture.get).not.toHaveBeenCalled();
    expect(fixture.post).not.toHaveBeenCalled();
    expect(fixture.patch).not.toHaveBeenCalled();
    expect(fixture.delete).not.toHaveBeenCalled();
  });

  it('keeps foreign subjects intact when an open visit blocks cancellation', async () => {
    fixture.delete.mockRejectedValueOnce({ response: { status: 409, data: { error: { code: 'OPEN_VISIT_EXISTS' } } } });
    const wrapper = mount(PrivacyDashboard);
    await flushPromises();
    await wrapper.get('label input').setValue('E-12345678');
    await wrapper.get('input[placeholder^="Describe la evidencia"]').setValue('Documento original');
    await wrapper.get('input[type="checkbox"]').setValue(true);
    await wrapper.get('details.border-red-500\\/30 form').trigger('submit');
    await flushPromises();
    expect(fixture.delete).toHaveBeenCalledWith('/privacy/subjects/E-12345678', expect.anything());
    expect(wrapper.get('[role="alert"]').text()).toContain('visitas abiertas');
  });

  it('requires explicit identity confirmation and a procedure before personal-data cancellation', async () => {
    const wrapper = mount(PrivacyDashboard);
    await flushPromises();
    expect(wrapper.find('h1').text()).toBe('Privacidad y solicitudes ARCO');
    await wrapper.find('label input').setValue('V-00000001');
    const submit = button(wrapper, 'Confirmar cancelación de datos')!;
    expect(submit.attributes('disabled')).toBeDefined();
    await wrapper.find('input[placeholder^="Describe la evidencia"]').setValue('Documento original');
    expect(submit.attributes('disabled')).toBeDefined();
    await wrapper.find('input[type="checkbox"]').setValue(true);
    expect(submit.attributes('disabled')).toBeUndefined();
    await wrapper.find('details.border-red-500\\/30 form').trigger('submit');
    await flushPromises();
    expect(fixture.delete).toHaveBeenCalledWith('/privacy/subjects/V-00000001', {
      data: { identityVerified: true, verificationMethod: 'Documento original' },
    });
    expect(fixture.patch).not.toHaveBeenCalled();
    expect(fixture.post).not.toHaveBeenCalled();
  });
});
