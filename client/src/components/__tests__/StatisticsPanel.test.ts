import { beforeEach, expect, it, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import StatisticsPanel from '../StatisticsPanel.vue';
import { VisitService } from '../../services/api.v1';
import toast from '../../utils/toast';

vi.mock('../../services/api.v1', () => ({
  VisitService: { getStats: vi.fn(), getComparisonStats: vi.fn(), getMonthlyReport: vi.fn() },
}));
vi.mock('../../utils/toast', () => ({ default: { error: vi.fn() } }));
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(VisitService.getStats).mockResolvedValue({
    byWeek: [],
    byDayOfWeek: [],
    topReasons: [],
    visitsPerDay: [],
  });
  vi.mocked(VisitService.getComparisonStats).mockResolvedValue(
    {} as Awaited<ReturnType<typeof VisitService.getComparisonStats>>,
  );
  vi.mocked(VisitService.getMonthlyReport).mockResolvedValue({
    totalVisits: 3,
    uniqueVisitors: 3,
    averageDuration: 30,
    completionRate: 100,
    byReason: [],
  });
});

it.each([true, false])(
  'reloads all stats for a new period and clears stale reports (success: %s)',
  async (success) => {
    const wrapper = mount(StatisticsPanel, {
      global: { stubs: { ChartsRow: true, MonthlyReportCard: true, ComparisonCard: true } },
    });
    await flushPromises();
    const monthly = () => wrapper.getComponent({ name: 'MonthlyReportCard' });
    expect(monthly().props('monthlyReport').totalVisits).toBe(3);
    const year = new Date().getFullYear();
    const month = new Date().getMonth() === 0 ? 2 : 0;
    if (!success) vi.mocked(VisitService.getMonthlyReport).mockRejectedValueOnce(new Error('Offline'));
    monthly().vm.$emit('update:month', month);
    await flushPromises();
    expect(VisitService.getMonthlyReport).toHaveBeenLastCalledWith(month, year);
    expect(VisitService.getComparisonStats).toHaveBeenLastCalledWith(month, year);
    const period = year + (month === 0 ? '-01-' : '-03-');
    expect(VisitService.getStats).toHaveBeenLastCalledWith(period + '01', period + '31');
    if (success) {
      expect(wrapper.getComponent({ name: 'ChartsRow' }).props('period')).toBe(
        (month === 0 ? 'Enero ' : 'Marzo ') + year,
      );
    } else {
      expect(monthly().props('monthlyReport')).toBeNull();
      expect(toast.error).toHaveBeenCalledWith('No se pudieron cargar las estadísticas del período seleccionado.');
    }
    wrapper.unmount();
  },
);
