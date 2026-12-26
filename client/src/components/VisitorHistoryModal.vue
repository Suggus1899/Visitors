<script setup lang="ts">
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';
import AuthenticatedImage from './AuthenticatedImage.vue';
import Button from './ui/Button.vue';
import { VisitService } from '../services/api.v1';
import type { Visit } from '../types';
import { X, Calendar, FileText, Clock, User, Building2, ArrowRightLeft, Timer, CheckCircle2 } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';

interface VisitorHistoryModalProps {
    cedula: string;
    visitorName: string;
    isOpen: boolean;

    photoUrl?: string;
    company?: string;
}

const PAGE_SIZE = 10;

const statusConfig = {
    active:       { label: 'Activa',       color: 'text-[color:var(--accent-0)]',  bg: 'bg-[color:var(--accent-0)]/10',  border: 'border-[color:var(--accent-0)]/40',  dot: 'bg-[color:var(--accent-0)]' },
    waiting:      { label: 'En Espera',    color: 'text-yellow-400',               bg: 'bg-yellow-400/10',               border: 'border-yellow-400/40',               dot: 'bg-yellow-400' },
    intermittent: { label: 'Intermitente', color: 'text-amber-400',                bg: 'bg-amber-400/10',                border: 'border-amber-400/40',                dot: 'bg-amber-400' },
    completed:    { label: 'Completada',   color: 'text-[color:var(--text-3)]',    bg: 'bg-[color:var(--surface-2)]',    border: 'border-[color:var(--border-1)]',     dot: 'bg-[color:var(--text-3)]' },
    cancelled:    { label: 'Cancelada',    color: 'text-red-400',                  bg: 'bg-red-400/10',                   border: 'border-red-400/40',                  dot: 'bg-red-400' },
};
const { cedula, isOpen } = defineProps<VisitorHistoryModalProps>();
const emit = defineEmits<{close: []}>();
const visits = ref<Visit[]>([]);
const loading = ref(true);
const page = ref(1);
watch([() => isOpen, () => cedula], async ([open, currentCedula], _, onCleanup) => {
  visits.value = [];
  page.value = 1;
  if (!open || !currentCedula) return;
  let current = true;
  onCleanup(() => { current = false; });
  loading.value = true;
  try {
    const res = await VisitService.getVisits({visitorCedula: currentCedula, page: 1, limit: 200});
    if (current) visits.value = res.visits;
  } catch {
    if (current) visits.value = [];
  } finally {
    if (current) loading.value = false;
  }
}, { immediate: true });
const fmt = (d: string) => new Date(d).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
const fmtDate = (d: string) => new Date(d).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

const getDuration = (visit: Visit): string | null => {
    if (visit.status === 'cancelled') return null;
    const entry = visit.entry_time || visit.check_in_time || visit.check_in;
    const exit  = visit.exit_time  || visit.check_out_time || visit.check_out;
    if (!entry || !exit) return null;
    const mins = Math.round((new Date(exit).getTime() - new Date(entry).getTime()) / 60000);
    if (mins < 60) return `${mins} min`;
    return `${Math.floor(mins / 60)}h ${mins % 60}m`;
};
const completed = computed(() => visits.value.filter(v => v.status === 'completed').length);
const totalPages = computed(() => Math.ceil(visits.value.length / PAGE_SIZE));
const paginated = computed(() => visits.value.slice((page.value-1)*PAGE_SIZE,page.value*PAGE_SIZE));
const rows = computed(() => paginated.value.map((visit) => {
    const st      = statusConfig[visit.status] ?? statusConfig.completed;
    const arrival = visit.arrival_time;
    const entry   = visit.entry_time || visit.check_in_time || visit.check_in;
    const exit    = visit.exit_time  || visit.check_out_time || visit.check_out;
    const dur     = getDuration(visit);
    const person  = visit.personToVisit || visit.person_to_visit || visit.host_person;
    const reason  = visit.reason || visit.purpose;
    const iLogs   = visit.intermittent_logs ?? [];
    return { visit, st, arrival, entry, exit, dur, person, reason, iLogs };
}));
</script>

<template>
  <Dialog :open="isOpen" @update:open="open => { if (!open) emit('close'); }">
    <DialogContent :show-close-button="false" class="panel-tech rounded-2xl shadow-2xl w-[calc(100%-2rem)] max-w-xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
      <DialogDescription class="sr-only">Historial de visitas</DialogDescription>
      <div class="bg-[color:var(--surface-2)] border-b border-[color:var(--border-1)] p-4 flex items-center gap-4 relative flex-shrink-0">
        <div class="absolute inset-x-0 top-0 h-0.5 bg-[color:var(--accent-0)]" />
        <template v-if="photoUrl">
          <AuthenticatedImage :src="photoUrl" :alt="visitorName" class="w-12 h-12 rounded-xl object-cover border border-[color:var(--border-1)] flex-shrink-0" @error="e => { (e.target as HTMLImageElement).style.display = 'none'; }" />
        </template>
        <template v-else>
          <div class="w-12 h-12 rounded-xl bg-[color:var(--surface-1)] border border-[color:var(--border-1)] flex items-center justify-center flex-shrink-0">
            <User :size="24" class="text-[color:var(--text-3)]" />
          </div>
        </template>
        <div class="flex-1 min-w-0">
          <DialogTitle class="text-base font-display uppercase tracking-[0.15em] text-[color:var(--text-1)] leading-tight truncate">{{ visitorName || 'Visitante' }}</DialogTitle>
          <div class="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5">
            <span class="text-xs text-[color:var(--text-3)] font-mono">C.I. {{ cedula }}</span>
            <template v-if="company">
              <span class="text-xs text-[color:var(--text-2)] flex items-center gap-1">
                <Building2 :size="11" />{{ company }}
              </span>
            </template>
          </div>
        </div>
        <Button aria-label="Cerrar historial" @click="emit('close')" class="p-2 text-[color:var(--text-2)] hover:text-[color:var(--text-1)] hover:bg-[color:var(--surface-1)] rounded-full transition flex-shrink-0">
          <X :size="20" />
        </Button>
      </div>
      <template v-if="!loading && visits.length > 0">
        <div class="grid grid-cols-3 divide-x divide-[color:var(--border-1)] border-b border-[color:var(--border-1)] bg-[color:var(--surface-1)]/50 flex-shrink-0">
          <div class="py-2.5 px-4 text-center">
            <p class="text-lg font-bold text-[color:var(--text-1)]">{{ visits.length }}</p>
            <p class="text-[10px] uppercase tracking-wider text-[color:var(--text-3)]">Total</p>
          </div>
          <div class="py-2.5 px-4 text-center">
            <p class="text-lg font-bold text-[color:var(--accent-0)]">{{ completed }}</p>
            <p class="text-[10px] uppercase tracking-wider text-[color:var(--text-3)]">Completadas</p>
          </div>
          <div class="py-2.5 px-4 text-center">
            <p class="text-lg font-bold text-amber-400">{{ visits.reduce((s, v) => s + (v.intermittent_logs?.length ?? 0), 0) }}</p>
            <p class="text-[10px] uppercase tracking-wider text-[color:var(--text-3)]">Intermitencias</p>
          </div>
        </div>
      </template>
      <div class="p-4 overflow-y-auto flex-1">
        <template v-if="loading">
          <div class="flex items-center justify-center py-12">
            <div class="animate-spin w-8 h-8 border-4 border-[color:var(--accent-0)] border-t-transparent rounded-full" />
          </div>
        </template>
        <template v-else>
          <template v-if="visits.length === 0">
            <div class="text-center py-12 text-[color:var(--text-3)]">
              <Calendar :size="48" class="mx-auto mb-3 opacity-25" />
              <p class="font-medium">Sin visitas registradas</p>
            </div>
          </template>
          <template v-else>
            <div class="space-y-3">
              <div v-for="{ visit, st, arrival, entry, exit, dur, person, reason, iLogs } in rows" :key="visit.id" :class="`rounded-xl border ${st.border} bg-[color:var(--surface-2)] overflow-hidden`">
                <div :class="`h-0.5 w-full ${st.dot}`" />
                <div class="p-3 space-y-2.5">
                  <div class="flex items-center justify-between gap-2 flex-wrap">
                    <div class="flex items-center gap-1.5 text-xs text-[color:var(--text-2)]">
                      <Calendar :size="13" />
                      <span class="font-medium">{{ fmtDate(entry || arrival || '') }}</span>
                    </div>
                    <div class="flex items-center gap-2">
                      <template v-if="dur">
                        <span class="flex items-center gap-1 text-[10px] text-[color:var(--text-3)] bg-[color:var(--surface-1)] px-2 py-0.5 rounded-full border border-[color:var(--border-1)]">
                          <Timer :size="10" />{{ dur }}
                        </span>
                      </template>
                      <span :class="`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${st.color} ${st.bg} ${st.border}`">{{ st.label }}</span>
                    </div>
                  </div>
                  <div class="flex flex-wrap gap-2">
                    <template v-if="arrival">
                      <span class="flex items-center gap-1 text-[11px] text-blue-400 bg-blue-500/10 border border-blue-400/20 px-2 py-0.5 rounded-md" title="Llegada">
                        <Clock :size="10" /> Llegada:
                        <strong>{{ fmt(arrival) }}</strong>
                      </span>
                    </template>
                    <template v-if="entry">
                      <span class="flex items-center gap-1 text-[11px] text-emerald-400 bg-emerald-500/10 border border-emerald-400/20 px-2 py-0.5 rounded-md" title="Entrada">
                        <CheckCircle2 :size="10" /> Entrada:
                        <strong>{{ fmt(entry) }}</strong>
                      </span>
                    </template>
                    <template v-if="exit">
                      <span class="flex items-center gap-1 text-[11px] text-rose-400 bg-rose-500/10 border border-rose-400/20 px-2 py-0.5 rounded-md" title="Salida">
                        <X :size="10" /> Salida:
                        <strong>{{ fmt(exit) }}</strong>
                      </span>
                    </template>
                  </div>
                  <div class="flex flex-wrap gap-x-4 gap-y-1">
                    <template v-if="reason">
                      <span class="flex items-center gap-1 text-xs text-[color:var(--text-2)]">
                        <FileText :size="11" class="text-[color:var(--text-3)]" />{{ reason }}
                      </span>
                    </template>
                    <template v-if="person">
                      <span class="flex items-center gap-1 text-xs text-[color:var(--text-2)]">
                        <User :size="11" class="text-[color:var(--text-3)]" />{{ person }}
                      </span>
                    </template>
                  </div>
                  <template v-if="iLogs.length > 0">
                    <div class="flex items-center gap-1.5 text-[11px] text-amber-400 bg-amber-500/10 border border-amber-400/20 px-2 py-1 rounded-md w-fit">
                      <ArrowRightLeft :size="11" />{{ iLogs.length }} {{ iLogs.length === 1 ? 'intermitencia' : 'intermitencias' }}
                      <template v-if="iLogs.filter(l => !l.re_entry).length > 0">
                        <span class="ml-1 text-[10px] text-amber-300/70 animate-pulse">· fuera</span>
                      </template>
                    </div>
                  </template>
                </div>
              </div>
              <template v-if="totalPages > 1">
                <div class="flex items-center justify-between pt-2">
                  <Button @click="page--" :disabled="page === 1" class="text-xs px-3 py-1 rounded-lg border border-[color:var(--border-1)] text-[color:var(--text-2)] disabled:opacity-30 hover:bg-[color:var(--surface-1)] transition"> ← Anterior </Button>
                  <span class="text-xs text-[color:var(--text-3)]"> Página {{ page }} / {{ totalPages }}</span>
                  <Button @click="page++" :disabled="page === totalPages" class="text-xs px-3 py-1 rounded-lg border border-[color:var(--border-1)] text-[color:var(--text-2)] disabled:opacity-30 hover:bg-[color:var(--surface-1)] transition"> Siguiente → </Button>
                </div>
              </template>
            </div>
          </template>
        </template>
      </div>
    </DialogContent>
  </Dialog>
</template>
