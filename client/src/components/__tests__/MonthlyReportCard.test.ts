import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import MonthlyReportCard from '../statistics/MonthlyReportCard.vue';
import { downloadMonthlyPDF } from '../statistics/pdfExport';
vi.mock('vue-chartjs', () => ({ Pie: { name: 'Pie', props: ['data', 'options'], template: '<div/>' } }));
vi.mock('../statistics/pdfExport', () => ({
  downloadMonthlyPDF: vi.fn().mockResolvedValue(undefined),
}));

const mockMonthlyReport = {
  totalVisits: 150,
  uniqueVisitors: 120,
  averageDuration: 45,
  completionRate: 85,
  byReason: [
    { reason: 'Reunión', count: 50, percentage: 33.3 },
    { reason: 'Entrega', count: 30, percentage: 20.0 },
    { reason: 'Mantenimiento', count: 25, percentage: 16.7 },
    { reason: 'Capacitación', count: 20, percentage: 13.3 },
    { reason: 'Otro', count: 20, percentage: 13.3 },
    { reason: 'Inspección', count: 5, percentage: 3.3 },
  ],
};

const defaultProps = {
  monthlyReport: mockMonthlyReport,
  selectedMonth: 0,
  selectedYear: new Date().getFullYear(),
  months: [
    'Enero',
    'Febrero',
    'Marzo',
    'Abril',
    'Mayo',
    'Junio',
    'Julio',
    'Agosto',
    'Septiembre',
    'Octubre',
    'Noviembre',
    'Diciembre',
  ],
  isLoading: false,
};

describe('MonthlyReportCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  it('shows summary, KPI values and correct chart data', () => {
    const wrapper = mount(MonthlyReportCard, { props: defaultProps });
    for (const label of ['Reporte Mensual', 'Resumen ejecutivo de actividad', '150', '85%', '120', '45m'])
      expect(wrapper.text()).toContain(label);
    const data = wrapper.getComponent({ name: 'Pie' }).props('data');
    expect(data.labels).toEqual(mockMonthlyReport.byReason.map((item) => item.reason));
    expect(data.datasets[0].data).toEqual(mockMonthlyReport.byReason.map((item) => item.count));
  });
  it.each([true, false])('disables downloads while loading or missing data (%s)', (isLoading) => {
    const wrapper = mount(MonthlyReportCard, {
      props: { ...defaultProps, isLoading, monthlyReport: isLoading ? mockMonthlyReport : null },
    });
    expect(wrapper.get('[role="status"]').text()).toContain(
      isLoading ? 'Cargando datos...' : 'No hay datos suficientes',
    );
    expect(wrapper.get('button').attributes('disabled')).toBeDefined();
    expect(wrapper.findAll('select').every((el) => el.element.disabled === isLoading)).toBe(true);
  });
  it.each(['month', 'year'] as const)('toggles reasons and resets the list on %s change', async (field) => {
    const wrapper = mount(MonthlyReportCard, { props: defaultProps });
    const toggle = wrapper.findAll('button')[1];
    expect(wrapper.text()).not.toContain('Inspección');
    await toggle.trigger('click');
    expect(wrapper.text()).toContain('Inspección');
    await toggle.trigger('click');
    expect(wrapper.text()).not.toContain('Inspección');
    await toggle.trigger('click');
    const value = field === 'month' ? 3 : defaultProps.selectedYear + 1;
    await wrapper.findAll('select')[field === 'month' ? 0 : 1].setValue(String(value));
    expect(wrapper.emitted('update:' + field)).toEqual([[value]]);
    expect(wrapper.text()).not.toContain('Inspección');
  });
  it('locks the PDF button until generation finishes', async () => {
    let finish!: () => void;
    vi.mocked(downloadMonthlyPDF).mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    const wrapper = mount(MonthlyReportCard, { props: defaultProps });
    const button = wrapper.get('button');
    await button.trigger('click');
    expect(downloadMonthlyPDF).toHaveBeenCalledWith(
      mockMonthlyReport,
      { current: null },
      0,
      defaultProps.selectedYear,
    );
    expect(button.text()).toBe('Generando...');
    expect(button.attributes('disabled')).toBeDefined();
    finish();
    await flushPromises();
    expect(button.attributes('disabled')).toBeUndefined();
  });
});
