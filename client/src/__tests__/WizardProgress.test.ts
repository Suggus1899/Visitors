import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import WizardProgress from '../components/visit/WizardProgress.vue';

it.each([1, 2, 3, 4])('marks completed, active and pending steps at step %i', currentStep => {
  const view = mount(WizardProgress, { props: { currentStep } });
  expect(view.findAll('.step-completed')).toHaveLength(currentStep - 1);
  expect(view.findAll('.step-completed svg')).toHaveLength(currentStep - 1);
  expect(view.get('.step-active').text()).toBe(String(currentStep));
  expect(view.findAll('.step-pending')).toHaveLength(4 - currentStep);
  expect(parseFloat(view.get<HTMLElement>('.wizard-progress-bar').element.style.width)).toBeCloseTo((currentStep - 1) / 3 * 100);
});
