<script setup lang="ts">
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  ChartData,
  ChartOptions,
} from 'chart.js';

import ComparisonCard from './statistics/ComparisonCard.vue';
import ChartsRow from './statistics/ChartsRow.vue';
import MonthlyReportCard from './statistics/MonthlyReportCard.vue';
import { ComparisonStats, ReasonData } from '../types';
import { VisitService } from '../services/api.v1';
import toast from '../utils/toast';
import { watch, computed, ref } from 'vue';
ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement);

interface WeekData {
  label: string;
  count: number;
}
interface DayOfWeekData {
  dayName: string;
  count: number;
}
interface DayData {
  date: string;
  count: number;
} // Removed reasons from daily as it is not provided by new API
interface MonthlyReport {
  totalVisits: number;
  uniqueVisitors: number;
  averageDuration: number;
  completionRate: number;
  byReason: { reason: string; count: number; percentage: number }[];
}

const visitsByWeek = ref<WeekData[]>([]);
const visitsByDayOfWeek = ref<DayOfWeekData[]>([]);
const visitsPerDay = ref<DayData[]>([]);
const topReasons = ref<ReasonData[]>([]); // New state for global top reasons
const monthlyReport = ref<MonthlyReport | null>(null);
const comparison = ref<ComparisonStats | null>(null);
const loading = ref(true);
const selectedMonth = ref(new Date().getMonth());
const selectedYear = ref(new Date().getFullYear());

watch(
  [selectedMonth, selectedYear],
  (_, __, onCleanup) => {
    let current = true;
    loading.value = true;
    monthlyReport.value = null;
    const start = new Date(selectedYear.value, selectedMonth.value, 1).toLocaleDateString('en-CA');
    const end = new Date(selectedYear.value, selectedMonth.value + 1, 0).toLocaleDateString('en-CA');
    Promise.all([
      VisitService.getStats(start, end),
      VisitService.getComparisonStats(selectedMonth.value, selectedYear.value),
      VisitService.getMonthlyReport(selectedMonth.value, selectedYear.value),
    ])
      .then(([stats, compData, report]) => {
        if (!current) return;
        visitsByWeek.value = (stats.byWeek || []).map((w) => {
          const [, month, day] = w.weekStart.split('T')[0].split('-');
          return { label: parseInt(day) + '/' + parseInt(month), count: w.count };
        });
        visitsByDayOfWeek.value = stats.byDayOfWeek || [];
        visitsPerDay.value = stats.visitsPerDay || [];
        topReasons.value = stats.byReason
          ? stats.byReason.map((r) => ({ reason: r.purpose, count: r.count }))
          : stats.topReasons || [];
        comparison.value = compData;
        monthlyReport.value = report;
      })
      .catch(() => {
        if (!current) return;
        visitsByWeek.value = [];
        visitsByDayOfWeek.value = [];
        visitsPerDay.value = [];
        topReasons.value = [];
        comparison.value = null;
        toast.error('No se pudieron cargar las estadísticas del período seleccionado.');
      })
      .finally(() => {
        if (current) loading.value = false;
      });
    onCleanup(() => {
      current = false;
    });
  },
  { immediate: true },
);

const chartOptions: ChartOptions<'bar'> = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: '#0f1418',
      titleColor: '#e5edf5',
      bodyColor: '#b1bcc6',
      borderColor: '#2e3842',
      borderWidth: 1,
    },
  },
  scales: {
    y: {
      beginAtZero: true,
      ticks: { stepSize: 1, color: '#b1bcc6' },
      grid: { color: '#1f2a33' },
      border: { color: '#2e3842' },
    },
    x: {
      ticks: { color: '#7c8a97' },
      grid: { display: false },
      border: { color: '#2e3842' },
    },
  },
};

const tealColor = 'rgba(77, 215, 255, 0.7)';
const tealColorHover = 'rgba(77, 215, 255, 1)';

const weekChartData = computed<ChartData<'bar'>>(() => ({
  labels: visitsByWeek.value.map((d) => d.label),
  datasets: [
    {
      label: 'Visitantes',
      data: visitsByWeek.value.map((d) => d.count),
      backgroundColor: tealColor,
      hoverBackgroundColor: tealColorHover,
      borderColor: '#1c9bc0',
      borderWidth: 1,
      borderRadius: 4,
    },
  ],
}));

const dayOfWeekChartData = computed<ChartData<'bar'>>(() => ({
  labels: visitsByDayOfWeek.value.map((d) => d.dayName.substring(0, 3)),
  datasets: [
    {
      label: 'Visitantes',
      data: visitsByDayOfWeek.value.map((d) => d.count),
      backgroundColor: tealColor,
      hoverBackgroundColor: tealColorHover,
      borderColor: '#1c9bc0',
      borderWidth: 1,
      borderRadius: 4,
    },
  ],
}));

const perDayChartData = computed<ChartData<'bar'>>(() => ({
  labels: visitsPerDay.value.map((d) => {
    const date = new Date(d.date.slice(0, 10) + 'T12:00:00');
    return `${date.getDate()}/${date.getMonth() + 1}`;
  }),
  datasets: [
    {
      label: 'Visitantes',
      data: visitsPerDay.value.map((d) => d.count),
      backgroundColor: tealColor,
      hoverBackgroundColor: tealColorHover,
      borderColor: '#1c9bc0',
      borderWidth: 1,
      borderRadius: 4,
    },
  ],
}));

const months = [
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
];
</script>

<template>
  <div v-if="loading" class="text-center py-8 text-[color:var(--text-3)]">Cargando estadísticas...</div>
  <div v-else class="space-y-6 mb-8">
    <ComparisonCard :comparison="comparison" />

    <ChartsRow
      :period="`${months[selectedMonth]} ${selectedYear}`"
      :weekChartData="weekChartData"
      :perDayChartData="perDayChartData"
      :dayOfWeekChartData="dayOfWeekChartData"
      :chartOptions="chartOptions"
      :topReasons="topReasons"
      :visitsByWeek="visitsByWeek"
      :visitsPerDay="visitsPerDay"
      :visitsByDayOfWeek="visitsByDayOfWeek"
    />

    <MonthlyReportCard
      :monthlyReport="monthlyReport"
      :selectedMonth="selectedMonth"
      @update:month="selectedMonth = $event"
      :selectedYear="selectedYear"
      @update:year="selectedYear = $event"
      :months="months"
    />
  </div>
</template>
