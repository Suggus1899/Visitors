<script setup lang="ts">
import Button from './ui/Button.vue';
import { VisitService } from '../services/api.v1';
import { Home, Activity, Database, AlertCircle, CalendarIcon, FileSpreadsheet } from 'lucide-vue-next';
import { useAuth } from '../composables/useAuth';
import { useRouter } from 'vue-router';
import { Visit } from '../types';
import Header from './Header.vue';

import { ref, computed, watch, onMounted, onBeforeUnmount, defineAsyncComponent } from 'vue';
import AdminStatsCards from './admin/AdminStatsCards.vue';
import VisitsTable from './admin/VisitsTable.vue';
import { ITEMS_PER_PAGE, type Filters, type SortDirection, type SortField } from './admin/visitTable';
const StatisticsPanel = defineAsyncComponent(() => import('./StatisticsPanel.vue'));
const BackupPanel = defineAsyncComponent(() => import('./BackupPanel.vue'));
const ActivityLogPanel = defineAsyncComponent(() => import('./ActivityLogPanel.vue'));
const CalendarView = defineAsyncComponent(() => import('./admin/CalendarView.vue'));
interface DashboardStats {
  totalVisits: number;
  activeVisits: number;
  visitsPerDay: { date: string; count: number }[];
}
interface VisitStatsResponse {
  summary?: { totalVisits: number; activeVisits: number };
  recentActivity?: { date: string; count: number }[];
}
interface AlertsResponse {
  total: number;
}
interface AlertSummary {
  total: number;
  warnings: number;
  critical: number;
}

let visitRequest = 0;
const loadErrors = ref<Record<string, string>>({});

const stats = ref<DashboardStats | null>(null);
const visits = ref<Visit[]>([]);
const totalVisitsCount = ref(0);
const activeTab = ref<'reports' | 'backups' | 'activity' | 'calendar'>('reports');
const currentPage = ref(1);
const sortField = ref<SortField>('arrival_time');
const sortDirection = ref<SortDirection>('desc');
const filters = ref<Filters>({ status: '', startDate: '', endDate: '', search: '', company: '' });
const alertsSummary = ref<AlertSummary>({ total: 0, warnings: 0, critical: 0 });

const { logout, user } = useAuth();
const router = useRouter();

const fetchStats = async () => {
  try {
    const data = (await VisitService.getStats()) as VisitStatsResponse;
    stats.value = {
      totalVisits: data.summary?.totalVisits || 0,
      activeVisits: data.summary?.activeVisits || 0,
      visitsPerDay: data.recentActivity || [],
    };
    loadErrors.value.stats = '';
  } catch {
    loadErrors.value.stats = 'No se pudieron cargar las estadísticas.';
  }
};

const fetchAlerts = async () => {
  try {
    const data = (await VisitService.getAlerts()) as AlertsResponse;
    const total = data?.total || 0;
    alertsSummary.value = { total, warnings: total, critical: 0 };
    loadErrors.value.alerts = '';
  } catch {
    loadErrors.value.alerts = 'No se pudieron comprobar las alertas.';
  }
};

const fetchVisits = async () => {
  const version = ++visitRequest;
  try {
    const params: {
      page: number;
      limit: number;
      status?: string;
      search?: string;
      startDate?: string;
      endDate?: string;
      company?: string;
      sortField: SortField;
      sortDirection: SortDirection;
    } = {
      page: currentPage.value,
      limit: ITEMS_PER_PAGE,
      sortField: sortField.value,
      sortDirection: sortDirection.value,
    };
    if (filters.value.status) params.status = filters.value.status;
    if (filters.value.search.trim() && [...filters.value.search.trim()].length < 3) return;
    if (filters.value.search) params.search = filters.value.search;
    if (filters.value.startDate) params.startDate = filters.value.startDate;
    if (filters.value.endDate) params.endDate = filters.value.endDate;
    if (filters.value.company) params.company = filters.value.company;
    const data = await VisitService.getVisits(params);
    if (version !== visitRequest) return;
    visits.value = data.visits;
    totalVisitsCount.value = data.total;
    loadErrors.value.visits = '';
  } catch {
    if (version === visitRequest)
      loadErrors.value.visits = 'No se pudieron cargar las visitas. Vuelve a intentarlo.';
  }
};

let poll: ReturnType<typeof setInterval>;
onMounted(() => {
  fetchStats();
  fetchAlerts();
  poll = setInterval(fetchAlerts, 60000);
});
onBeforeUnmount(() => {
  visitRequest++;
  clearInterval(poll);
});
watch(
  [filters, currentPage, sortField, sortDirection],
  (_, __, onCleanup) => {
    visitRequest++;
    const timer = setTimeout(fetchVisits, 300);
    onCleanup(() => clearTimeout(timer));
  },
  { immediate: true },
);

function handleFilterChange(key: keyof Filters, value: string) {
  filters.value = { ...filters.value, [key]: value };
  currentPage.value = 1;
}
function handleSort(field: SortField) {
  sortDirection.value = sortField.value === field && sortDirection.value === 'asc' ? 'desc' : 'asc';
  sortField.value = field;
  currentPage.value = 1;
}
const totalPages = computed(() => Math.ceil(totalVisitsCount.value / ITEMS_PER_PAGE));
const tabs = [
  { id: 'reports', label: 'Reportes', icon: FileSpreadsheet },
  { id: 'calendar', label: 'Calendario', icon: CalendarIcon },
  { id: 'backups', label: 'Respaldos', icon: Database },
  { id: 'activity', label: 'Log de Actividades', icon: Activity },
] as const;
</script>

<template>
  <div class="min-h-screen bg-[color:var(--bg-0)] text-[color:var(--text-1)] font-sans relative overflow-hidden">
    <div class="absolute inset-0 bg-blueprint opacity-30" />
    <div class="absolute inset-0 bg-noise opacity-20 mix-blend-soft-light" />
    <div class="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-[color:var(--accent-2)] opacity-15 blur-3xl" />
    <div
      class="absolute -bottom-48 -right-40 h-[28rem] w-[28rem] rounded-full bg-[color:var(--accent-0)] opacity-12 blur-3xl"
    />

    <Header :user="user" :logout="logout">
      <template v-if="alertsSummary.total > 0"
        ><div class="relative group cursor-pointer mr-2" :title="`${alertsSummary.total} alertas activas`">
          <AlertCircle
            :size="24"
            :class="`text-[color:var(--accent-0)] ${alertsSummary.critical > 0 ? 'animate-pulse text-red-400' : ''}`"
          />
          <span
            class="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center"
            >{{ alertsSummary.total }}</span
          >
        </div></template
      >
      <Button
        @click="router.push('/')"
        class="bg-[color:var(--accent-1)] hover:bg-[color:var(--accent-0)] text-[#081116] px-3 py-1.5 rounded-md text-xs font-semibold tracking-[0.18em] uppercase flex items-center transition-colors"
      >
        <Home :size="16" class="mr-1" /> Operaciones
      </Button>
      <Button
        @click="router.push('/privacy')"
        class="btn-ghost border border-[color:var(--border-1)] px-3 py-1.5 text-xs uppercase"
        >Privacidad</Button
      >
    </Header>

    <main class="container mx-auto px-4 py-8 relative z-10">
      <template v-if="Object.values(loadErrors).some(Boolean)"
        ><p role="alert" class="mb-4 text-red-400">
          {{ Object.values(loadErrors).filter(Boolean).join(' ') }}
        </p></template
      >
      <AdminStatsCards :totalVisits="stats?.totalVisits || 0" :activeVisits="stats?.activeVisits || 0" />

      <div class="flex space-x-1 mb-6 border-b border-gray-300 overflow-x-auto">
        <Button
          v-for="tab in tabs"
          :key="tab.id"
          @click="activeTab = tab.id"
          :class="`flex items-center gap-2 px-6 py-3 font-medium transition-colors border-b-2 whitespace-nowrap ${activeTab === tab.id ? 'border-[color:var(--accent-0)] text-[color:var(--accent-0)] bg-[color:var(--surface-2)] rounded-t' : 'border-transparent text-[color:var(--text-3)] hover:text-[color:var(--text-1)]'}`"
        >
          <component :is="tab.icon" :size="18" />{{ tab.label }}
        </Button>
      </div>

      <template v-if="activeTab === 'reports'"
        ><div class="space-y-8">
          <StatisticsPanel />
          <VisitsTable
            :visits="visits"
            :totalVisitsCount="totalVisitsCount"
            :currentPage="currentPage"
            :totalPages="totalPages"
            :filters="filters"
            :sortField="sortField"
            :sortDirection="sortDirection"
            :username="user?.username"
            @filterChange="handleFilterChange"
            @sort="handleSort"
            @pageChange="currentPage = $event"
          /></div
      ></template>

      <template v-if="activeTab === 'calendar'"><CalendarView :fetchVisits="fetchVisits" /></template>

      <template v-if="activeTab === 'backups'"><BackupPanel /></template>
      <template v-if="activeTab === 'activity'"><ActivityLogPanel /></template>
    </main>
  </div>
</template>
