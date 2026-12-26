import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { ref } from 'vue';
import AuthenticatedImage from '../components/AuthenticatedImage.vue';
import ConfirmDialog from '../components/ui/ConfirmDialog.vue';
import VisitorDetailsModal from '../components/visit/VisitorDetailsModal.vue';
import api, { VisitService } from '../services/api.v1';
import { API_URL } from '../config/env';
import type { Visit } from '../types';

const session = vi.hoisted(() => ({ role: 'admin' }));
vi.mock('../composables/useAuth', () => ({ useAuth: () => ({ user: ref(session) }) }));
vi.mock('../services/api.v1', () => ({
  default: { get: vi.fn() },
  VisitService: {
    getEditHistory: vi.fn().mockResolvedValue([]), getEditHistoryByCedula: vi.fn().mockResolvedValue([]),
    getVisitorPhotoUrl: vi.fn().mockReturnValue(null), getVisitorIdPhotoUrl: vi.fn().mockReturnValue(null),
    getVisitorByCedula: vi.fn().mockResolvedValue({
      first_name: 'Persona', last_name: 'Ficticia', company: 'Empresa ficticia', job_title: 'Proveedor',
      phone: '+584121234567', isBlocked: false,
    }),
    verifyEditPassword: vi.fn(), updateVisitor: vi.fn(), changeVisitorCedula: vi.fn(),
  },
}));
const visit = {
  id: 12, visitor_cedula: 'V-12345678', status: 'completed', purpose: 'Entrega',
  Visitor: { first_name: 'Persona', last_name: 'Ficticia', company: 'Empresa ficticia', isBlocked: false },
} as Visit;

enableAutoUnmount(afterEach);
beforeEach(() => {
  session.role = 'admin';
  vi.clearAllMocks();
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL = vi.fn().mockReturnValue('blob:private');
    static revokeObjectURL = vi.fn();
  });
  vi.mocked(api.get).mockResolvedValue({ data: new Blob(['picture']) });
  vi.mocked(VisitService.verifyEditPassword).mockResolvedValue(true);
  vi.mocked(VisitService.updateVisitor).mockResolvedValue(visit.Visitor!);
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('authenticated photographs', () => {
  const source = API_URL + '/visitors/V-12345678/photo';
  it('notifies the fallback when a protected photograph cannot be loaded', async () => {
    vi.mocked(api.get).mockRejectedValueOnce(new Error('Not found'));
    const view = mount(AuthenticatedImage, { props: { src: source, alt: 'Foto' } });
    await flushPromises();
    expect(view.emitted('error')).toHaveLength(1);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it('uses the authenticated Blob client and revokes URLs on replacement and unmount', async () => {
    const view = mount(AuthenticatedImage, { props: { src: source, alt: 'Foto' } });
    await flushPromises();
    expect(view.get('img').attributes('src')).toBe('blob:private');
    expect(api.get).toHaveBeenCalledWith('/visitors/V-12345678/photo', expect.objectContaining({ responseType: 'blob', signal: expect.any(AbortSignal) }));
    await view.setProps({ src: source + '?changed=1' });
    await flushPromises();
    expect(api.get).toHaveBeenCalledTimes(2);
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
    view.unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
  });

  it('does not create a URL for a response arriving after logout/unmount', async () => {
    let resolve!: (value: { data: Blob }) => void;
    vi.mocked(api.get).mockImplementationOnce(() => new Promise(done => { resolve = done; }));
    const view = mount(AuthenticatedImage, { props: { src: source } });
    const options = vi.mocked(api.get).mock.calls[0][1]!;
    view.unmount();
    expect(options.signal!.aborted).toBe(true);
    resolve({ data: new Blob(['late']) });
    await flushPromises();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it('previews captures locally and never sends credentials to an external image URL', async () => {
    const view = mount(AuthenticatedImage, { props: { src: 'data:image/png;base64,abc' } });
    expect(view.get('img').attributes('src')).toBe('data:image/png;base64,abc');
    await view.setProps({ src: 'https://other.invalid/visitors/photo' });
    expect(view.get('img').attributes('src')).toBeUndefined();
    expect(api.get).not.toHaveBeenCalled();
  });
});

function button(label: string) {
  return [...document.querySelectorAll('button')].find(item => item.textContent?.trim() === label);
}
async function change(label: string, value: string) {
  const control = document.querySelector<HTMLInputElement | HTMLSelectElement>('[aria-label="' + label + '"]')!;
  control.value = value;
  control.dispatchEvent(new Event(control instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
  await flushPromises();
}
async function edit() {
  const view = mount(VisitorDetailsModal, { props: { visit, isOpen: true } });
  await flushPromises();
  button('Editar')!.click();
  await flushPromises();
  await change('Contraseña de edición', 'OnlyInMemory!18');
  button('Validar')!.click();
  await flushPromises();
  expect(document.body.textContent).toContain('Editar Visitante');
  return view;
}

describe('dialogs and visitor edit callers', () => {
  it('supports Escape and clears notes after an external close', async () => {
    const props = { isOpen: true, title: 'Cerrar visita', message: 'Confirmar salida', notesLabel: 'Notas' };
    const view = mount(ConfirmDialog, { props });
    await flushPromises();
    const textarea = document.querySelector('textarea')!;
    textarea.value = 'Nota ficticia';
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    await flushPromises();
    textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await flushPromises();
    expect(view.emitted('cancel')).toHaveLength(1);
    await view.setProps({ isOpen: false });
    await view.setProps({ isOpen: true });
    await flushPromises();
    expect(document.querySelector('textarea')!.value).toBe('');
  });

  it.each(['auditor', 'demo'])('hides visitor editing for %s', async role => {
    session.role = role;
    mount(VisitorDetailsModal, { props: { visit, isOpen: true } });
    await flushPromises();
    expect(button('Editar')).toBeUndefined();
  });

  it('hides editing and photographs for anonymized events', async () => {
    mount(VisitorDetailsModal, { props: { visit: { ...visit, visitor_cedula: null }, isOpen: true } });
    await flushPromises();
    expect(button('Editar')).toBeUndefined();
    expect(VisitService.getVisitorPhotoUrl).not.toHaveBeenCalled();
  });

  it('sends the password at save time and preserves blocking and unsaved edits across live refreshes', async () => {
    const view = await edit();
    await change('Nombre', 'Nuevo');
    document.querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
    await view.setProps({ visit: { ...visit, Visitor: { ...visit.Visitor! } } });
    button('Guardar Cambios')!.click();
    await flushPromises();
    expect(VisitService.updateVisitor).toHaveBeenCalledWith(visit.visitor_cedula, expect.objectContaining({
      editPassword: 'OnlyInMemory!18', isBlocked: true, firstName: 'Nuevo', visitId: visit.id, jobTitle: 'Proveedor', phone: '+584121234567',
    }));
    button('Editar')!.click();
    await flushPromises();
    expect(document.querySelector<HTMLInputElement>('[aria-label="Contraseña de edición"]')!.value).toBe('');
  });

  it('corrects a mistyped cédula before saving the rest of the profile', async () => {
    vi.mocked(VisitService.changeVisitorCedula).mockResolvedValue(visit.Visitor!);
    const view = await edit();
    await change('Nacionalidad de la cédula', 'E');
    await change('Número de cédula', '81234567');
    button('Guardar Cambios')!.click();
    await flushPromises();
    expect(view.emitted('close')).toHaveLength(1);
    expect(VisitService.changeVisitorCedula).toHaveBeenCalledWith('V-12345678', 'E-81234567', 'OnlyInMemory!18');
    expect(VisitService.changeVisitorCedula).toHaveBeenCalledBefore(vi.mocked(VisitService.updateVisitor));
    expect(VisitService.updateVisitor).toHaveBeenCalledWith('E-81234567', expect.objectContaining({ editPassword: 'OnlyInMemory!18' }));
  });

  it('allows an operator to edit personal data while hiding the blocking control', async () => {
    session.role = 'operador';
    await edit();
    expect(document.querySelector('input[type=checkbox]')).toBeNull();
  });
});
