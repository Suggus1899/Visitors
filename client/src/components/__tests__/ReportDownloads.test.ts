import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils';
import type { Visit } from '../../types';
import VisitsTable from '../admin/VisitsTable.vue';
import CalendarView from '../admin/CalendarView.vue';
import { VisitService } from '../../services/api.v1';
import * as reportExport from '../../utils/reportExport';
import * as visitExport from '../../utils/visitExport';
import toast from '../../utils/toast';

vi.mock('../../services/api.v1', () => ({
  VisitService: { getAllVisits: vi.fn(), getExportVisits: vi.fn(), getCalendar: vi.fn(), getVisits: vi.fn() },
}));
vi.mock('../visit/VisitorDetailsModal.vue', () => ({ default: () => null }));
vi.mock('../CalendarEventModal.vue', () => ({ default: () => null }));
vi.mock('../../utils/toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));
function button(wrapper: VueWrapper, label: string) {
  const el = wrapper.findAll('button').find((item) => item.text() === label);
  if (!el) throw new Error('Botón no encontrado: ' + label);
  return el;
}
const visits: Visit[] = Array.from({ length: 125 }, (_, i) => ({
  id: i + 1,
  visitor_cedula: 'V-00123456',
  status: 'completed',
  reason: 'Prueba',
  arrival_time: '2026-10-08T12:00:00Z',
  Visitor: {
    cedula: 'V-00123456',
    first_name: `Visitante${i + 1}`,
    last_name: 'Ficticio',
    company: 'Empresa de prueba',
  },
}));
const filters = { status: '' as const, startDate: '', endDate: '', search: '', company: '' };
const props = {
  visits: visits.slice(0, 10),
  totalVisitsCount: 125,
  currentPage: 1,
  totalPages: 13,
  filters,
  sortField: 'company' as const,
  sortDirection: 'asc' as const,
  onFilterChange: vi.fn(),
  onSort: vi.fn(),
  onPageChange: vi.fn(),
};

beforeEach(() => {
  vi.mocked(VisitService.getAllVisits).mockReset();
  vi.mocked(VisitService.getExportVisits).mockReset();
  vi.mocked(VisitService.getCalendar).mockResolvedValue([{ date: '2026-10-08', count: 125 }]);
  vi.mocked(toast.success).mockReset();
  vi.mocked(toast.error).mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('report download controls', () => {
  it('downloads all filtered rows rather than the visible ten and blocks concurrent downloads', async () => {
    let resolve!: (value: { visits: Visit[]; total: number }) => void;
    vi.mocked(VisitService.getExportVisits).mockReturnValueOnce(
      new Promise((done) => {
        resolve = done;
      }),
    );
    let rowCount = 0;
    const save = vi.fn();
    const create = reportExport.createReportPDF;
    vi.spyOn(reportExport, 'createReportPDF').mockImplementation((...args) => {
      const doc = create(...args);
      vi.spyOn(doc, 'save').mockImplementation(() => {
        rowCount = doc.lastAutoTable!.body.length;
        save();
        return doc;
      });
      return doc;
    });
    const wrapper = mount(VisitsTable, { props });
    await button(wrapper, 'Exportar PDF').trigger('click');
    expect(wrapper.findAll('button').filter((b) => b.text() === 'Preparando…' && b.element.disabled)).toHaveLength(
      2,
    );
    resolve({ visits, total: 125 });
    await vi.waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect(rowCount).toBe(125);
    expect(VisitService.getExportVisits).toHaveBeenCalledWith(filters, {
      format: 'pdf',
      sortField: 'company',
      sortDirection: 'asc',
      signal: expect.any(AbortSignal),
    });
    expect(button(wrapper, 'Exportar Excel').element.disabled).toBe(false);
    wrapper.unmount();
  });

  it('shows export failures and restores both controls', async () => {
    vi.mocked(VisitService.getExportVisits).mockRejectedValueOnce(
      new Error('Los registros cambiaron durante la exportación.'),
    );
    const wrapper = mount(VisitsTable, { props });
    await button(wrapper, 'Exportar Excel').trigger('click');
    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Los registros cambiaron durante la exportación.'),
    );
    expect(button(wrapper, 'Exportar PDF').element.disabled).toBe(false);
    expect(button(wrapper, 'Exportar Excel').element.disabled).toBe(false);
    wrapper.unmount();
  });

  it('loads the visible calendar range and exports more than fifty events', async () => {
    vi.mocked(VisitService.getAllVisits).mockResolvedValue(visits);
    let rowCount = 0;
    const create = reportExport.createReportPDF;
    vi.spyOn(reportExport, 'createReportPDF').mockImplementation((...args) => {
      const doc = create(...args);
      vi.spyOn(doc, 'save').mockImplementation(() => {
        rowCount = doc.lastAutoTable!.body.length;
        return doc;
      });
      return doc;
    });
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 8));
    const wrapper = mount(CalendarView, { props: { fetchVisits: vi.fn() } });
    await flushPromises();
    expect(wrapper.findAll('section button')).toHaveLength(125);
    await button(wrapper, 'Exportar Calendario').trigger('click');
    await vi.waitFor(() => expect(rowCount).toBe(125));
    await button(wrapper, 'Día').trigger('click');
    await vi.waitFor(() =>
      expect(VisitService.getAllVisits).toHaveBeenLastCalledWith(
        { startDate: '2026-10-08', endDate: '2026-10-08', status: undefined },
        { maxRecords: 2000, signal: expect.any(AbortSignal) },
      ),
    );
    wrapper.unmount();
  });

  it('uses daily counts for a dense calendar and refuses its PDF without collecting visits', async () => {
    vi.mocked(VisitService.getCalendar).mockResolvedValueOnce([{ date: '2026-10-08', count: 2001 }]);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 8));
    const wrapper = mount(CalendarView, { props: { fetchVisits: vi.fn() } });
    await flushPromises();
    expect(wrapper.text()).toContain('2001 visitas');
    expect(VisitService.getAllVisits).not.toHaveBeenCalled();
    await button(wrapper, 'Exportar Calendario').trigger('click');
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(VisitService.getAllVisits).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('aborts collection when the user cancels an export', async () => {
    vi.mocked(VisitService.getExportVisits).mockImplementationOnce(
      (_filters, options) =>
        new Promise((_resolve, reject) => {
          options?.signal?.addEventListener('abort', () => reject(new DOMException('Canceled', 'AbortError')));
        }),
    );
    const wrapper = mount(VisitsTable, { props });
    await button(wrapper, 'Exportar Excel').trigger('click');
    await button(wrapper, 'Cancelar exportación').trigger('click');
    await vi.waitFor(() => expect(button(wrapper, 'Exportar PDF').element.disabled).toBe(false));
    expect(vi.mocked(VisitService.getExportVisits).mock.calls[0][1]?.signal?.aborted).toBe(true);
    wrapper.unmount();
  });

  it('does not download a workbook if cancellation happens during serialization', async () => {
    vi.mocked(VisitService.getExportVisits).mockResolvedValueOnce({ visits, total: 125 });
    let finish!: (value: ArrayBuffer) => void;
    const workbook = {
      xlsx: {
        writeBuffer: vi.fn(
          () =>
            new Promise<ArrayBuffer>((resolve) => {
              finish = resolve;
            }),
        ),
      },
    };
    vi.spyOn(visitExport, 'buildVisitsWorkbook').mockReturnValue(
      workbook as unknown as ReturnType<typeof visitExport.buildVisitsWorkbook>,
    );
    const wrapper = mount(VisitsTable, { props });
    await button(wrapper, 'Exportar Excel').trigger('click');
    await vi.waitFor(() => expect(workbook.xlsx.writeBuffer).toHaveBeenCalledOnce());
    await button(wrapper, 'Cancelar exportación').trigger('click');
    finish(new ArrayBuffer(0));
    await vi.waitFor(() => expect(button(wrapper, 'Exportar Excel').element.disabled).toBe(false));
    expect(toast.success).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('uses keyboard-operable sorting buttons with an announced sort state', async () => {
    const wrapper = mount(VisitsTable, { props });
    const companySort = wrapper.get('[aria-label="Ordenar por Empresa, ascendente"]').element;
    expect(companySort.closest('th')?.getAttribute('aria-sort')).toBe('ascending');
    await wrapper.get('[aria-label="Ordenar por Llegada"]').trigger('click');
    expect(props.onSort).toHaveBeenCalledWith('arrival_time');
    expect(wrapper.find('[aria-label="Ver detalles de Visitante1 Ficticio"]').exists()).toBe(true);
    wrapper.unmount();
  });

  it.each([
    ['Exportar PDF', 2001],
    ['Exportar Excel', 20001],
  ] as const)('blocks oversized %s before sending a request', async (label, totalVisitsCount) => {
    const wrapper = mount(VisitsTable, { props: { ...props, totalVisitsCount } });
    await button(wrapper, label).trigger('click');
    expect(VisitService.getExportVisits).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledOnce();
    wrapper.unmount();
  });

  it('paginates the selected dense day and does not retrieve the whole date range', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 8));
    vi.mocked(VisitService.getCalendar).mockResolvedValueOnce([{ date: '2026-10-08', count: 2001 }]);
    vi.mocked(VisitService.getVisits)
      .mockResolvedValueOnce({ visits: visits.slice(0, 20), total: 2001 })
      .mockResolvedValueOnce({ visits: visits.slice(20, 40), total: 2001 });
    const wrapper = mount(CalendarView, { props: { fetchVisits: vi.fn() }, attachTo: document.body });
    await flushPromises();
    await wrapper.get('section button').trigger('click');
    await flushPromises();
    const dialog = document.querySelector('[role="dialog"]')!;
    expect(dialog.textContent).toContain('Visitante1 Ficticio');
    const next = Array.from(dialog.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Siguiente')!;
    next.click();
    await flushPromises();
    expect(VisitService.getVisits).toHaveBeenLastCalledWith(
      { page: 2, limit: 20, status: undefined, startDate: '2026-10-08', endDate: '2026-10-08' },
      expect.any(AbortSignal),
    );
    expect(dialog.textContent).toContain('Visitante21 Ficticio');
    expect(VisitService.getAllVisits).not.toHaveBeenCalled();
    wrapper.unmount();
  });
});
