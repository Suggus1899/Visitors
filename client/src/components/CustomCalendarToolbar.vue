<script setup lang="ts">
import Button from './ui/Button.vue';
import { ChevronLeft, ChevronRight, CalendarIcon } from 'lucide-vue-next';
type View = 'month' | 'week' | 'day' | 'agenda';
type NavigateAction = 'PREV' | 'NEXT' | 'TODAY';
interface ToolbarProps {
  label: string;
  onNavigate: (action: NavigateAction) => void;
  onView: (view: View) => void;
  view: View;
}

defineProps<ToolbarProps>();
</script>

<template>
  <div
    class="flex flex-col md:flex-row justify-between items-center mb-6 gap-4 bg-[color:var(--surface-2)] p-2 rounded-xl border border-[color:var(--border-1)]"
  >
    <div class="flex items-center gap-2">
      <Button
        @click="onNavigate('TODAY')"
        class="px-4 py-1.5 text-sm font-semibold text-[color:var(--text-2)] bg-[color:var(--surface-1)] hover:bg-[color:var(--surface-2)] rounded-full transition-colors flex items-center gap-2 border border-[color:var(--border-1)]"
      >
        <CalendarIcon :size="14" />
        Hoy
      </Button>
      <div
        class="flex items-center bg-[color:var(--surface-1)] border border-[color:var(--border-1)] rounded-full p-0.5 shadow-sm ml-2"
      >
        <Button
          @click="onNavigate('PREV')"
          class="p-1.5 hover:bg-[color:var(--surface-2)] rounded-full text-[color:var(--text-3)] transition-colors"
          title="Anterior"
        >
          <ChevronLeft :size="20" />
        </Button>
        <Button
          @click="onNavigate('NEXT')"
          class="p-1.5 hover:bg-[color:var(--surface-2)] rounded-full text-[color:var(--text-3)] transition-colors"
          title="Siguiente"
        >
          <ChevronRight :size="20" />
        </Button>
      </div>
    </div>

    <span class="text-xl font-display text-[color:var(--text-1)] uppercase tracking-[0.18em]">
      {{ label }}
    </span>

    <div class="flex bg-[color:var(--surface-1)] p-1 rounded-lg border border-[color:var(--border-1)]">
      <Button
        v-for="v in [
          { id: 'month' as View, label: 'Mes' },
          { id: 'week' as View, label: 'Semana' },
          { id: 'day' as View, label: 'Día' },
          { id: 'agenda' as View, label: 'Agenda' },
        ]"
        :key="v.id"
        @click="onView(v.id)"
        :class="`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${
          view === v.id
            ? 'bg-[color:var(--surface-2)] text-[color:var(--accent-0)] shadow-sm'
            : 'text-[color:var(--text-3)] hover:text-[color:var(--text-1)] hover:bg-[color:var(--surface-2)]/60'
        }`"
      >
        {{ v.label }}
      </Button>
    </div>
  </div>
</template>
