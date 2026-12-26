<script setup lang="ts">
defineProps<{ totalVisits: number; activeVisits: number }>();
</script>

<template>
  <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
    <div class="panel-tech p-6 rounded-lg border-l-2 border-[color:var(--accent-0)]">
      <h3 class="text-[color:var(--text-3)] text-xs font-semibold uppercase tracking-[0.2em]">Visitas Totales</h3>
      <p class="text-3xl font-bold text-[color:var(--text-1)]">{{ totalVisits }}</p>
    </div>
    <div class="panel-tech p-6 rounded-lg border-l-2 border-[color:var(--accent-1)]">
      <h3 class="text-[color:var(--text-3)] text-xs font-semibold uppercase tracking-[0.2em]">Activas Ahora</h3>
      <p class="text-3xl font-bold text-[color:var(--text-1)]">{{ activeVisits }}</p>
    </div>
  </div>
</template>
