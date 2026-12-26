import { describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import AuditFilters from '../audit/AuditFilters.vue';

describe('AuditFilters', () => {
  it('uses actions supplied by the server and names date controls', async () => {
    const change = vi.fn();
    const wrapper = mount(AuditFilters, {
      props: { actions: ['LOGIN', 'VISIT_CHECKOUT'], filterAction: '', 'onUpdate:filterAction': change },
    });
    await wrapper.find('select[aria-label="Acción de auditoría"]').setValue('VISIT_CHECKOUT');
    expect(change).toHaveBeenCalledWith('VISIT_CHECKOUT');
    expect(wrapper.find('input[aria-label="Fecha inicial de auditoría"]').exists()).toBe(true);
    expect(wrapper.find('input[aria-label="Fecha final de auditoría"]').exists()).toBe(true);
  });
});
