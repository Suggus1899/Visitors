<script setup lang="ts">
import { Clock, User } from 'lucide-vue-next';
import Button from '../ui/Button.vue';
import type { ActivityItem } from './types';

defineProps<{ loading: boolean; activities: ActivityItem[]; totalPages: number }>();
const page = defineModel<number>('page', { required: true });

const ACTION_COLORS: Record<string, string> = {
  LOGIN: 'bg-[color:var(--surface-2)] text-[color:var(--accent-0)] border border-[color:var(--border-1)]',
  LOGOUT: 'bg-[color:var(--surface-2)] text-[color:var(--text-3)] border border-[color:var(--border-1)]',
  CREATE: 'bg-[color:var(--surface-2)] text-emerald-300 border border-emerald-400/30',
  UPDATE: 'bg-[color:var(--surface-2)] text-amber-300 border border-amber-400/30',
  DELETE: 'bg-[color:var(--surface-2)] text-red-300 border border-red-400/30',
  CHECKOUT: 'bg-[color:var(--surface-2)] text-sky-300 border border-sky-400/30',
  BACKUP: 'bg-[color:var(--surface-2)] text-[color:var(--accent-0)] border border-[color:var(--border-1)]',
  EXPORT: 'bg-[color:var(--surface-2)] text-violet-300 border border-violet-400/30',
};
const DEFAULT_COLOR = 'bg-[color:var(--surface-2)] text-[color:var(--text-3)] border border-[color:var(--border-1)]';

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleString('es-ES', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
  });

function formatAgent(agent?: string) {
  if (!agent) return 'Desconocido';
  if (agent.includes('Chrome')) return 'Chrome';
  if (agent.includes('Firefox')) return 'Firefox';
  if (agent.includes('Safari')) return 'Safari';
  if (agent.includes('Edge')) return 'Edge';
  return 'Otro';
}
</script>

<template>
  <div class="overflow-x-auto">
    <table class="w-full text-left text-sm text-[color:var(--text-2)]">
      <thead class="bg-[color:var(--surface-2)] text-[color:var(--text-3)] font-semibold uppercase text-xs border-b border-[color:var(--border-1)]">
        <tr>
          <th class="px-6 py-4">Fecha</th>
          <th class="px-6 py-4">Usuario</th>
          <th class="px-6 py-4">Acción</th>
          <th class="px-6 py-4">Entidad</th>
          <th class="px-6 py-4">Detalles</th>
          <th class="px-6 py-4">IP / Agente</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-[color:var(--border-1)]">
        <tr v-if="loading">
          <td colspan="6" class="px-6 py-12 text-center text-[color:var(--text-3)]">Cargando datos...</td>
        </tr>
        <tr v-else-if="activities.length === 0">
          <td colspan="6" class="px-6 py-12 text-center text-[color:var(--text-3)]">No se encontraron actividades registradas</td>
        </tr>
        <tr v-for="activity in activities" v-else :key="activity.id" class="hover:bg-[color:var(--surface-2)] transition-colors">
          <td class="px-6 py-4 whitespace-nowrap">
            <div class="flex items-center gap-2"><Clock :size="16" class="text-[color:var(--text-3)]" />{{ formatDate(activity.createdAt) }}</div>
          </td>
          <td class="px-6 py-4 font-medium text-[color:var(--text-1)]">
            <div class="flex items-center gap-2"><User :size="16" class="text-[color:var(--text-3)]" />{{ activity.username }}</div>
          </td>
          <td class="px-6 py-4">
            <span :class="['px-2 py-1 rounded-md text-xs font-semibold', ACTION_COLORS[activity.action] || DEFAULT_COLOR]">{{ activity.action }}</span>
          </td>
          <td class="px-6 py-4">
            <div class="flex flex-col">
              <span class="font-medium">{{ activity.entity }}</span>
              <span class="text-xs text-[color:var(--text-3)]">ID: {{ activity.entityId }}</span>
            </div>
          </td>
          <td class="px-6 py-4 max-w-xs truncate" :title="activity.details">{{ activity.details || '-' }}</td>
          <td class="px-6 py-4 text-xs text-[color:var(--text-3)]">
            <div class="flex flex-col">
              <span class="font-mono">{{ activity.ipAddress || 'Unknown' }}</span>
              <span>{{ formatAgent(activity.userAgent) }}</span>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>

  <div class="px-6 py-4 border-t border-[color:var(--border-1)] flex justify-between items-center bg-[color:var(--surface-2)]">
    <div class="text-sm text-[color:var(--text-3)]">Página {{ page }} de {{ totalPages }}</div>
    <div class="flex gap-2">
      <Button
        class="btn-ghost px-4 py-2 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        :disabled="page === 1"
        @click="page = Math.max(1, page - 1)"
      >
        Anterior
      </Button>
      <Button
        class="btn-ghost px-4 py-2 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        :disabled="page === totalPages || totalPages === 0"
        @click="page = Math.min(totalPages, page + 1)"
      >
        Siguiente
      </Button>
    </div>
  </div>
</template>
