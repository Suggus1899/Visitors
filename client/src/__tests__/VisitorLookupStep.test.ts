import { mount } from '@vue/test-utils';
import { expect, it, vi } from 'vitest';
import VisitorLookupStep from '../components/visit/VisitorLookupStep.vue';

const props = {
  cedula: '',
  nationality: 'V' as const,
  cedulaError: '',
  formData: { first_name: '', last_name: '', photo_url: '', id_photo_url: '' },
  validation: { cedula: null as boolean | null, first_name: null as boolean | null, last_name: null as boolean | null },
  loading: false,
  canProceed: false,
  onCedulaChange: vi.fn(),
  onSearch: vi.fn(),
  onFormDataChange: vi.fn(),
  onShowHistory: vi.fn(),
  onNext: vi.fn(),
  getInputClass: (valid: boolean | null) =>
    `input-tech ${valid === null ? '' : valid ? 'valid' : 'invalid'}`,
};


it('keeps the entered digits when switching nationality and supports lookup on blur and click', async () => {
  const view = mount(VisitorLookupStep, { props });
  const input = view.get('[aria-label="Cédula"]');
  await input.setValue('81234567');
  expect(props.onCedulaChange).toHaveBeenCalledWith('81234567');
  await view.setProps({ cedula: '81234567' });
  await view.get('select').setValue('E');
  expect(props.onCedulaChange).toHaveBeenCalledWith('81234567', 'E');
  await input.trigger('blur');
  const search = view.get('[title="Buscar visitante"]');
  await search.trigger('click');
  expect(props.onSearch).toHaveBeenCalledTimes(2);
  await view.setProps({ loading: true });
  expect(search.attributes('disabled')).toBeDefined();
});

it('shows errors for invalid identification and only enables history once valid', async () => {
  const view = mount(VisitorLookupStep, { props: { ...props, cedulaError: 'Cédula inválida' } });
  expect(view.text()).toContain('Cédula inválida');
  const history = '[title="Ver historial de visitas"]';
  expect(view.find(history).exists()).toBe(false);
  await view.setProps({ validation: { ...props.validation, cedula: true }, cedulaError: '' });
  await view.get(history).trigger('click');
  expect(props.onShowHistory).toHaveBeenCalledOnce();
});

it('updates both names and gates progression on validation', async () => {
  const view = mount(VisitorLookupStep, { props });
  await view.get('[placeholder="Juan Carlos"]').setValue('Juan');
  await view.get('[placeholder="Pérez García"]').setValue('Pérez');
  expect(props.onFormDataChange).toHaveBeenCalledWith('first_name', 'Juan');
  expect(props.onFormDataChange).toHaveBeenCalledWith('last_name', 'Pérez');
  const next = view.get('button.btn-tech');
  expect(next.attributes('disabled')).toBeDefined();
  await view.setProps({ canProceed: true });
  expect(next.attributes('disabled')).toBeUndefined();
  await next.trigger('click');
  expect(props.onNext).toHaveBeenCalledOnce();
});
