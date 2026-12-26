import { expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';
import { mount } from '@vue/test-utils';
import VisitorAdmin from '../components/VisitorAdmin.vue';

const visitor = {
  id: 1,
  cedula: 'V-12345678',
  first_name: 'Persona',
  last_name: 'Ficticia',
  company: 'Empresa ficticia',
  isBlocked: false,
};
const data = ref({ visitors: [visitor], total: 1 });
vi.mock('../composables/useAuth', () => ({ useAuth: () => ({ user: ref({ role: 'admin' }) }) }));
vi.mock('../composables/useVisitQueries', () => ({
  useAllVisitorsQuery: () => ({ data, isLoading: ref(false), isError: ref(false), refetch: vi.fn() }),
  useUpdateVisitorMutation: () => ({ mutateAsync: vi.fn(), isPending: ref(false) }),
  useRecentVisitsQuery: () => ({ data: ref([]), isFetching: ref(false) }),
}));
vi.mock('../components/RecentVisits.vue', () => ({ default: { template: '<div/>' } }));
vi.mock('../components/visit/VisitorDetailsModal.vue', () => ({
  default: { name: 'VisitorDetailsModal', props: ['visit'], template: '<div/>' },
}));

it('keeps the selected visitor stable when the list is replaced during a live edit', async () => {
  const wrapper = mount(VisitorAdmin);
  await wrapper.get('tbody tr').trigger('click');
  const modal = wrapper.getComponent({ name: 'VisitorDetailsModal' });
  const opened = modal.props('visit');
  expect(opened.visitor_cedula).toBe(visitor.cedula);
  data.value = { visitors: [{ ...visitor, company: 'Actualizada' }], total: 2 };
  await nextTick();
  expect(wrapper.text()).toContain('Actualizada');
  expect(modal.props('visit')).toBe(opened);
  wrapper.unmount();
});
