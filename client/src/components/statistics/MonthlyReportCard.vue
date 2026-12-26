<script setup lang="ts">
import Button from '../ui/Button.vue';
import { Pie } from 'vue-chartjs';
import type { Chart, ChartOptions } from 'chart.js';
import { Download, FileText, ChevronDown, ChevronUp } from 'lucide-vue-next';
import { downloadMonthlyPDF } from './pdfExport';
import toast from '../../utils/toast';
import { ref, useTemplateRef, computed } from 'vue';
interface MonthlyReportCardProps {
  monthlyReport: MonthlyReportData | null;
  selectedMonth: number;
  selectedYear: number;
  months: string[];
  isLoading?: boolean;
}

import type { MonthlyReportData } from './pdfExport';
const { monthlyReport, selectedMonth, selectedYear, isLoading } = defineProps<MonthlyReportCardProps>();
const emit = defineEmits<{ 'update:month': [month: number]; 'update:year': [year: number] }>();
const pieChartRef = useTemplateRef<{ chart: Chart<'pie'> | null }>('pieChartRef');
const showAllReasons = ref(false);
const isDownloading = ref(false);

const chartData = computed(() => {
  if (!monthlyReport?.byReason) return null;

  return {
    labels: monthlyReport.byReason.map((item) => item.reason),
    datasets: [
      {
        data: monthlyReport.byReason.map((item) => item.count),
        backgroundColor: [
          '#3B82F6',
          '#10B981',
          '#F59E0B',
          '#EF4444',
          '#8B5CF6',
          '#EC4899',
          '#06B6D4',
          '#84CC16',
          '#F97316',
          '#6366F1',
        ],
        borderWidth: 0,
      },
    ],
  };
});

const displayedReasons = computed(() => {
  if (!monthlyReport?.byReason) return [];
  return showAllReasons.value ? monthlyReport.byReason : monthlyReport.byReason.slice(0, 5);
});

const handleDownloadPDF = async () => {
  if (!monthlyReport || isDownloading.value || isLoading) return;

  isDownloading.value = true;
  try {
    await downloadMonthlyPDF(
      monthlyReport,
      { current: pieChartRef.value?.chart ?? null },
      selectedMonth,
      selectedYear,
    );
  } catch (error) {
    console.error('Error downloading PDF:', error);
    toast.error('No se pudo exportar el reporte mensual. Inténtalo nuevamente.');
  } finally {
    isDownloading.value = false;
  }
};

const handleMonthChange = (e: Event) => {
  emit('update:month', parseInt((e.target as HTMLSelectElement).value));
  showAllReasons.value = false; // Reset when changing period
};

const handleYearChange = (e: Event) => {
  emit('update:year', parseInt((e.target as HTMLSelectElement).value));
  showAllReasons.value = false; // Reset when changing period
};

const yearOptions = computed(() => {
  const currentYear = new Date().getFullYear();
  const years = [];
  for (let year = currentYear - 2; year <= currentYear + 2; year++) {
    years.push(year);
  }
  return years;
});

const pieOptions: ChartOptions<'pie'> = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      position: 'bottom',
      labels: {
        usePointStyle: true,
        padding: 20,
        font: { size: 11, family: '"IBM Plex Sans"' },
        color: 'rgba(255, 255, 255, 0.7)',
      },
    },
    tooltip: {
      callbacks: {
        label: (context) => {
          const label = context.label || '';
          const value = context.parsed || 0;
          const total = context.dataset.data.reduce((a: number, b: number) => a + b, 0);
          const percentage = ((value / total) * 100).toFixed(1);
          return `${label}: ${value} (${percentage}%)`;
        },
      },
    },
  },
  layout: { padding: 10 },
};
</script>

<template>
  <div class="panel-tech rounded-2xl border border-[color:var(--border-1)] overflow-hidden">
    <div
      class="p-6 border-b border-[color:var(--border-1)] flex flex-col md:flex-row justify-between items-center gap-4 bg-[color:var(--surface-2)]"
    >
      <div class="flex items-center gap-3">
        <div
          class="p-2 bg-[color:var(--surface-1)] text-[color:var(--accent-0)] rounded-lg border border-[color:var(--border-1)]"
        >
          <FileText :size="24" />
        </div>
        <div>
          <h3 class="text-lg font-display uppercase tracking-[0.18em] text-[color:var(--text-1)]">
            Reporte Mensual
          </h3>
          <p class="text-xs text-[color:var(--text-3)] font-medium">Resumen ejecutivo de actividad</p>
        </div>
      </div>

      <div class="flex items-center gap-3">
        <div
          class="flex items-center bg-[color:var(--surface-1)] border border-[color:var(--border-1)] rounded-full px-1 p-1"
        >
          <select
            aria-label="Mes del reporte"
            :value="selectedMonth"
            @change="handleMonthChange"
            :disabled="isLoading"
            class="bg-transparent border-none text-sm font-medium text-[color:var(--text-2)] focus:ring-0 cursor-pointer py-1 pl-3 pr-8 rounded-full hover:bg-[color:var(--surface-2)] transition-colors disabled:opacity-50"
          >
            <option v-for="(m, i) in months" :key="i" :value="i">{{ m }}</option>
          </select>
          <div class="w-px h-4 bg-[color:var(--border-1)] mx-1"></div>
          <select
            aria-label="Año del reporte"
            :value="selectedYear"
            @change="handleYearChange"
            :disabled="isLoading"
            class="bg-transparent border-none text-sm font-medium text-[color:var(--text-2)] focus:ring-0 cursor-pointer py-1 pl-3 pr-8 rounded-full hover:bg-[color:var(--surface-2)] transition-colors disabled:opacity-50"
          >
            <option v-for="year in yearOptions" :key="year" :value="year">{{ year }}</option>
          </select>
        </div>

        <Button
          @click="handleDownloadPDF"
          :disabled="!monthlyReport || isDownloading || isLoading"
          class="btn-ghost px-4 py-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
        >
          <Download :size="16" :class="isDownloading ? 'animate-spin' : ''" />
          <span>{{ isDownloading ? 'Generando...' : 'Descargar PDF' }}</span>
        </Button>
      </div>
    </div>

    <template v-if="isLoading || !monthlyReport"
      ><p role="status" class="p-6 text-sm text-[color:var(--text-3)]">
        {{ isLoading ? 'Cargando datos...' : 'No hay datos suficientes para mostrar el gráfico' }}
      </p></template
    >
    <template v-if="!isLoading && monthlyReport"
      ><div class="p-6 space-y-8">
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div
            class="bg-[color:var(--surface-2)] rounded-2xl p-4 border border-[color:var(--border-1)] flex flex-col items-center justify-center text-center"
          >
            <span class="text-[color:var(--text-3)] text-xs font-semibold uppercase tracking-wider mb-1"
              >Total Visitas</span
            >
            <span class="text-3xl font-black text-[color:var(--text-1)]">{{
              monthlyReport.totalVisits || 0
            }}</span>
          </div>
          <div
            class="bg-[color:var(--surface-2)] rounded-2xl p-4 border border-[color:var(--border-1)] flex flex-col items-center justify-center text-center"
          >
            <span class="text-emerald-300 text-xs font-semibold uppercase tracking-wider mb-1">Completadas</span>
            <span class="text-3xl font-black text-emerald-300">{{ monthlyReport.completionRate || 0 }}%</span>
          </div>
          <div
            class="bg-[color:var(--surface-2)] rounded-2xl p-4 border border-[color:var(--border-1)] flex flex-col items-center justify-center text-center"
          >
            <span class="text-sky-300 text-xs font-semibold uppercase tracking-wider mb-1">Visitantes Únicos</span>
            <span class="text-3xl font-black text-sky-300">{{ monthlyReport.uniqueVisitors || 0 }}</span>
          </div>
          <div
            class="bg-[color:var(--surface-2)] rounded-2xl p-4 border border-[color:var(--border-1)] flex flex-col items-center justify-center text-center"
          >
            <span class="text-[color:var(--text-3)] text-xs font-semibold uppercase tracking-wider mb-1"
              >Duración Promedio</span
            >
            <span class="text-3xl font-black text-[color:var(--text-2)]"
              >{{ Math.round(monthlyReport.averageDuration || 0) }}m</span
            >
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div
            class="lg:col-span-1 bg-[color:var(--surface-2)] rounded-2xl p-4 flex flex-col border border-[color:var(--border-1)]"
          >
            <h4 class="font-bold text-[color:var(--text-1)] mb-6 flex items-center gap-2">
              <span class="w-1.5 h-6 bg-[color:var(--accent-0)] rounded-full"></span>
              Distribución por Motivo
            </h4>
            <div class="h-64 relative">
              <template v-if="chartData"
                ><Pie ref="pieChartRef" :data="chartData" :options="pieOptions" /></template
              ><template v-else
                ><div class="h-full flex items-center justify-center text-[color:var(--text-3)] text-sm">
                  {{ isLoading ? 'Cargando datos...' : 'No hay datos suficientes para mostrar el gráfico' }}
                </div></template
              >
            </div>
          </div>

          <div class="lg:col-span-2">
            <h4 class="font-bold text-[color:var(--text-1)] mb-6 flex items-center gap-2">
              <span class="w-1.5 h-6 bg-[color:var(--accent-1)] rounded-full"></span>
              Detalle de Motivos
            </h4>
            <div class="space-y-4">
              <div v-for="(reason, index) in displayedReasons" :key="`${reason.reason}-${index}`" class="group">
                <div class="flex justify-between items-end mb-1">
                  <span
                    class="font-medium text-[color:var(--text-2)] group-hover:text-[color:var(--text-1)] transition-colors"
                  >
                    {{ reason.reason }}
                  </span>
                  <div class="text-right">
                    <span class="font-bold text-[color:var(--text-1)]">{{ reason.count }}</span>
                    <span class="text-xs text-[color:var(--text-3)] ml-1 font-medium">
                      {{ reason.percentage.toFixed(1) }}%
                    </span>
                  </div>
                </div>
                <div
                  class="w-full h-2.5 bg-[color:var(--surface-2)] rounded-full overflow-hidden border border-[color:var(--border-1)]"
                >
                  <div
                    class="h-full bg-gradient-to-r from-[color:var(--accent-0)] to-[color:var(--accent-1)] rounded-full transition-all duration-500 relative"
                    :style="{ width: `${Math.max(reason.percentage, 2)}%` }"
                  >
                    <div class="absolute inset-0 bg-white/10 w-full h-full animate-[shimmer_2s_infinite]"></div>
                  </div>
                </div>
              </div>

              <template v-if="monthlyReport?.byReason && monthlyReport.byReason.length > 5"
                ><Button
                  @click="showAllReasons = !showAllReasons"
                  class="w-full mt-4 flex items-center justify-center gap-2 text-sm font-medium text-[color:var(--text-3)] hover:text-[color:var(--accent-0)] hover:bg-[color:var(--surface-2)] py-2 rounded-lg transition-all"
                >
                  <template v-if="showAllReasons">
                    <span>Ver menos</span>
                    <ChevronUp :size="16" /> </template
                  ><template v-else>
                    <span>Ver todos ({{ monthlyReport.byReason.length }})</span>
                    <ChevronDown :size="16" />
                  </template> </Button
              ></template>
            </div>
          </div>
        </div></div
    ></template>
  </div>
</template>
