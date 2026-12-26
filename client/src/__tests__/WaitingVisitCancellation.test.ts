import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { ref } from 'vue';
import WaitingVisits from '../components/WaitingVisits.vue';

const fixture = vi.hoisted(() => ({ role: 'operador', cancel: vi.fn(), admit: vi.fn(), success: vi.fn(), error: vi.fn() }));
vi.mock('../composables/useAuth', () => ({ useAuth: () => ({ user: ref({ role: fixture.role }) }) }));
vi.mock('../composables/useVisitQueries', () => ({
  useWaitingVisitsQuery: () => ({
    data: ref([{ id: 21, status: 'waiting', visitor_cedula: 'V-00000021', purpose: 'Entrega ficticia',
      check_in_time: '2026-10-01T12:00:00Z', Visitor: { first_name: 'Visitante', last_name: 'Ficticio', company: 'Empresa ficticia', cedula: 'V-00000021' } }]),
    isLoading: ref(false), isError: ref(false),
  }),
  useAdmitVisitorMutation: () => ({ mutateAsync: fixture.admit }),
  useCancelWaitingVisitMutation: () => ({ mutateAsync: fixture.cancel }),
  useInvalidateVisitQueries: () => vi.fn(),
}));
vi.mock('../services/api.v1', () => ({ VisitService: { getVisitorPhotoUrl: () => null } }));
vi.mock('../utils/toast', () => ({ default: { success: fixture.success, error: fixture.error } }));

enableAutoUnmount(afterEach);
beforeEach(() => {
  fixture.role = 'operador';
  vi.clearAllMocks();
  fixture.cancel.mockResolvedValue({});
});

describe('cancellation of waiting visits', () => {
  it('requires a trimmed reason and does not admit the visitor', async () => {
    const view = mount(WaitingVisits);
    await view.findAll('button').find(b => b.text() === 'CANCELAR VISITA')!.trigger('click');
    await flushPromises();
    const submit = document.querySelector<HTMLButtonElement>('button[type=submit]')!;
    expect(submit.disabled).toBe(true);
    const textarea = document.querySelector<HTMLTextAreaElement>('[aria-label="Motivo de cancelación"]')!;
    textarea.value = ' El anfitrión suspendió la visita ';
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    await flushPromises();
    expect(submit.disabled).toBe(false);
    submit.click();
    await flushPromises();
    expect(fixture.cancel).toHaveBeenCalledWith({ id: 21, reason: 'El anfitrión suspendió la visita' });
    expect(fixture.success).toHaveBeenCalledWith('Visita cancelada');
    expect(fixture.admit).not.toHaveBeenCalled();
  });

  it.each(['auditor', 'demo'])('hides cancellation controls for %s', role => {
    fixture.role = role;
    const view = mount(WaitingVisits);
    expect(view.text()).not.toContain('CANCELAR VISITA');
    expect(fixture.cancel).not.toHaveBeenCalled();
  });
});
