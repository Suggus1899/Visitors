<script setup lang="ts">
import Button from '../ui/Button.vue';
import { Bar } from 'vue-chartjs';
import { Download, AlertTriangle } from 'lucide-vue-next';
import { Chart, ChartOptions, ChartData } from 'chart.js';
import { downloadChartPDF } from './pdfExport';
import toast from '../../utils/toast';
import { useTemplateRef } from 'vue';
interface ReasonData {
  reason: string;
  count: number;
}

interface ChartsRowProps {
  period: string;
  weekChartData: ChartData<'bar'>;
  perDayChartData: ChartData<'bar'>;
  dayOfWeekChartData: ChartData<'bar'>;
  chartOptions: ChartOptions<'bar'>;
  topReasons: ReasonData[];
  visitsByWeek: { label: string; count: number }[];
  visitsPerDay: { date: string; count: number }[];
  visitsByDayOfWeek: { dayName: string; count: number }[];
}

const { topReasons, period } = defineProps<ChartsRowProps>();
type BarHandle = { chart: Chart<'bar'> | null };
const weekChartRef = useTemplateRef<BarHandle>('weekChartRef');
const dayChartRef = useTemplateRef<BarHandle>('dayChartRef');
const dayOfWeekChartRef = useTemplateRef<BarHandle>('dayOfWeekChartRef');
const exportChart = async (
  ref: BarHandle | null,
  filename: string,
  title: string,
  data: { labels: string[]; values: number[] },
) => {
  try {
    await downloadChartPDF({ current: ref?.chart ?? null }, filename, title, data, topReasons, period);
  } catch {
    toast.error('No se pudo exportar el gráfico. Inténtalo nuevamente.');
  }
};
</script>

<template>
  <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
    <div class="panel-tech rounded-lg p-5">
      <div class="flex justify-between items-center mb-4">
        <h3 class="font-semibold text-[color:var(--text-1)]">Visitantes por semana</h3>
        <Button
          @click="
            exportChart(weekChartRef, 'visitantes_semana', 'Visitantes por Semana', {
              labels: visitsByWeek.map((d) => d.label),
              values: visitsByWeek.map((d) => d.count),
            })
          "
          class="btn-ghost px-2 py-2"
          title="Descargar PDF"
        >
          <Download :size="18" />
        </Button>
      </div>
      <div class="h-48"><Bar ref="weekChartRef" :data="weekChartData" :options="chartOptions" /></div>
      <div
        class="flex items-center mt-3 p-2 bg-[color:var(--surface-2)] border border-[color:var(--border-1)] rounded text-xs text-[color:var(--text-3)]"
      >
        <AlertTriangle :size="14" class="mr-2" />Semanas parciales incluidas.
      </div>
    </div>

    <div class="panel-tech rounded-lg p-5">
      <div class="flex justify-between items-center mb-4">
        <h3 class="font-semibold text-[color:var(--text-1)]">Visitantes por día</h3>
        <Button
          @click="
            exportChart(dayChartRef, 'visitantes_dia', 'Visitantes por Día', {
              labels: visitsPerDay.map((d) =>
                new Date(d.date.slice(0, 10) + 'T12:00:00').toLocaleDateString('es-VE'),
              ),
              values: visitsPerDay.map((d) => d.count),
            })
          "
          class="btn-ghost px-2 py-2"
          title="Descargar PDF"
        >
          <Download :size="18" />
        </Button>
      </div>
      <div class="h-48"><Bar ref="dayChartRef" :data="perDayChartData" :options="chartOptions" /></div>
    </div>

    <div class="panel-tech rounded-lg p-5">
      <div class="flex justify-between items-center mb-4">
        <h3 class="font-semibold text-[color:var(--text-1)]">Por día de semana</h3>
        <Button
          @click="
            exportChart(dayOfWeekChartRef, 'visitantes_dia_semana', 'Por Día de la Semana', {
              labels: visitsByDayOfWeek.map((d) => d.dayName),
              values: visitsByDayOfWeek.map((d) => d.count),
            })
          "
          class="btn-ghost px-2 py-2"
          title="Descargar PDF"
        >
          <Download :size="18" />
        </Button>
      </div>
      <div class="h-48"><Bar ref="dayOfWeekChartRef" :data="dayOfWeekChartData" :options="chartOptions" /></div>
    </div>
  </div>
</template>
