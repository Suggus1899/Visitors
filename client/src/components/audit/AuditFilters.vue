<script setup lang="ts">
import { Calendar, Search } from 'lucide-vue-next';
import Input from '../ui/Input.vue';

defineProps<{ actions: string[] }>();
const searchQuery = defineModel<string>('searchQuery', { default: '' });
const filterAction = defineModel<string>('filterAction', { default: '' });
const filterStartDate = defineModel<string>('filterStartDate', { default: '' });
const filterEndDate = defineModel<string>('filterEndDate', { default: '' });
const filterUsername = defineModel<string>('filterUsername', { default: '' });
</script>

<template>
  <div class="p-4 border-b border-[color:var(--border-1)] bg-[color:var(--surface-2)] flex flex-wrap gap-3 items-center">
    <div class="relative">
      <Search class="absolute left-3 top-2.5 text-[color:var(--text-3)]" :size="18" />
      <Input v-model="searchQuery" type="text" placeholder="Buscar detalles..." class="input-tech pl-10 w-64" />
    </div>

    <select v-model="filterAction" aria-label="Acción de auditoría" class="input-tech px-3 py-2">
      <option value="">Todas las acciones</option>
      <option v-for="action in actions" :key="action" :value="action">{{ action }}</option>
    </select>

    <div class="flex items-center gap-2 bg-[color:var(--surface-0)] border border-[color:var(--border-1)] rounded-lg px-2">
      <Calendar :size="18" class="text-[color:var(--text-3)]" />
      <Input
        v-model="filterStartDate"
        type="date"
        aria-label="Fecha inicial de auditoría"
        class="py-2 outline-none text-[color:var(--text-2)] text-sm bg-transparent"
      />
      <span class="text-[color:var(--text-3)]">-</span>
      <Input
        v-model="filterEndDate"
        type="date"
        aria-label="Fecha final de auditoría"
        class="py-2 outline-none text-[color:var(--text-2)] text-sm bg-transparent"
      />
    </div>

    <Input v-model="filterUsername" type="text" placeholder="Usuario..." class="input-tech w-40" />
  </div>
</template>
