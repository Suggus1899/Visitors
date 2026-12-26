<script setup lang="ts">
import type { AuditLog } from './types';

defineProps<{ auditLogs: AuditLog[] }>();
</script>

<template>
  <div class="bg-[color:var(--surface-1)] rounded-lg border border-[color:var(--border-1)]">
    <div class="p-4 border-b border-[color:var(--border-1)]">
      <h2 class="text-lg font-semibold text-[color:var(--text-1)]">Logs de Auditoría</h2>
    </div>
    <div class="overflow-x-auto max-h-96 overflow-y-auto">
      <table class="w-full">
        <thead class="bg-[color:var(--surface-2)] sticky top-0">
          <tr>
            <th class="px-4 py-3 text-left text-sm font-medium text-[color:var(--text-2)]">Fecha</th>
            <th class="px-4 py-3 text-left text-sm font-medium text-[color:var(--text-2)]">Usuario</th>
            <th class="px-4 py-3 text-left text-sm font-medium text-[color:var(--text-2)]">Acción</th>
            <th class="px-4 py-3 text-left text-sm font-medium text-[color:var(--text-2)]">Entidad</th>
            <th class="px-4 py-3 text-left text-sm font-medium text-[color:var(--text-2)]">Detalles</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-[color:var(--border-1)]">
          <tr v-for="log in auditLogs" :key="log.id" class="hover:bg-[color:var(--surface-2)]">
            <td class="px-4 py-3 text-sm text-[color:var(--text-2)]">{{ new Date(log.createdAt).toLocaleString('es-ES') }}</td>
            <td class="px-4 py-3 text-sm font-medium text-[color:var(--text-1)]">{{ log.username }}</td>
            <td class="px-4 py-3"><span class="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-700">{{ log.action }}</span></td>
            <td class="px-4 py-3 text-sm text-[color:var(--text-2)]">{{ log.entity }} #{{ log.entityId }}</td>
            <td class="px-4 py-3 text-sm text-[color:var(--text-2)] max-w-md truncate">{{ log.details }}</td>
          </tr>
        </tbody>
      </table>
      <div v-if="auditLogs.length === 0" class="text-center py-8 text-[color:var(--text-3)]">No hay logs de auditoría</div>
    </div>
  </div>
</template>
