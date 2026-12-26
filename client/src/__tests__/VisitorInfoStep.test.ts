import { mount } from '@vue/test-utils';
import { expect, it, vi } from 'vitest';
import VisitorInfoStep from '../components/visit/VisitorInfoStep.vue';

const props = {
  formData: { company: '', job_title: '', phone: '' },
  phoneCode: '+58',
  companySuggestions: [],
  showSuggestions: false,
  validation: {
    company: null as boolean | null,
    phone: null as boolean | null,
  },
  canProceed: false,
  onCompanyChange: vi.fn(),
  onCompanyFocus: vi.fn(),
  onCompanyBlur: vi.fn(),
  onSelectCompany: vi.fn(),
  onFormDataChange: vi.fn(),
  onPhoneCodeChange: vi.fn(),
  onNext: vi.fn(),
  onPrev: vi.fn(),
  getInputClass: (_v: boolean | null) => 'input-tech',
};


it('edits company, title, country and numeric phone', async () => {
  const view = mount(VisitorInfoStep, { props });
  await view.get('[placeholder="Nombre de la empresa"]').setValue('Acme');
  expect(props.onCompanyChange).toHaveBeenCalledWith('Acme');
  await view.get('[aria-label="Cargo"]').setValue('Técnico');
  expect(props.onFormDataChange).toHaveBeenCalledWith('job_title', 'Técnico');
  await view.get('select').setValue('+57');
  expect(props.onPhoneCodeChange).toHaveBeenCalledWith('+57');
  await view.get('[placeholder="4121234567"]').setValue('123-4567');
  expect(props.onFormDataChange).toHaveBeenCalledWith('phone', '1234567');
});

it('limits suggestions to matching companies and allows selection', async () => {
  const view = mount(VisitorInfoStep, { props: { ...props, companySuggestions: ['Acme','Otra'], formData: { ...props.formData, company: 'ac' } } });
  expect(view.find('ul').exists()).toBe(false);
  await view.setProps({ showSuggestions: true });
  expect(view.findAll('li')).toHaveLength(1);
  await view.get('li button').trigger('click');
  expect(props.onSelectCompany).toHaveBeenCalledWith('Acme');
});

it('allows returning and only advances when ready', async () => {
  const view = mount(VisitorInfoStep, { props });
  await view.get('button.btn-ghost').trigger('click');
  expect(props.onPrev).toHaveBeenCalledOnce();
  const next = view.get('button.btn-tech');
  expect(next.attributes('disabled')).toBeDefined();
  await view.setProps({ canProceed: true });
  expect(next.attributes('disabled')).toBeUndefined();
  await next.trigger('click');
  expect(props.onNext).toHaveBeenCalledOnce();
});
