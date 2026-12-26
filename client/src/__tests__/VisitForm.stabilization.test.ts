import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { mount, flushPromises, enableAutoUnmount } from '@vue/test-utils';
import { ref } from 'vue';
import VisitForm from '../components/VisitForm.vue';
import { VisitService } from '../services/api.v1';
import toast from '../utils/toast';

const fixtures = vi.hoisted(() => ({
    visitor: { cedula: 'V-12345678', first_name: 'Persona', last_name: 'Ficticia', company: 'Empresa ficticia', job_title: 'Proveedor', phone: '+584121234567', isBlocked: false },
    lookup: vi.fn(), save: vi.fn(), playError: vi.fn(), playSuccess: vi.fn()
}));
vi.mock('../composables/useVisitQueries', () => ({
    useVisitorQuery: () => ({ data: ref(fixtures.visitor), isLoading: ref(false), refetch: fixtures.lookup }),
    useUpdateVisitorMutation: () => ({ mutateAsync: fixtures.save })
}));
vi.mock('../composables/useSoundFeedback', () => ({ useSoundFeedback: () => ({ playError: fixtures.playError, playSuccess: fixtures.playSuccess }) }));
vi.mock('../services/api.v1', () => ({ default: { get: vi.fn().mockRejectedValue(new Error('No photograph in this fixture')) }, VisitService: { getCompanies: vi.fn().mockResolvedValue([]), checkIn: vi.fn().mockResolvedValue({}) } }));
vi.mock('../utils/toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));
beforeEach(() => { vi.clearAllMocks(); fixtures.save.mockReset(); fixtures.lookup.mockReset().mockResolvedValue({ data: fixtures.visitor }); });
enableAutoUnmount(afterEach);

async function editExistingVisitor() {
  const view = mount(VisitForm, { global: { stubs: { VisitorHistoryModal: true, PhotoCapture: true, AuthenticatedImage: true } } });
  await view.get('[aria-label="Cédula"]').setValue('12345678');
  await view.get('[title="Buscar visitante"]').trigger('click');
  await flushPromises();
  expect(view.get<HTMLInputElement>('[aria-label="Nombres"]').element.value).toBe('Persona');
  await view.get('.btn-tech').trigger('click');
  expect(view.get<HTMLInputElement>('[aria-label="Teléfono"]').element.value).toBe('4121234567');
  await view.get('[aria-label="Cargo"]').setValue('Proveedor actualizado');
  await view.get('.btn-tech').trigger('click');
  expect(view.get('[role="note"]').text()).toContain('Cada acompañante');
  await view.get('.btn-tech').trigger('click');
  await view.get('[aria-label="Área o departamento"]').setValue('Operaciones');
  await view.get('[aria-label="Persona a visitar"]').setValue('Responsable ficticio');
  await view.get('[aria-label="Motivo de la visita"]').setValue('Entrega');
  await view.get('[aria-label="Actividad de acceso"]').setValue('Descarga');
  expect(view.get('button.btn-tech').attributes('disabled')).toBeDefined();
  await view.get('input[type="checkbox"]').setValue(true);
  return view;
}

describe('existing visitor registration and protected edits', () => {
  it('requires an edit password and does not silently register unsaved changes', async () => {
    const view = await editExistingVisitor();
    await view.get('.btn-tech').trigger('click');
    expect(toast.error).toHaveBeenCalled();
    expect(fixtures.save).not.toHaveBeenCalled();
    expect(VisitService.checkIn).not.toHaveBeenCalled();
  });

  it('stops registration when the protected visitor update fails', async () => {
    fixtures.save.mockRejectedValueOnce(new Error('Contraseña de edición incorrecta'));
    const view = await editExistingVisitor();
    await view.get('input[type="password"]').setValue('wrong-password');
    await view.get('.btn-tech').trigger('click');
    await flushPromises();
    expect(toast.error).toHaveBeenCalledWith('Contraseña de edición incorrecta');
    expect(VisitService.checkIn).not.toHaveBeenCalled();
  });

  it('saves before check-in, keeps the phone prefix and clears the password', async () => {
    fixtures.save.mockResolvedValueOnce({});
    const view = await editExistingVisitor();
    await view.get('input[type="password"]').setValue('OnlyInMemory!18');
    await view.findAll('button').find(button => button.text() === 'PONER EN ESPERA')!.trigger('click');
    await flushPromises();
    expect(fixtures.save).toHaveBeenCalledWith(expect.objectContaining({ cedula: 'V-12345678', data: expect.objectContaining({ editPassword: 'OnlyInMemory!18', job_title: 'Proveedor actualizado', phone: '+584121234567' }) }));
    expect(fixtures.save.mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(VisitService.checkIn).mock.invocationCallOrder[0]);
    expect(VisitService.checkIn).toHaveBeenCalledWith(expect.objectContaining({ visitorData: expect.objectContaining({ phone: '+584121234567', photoBase64: undefined }) }));
    expect(VisitService.checkIn).toHaveBeenCalledWith(expect.objectContaining({ action: 'Descarga' }));
    expect(vi.mocked(VisitService.checkIn).mock.calls[0][0]).not.toHaveProperty('companionName');
    expect(view.emitted('visitAdded')).toHaveLength(1);
    for (const label of ['Cédula', 'Nombres', 'Apellidos']) {
      expect(view.get<HTMLInputElement>('[aria-label="' + label + '"]').element.value).toBe('');
    }
    expect(view.find('input[type="password"]').exists()).toBe(false);
  });
});

it('discards a slow search after changing nationality and registers the new foreign visitor', async () => {
  let finish!: () => void;
  fixtures.lookup.mockImplementationOnce(() => new Promise(resolve => {
    finish = () => resolve({ data: fixtures.visitor });
  })).mockResolvedValueOnce({ data: null });
  const view = mount(VisitForm, { global: { stubs: { VisitorHistoryModal: true, PhotoCapture: true, AuthenticatedImage: true } } });
  const cedula = view.get('[aria-label="Cédula"]');
  await cedula.setValue('81234567');
  await cedula.trigger('blur');
  await view.get('[aria-label="Nacionalidad"]').setValue('E');
  await view.get('[title="Buscar visitante"]').trigger('click');
  await flushPromises();
  await view.get('[aria-label="Nombres"]').setValue('Nueva');
  await view.get('[aria-label="Apellidos"]').setValue('Persona');
  finish();
  await flushPromises();
  expect(view.get<HTMLInputElement>('[aria-label="Nombres"]').element.value).toBe('Nueva');
  await view.get('.btn-tech').trigger('click');
  await view.get('[aria-label="Empresa"]').setValue('Ficticia');
  await view.get('.btn-tech').trigger('click');
  await view.get('[aria-label="Ingresa con vehículo"]').setValue(true);
  expect(view.get('.btn-tech').attributes('disabled')).toBeDefined();
  await view.get('[aria-label="Marca del vehículo"]').setValue('Auto');
  await view.get('[aria-label="Placa del vehículo"]').setValue('abc123');
  await view.get('.btn-tech').trigger('click');
  await view.get('[aria-label="Área o departamento"]').setValue('Operaciones');
  await view.get('[aria-label="Persona a visitar"]').setValue('Responsable ficticio');
  await view.get('[aria-label="Motivo de la visita"]').setValue('Entrega');
  await view.get('input[type="checkbox"]').setValue(true);
  await view.get('button.btn-tech').trigger('click');
  await flushPromises();
  expect(fixtures.save).not.toHaveBeenCalled();
  expect(VisitService.checkIn).toHaveBeenCalledWith(expect.objectContaining({
    status: 'active', visitorCedula: 'E-81234567', vehiclePlate: 'ABC123',
    consent: expect.objectContaining({ accepted: true }),
  }));
});
