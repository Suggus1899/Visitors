<script setup lang="ts">
interface LegendItem {
  color: string;
  label: string;
}

const LEGEND_ITEMS: LegendItem[] = [
  { color: 'bg-sky-400', label: 'Reunión' },
  { color: 'bg-emerald-400', label: 'Entrega' },
  { color: 'bg-amber-400', label: 'Mantenimiento' },
  { color: 'bg-red-400', label: 'Emergencia' },
  { color: 'bg-[color:var(--accent-0)]', label: 'General' },
  { color: 'bg-[color:var(--border-1)]', label: 'Finalizada' },
];
</script>

<template>
  <div
    class="flex flex-wrap gap-3 p-3 bg-[color:var(--surface-2)] rounded-lg border border-[color:var(--border-1)]"
  >
    <span class="text-sm font-medium text-[color:var(--text-3)] mr-2">Leyenda:</span>
    <div v-for="(item, index) in LEGEND_ITEMS" :key="index" class="flex items-center gap-1.5">
      <div :class="`w-3 h-3 rounded-full ${item.color}`" />
      <span class="text-xs text-[color:var(--text-2)]">{{ item.label }}</span>
    </div>
  </div>
</template>
