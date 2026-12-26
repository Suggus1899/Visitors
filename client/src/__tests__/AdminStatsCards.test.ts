import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import AdminStatsCards from '../components/admin/AdminStatsCards.vue';

describe('AdminStatsCards', () => {
  it.each([
    [142, 0],
    [0, 7],
    [200, 12],
    [0, 0],
  ])('shows total %i and active %i', (totalVisits, activeVisits) => {
    const panel = mount(AdminStatsCards, { props: { totalVisits, activeVisits } });
    expect(panel.findAll('h3').map((h) => h.text())).toEqual(['Visitas Totales', 'Activas Ahora']);
    expect(panel.findAll('p').map((p) => p.text())).toEqual([String(totalVisits), String(activeVisits)]);
  });
});
