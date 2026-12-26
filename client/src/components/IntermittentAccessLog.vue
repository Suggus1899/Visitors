<script setup lang="ts">
import type { IntermittentLog } from '../types';
import { LogOut, LogIn, Clock } from 'lucide-vue-next';
import { computed } from 'vue';

const { logs } = defineProps<{logs: IntermittentLog[]}>();
const formatTime = (dt: string) =>
    new Date(dt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

/** Format a datetime string to a short locale date string */
const formatDate = (dt: string) =>
    new Date(dt).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });

/** Compute duration between two ISO strings and return a human-readable string */
const durationLabel = (start: string, end: string | null | undefined): string => {
    if (!end) return '';
    const ms = new Date(end).getTime() - new Date(start).getTime();
    if (ms < 0) return '';
    const mins = Math.floor(ms / 60000);
    if (mins < 60) return `${mins} min`;
    return `${Math.floor(mins / 60)}h ${mins % 60}m`;
};
const sorted = computed(() => [...logs].sort((a, b) => new Date(a.check_out).getTime() - new Date(b.check_out).getTime()));
const rows = computed(() => sorted.value.map((log, idx) => {
    const isStillOut = !log.re_entry;
    const duration = durationLabel(log.check_out, log.re_entry);
    const showDate = idx === 0 || formatDate(sorted.value[idx - 1].check_out) !== formatDate(log.check_out);
    return { log, isStillOut, duration, showDate };
}));
</script>

<template>
  <div v-if="logs.length" class="mt-4 bg-[color:var(--surface-2)] rounded-xl border border-[color:var(--border-1)] overflow-hidden">
    <div class="flex items-center gap-2 px-4 py-3 border-b border-[color:var(--border-1)] bg-[color:var(--surface-1)]">
      <Clock :size="14" class="text-[color:var(--accent-0)]" />
      <span class="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-2)]"> Registro de Accesos Intermitentes </span>
      <span class="ml-auto text-xs text-[color:var(--text-3)] bg-[color:var(--surface-2)] border border-[color:var(--border-1)] rounded-full px-2 py-0.5">{{ sorted.length }} evento{{ sorted.length !== 1 ? 's' : '' }}</span>
    </div>
    <div class="px-4 py-3 space-y-0 relative">
      <div class="absolute left-[2.1rem] top-4 bottom-4 w-px bg-[color:var(--border-1)]" />
      <div v-for="{ log, isStillOut, duration, showDate } in rows" :key="log.id" class="relative pl-10 pb-4 last:pb-0">
        <template v-if="showDate">
          <p class="text-[10px] text-[color:var(--text-3)] mb-2 -ml-2 font-mono">{{ formatDate(log.check_out) }}</p>
        </template>
        <div class="mb-1.5">
          <div class="absolute left-2 w-4 h-4 rounded-full bg-blue-600/20 border-2 border-blue-500 flex items-center justify-center" :style="{ top: showDate ? '28px' : 0 }">
            <div class="w-1.5 h-1.5 rounded-full bg-blue-500" />
          </div>
          <div class="flex items-center gap-2 text-xs">
            <LogOut :size="12" class="text-blue-400 shrink-0" />
            <span class="text-[color:var(--text-3)]">Salida temporal</span>
            <span class="font-mono font-semibold text-blue-400">{{ formatTime(log.check_out) }}</span>
          </div>
        </div>
        <div class="flex items-center gap-2 text-xs ml-0.5">
          <LogIn :size="12" :class="isStillOut ? 'text-[color:var(--text-3)]' : 'text-emerald-400'" />
          <template v-if="isStillOut">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold border border-blue-500/50 text-blue-400 bg-blue-600/10"> Aún fuera </span>
          </template>
          <template v-else>
            <span class="text-[color:var(--text-3)]">Reingreso</span>
            <span class="font-mono font-semibold text-emerald-300">{{ formatTime(log.re_entry!) }}</span>
            <template v-if="duration">
              <span class="text-[color:var(--text-3)] ml-auto font-mono text-[10px]">{{ duration }} fuera </span>
            </template>
          </template>
        </div>
        <template v-if="log.notes">
          <p class="mt-1.5 text-[10px] text-[color:var(--text-3)] italic pl-4 border-l border-[color:var(--border-1)]">{{ log.notes }}</p>
        </template>
      </div>
    </div>
  </div>
</template>
