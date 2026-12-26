import { mount, flushPromises } from '@vue/test-utils';
import { expect, it, vi } from 'vitest';
import CalendarEventModal from '../CalendarEventModal.vue';
import type { Visit } from '../../types';

it('names the calendar dialog and closes it with Escape', async () => {
  const onClose = vi.fn();
  const visit = {
    id: 1,
    status: 'completed',
    purpose: 'Prueba',
    Visitor: { first_name: 'Visitante', last_name: 'Ficticio', company: 'Ficticia', cedula: 'V-98989999' },
  } as Visit;
  const wrapper = mount(CalendarEventModal, { props: { visit, isOpen: true, onClose }, attachTo: document.body });
  await flushPromises();
  const dialog = document.querySelector('[role="dialog"]')!;
  expect(document.getElementById(dialog.getAttribute('aria-labelledby')!)?.textContent).toContain(
    'Detalles de la Visita (Calendario)',
  );
  expect(dialog.querySelector('button[aria-label="Cerrar detalles del calendario"]')).toBeTruthy();
  dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  await flushPromises();
  expect(onClose).toHaveBeenCalledOnce();
  wrapper.unmount();
});
