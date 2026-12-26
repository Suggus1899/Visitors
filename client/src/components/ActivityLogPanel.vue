<script setup lang="ts">
import Button from './ui/Button.vue';
import api from '../services/api.v1';
import { useAuditActions } from '../composables/useAuditActions';
import { Activity, Clock, User, RefreshCw } from 'lucide-vue-next';
import { ref, watch, onBeforeUnmount } from 'vue';

interface ActivityItem {
    id: number;
    userId: number;
    username: string;
    action: string;
    entity: string;
    entityId?: string;
    details?: string;
    ip?: string;
    createdAt: string;
}

const ACTION_COLORS: { [key: string]: string } = {
    LOGIN: 'bg-[color:var(--surface-2)] text-[color:var(--accent-0)] border border-[color:var(--border-1)]',
    LOGOUT: 'bg-[color:var(--surface-2)] text-[color:var(--text-3)] border border-[color:var(--border-1)]',
    CREATE: 'bg-[color:var(--surface-2)] text-emerald-300 border border-emerald-400/30',
    UPDATE: 'bg-[color:var(--surface-2)] text-amber-300 border border-amber-400/30',
    DELETE: 'bg-[color:var(--surface-2)] text-red-300 border border-red-400/30',
    CHECKOUT: 'bg-[color:var(--surface-2)] text-sky-300 border border-sky-400/30',
    BACKUP: 'bg-[color:var(--surface-2)] text-[color:var(--accent-0)] border border-[color:var(--border-1)]',
    EXPORT: 'bg-[color:var(--surface-2)] text-violet-300 border border-violet-400/30'
};

const ACTION_LABELS: { [key: string]: string } = {
    LOGIN: 'Inicio Sesión',
    LOGOUT: 'Cierre Sesión',
    CREATE: 'Creación',
    UPDATE: 'Actualización',
    DELETE: 'Eliminación',
    CHECKOUT: 'Check-out',
    BACKUP: 'Respaldo',
    EXPORT: 'Exportación'
};
const {data: actions, isError: actionsError} = useAuditActions();
let requestVersion = 0;
onBeforeUnmount(() => {requestVersion++;});
const loadError = ref('');
    const activities = ref<ActivityItem[]>([]);
const loading = ref(true);
const page = ref(1);
const totalPages = ref(1);
const filterAction = ref('');
const fetchActivities = async () => {
    const version = ++requestVersion;
    try {
        loading.value = true;
        const params = new URLSearchParams({ page: String(page.value), limit: '20' });
        if (filterAction.value) params.append('action', filterAction.value);

        const response = await api.get(`/audit/logs?${params}`);
        if (version !== requestVersion) return;

        activities.value = response.data.data.logs;
        totalPages.value = response.data.data.pagination.pages;
        loadError.value = '';
    } catch {
        if (version === requestVersion) loadError.value = 'No se pudo cargar la actividad. Vuelve a intentarlo.';
    } finally {
        if (version === requestVersion) loading.value = false;
    }
};
watch([page,filterAction], fetchActivities, {immediate:true});
const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString('es-ES', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });
};
</script>

<template>
  <div class="panel-tech rounded-lg p-5">
    <template v-if="loadError">
      <p role="alert" class="mb-4 text-red-400">{{ loadError }}</p>
    </template>
    <template v-if="actionsError">
      <p role="alert">No se pudieron cargar los filtros de acciones.</p>
    </template>
    <div class="flex justify-between items-center mb-4">
      <h3 class="font-display uppercase tracking-[0.18em] text-[color:var(--text-1)] flex items-center gap-2">
        <Activity :size="20" class="text-[color:var(--accent-0)]" /> Log de Actividades
      </h3>
      <div class="flex items-center gap-3">
        <select aria-label="Filtrar actividad por acción" v-model="filterAction" @change="page = 1" class="input-tech text-sm py-2 pl-3 pr-8">
          <option value="">Todas las acciones</option>
          <option v-for="action in (actions ?? [])" :key="action" :value="action">{{ ACTION_LABELS[action] || action }}</option>
        </select>
        <Button @click="fetchActivities" class="btn-ghost px-2.5 py-2" title="Actualizar">
          <RefreshCw :size="18" />
        </Button>
      </div>
    </div>
    <template v-if="loading">
      <div class="text-center py-8 text-[color:var(--text-3)]">Cargando actividades...</div>
    </template>
    <template v-else>
      <template v-if="activities.length === 0">
        <div class="text-center py-8 text-[color:var(--text-3)]">No hay actividades registradas</div>
      </template>
      <template v-else>
        <div class="space-y-2 max-h-96 overflow-y-auto">
          <div v-for="activity in activities" :key="activity.id" class="flex items-start gap-3 p-3 bg-[color:var(--surface-2)] rounded-lg border border-[color:var(--border-1)] hover:border-[color:var(--accent-2)] transition-colors">
            <div class="flex-shrink-0 mt-1">
              <User :size="16" class="text-[color:var(--text-3)]" />
            </div>
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2 mb-1">
                <span class="font-medium text-[color:var(--text-1)]">{{ activity.username }}</span>
                <span :class="`px-2 py-0.5 rounded text-xs font-semibold ${ACTION_COLORS[activity.action] || 'bg-[color:var(--surface-2)] text-[color:var(--text-3)] border border-[color:var(--border-1)]'}`">{{ ACTION_LABELS[activity.action] || activity.action }}</span>
                <span class="text-xs text-[color:var(--text-3)]">{{ activity.entity }}</span>
              </div>
              <template v-if="activity.details">
                <p class="text-sm text-[color:var(--text-2)] truncate">{{ activity.details }}</p>
              </template>
            </div>
            <div class="flex-shrink-0 text-right">
              <div class="text-xs text-[color:var(--text-3)] flex items-center gap-1">
                <Clock :size="12" />{{ formatDate(activity.createdAt) }}
              </div>
            </div>
          </div>
        </div>
      </template>
    </template>
    <template v-if="totalPages > 1">
      <div class="flex justify-center gap-2 mt-4">
        <Button @click="page--" :disabled="page === 1" class="btn-ghost px-3 py-1.5 disabled:opacity-50"> Anterior </Button>
        <span class="px-3 py-1 text-sm text-[color:var(--text-3)]"> Página {{ page }} de {{ totalPages }}</span>
        <Button @click="page++" :disabled="page === totalPages" class="btn-ghost px-3 py-1.5 disabled:opacity-50"> Siguiente </Button>
      </div>
    </template>
  </div>
</template>
