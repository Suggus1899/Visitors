import { mount } from '@vue/test-utils';
import { expect, it, vi } from 'vitest';
import VisitDetailsStep from '../components/visit/VisitDetailsStep.vue';
import PhotoCapture from '../components/PhotoCapture.vue';
const props = {
  visitAction: 'Ninguna' as const,
  formData: {
    target_department: '',
    host_person: '',
    area: '',
    department: '',
    reason: '',
    photo_url: '',
    id_photo_url: '',
    consent_accepted: false
  },
  loading: false,
  canSubmit: false,
  onFormDataChange: vi.fn(),
  onPhotoCapture: vi.fn(),
  onPhotoRetake: vi.fn(),
  onIdPhotoCapture: vi.fn(),
  onIdPhotoRetake: vi.fn(),
  onVisitActionChange: vi.fn(),
  onSaveStatus: vi.fn(),
  onPrev: vi.fn(),
  getInputClass: (_v: boolean | null) => 'input-tech',
};


it('lists the departments and records purpose, activity, host, department and consent', async () => {
  const view = mount(VisitDetailsStep, { props });
  const department = view.get('[aria-label="Área o departamento"]');
  for (const option of ['Seleccione un área...', 'Administracion', 'Almacén de Repuestos', 'Operaciones']) {
    expect(department.text()).toContain(option);
  }
  await department.setValue('Operaciones');
  await view.get('[aria-label="Persona a visitar"]').setValue('Carlos López');
  await view.get('[aria-label="Motivo de la visita"]').setValue('Reunión');
  await view.get('[aria-label="Actividad de acceso"]').setValue('Descarga');
  await view.get('input[type="checkbox"]').setValue(true);
  expect(props.onVisitActionChange).toHaveBeenCalledWith('Descarga');
  expect(props.onFormDataChange.mock.calls).toEqual([
    ['target_department', 'Operaciones'], ['host_person', 'Carlos López'], ['reason', 'Reunión'], ['consent_accepted', true],
  ]);
});

it('allows two independent optional photographs', async () => {
  const view = mount(VisitDetailsStep, { props });
  expect(view.text().match(/\(Opcional\)/g)).toHaveLength(2);
  const [face, id] = view.findAllComponents(PhotoCapture);
  face.vm.$emit('capture', 'image');
  id.vm.$emit('capture', 'id');
  expect(props.onPhotoCapture).toHaveBeenCalledWith('image');
  expect(props.onIdPhotoCapture).toHaveBeenCalledWith('id');
  await view.setProps({ formData: { ...props.formData, photo_url: 'data:image/png;base64,abc' } });
  expect(view.text()).not.toMatch(/foto del rostro es obligatoria/i);
});

it('prevents invalid or duplicate registration and exposes both save actions', async () => {
  const view = mount(VisitDetailsStep, { props });
  const submit = view.get('button.btn-tech');
  expect(submit.attributes('disabled')).toBeDefined();
  await view.get('button.btn-ghost').trigger('click');
  expect(props.onPrev).toHaveBeenCalledOnce();
  await view.setProps({ canSubmit: true });
  expect(submit.attributes('disabled')).toBeUndefined();
  await submit.trigger('click');
  await view.findAll('button').find(button => button.text() === 'PONER EN ESPERA')!.trigger('click');
  expect(props.onSaveStatus.mock.calls).toEqual([['active'], ['waiting']]);
  await view.setProps({ loading: true });
  expect(submit.attributes('disabled')).toBeDefined();
  expect(submit.text()).toContain('Registrando...');
});
