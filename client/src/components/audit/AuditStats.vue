<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  Title,
  Tooltip,
} from 'chart.js';
import { AlertTriangle, RefreshCw, Shield, TrendingUp, User } from 'lucide-vue-next';
import type { ActivityItem, Stats } from './types';

Chart.register(BarController, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const props = defineProps<{ stats: Stats | null; activities: ActivityItem[] }>();

const canvasRef = ref<HTMLCanvasElement | null>(null);
let chart: Chart | null = null;

const chartData = computed(() => ({
  labels: (props.stats?.lastWeek?.dailyActivity ?? []).map(d =>
    new Date(d.date).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' }),
  ),
  datasets: [
    {
      label: 'Acciones',
      data: (props.stats?.lastWeek?.dailyActivity ?? []).map(d => d.count),
      backgroundColor: 'rgba(77, 215, 255, 0.6)',
      borderColor: '#4dd7ff',
      borderWidth: 1,
      borderRadius: 4,
    },
  ],
}));

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: '#0f1418',
      padding: 12,
      cornerRadius: 8,
      titleColor: '#e5edf5',
      bodyColor: '#b1bcc6',
      borderColor: '#2e3842',
      borderWidth: 1,
    },
  },
  scales: {
    y: { beginAtZero: true, grid: { color: '#1f2a33' }, ticks: { color: '#b1bcc6' }, border: { color: '#2e3842' } },
    x: { grid: { display: false }, ticks: { color: '#7c8a97' }, border: { color: '#2e3842' } },
  },
};

function renderChart() {
  chart?.destroy();
  chart = null;
  if (!canvasRef.value) return;
  try {
    chart = new Chart(canvasRef.value, { type: 'bar', data: chartData.value, options: chartOptions });
  } catch {
    // Canvas unavailable (e.g. jsdom): the summary cards still render.
  }
}

onMounted(renderChart);
watch(() => props.stats?.lastWeek?.dailyActivity, () => {
  if (!chart) return renderChart();
  chart.data = chartData.value;
  chart.update();
});
onBeforeUnmount(() => chart?.destroy());

const criticalActions = ['DELETE', 'BACKUP', 'SUPERADMIN_DELETE_USER', 'ARCO_CANCELLATION_EXECUTED', 'BACKUP_CREATED', 'BACKUP_RESTORE_COMPLETED'];
const critical = computed(() => props.activities.filter(a => criticalActions.includes(a.action)).length);
const createdAccounts = computed(
  () => props.activities.filter(a => ['CREATE', 'SUPERADMIN_CREATE_USER'].includes(a.action) && a.entity === 'User').length,
);
</script>

<template>
  <template v-if="stats">
    <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
      <div class="flex items-center justify-between panel-tech p-5 rounded-xl">
        <div>
          <div class="text-[color:var(--text-3)] text-sm font-medium mb-1">Logins Hoy</div>
          <div class="text-3xl font-bold text-[color:var(--text-1)]">{{ stats.today.logins }}</div>
        </div>
        <User class="text-[color:var(--accent-0)]" :size="28" />
      </div>
      <div class="flex items-center justify-between panel-tech p-5 rounded-xl">
        <div>
          <div class="text-[color:var(--text-3)] text-sm font-medium mb-1">Acciones Hoy</div>
          <div class="text-3xl font-bold text-[color:var(--text-1)]">{{ stats.today.actions }}</div>
        </div>
        <RefreshCw class="text-[color:var(--accent-0)]" :size="28" />
      </div>
      <div class="flex items-center justify-between panel-tech p-5 rounded-xl">
        <div>
          <div class="text-[color:var(--text-3)] text-sm font-medium mb-1">Usuarios Activos</div>
          <div class="text-3xl font-bold text-[color:var(--text-1)]">{{ stats.today.uniqueUsers }}</div>
        </div>
        <User class="text-[color:var(--accent-1)]" :size="28" />
      </div>
      <div class="flex items-center justify-between panel-tech p-5 rounded-xl">
        <div>
          <div class="text-[color:var(--text-3)] text-sm font-medium mb-1">IPs Únicas (24h)</div>
          <div class="text-3xl font-bold text-[color:var(--text-1)]">{{ stats.today.uniqueIPs }}</div>
        </div>
        <Shield class="text-[color:var(--accent-0)]" :size="28" />
      </div>
    </div>

    <div v-if="stats.lastWeek?.dailyActivity" class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div class="lg:col-span-2 panel-tech p-6 rounded-xl">
        <h3 class="text-lg font-display uppercase tracking-[0.18em] text-[color:var(--text-1)] mb-4 flex items-center gap-2">
          <TrendingUp class="text-[color:var(--accent-0)]" :size="20" />
          Actividad últimos 7 días
        </h3>
        <div class="h-64"><canvas ref="canvasRef" /></div>
      </div>

      <div class="panel-tech p-6 rounded-xl">
        <h3 class="text-lg font-display uppercase tracking-[0.18em] text-[color:var(--text-1)] mb-4 flex items-center gap-2">
          <AlertTriangle class="text-amber-300" :size="20" />
          Resumen de Seguridad
        </h3>
        <div class="space-y-4">
          <div class="flex justify-between items-center p-3 bg-[color:var(--surface-2)] rounded-lg border border-red-400/40">
            <span class="text-sm text-red-300 font-medium">Acciones críticas en esta página</span>
            <span class="font-bold text-red-300">{{ critical }}</span>
          </div>
          <div class="flex justify-between items-center p-3 bg-[color:var(--surface-2)] rounded-lg border border-[color:var(--border-1)]">
            <span class="text-sm text-[color:var(--text-2)]">Cuentas creadas en esta página</span>
            <span class="font-bold text-[color:var(--text-1)]">{{ createdAccounts }}</span>
          </div>
          <div class="mt-4 pt-4 border-t border-[color:var(--border-1)]">
            <div class="text-xs text-[color:var(--text-3)] text-center">Retención según la configuración del servidor</div>
          </div>
        </div>
      </div>
    </div>
  </template>
</template>
