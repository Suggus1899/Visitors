<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, unref, watch } from 'vue';
import api from '../services/api.v1';
import toast from '../utils/toast';
import { useAuth } from '../composables/useAuth';
import { useAuditActions } from '../composables/useAuditActions';
import AuditHeader from './audit/AuditHeader.vue';
import AuditStats from './audit/AuditStats.vue';
import AuditFilters from './audit/AuditFilters.vue';
import AuditTable from './audit/AuditTable.vue';
import type { ActivityItem, Stats } from './audit/types';

const actions = useAuditActions();
const { logout } = useAuth();

const activities = ref<ActivityItem[]>([]);
const stats = ref<Stats | null>(null);
const loading = ref(true);
const loadError = ref('');
const page = ref(1);
const totalPages = ref(1);
const autoRefresh = ref(false);

const filterAction = ref('');
const filterUsername = ref('');
const filterStartDate = ref('');
const filterEndDate = ref('');
const searchQuery = ref('');

let requestVersion = 0;
let interval: ReturnType<typeof setInterval> | undefined;

function filterParams(params: URLSearchParams) {
  if (filterAction.value) params.append('action', filterAction.value);
  if (filterUsername.value) params.append('username', filterUsername.value);
  if (filterStartDate.value) params.append('startDate', filterStartDate.value);
  if (filterEndDate.value) params.append('endDate', filterEndDate.value);
  if (searchQuery.value) params.append('search', searchQuery.value);
  return params;
}

async function fetchData() {
  const version = ++requestVersion;
  try {
    loading.value = true;
    const params = filterParams(new URLSearchParams({ page: String(page.value), limit: '20' }));
    const [statsRes, logsRes] = await Promise.all([api.get('/audit/stats'), api.get(`/audit/logs?${params}`)]);
    if (version !== requestVersion) return;
    stats.value = statsRes.data.data;
    activities.value = logsRes.data.data.logs;
    totalPages.value = logsRes.data.data.pagination.pages;
    loadError.value = '';
  } catch {
    if (version === requestVersion) loadError.value = 'No se pudieron cargar los datos de auditoría. Vuelve a intentarlo.';
  } finally {
    if (version === requestVersion) loading.value = false;
  }
}

watch([page, filterAction, filterUsername, filterStartDate, filterEndDate, searchQuery], fetchData);
watch(autoRefresh, enabled => {
  clearInterval(interval);
  if (enabled) interval = setInterval(fetchData, 30000);
});
onMounted(fetchData);
onBeforeUnmount(() => {
  requestVersion++;
  clearInterval(interval);
});

function handleLogout() {
  void logout();
  toast.success('Sesión cerrada correctamente');
}

async function handleExport() {
  try {
    const params = filterParams(new URLSearchParams());
    const response = await api.get(`/audit/export?${params}`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `audit_logs_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
    toast.success('Exportación completada');
  } catch {
    toast.error('Error al exportar logs');
  }
}

const actionList = computed(() => unref(actions.data) ?? []);
const actionsFailed = computed(() => Boolean(unref(actions.isError)));
</script>

<template>
  <div class="min-h-screen bg-[color:var(--bg-0)] text-[color:var(--text-1)] p-6 relative overflow-hidden">
    <div class="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-[color:var(--accent-2)] opacity-15 blur-3xl" />
    <div class="absolute -bottom-48 -right-40 h-[28rem] w-[28rem] rounded-full bg-[color:var(--accent-0)] opacity-12 blur-3xl" />

    <div class="max-w-7xl mx-auto space-y-6 relative z-10">
      <p v-if="loadError" role="alert" class="text-red-400">{{ loadError }}</p>
      <p v-if="actionsFailed" role="alert">No se pudieron cargar los filtros de acciones.</p>

      <AuditHeader
        v-model:auto-refresh="autoRefresh"
        :loading="loading"
        @export="handleExport"
        @logout="handleLogout"
        @refresh="fetchData"
      />

      <AuditStats :stats="stats" :activities="activities" />

      <div class="panel-tech rounded-xl overflow-hidden">
        <AuditFilters
          v-model:search-query="searchQuery"
          v-model:filter-action="filterAction"
          v-model:filter-start-date="filterStartDate"
          v-model:filter-end-date="filterEndDate"
          v-model:filter-username="filterUsername"
          :actions="actionList"
        />
        <AuditTable v-model:page="page" :loading="loading" :activities="activities" :total-pages="totalPages" />
      </div>
    </div>
  </div>
</template>
